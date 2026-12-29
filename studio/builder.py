"""Read-only MCP tools. Only named sources can receive a public search."""
import json
import re

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

import engine

router = APIRouter()

SERVICES = {
    "jobs": ("Job search", "Find open jobs that match a skill or role."),
    "research": ("Paper finder", "Find published research on a topic."),
    "github": ("GitHub updates", "Check a public GitHub project for open issues."),
    "weather": ("Weather report", "Check the current temperature and wind in a city."),
}
HELP = ("I can look for jobs, find research papers, check a public GitHub project or tell you the weather. "
        "Try “Find Python jobs” or “What's the weather in Jaipur?”")


class Description(BaseModel):
    request: str = Field(default="", max_length=500)
    source: str = ""
    query: str = Field(default="", max_length=180)


def check_text(s):
    if re.search(r"(?i)api[ _-]?key|passw(or)?d|bearer\s|token[=: ]|\b[A-Za-z0-9_-]{35,}\b|@", s):
        raise HTTPException(422, "Please leave out passwords, keys, email addresses and private details.")


def interpret(d):
    request = " ".join(d.request.split()).strip(" .!?")
    request = re.sub(r"\s+(?:please|for me)$","",request,flags=re.I)
    check_text(request)
    source, query = d.source, d.query.strip()
    repo = re.search(r"(?:https?://)?(?:www\.)?github\.com/([\w.-]+/[\w.-]+)|(?:^|\s)([\w.-]+/[\w.-]+)(?:\s|$)",request,re.I)
    if not source:
        if re.search(r"\b(delete|post|change|send|write|submit|apply|remove|close)\b",request,re.I):
            raise HTTPException(422, "I can look up information, but I can’t make changes or send anything. "+HELP)
        if (repo and not re.search(r"\b(?:jobs?|roles?|openings?|vacancies|positions?)\b",request,re.I)) or re.search(r"\b(github|repo|repository)\b",request,re.I):
            source="github"
            query=(repo[1] or repo[2]) if repo else ""
        elif re.search(r"\b(weather|temperature|forecast)\b",request,re.I):
            if re.search(r"\b(tomorrow|next|week|forecast)\b",request,re.I):
                raise HTTPException(422,"I can check the weather right now. Try “Weather in Mumbai”.")
            source="weather"
            query=re.split(r"\b(?:weather|temperature)\b",request,flags=re.I)[-1]
            query=re.sub(r"^(?:\s*(?:in|at|for|of|like|is|near|today|now|currently)\b)+|\s+(?:today|right now|now)$","",query,flags=re.I)
            if not query.strip():
                before=re.split(r"\b(?:weather|temperature)\b",request,flags=re.I)[0]
                candidate=re.sub(r"^.*?\b(?:check|show me|tell me|get|give me|for|in)\s+","",before,flags=re.I)
                if not re.search(r"\b(?:the|current|mcp|tool|what|is|create|find|check)\b",candidate,re.I):
                    query=candidate
        elif re.search(r"\b(jobs?|roles?|openings?|vacancies|positions?)\b",request,re.I):
            source="jobs"
            query=re.sub(r"^.*?\b(?:find|check|track|show|search for|look for|look up|get|list|monitor|fetch|search|want|need|see)\b\s*","",request,flags=re.I)
            query=re.sub(r"^.*?\b(?:tool|connector|builder|mcp)\s+(?:that|for|to|which)\s+","",query,flags=re.I)
            query=re.sub(r"\b(?:me|finds|find|looks|the|a|an|all|new|open|latest|available|jobs?|roles?|openings?|vacancies|positions?|for|about|that|match|my|please|search|to|help)\b"," ",query,flags=re.I)
        elif re.search(r"\b(research|papers?|publications?|studies|articles?)\b",request,re.I):
            source="research"
            query=re.split(r"\b(?:research|papers?|publications?|studies|articles?)\b",request,flags=re.I)[-1]
            query=re.sub(r"^\s*(?:on|about|for|into|related to|concerning)\s+","",query,flags=re.I)
            if not query.strip():
                before=re.split(r"\b(?:research|papers?|publications?|studies|articles?)\b",request,flags=re.I)[0]
                query=re.sub(r"\b(?:the|find|me|please|show|list|latest|new|on|look|for|get)\b"," ",before,flags=re.I)
                if re.search(r"\b(?:mcp|tool|build|make|create|search)\b",query,re.I):
                    query=""
        else:
            raise HTTPException(422, HELP)
    if source not in SERVICES:
        raise HTTPException(422, HELP)
    query=" ".join(query.split()).strip(" :,.!?")

    check_text(query)
    if source=="github" and not re.fullmatch(r"[\w-]{1,64}/[\w.-]{1,100}",query):
        raise HTTPException(422,"Which public GitHub project should I check? Paste a link like https://github.com/Ash1971-sys/Sandtable.")
    if not query or len(query)>(90 if source=="jobs" else 180) or "://" in query:
        raise HTTPException(422,{"weather":"Which city should I check? Try “Weather in Delhi”.",
             "jobs":"Which job should I look for? Try “Find Python jobs”.",
             "research":"What topic interests you? Try “Find papers about solar energy”."}.get(source,HELP))
    explanation={
        "jobs":f"I’ll look for jobs matching “{query}” and show you the companies, locations and links to apply.",
        "research":f"I’ll find papers about {query} and give you links to read them.",
        "weather":f"I’ll check the temperature and wind in {query} right now.",
        "github":f"I’ll check {query} on GitHub and show you which problems people have reported recently.",
    }[source]
    return {"name":SERVICES[source][0],"source":source,"query":query,"summary":explanation}


def weather(city):
    data=engine.read("https://geocoding-api.open-meteo.com/v1/search",{"name":city,"count":1,"language":"en"})
    if not data.get("results"):
        raise HTTPException(422,"I couldn’t find that city. Check the spelling or try a nearby city.")
    place=data["results"][0]
    current=engine.read("https://api.open-meteo.com/v1/forecast",{
        "latitude":place["latitude"],"longitude":place["longitude"],
        "current":"temperature_2m,wind_speed_10m"})["current"]
    return (f'It’s {current["temperature_2m"]}°C in {place["name"]}, {place.get("country","")} right now. '
            f'The wind is blowing at {current["wind_speed_10m"]} km/h. Weather from Open-Meteo.'),[]


@router.post("/api/builder/{action}")
def builder(action:str,d:Description):
    spec=interpret(d)
    source,query=spec["source"],spec["query"]
    if action=="preview":
        return spec
    if action=="download":
        code=SERVER.replace("__SPEC__",repr((source,query,*SERVICES[source])))
        return Response(code,media_type="application/octet-stream",
                        headers={"Content-Disposition":'attachment; filename="sandtable-'+source+'.py"'})
    if action!="test":
        raise HTTPException(404,"Choose a tool to test.")
    try:
        if source=="weather":
            answer,rows=weather(query)
        else:
            result=engine.run(source,query)
            rows=result["rows"]
            if source=="jobs":
                if rows:
                    first=rows[0]
                    count="one match" if len(rows)==1 else f"{len(rows)} matches"
                    answer=(f'I found {count} for “{query}”. '
                            f'{first["Company"]} is hiring for {first["Role"]}. '
                            'Open the listing to check the requirements and apply.')
                else:
                    answer=result["text"]
            elif source=="github":
                answer=(f'I found {len(rows)} open issues among the most recent updates to {query}. '
                        f'The latest is “{rows[0]["Issue"]}”.' if rows else
                        f'I checked {query}. I didn’t find any open issues among its most recent updates.')
            else:
                answer=(f'I found {len(rows)} papers about {query}. Start with “{rows[0]["Title"]}”.'
                        if rows else f'I didn’t find papers about {query}. Try a shorter topic.')
    except HTTPException as error:
        if error.status_code==422:
            raise
        if source=="github":
            raise HTTPException(502,"I couldn’t read that project. Check that the GitHub link is correct and anyone can view it, then try again.")
        raise HTTPException(502,"I couldn’t reach that source. Check your search and try again in a moment.")
    except (ValueError,KeyError,TypeError,IndexError):
        raise HTTPException(502,"I couldn’t read the results this time. Please try again later.")
    return {**spec,"answer":answer,"rows":rows}


# Values are inserted as Python literals, never evaluated as code or used as URLs.
SERVER = '''# /// script
# requires-python = ">=3.11"
# dependencies = ["mcp==1.30.0"]
# ///
"""Run with uv run --script followed by this file name."""
import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from mcp.server.fastmcp import FastMCP

source, default_query, title, description = __SPEC__
server = FastMCP(title)


@server.tool(name="sandtable_"+source, description=description)
def lookup(query: str = default_query) -> str:
    req = Request("https://sandtable-one.vercel.app/api/builder/test",
                  data=json.dumps({"source":source,"query":query}).encode(),
                  headers={"Content-Type":"application/json"})
    try:
        with urlopen(req,timeout=35) as response:
            result=json.load(response)
        lines=[result["answer"]]
        for row in result["rows"]:
            label=row.get("Title") or row.get("Issue") or row.get("Role","")
            if row.get("Company"):
                label+=" at "+row["Company"]
            lines.append(label+" — "+row.get("URL",""))
        return "\\n".join(lines)
    except HTTPError as error:
        try:
            detail=json.load(error).get("detail")
            if isinstance(detail,str):
                return detail
        except (ValueError, AttributeError):
            pass
        return "I couldn’t complete that search. Please check the details and try again."
    except (URLError,TimeoutError,ValueError,KeyError):
        return "I couldn’t reach the service. Please try again later."


if __name__ == "__main__":
    server.run(transport="stdio")
'''
