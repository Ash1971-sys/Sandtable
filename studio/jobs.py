"""Job searches use live postings. AI only proposes editable search criteria."""
import html
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Literal

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError

router = APIRouter()


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    city: str = Field(default="", max_length=64, pattern=r"^[\p{L} .'-]*$")
    level: Literal["", "fresher", "intern", "experienced"] = ""
    mode: Literal["", "remote", "onsite", "hybrid"] = ""
    salary: int = Field(default=0, ge=0, le=100000000)


class Draft(Preferences):
    role: str = Field(default="", max_length=100, pattern=r"^[\p{L}0-9 .+#&/-]*$")


class Request(BaseModel):
    request: str = Field(min_length=2, max_length=500)
    approval: bool = False


@router.post("/api/jobs/interpret")
def interpret(item: Request):
    import engine
    if not item.approval:
        raise HTTPException(403, "Approve sharing your job request with Gemini first.")
    prompt = (
        'Extract only explicit preferences from the job request in the reference. '
        'Return one JSON object, no markdown. Never generate jobs, employers or links. '
        'Keys: role (one short specific role or skill such as Python, omit generic words jobs and find), '
        'city (city name only, no state), level (fresher, intern, experienced or ""), '
        'mode (remote, onsite, hybrid or ""), salary (minimum annual Indian rupees as integer, '
        '1 LPA = 100000, multiply monthly rupees by 12). Use "" for missing text and 0 for missing salary. '
        'Never add a location, filter or qualification that was not requested. Do not include personal details.')
    text, _ = engine.ask(prompt, item.request, "Gemini")
    try:
        parsed = Draft.model_validate_json(re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.I))
        requested = {canon(c) for c in CITIES if re.search(r"\b"+re.escape(c)+r"\b",item.request,re.I)}
        if requested and canon(parsed.city) not in requested:
            raise ValueError
        if not any(parsed.model_dump().values()):
            raise ValueError
        return parsed
    except ValueError:
        raise HTTPException(422, "I couldn’t identify the filters. Enter a role or city directly.")


def plain(s):
    return " ".join(html.unescape(re.sub("<[^>]*>", " ", str(s or ""))).split())


CITIES = ("jaipur", "delhi", "new delhi", "pune", "kolkata", "gurugram", "gurgaon", "bengaluru",
          "bangalore", "mumbai", "noida", "hyderabad", "chennai", "ahmedabad", "indore", "lucknow",
          "udaipur", "kochi", "bhopal", "kota", "jodhpur", "chandigarh", "london", "berlin", "new york")
ALIASES = {"bangalore": "bengaluru", "gurgaon": "gurugram"}


def canon(s):
    return " ".join(ALIASES.get(w,w) for w in re.findall(r"\w+",s.casefold()))


def parse(query, raw=None):
    try:
        p = Preferences.model_validate(raw if raw is not None else {})
    except ValidationError:
        raise HTTPException(422, "Check the city, experience, work type and annual pay.")
    q = " ".join(query.strip(" .!?").split())
    if len(q)>200 or re.search(r"https?://|@|[\r\n]",query):
        raise HTTPException(422, "Use one short job request without private information or links.")
    q = re.sub(r"\b(?:(?:on|from|in)\s+)?(?:linkedin|indeed|naukri|remotive)(?:\s+or\s+(?:any\s+)?other\s+platforms?)?\b"," ",q,flags=re.I)
    for pattern, key, value in [
        (r"freshers?|entry[- ]level|no experience|graduates?", "level", "fresher"),
        (r"interns?|internships?", "level", "intern"), (r"experienced|senior level", "level", "experienced"),
        (r"on[- ]?site|in office", "mode", "onsite"),(r"remote|work from home|wfh","mode","remote"),
        (r"hybrid","mode","hybrid")]:
        if re.search(r"\b(?:"+pattern+r")\b",q,re.I):
            if not getattr(p,key):
                setattr(p,key,value)
            q = re.sub(r"\b(?:"+pattern+r")\b"," ",q,flags=re.I)
    money = re.search(r"(?:(?:at least|above|over|minimum|paying|salary)\s+)?(?:₹|inr)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:lpa|lakhs?)(?:\s+per annum)?\b",q,re.I)
    if money:
        p.salary = p.salary or round(float(money[1])*100000)
        q = q[:money.start()]+" "+q[money.end():]
    cities = sorted(CITIES,key=len,reverse=True)
    match = re.search(r"\b("+"|".join(cities)+r")\b",q,re.I)
    if match:
        city = match[1].title()
        if p.city and canon(p.city)!=canon(city):
            raise HTTPException(422,"Choose one city. The request and City field are different.")
        p.city = p.city or city
        suffix=re.sub(r"^\s*,?\s*(?:rajasthan\b\s*,?\s*)?(?:india\b)?"," ",q[match.end():],flags=re.I)
        q = q[:match.start()]+" "+suffix
    else:
        match = re.search(r"\b(?:in|near|around|based in)\s+([A-Za-z][A-Za-z .'-]{0,62}?)(?=\s+(?:for|with|at)\b|$)",q,re.I)
        if match:
            city = match[1].strip()
            if p.city and canon(p.city)!=canon(city):
                raise HTTPException(422,"Use the same city in the request and City field.")
            p.city = p.city or city
            q = q[:match.start()]+" "+q[match.end():]
    q = re.sub(r"\b(?:find|show|me|a|an|the|some|all|any|new|open|latest|available|jobs?|roles?|openings?|vacancies|positions?|for|about|in|at|near|around|please|search|to|help|and|or|as|with|looking|based|opportunities|hiring|only)\b"," ",q,flags=re.I)
    role = " ".join(q.split()).strip(" ,.-")
    if not (words(role) or canon(p.city) or p.level or p.mode):
        raise HTTPException(422, "Enter a role, skill or city to search.")
    if p.city and not canon(p.city):
        raise HTTPException(422, "Use a city name in the location field.")
    return role, p


@dataclass
class Posting:
    title: str
    company: str
    city: str
    url: str
    source: str
    detail: str = ""
    experience: str = ""
    mode: str = ""
    posted: str = ""
    salary: int = 0


def fetch(url, params=None, markup=False):
    with httpx.stream("GET",url,params=params,timeout=5,
                      headers={"User-Agent":"Sandtable/3.1 (github.com/Ash1971-sys/Sandtable)"}) as response:
        response.raise_for_status()
        buf = bytearray()
        for chunk in response.iter_bytes():
            buf.extend(chunk)
            if len(buf)>6_000_000:
                raise ValueError("Feed too large")
    return BeautifulSoup(buf.decode("utf8"),"html.parser") if markup else json.loads(buf)


def dianapps(role, p):
    origin = "https://hrms.dianapps.com"
    path = "/careers/dianapps-technologies"
    page = fetch(origin+path,markup=True)
    for a in page.select('a[href^="/careers/dianapps-technologies/jobs/"]'):
        parts = list(a.stripped_strings)
        if len(parts)<5 or "·" not in parts[1]:
            continue
        dept, city = parts[1].rsplit("·",1)
        yield Posting(parts[0],"DianApps",city.strip(),origin+a["href"],"DianApps",dept+" "+parts[-2],parts[-1],parts[2])


def phoenix(role,p):
    root = "https://www.phoenixsoftwares.in/"
    page = fetch(root+"careers",markup=True)
    for post in page.select(".jobs details"):
        summary = post.select_one("summary")
        a = post.select_one('a[href^="careers-"]')
        if not (a and summary and summary.b and summary.find_all("span")):
            continue
        parts = summary.find_all("span")[-1].get_text(strip=True).split("·")
        if len(parts)<2:
            continue
        title = summary.b.get_text(strip=True)
        desc = post.get_text(" ",strip=True)
        mode = "On-site" if "on site" in desc.lower() else ""
        yield Posting(title,"Phoenix",parts[1].strip(),root+a["href"],"Phoenix",desc,parts[0].strip(),mode)


def greenhouse(role,p):
    board = "https://boards-api.greenhouse.io/v1/boards/icapitalnetwork/jobs"
    for row in fetch(board)["jobs"]:
        city = row["location"]["name"]
        yield Posting(row["title"],"iCapital",city,row["absolute_url"],"Greenhouse",
                      posted=(row.get("first_published") or "")[:10])


def accor(role,p):
    if not p.city:
        return
    api = "https://api.smartrecruiters.com/v1/companies/AccorHotel/postings"
    for row in fetch(api,{"city":p.city,"limit":75})["content"]:
        place = row["location"]
        mode = "Remote" if place.get("remote") else "Hybrid" if place.get("hybrid") else ""
        url = "https://jobs.smartrecruiters.com/AccorHotel/"+str(row["id"])
        yield Posting(row["name"],"Accor",place.get("fullLocation") or place.get("city",""),url,
                      "SmartRecruiters",row.get("typeOfEmployment",{}).get("label",""),
                      row.get("experienceLevel",{}).get("label",""),mode,row.get("releasedDate","")[:10])


def remotive(role,p):
    for row in fetch("https://remotive.com/api/remote-jobs",{"search":role,"limit":40})["jobs"]:
        yield Posting(row["title"],row["company_name"],row.get("candidate_required_location",""),
                      row["url"],"Remotive",plain(row.get("description")),"Internship" if row.get("job_type")=="internship" else "",
                      "Remote",row.get("publication_date","")[:10])


def arbeitnow(role,p):
    for row in fetch("https://www.arbeitnow.com/api/job-board-api")["data"]:
        yield Posting(row["title"],row["company_name"],row.get("location",""),row["url"],"Arbeitnow",
                      plain(row.get("description")),"","Remote" if row.get("remote") else "")


def adzuna(role,p):
    params = {"app_id":os.environ["ADZUNA_APP_ID"],"app_key":os.environ["ADZUNA_APP_KEY"],
              "results_per_page":40, "what":role, "where":p.city}
    if p.salary:
        params["salary_min"] = p.salary
    for row in fetch("https://api.adzuna.com/v1/api/jobs/in/search/1",params)["results"]:
        salary = 0 if str(row.get("salary_is_predicted",1))!="0" else int(row.get("salary_min") or 0)
        yield Posting(row["title"],row["company"]["display_name"],row["location"]["display_name"],
                      row["redirect_url"],"Adzuna",plain(row.get("description")),"","",
                      row.get("created","")[:10],salary)


def words(s):
    s = re.sub(r"\b(?:artificial intelligence|machine learning|generative ai)\b", lambda m:
               {"artificial intelligence":"ai","machine learning":"ml","generative ai":"genai"}[m[0]],s.casefold())
    return set(re.findall(r"[\w]+(?:\+\+|#)?",s))


def matches(item,role,p):
    from engine import safe_link
    if not safe_link(item.url):
        return False
    if p.city and (" "+canon(p.city)+" ") not in (" "+canon(item.city)+" "):
        return False
    if p.mode and p.mode != re.sub("[^a-z]","",item.mode.lower()):
        return False
    if not item.salary:
        # Only count explicit annual INR amounts. Never infer a salary from a stipend or conditional offer.
        money = re.search(r"\b(?:salary|annual pay|ctc)\s*[:\-]?\s*(?:₹|inr)?\s*(\d{1,3}(?:\.\d+)?)(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*lpa\b",item.detail,re.I)
        if money:
            item.salary = round(float(money[1])*100000)
    if p.salary and item.salary < p.salary:
        return False
    exp = (item.title+" "+item.experience).lower()
    intern = bool(re.search(r"\bintern(?:ship)?\b",exp))
    junior = intern or bool(re.search(r"\b(?:entry[-_ ]level|fresher|trainee|graduate|junior|0\s*[-–])",exp))
    if p.level=="intern" and not intern:
        return False
    if p.level=="fresher" and not junior:
        return False
    if p.level=="experienced" and (junior or not re.search(r"\b(?:senior|lead|manager|mid|director|[1-9]\d*\s*[-–+])",exp)):
        return False
    terms = words(role)
    topics = words(item.title+" "+item.detail)
    if {"ai","ml"} & terms:
        technical = words(item.title)
        if not (technical & {"ai","ml","genai","llm","nlp","robotics"} or
                technical & {"developer","scientist","engineer","researcher"} and topics & {"ai","ml","genai","llm"}):
            return False
        topics.update({"ai","ml"})
    if {"developer","engineer"} & terms and not ({"developer","engineer"} & words(item.title)):
        return False
    if "developer" in topics or "engineer" in topics:
        topics.update({"developer","engineer"})
    return terms <= topics


def sources(p):
    providers = {"Greenhouse":greenhouse}
    if not p.city or canon(p.city) in {"jaipur","gurugram","bengaluru","india"}:
        providers.update({"DianApps":dianapps,"Phoenix":phoenix})
    if p.city:
        providers["SmartRecruiters"] = accor
    if not p.city or p.mode=="remote":
        providers["Remotive"] = remotive
    if not p.city or canon(p.city) not in {canon(c) for c in CITIES if c not in ("london","berlin","new york")}:
        providers["Arbeitnow"] = arbeitnow
    if os.getenv("ADZUNA_APP_ID") and os.getenv("ADZUNA_APP_KEY"):
        providers["Adzuna"] = adzuna
    return providers


def search(query,resume="",raw=None):
    role,p = parse(query,raw)
    providers = sources(p)
    def load(provider):
        try:
            return list(provider(role,p))
        except (httpx.HTTPError,ValueError,KeyError,TypeError,AttributeError,IndexError,OverflowError):
            return None
    with ThreadPoolExecutor(max_workers=5) as pool:
        batches = dict(zip(providers,pool.map(load,providers.values())))
    failed = [name for name,batch in batches.items() if batch is None]
    if len(failed)==len(providers):
        raise HTTPException(502,"The job boards couldn’t be reached. Please retry in a few minutes.")
    skills = words(resume) - set("the and for are with from have this able that you your was not will our has is of to on as at in or it be an".split())
    ranked,seen = [],set()
    for group in batches.values():
        for item in group or []:
            if not matches(item,role,p):
                continue
            url = item.url.strip()
            if url in seen:
                continue
            seen.add(url)
            match = skills & words(item.title+" "+item.detail)
            row = {"Role":plain(item.title)[:160],"Company":plain(item.company)[:90],"Location":plain(item.city)[:120] or "Unspecified",
                   "URL":url,"Experience":plain(item.experience) or "Unspecified","Work mode":item.mode or "Unspecified",
                   "Annual minimum":f"₹{item.salary:,}" if item.salary else "Undisclosed",
                   "Posted":item.posted or "Unspecified","Source":item.source}
            if skills:
                row.update({"Overlap":str(len(match)),"Matching words":", ".join(sorted(match)[:12])})
            tech = bool(words(item.title) & {"software","developer","engineer","ai","python","analyst","intern","technical"})
            ranked.append(((len(match),len(words(role)&words(item.title)),tech, bool(item.experience),item.posted),row))
    ranked.sort(key=lambda x:x[0],reverse=True)
    rows = [row for _,row in ranked[:30]]
    criteria = " · ".join(filter(None,[role,p.city,p.level,p.mode,f"₹{p.salary:,}+ per year" if p.salary else ""]))
    note = (f"Showing {len(rows)} of {len(ranked)} matching listings for “{criteria}”. Check the employer page before applying."
            if rows else f"No matching listings for “{criteria}” in the sources checked. Try a broader role or fewer filters.")
    if len(ranked)==1:
        note = f"One match for “{criteria}”. Check the employer page before applying."
    if p.city:
        note += " Only listings that name the location are included."
    if p.salary:
        note += " Listings without a disclosed annual minimum are excluded."
        if not rows:
            note += " Few sources publish pay. Clear the minimum to include undisclosed salaries."
    if skills:
        note += " Ranked by shared words with your résumé."
    if failed:
        note += " Unavailable sources: "+", ".join(failed)+"."
    return note, rows
