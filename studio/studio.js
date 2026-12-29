'use strict';
const $=s=>document.querySelector(s);
const paths={
  home:'M3 10l9-7 9 7v10h-6v-7H9v7H3Z',
  layers:'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  plus:'M12 4v16M4 12h16',close:'m6 6 12 12M6 18 18 6',
  search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 6 5 5',
  chat:'M21 11a9 9 0 0 1-12 8.5L3 21l1.5-5.5A9 9 0 1 1 21 11Z',
  right:'m9 6 6 6-6 6',arrow:'M5 12h14m-6-6 6 6-6 6',up:'m6 14 6-6 6 6',down:'m6 9 6 6 6-6',
  external:'M6 18 18 6M6 6h12v12',menu:'M4 6h16M4 12h16M4 18h16',
  agents:'M4 8h16v12H4zM12 8V4m-1 0h2M8 13v2m8-2v2M2 12v4m20-4v4',
  workflows:'M3 3h6v6H3zm12 12h6v6h-6zM9 6h5q4 0 4 4v5M6 9v5q0 4 4 4h5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  calendar:'M3 6h18v15H3zM3 10h18M8 3v5m8-5v5M8 15h2m4 0h2',
  folder:'M3 5h7l2 3h9v12H3z',file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  plug:'m14 7 4-4m-1 8 4-4M9 6l9 9m-7-7-5 5 5 5 5-5M8 16l-5 5',
  sliders:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8M7 4h4v4H7zm7 6h4v4h-4zm-5 6h4v4H9z',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  spark:'m10 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM19 2v6m-3-3h6M19 17v4m-2-2h4',
  clip:'M9 14 16 7a2 2 0 1 1 3 3L10 19a4 4 0 0 1-6-6L14 3a5 5 0 0 1 7 7L11 20',
  brief:'M3 7h18v13H3zm6 0V4h6v3M3 12q9 4 18 0m-9 0v3',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18',
  table:'M3 4h18v16H3zm0 5h18M3 14h18M9 9v11m6-11v11',
  branch:'M9 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 8v8m15-9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-3 3q0 6-10 7',
  check:'m4 12 5 5 11-11',download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  copy:'M8 8h12v13H8zM15 8V3H3v13h5',retry:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  play:'M6 3v18l15-9Z',bars:'M4 20v-7h3v7zm7 0V4h3v16zm7 0V9h3v11z',
  pencil:'m4 16 12-12 4 4L8 20H4zm10-10 4 4'
};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]||paths.file}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const tools={
  jobs:['Job tracker','brief','orange','Search by city, role and experience.','Try “Python jobs in Jaipur” or enter your preferences below'],
  research:['Research a topic','globe','blue','Find papers with links to the original research.','What topic should I look up?'],
  clean:['Clean a spreadsheet','table','','Trim cells and remove duplicate rows.','Paste CSV with headers, or attach a spreadsheet'],
  github:['Review a repo','branch','violet','Check open issues and repository activity.','Enter owner/repository, e.g. Ash1971-sys/Sandtable'],
  chat:['AI chat','spark','gold','Ask a question, draft a report or analyze a file.','Describe a task or attach a document…']
};
const formats=['xlsx','pdf','docx','pptx','csv','json'];
const navs=[['home','Home','home'],['chat','AI chat','chat'],['agents','Tools','agents'],['workflows','Workflows','workflows'],['mcp-builder','MCP builder','plug'],['schedules','Schedules','calendar'],['activity','Activity','clock'],['files','Files','folder'],['integrations','Integrations','layers'],['settings','Settings','sliders'],['quickstart','Quickstart','play'],['docs','Documentation','file'],['about','About us','help']];
const def=()=>({runs:[],templates:[],profile:'',memory:''});
const localKey='sandtable.studio.guest.v2';
const readGuest=()=>{try{return JSON.parse(localStorage.getItem(localKey))||def()}catch{return def()}};
let state=readGuest(),account={name:null,providers:[],used:0,limit:12},jobs=[],latest=null;
let tool='chat',provider='Auto',goal='',file=null,field='',page='home',active=null;
let busy=null,notice='',syncing=Promise.resolve(),sessionReady=false,toastTimer;
const modal=$('#modal'),main=$('#main');
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;toastTimer=setTimeout(()=>$('#toast').textContent='',4500)}
function show(title,markup){Desk.closeMenu();modal.innerHTML=`<div class="spread"><h2 id="dialogTitle">${esc(title)}</h2>${square('close','close','Close')}</div>${markup}`;Desk.enhance(modal);if(!modal.open)modal.showModal()}
function button(action,text,ico='',cls='secondary',value=''){return `<button type="button" class="${cls}" data-do="${action}" data-value="${esc(value)}">${ico?icon(ico):''}${esc(text)}</button>`}
function square(action,ico,title,value=''){return `<button type="button" class="square" title="${esc(title)}" aria-label="${esc(title)}" data-do="${action}" data-value="${esc(value)}">${icon(ico)}</button>`}
const tile=t=>`<span class="tile ${tools[t]?.[2]||''}">${icon(tools[t]?.[1]||'file')}</span>`;
const title=(t,b='')=>`<div class="titlebar"><h2>${esc(t)}</h2>${b}</div>`;
const heading=(t,s)=>`<div class="pageHead"><h1>${esc(t)}</h1><p>${esc(s)}</p></div>`;
const options=(items,selected)=>items.map(([id,label])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`).join('');
const choices=(sel,publicOnly=false)=>options(Object.entries(tools).filter(([t])=>!publicOnly||['jobs','research','github'].includes(t)).map(([t,x])=>[t,x[0]]),sel);
const empty=(text,help,action='new',label='New task')=>`<div class="empty"><span class="tile">${icon('layers')}</span><h3>${esc(text)}</h3><p>${esc(help)}</p>${button(action,label,'arrow','textBtn')}</div>`;
async function api(path,body,signal){
 const payload=body instanceof FormData?body:JSON.stringify(body);
 const res=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',body:payload,headers:body instanceof FormData?{}:{'Content-Type':'application/json'},signal});
 if(!res.ok){let j=await res.json().catch(()=>({}));throw new Error(typeof j.detail==='string'?j.detail: j.detail?.[0]?.msg||'Request failed. Please try again.')}
 return path.startsWith('export/')?res.blob():res.json()
}
function save(){
 if(!account.name){try{localStorage.setItem(localKey,JSON.stringify(state))}catch{toast('Browser storage full. Export your results before leaving.')}return}
 const copy={...structuredClone(state),owner:account.name};
 syncing=syncing.then(()=>api('workspace',copy)).then(()=>{if($('#savedBoard'))$('#savedBoard').textContent='Synced'}).catch(e=>{if($('#savedBoard'))$('#savedBoard').textContent='Sync failed';toast('Changes not synced. '+e.message)});
}
async function loadAccount(){
 account=await api('session');
 if(account.name){const data=await api('workspace');state={...def(),...data.state};jobs=data.jobs;latest=data.last}
 else{state=readGuest();jobs=[];latest=null}
 sessionReady=true;rail()
}
function rail(){
 const selected=page==='run'?'activity':page;
 $('#nav').innerHTML=navs.map(([k,label,i],index)=>`${index===10?'<div class="caption">Learn</div>':index===6?'<div class="caption">Library</div>':''}<a href="${k==='home'?'/':'/'+k}" data-do="nav" data-value="${k}" class="${k===selected?'active':''}" ${k===selected?'aria-current="page"':''}>${icon(i)}${label}${k==='files'&&state.runs.length?'<span>'+state.runs.length+'</span>':''}</a>`).join('');
 $('#section').textContent=navs.find(([k])=>k===selected)?.[1]||'Workspace';
 $('#identity').innerHTML=`<span class="avatar">${esc(account.name?.slice(0,2).toUpperCase()||'G')}</span><span><b>${esc(account.name||'Guest workspace')}</b><small>${account.name?'Personal account':'Sign in to sync'}</small></span>${icon('right')}`;
 $('#usage').innerHTML=`<span>${icon('spark')} AI calls today</span><strong>${sessionReady?account.used+' / '+account.limit:'—'}</strong><meter min="0" max="${account.limit}" value="${account.used}" aria-label="AI requests today"></meter>`;
 $('#theme').innerHTML=icon(document.documentElement.classList.contains('dark')?'sun':'moon')
}

function defaultJobs(){return {city:'',mode:'',level:'',salary:0}}
let filters=defaultJobs(),rewriting=false;
function jobOptions(){
 const choose=(label,key,items)=>`<label>${label}<select aria-label="${label}" data-job="${key}">${options(items,filters[key])}</select></label>`;
 return `<div class="jobPanel">
 <div class="jobFields">
 <label>City<input data-job="city" type="text" aria-label="City" placeholder="e.g. Jaipur" maxlength="64" value="${esc(filters.city)}"></label>
 ${choose('Experience','level',[['','All levels'],['fresher','Fresher'],['intern','Internship'],['experienced','Experienced']])}
 ${choose('Work mode','mode',[['','Any mode'],['onsite','On-site'],['hybrid','Hybrid'],['remote','Remote']])}
 <label>Minimum ₹ / year<input type="number" min="0" step="1" max="100000000" inputmode="numeric" aria-label="Minimum annual salary" data-job="salary" value="${esc(filters.salary||'')}" placeholder="Any pay"></label>
 </div>
 <div class="spread jobActions">${account.providers.includes('Gemini')?button('jobAI','Set filters with Gemini','spark','secondary'):''}
 ${button('jobClear','Reset filters','retry','textBtn')}</div>
 <small>City filters use the location on the listing. Pay and work mode filters exclude jobs that omit those details. Standard searches use no AI calls.</small>
 </div>`
}
function externalJobs(s){
 if(!s)return '';
 const params=new URLSearchParams({keywords:s.role||'',location:s.city||'India'});
 if(s.mode)params.set('f_WT',({remote:'2',hybrid:'3',onsite:'1'})[s.mode]);
 if(s.level==='intern'||s.level==='fresher')params.set('f_E',s.level==='intern'?'1':'1,2');
 const indeed=new URLSearchParams({q:[s.role,s.level,s.mode].filter(Boolean).join(' '),l:s.city||'India'});
 return `<div class="jobSources"><span>Search separately</span>
 <a href="https://www.linkedin.com/jobs/search/?${esc(params.toString())}" rel="noopener noreferrer" target="_blank">LinkedIn ${icon('external')}</a>
 <a href="https://in.indeed.com/jobs?${esc(indeed.toString())}" rel="noopener noreferrer" target="_blank">Indeed ${icon('external')}</a>
 <small>Check filters on each board.</small></div>`
}
function jobMatches(r){
 return `<div class="jobList">${r.rows.map(row=>`<section class="jobMatch">
 <div><h3>${esc(row.Role)}</h3><p>${esc(row.Company)} · ${esc(row.Location)}</p>
 <div class="jobMeta">${[row.Source,row.Experience,row['Work mode'],row['Annual minimum'],row.Posted].filter(t=>t&&!['Undisclosed','Unspecified'].includes(t)).map(t=>`<span>${esc(t)}</span>`).join('')}</div>
 ${row['Matching words']?`<small>Résumé matches · ${esc(row['Matching words'])}</small>`:''}</div>
 ${/^https:\/\/[^\s]+$/i.test(row.URL)?`<a class="secondary" target="_blank" rel="noopener noreferrer" href="${esc(row.URL)}">View job ${icon('external')}</a>`:''}
 </section>`).join('')}</div>`
}
function reviewJobs(){
 if(!goal.trim())throw Error('Describe the kind of job you want first.');
 if(goal.trim().length>500)throw Error('Keep the request under 500 characters.');
 if(account.used>=account.limit)return usage();
 show('Set filters with Gemini?',`<div class="stack">
 <p>Gemini will read only the text below. Your attached résumé stays out of this request. Review the suggested filters before running your search.</p>
 <div class="notice">${esc(goal.trim())}</div><p>Replaces the current filters. Uses one shared call. ${account.limit-account.used} remaining today.</p>
 <div class="row wrap">${button('jobApproved','Suggest filters','spark','primary')}${button('close','Cancel')}</div></div>`)
}
async function suggestJobs(el){
 if(rewriting)return;
 const request=goal.trim();rewriting=true;el.disabled=true;el.textContent='Reading request…';
 try{
  const {role,...suggested}=await api('jobs/interpret',{request,approval:true});
  if(!modal.open||!el.isConnected||goal.trim()!==request)return;
  modal.close();goal=role;filters=suggested;notice='';render();toast('Review the filters, then run your search.');
 }finally{
  rewriting=false;el.disabled=false;el.textContent='Suggest filters';
  api('session').then(next=>{if(account.name===next.name){account=next;rail()}}).catch(()=>{})
 }
}

function composer(home=false){
 return `<div class="composer ${home?'homeComposer':''}">
 ${file?`<div class="row"><span class="tag">${esc(file.name)}${square('removeFile','close','Remove file')}</span></div>`:''}
 <textarea id="goal" maxlength="12000" aria-label="Task" placeholder="${tools[tool][4]}">${esc(goal)}</textarea>
 ${tool==='clean'?`<input class="filter" id="field" value="${esc(field)}" placeholder="Optional duplicate key, e.g. Email" aria-label="Duplicate key">`:''}
 ${tool==='jobs'?jobOptions():''}
 <div class="actions"><input type="file" id="file" hidden accept=".csv,.tsv,.xlsx,.json,.txt,.md,.pdf,.docx,.pptx,.jpg,.jpeg,.png,.webp">
 ${square('attach','clip','Attach a file')}
 <select id="tool" aria-label="Task tool">${choices(tool)}</select>
 ${tool==='chat'?`<select id="provider" aria-label="AI model">${Desk.models(provider)}</select>`:''}
 <button class="primary send" data-do="execute" aria-label="Run task"><span>Run task</span>${icon('arrow')}</button></div>
 ${notice?`<div role="alert" class="notice warn">${esc(notice)}</div>`:''}</div>`
}
function cards(keys){return `<div class="cards">${keys.map(t=>`<button class="card" data-do="tool" data-value="${t}">${tile(t)}<span class="corner">${icon('external')}</span><b>${tools[t][0]}</b><p>${tools[t][3]}</p></button>`).join('')}</div>`}
function when(date){return new Date(date).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}
const allRuns=()=>latest&&!state.runs.some(r=>r.id===latest.id)?[latest,...state.runs]:state.runs;
function entries(rows){return `<div class="list">${rows.map(r=>`<button class="item" data-do="open" data-value="${esc(r.id)}">${tile(r.tool)}<span><b>${esc(r.goal.slice(0,120))}</b><small>${esc(tools[r.tool]?.[0]||Plan.extra[r.tool]?.[0])} · ${when(r.at)}</small></span><span class="tag">${r.rows.length?r.rows.length+' rows':esc(r.model||'Report')}</span>${icon('right')}</button>`).join('')}</div>`}
function stackMarkup(){return `<div class="stack-view" data-animate="${hasViewedStack||innerWidth<720?'no':'yes'}"><button class="stack-toggle" type="button" aria-pressed="false" aria-describedby="stack-help"><canvas aria-hidden="true"></canvas><span class="stack-caption"><span>${icon('retry')} Drag to rotate</span><span class="stack-mode">See layers</span></span></button><span id="stack-help">Left and right arrows rotate. Home resets the view. Press Enter to separate the request, tools and result.</span></div>`}
function home(){
 return `<section class="hero">${stackMarkup()}<div class="heroText"><div class="eyebrow"><i></i>Sandtable Studio</div><h1>What’s next?</h1><p>Ask a question, build a tool or automate a routine.</p><div class="row wrap">${button('nav','Build a workflow','workflows','primary','workflows')}${button('nav','MCP builder','external','outline','mcp-builder')}</div></div></section>${composer(true)}
 <div class="homeGuide"><span>${icon('play')} New to Studio? Learn with a sample task.</span>${button('nav','Quickstart guide','arrow','textBtn','quickstart')}</div>${title('Quick tools',button('nav','All tools','right','textBtn','agents'))}${cards(['jobs','research','clean','github'])}
 ${title('Recent activity',button('nav','View all','right','textBtn','activity'))}
 ${allRuns().length?entries(allRuns().slice(0,4)):`<div class="entry"><button class="item" data-do="example"><span class="tile">${icon('play')}</span><span><b>Try cleaning a sample job tracker</b><small>Run a real duplicate check on four sample rows.</small></span><span class="tag">Sample CSV</span>${icon('right')}</button></div>`}`
}

const getRun=id=>allRuns().find(r=>r.id===id);
const thread=r=>allRuns().filter(a=>(a.thread||a.id)===(r.thread||r.id)).reverse();
const sample='Job ID,Role,Status\nJ101,Analyst,Applied\nJ102,Developer,Interview\nJ102,Developer,Interview\nJ103,Designer,Offer';
const presets={jobs:'Python jobs in Jaipur',github:'Ash1971-sys/Sandtable',research:'Retrieval augmented generation',clean:sample,chat:'Create a seven-day study plan for a junior Python developer interview.'};
const info={
 jobs:'Search live employer listings and job boards. Add a résumé to rank results by shared words. Only search criteria go to job boards.',
 research:'Search Crossref by topic, title or author. Check the original papers using their DOI links.',
 github:'Enter a public GitHub repository to see its activity and recent issues.',
 clean:'Paste CSV or upload a CSV, TSV, XLSX or JSON table. Leave the key blank to compare entire rows.',
 chat:'Ask a question or add a file up to 3 MB. You can review what goes to the model before running.'
};
let pending=null,progress='',brief='';
function result(r){
 const cols=Object.keys(r.rows[0]||{});
 const cell=v=>/^https:\/\/[^\s]+$/i.test(v)?`<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">Open ${icon('external')}</a>`:esc(v);
 const grid=cols.length?`<div class="tableWrap" tabindex="0"><table><thead><tr>${cols.map(k=>`<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row=>`<tr>${cols.map(k=>`<td>${cell(row[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
 return `<article data-id="${esc(r.id)}"><div class="task">${esc(r.goal)}${r.file?`<small> · ${esc(r.file)}</small>`:''}</div>
 <div class="result"><div class="spread"><div class="row">${tile(r.tool)}<b>${esc(r.model||tools[r.tool]?.[0]||Plan.extra[r.tool]?.[0])}</b></div><small>${when(r.at)}</small></div>
 <div class="answer">${esc(r.text)}</div>${r.tool==='jobs'&&r.search?externalJobs(r.search)+jobMatches(r):grid}
 <details><summary>Execution details · ${r.steps.length} steps</summary><div class="trace">${r.steps.map(s=>`<div class="row">${icon('check')} ${esc(s.label)}<small>${s.ms} ms</small></div>`).join('')}</div></details>
 <div class="actions"><select aria-label="File format" class="export">${options(formats.map(k=>[k,k.toUpperCase()]),cols.length?'xlsx':'pdf')}</select>
 ${button('export','Download','download','primary')}${square('copy','copy','Copy result')}${tools[r.tool]?square('edit','retry','Edit and rerun'):''}${square('share','external','Email or calendar')}${r.id===latest?.id?button('keep','Save result'):square('delete','trash','Remove result')}</div></div></article>`
}
function library(){
 return Desk.banner('activity','Activity','Review completed tasks and resume a conversation. The bars show saved results over the last seven days.')+Desk.stats()+`<div class="stack"><input class="filter" type="search" id="filter" aria-label="Search results" placeholder="Search tasks and responses"><div id="matches">${matches('')}</div></div>`
}
function matches(q){
 const items=allRuns().filter(r=>[r.goal,r.text,r.file,tools[r.tool]?.[0]||Plan.extra[r.tool]?.[0]].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 return items.length?entries(items):empty(q?'No results found':'No saved results yet',q?'Try a shorter search.':'Run a task to save your first result.')
}
function schedules(){
 const item=jobs[0];
 return Desk.banner('schedules','Schedules','Run a public data check once daily during the 04:00 UTC hour (9:30–10:30 am in India). No AI calls are used.')+Desk.calendar()+
 (account.name?`<form id="schedule" class="block stack fields"><h3>${item?'Daily check enabled':'New daily check'}</h3><label>Tool<select id="scheduleTool">${choices(item?.tool,true)}</select></label><label>Search or repository<input id="query" value="${esc(item?.goal)}" required maxlength="160" placeholder="Python"></label><p>One schedule per account. The next result replaces the previous scheduled result unless you save it.</p><div class="row"><button class="primary">${item?'Update':'Enable'} schedule</button>${item?button('disable','Disable'):''}</div></form>${latest?title('Latest check')+entries([latest]):''}`:empty('Sign in to schedule a task','Your schedule runs even when this browser is closed.','account','Sign in or create account'))
}
function settings(){
 return Desk.banner('settings','Settings','Manage your workspace and the context shared with AI.')+`<div class="fields block stack"><label>Display name<input id="profile" maxlength="80" value="${esc(state.profile)}"></label>
 <label>Instructions for AI<textarea id="memory" maxlength="1500" placeholder="For example, answer in simple English and include a Python example.">${esc(state.memory)}</textarea></label><p>Included with each AI request. Leave out secrets and sensitive information.</p>
 <div class="row wrap">${button('prefs','Save preferences','check','primary')}${button('theme','Switch theme','moon')}</div></div>
 <div class="block"><h3>${esc(account.name||'Guest workspace')}</h3><p>${account.name?'Your latest results and workflows sync to your account.':'Your results stay in this browser. Signing in opens a separate workspace.'}</p><div class="row wrap">${button('account',account.name?'Account':'Sign in')}${button('clear','Clear history','trash','plain')}</div></div>`
}
function render(){
 Desk.closeMenu();unmountStack?.();unmountStack=null;
 rail();
 const r=getRun(active);
 const views={home,workflows:Plan.view,'mcp-builder':builderPage,schedules,files:Desk.files,activity:library,settings:()=>settings()+Desk.privacy(),integrations:Desk.integrations,quickstart:Desk.guide,about:Desk.about,docs:Desk.docs,
 agents:Desk.toolsView,
 chat:()=>Desk.banner('chat',tools[tool][0],info[tool])+composer()+title('Try an example')+button('prompt',tool==='clean'?'Load sample job tracker':presets[tool],'spark')+title('Continue a conversation')+entries(allRuns().filter(r=>r.tool===tool).slice(0,3)),
 run:()=>r?Desk.banner("run",r.workflow||"Task results","Review the answer, download a file or continue below.")+`<div class="spread">${button('nav','Activity','clock','textBtn','activity')}${button('new','New task','plus')}</div><div class="thread">${thread(r).map(result).join('')}</div>${composer()}`:library()};
 main.innerHTML=busy?`<div class="block stack" role="status">${Desk.art("busy","Task in progress")}<div class="row"><span class="spinner"></span><b>${esc(progress)}</b></div><p>${esc(goal.slice(0,160))}</p><div>${button('cancel','Stop waiting','close')}</div></div>`:views[page]();
 Desk.enhance(main);
 if(!busy&&page==='workflows')Plan.fit();
 if(!busy&&['home','about'].includes(page)){
  unmountStack=mountStack($('.stack-view'));hasViewedStack=true
 }
 if(state.profile&&page==='home'&&!busy)$('.hero h1').textContent='Hello, '+state.profile.slice(0,24);
}
function go(dest,t='chat',value='',id=null,push=true){
 if(busy||Plan.active())return toast('Stop the current task before switching views.');
 if(page==='workflows')Plan.saveNow();
 modal.close();document.body.classList.remove('open');
 page=dest;active=id;goal=value;tool=t;filters=defaultJobs();file=null;field='';notice='';
 if(push)history.pushState({},'',page==='home'?'/':page==='run'?'/activity#'+id:'/'+page+(page==='chat'?'?tool='+tool:''));
 render();window.scrollTo(0,0);
 if(page==='chat')$('#goal').focus();
 if(page==='run')document.querySelectorAll('article')[thread(getRun(id)).findIndex(x=>x.id===id)]?.scrollIntoView({block:'start'})
}
function route(){
 const path=location.pathname.split('/')[1].replace(/^builder$/,'mcp-builder').replace(/^get-started$/,'quickstart').replace(/^planner$/,'workflows'),id=location.hash.slice(1),t=new URLSearchParams(location.search).get('tool');
 go(getRun(id)?'run':navs.some(([n])=>n===path)?path:'home',Object.hasOwn(tools,t)?t:'chat','',id,false);
 if(['login','signup'].includes(path))auth(path==='signup');
 if(path==='usage')usage();
 if(path==='login'&&location.search.includes('failed=1'))toast('Google sign-in did not finish. Please try again.');
}

function usage(){
 show('Shared AI usage',`<p>${account.used} of ${account.limit} calls used today across guests and signed-in accounts. Resets at midnight UTC (5:30 am in India).</p><p>Each provider attempt counts, including failures and automatic fallback. Data tools, schedules and exports use no AI calls.</p>`)
}
function auth(signup=false){
 if(account.name)return show('Signed in as '+account.name,`<p>Your guest workspace stays separate on this device.</p><div class="row">${button('nav','Settings','sliders','primary','settings')}${button('logout','Sign out')}</div>`);
 show(signup?'Create account':'Welcome back',`<form class="fields stack" id="auth" data-signup="${signup}"><p>Keep your workflows and results in a private workspace. Guest history stays on this device.</p>
 <label>Username<input name="name" autocomplete="username" required pattern="[a-z0-9_\\-]{3,32}" maxlength="32" placeholder="3–32 lowercase letters, digits, _ or -"></label>
 <label>Passphrase<input name="password" autocomplete="${signup?'new':'current'}-password" type="password" required minlength="12" maxlength="128" placeholder="At least 12 characters"></label>${signup?'<small>After signup, generate a recovery code in Settings.</small>':''}
 <button class="primary">${signup?'Create account':'Sign in'}</button>${button(signup?'account':'signup',signup?'Already registered? Sign in':'Create an account','','textBtn')}${!signup?Desk.loginLinks():''}</form>`)
}
function plan(){
 const input=goal.trim()||(tool==='jobs'&&Object.values(filters).some(Boolean)?'jobs':file&&tool==='clean'?'Clean '+file.name:'');
 if(!input)throw Error('Enter a task first.');
 if(!file&&tool==='chat'&&/\b(?:build|create|make|set up)\b.*\b(?:mcp|connector)\b|^mcp builder\b/i.test(input)){
  description=input.slice(0,500);draft=answer=null;feedback='';go('mcp-builder');return toolAction('preview')
 }
 if(file&&['github','research'].includes(tool))throw Error('Remove the attachment or switch to a file tool.');
 if(!file&&tool==='chat'&&/^(?:(?:please\s+)?(?:find|show|look for|search|list|get|check)\b.*\b(?:jobs?|openings?|vacancies|internships?)\b|(?:jobs?|internships?)\s+in\b)/i.test(input)){
  tool='jobs';filters=defaultJobs();render();toast('Review your job search or choose Set filters with Gemini.');return
 }
 if(tool==='jobs'&&(!Number.isInteger(filters.salary)||filters.salary<0||filters.salary>100000000))throw Error('Use a positive annual amount in whole rupees.');
 const steps=[{tool,goal:input,file,field,filters:tool==='jobs'?{...filters}:null}];
 const ai=steps.filter(x=>x.tool==='chat').length;
 if(!ai)return execute(steps);
 if(!sessionReady||!account.providers.length)throw Error('AI is unavailable. Try a data tool or reload the page.');
 if(account.limit-account.used<ai)return usage();
 pending=steps;
 show('Run with AI?',`<div class="stack"><p>Send the task, any attached file content, saved AI instructions and recent conversation or workflow results to ${esc(provider==='Auto'?account.providers.slice(0,2).join(' or '):provider)}.</p>
 <div class="notice">${ai} AI step${ai===1?'':'s'} · ${account.limit-account.used} shared calls left today. ${provider==='Auto'&&account.providers.length>1?'Fallback can use a second call.':''}</div>
 <p>Review sensitive information before sharing. Stopping a task may still use a call.</p>
 <div class="row">${button('approve','Approve and run','play','primary')}${button('close','Cancel')}</div></div>`)
}
function remember(r){
 state.runs=[r,...state.runs.filter(x=>x.id!==r.id)].slice(0,60);
 if(account.name&&new Blob([JSON.stringify(state)]).size>800000)toast('Storage almost full. Export large results and remove older tasks.');
 save()
}
async function execute(steps){
 if(busy)return;
 const controller=new AbortController();
 busy=controller;notice='';document.body.classList.remove('open');
 const previous=page==='run'?getRun(active):null;
 const id=previous?.thread||previous?.id||uid();
 let historyRows=previous?thread(previous):[],last=null;
 try{
  for(const [i,s] of steps.entries()){
   progress=`${steps.length>1?'Step '+(i+1)+' of '+steps.length+' · ':''}${tools[s.tool][0]} in progress`;render();window.scrollTo(0,0);
   const form=new FormData();form.set('tool',s.tool);form.set('goal',s.goal);
   if(s.filters)form.set('filters',JSON.stringify(s.filters));
   if(s.file)form.set('file',s.file);if(s.field)form.set('field',s.field);
   if(s.tool==='chat'){
    const log=historyRows.slice(-6).map(x=>x.goal+'\n'+x.text+'\n'+JSON.stringify(x.rows).slice(0,10000)).join('\n');
    form.set('context',state.memory+'\n'+log.slice(-14000));form.set('provider',provider);form.set('approval','yes')
   }
   const data=await api('run',form,controller.signal);
   last={...data,at:new Date().toISOString(),id:uid(),thread:id,goal:data.search?[data.search.role||'Jobs',data.search.city?'in '+data.search.city:'',data.search.level,data.search.mode,data.search.salary?'₹'+data.search.salary+'/year':''].filter(Boolean).join(' '):s.goal,file:s.file?.name||'',field:s.field||''};
   historyRows.push(last);remember(last)
  }
 }catch(e){
  notice=e.name==='AbortError'?'Stopped waiting for the result.':e.message;
  if(last)notice+=' Completed steps are saved in Activity.';
 }finally{
  busy=null;
  if(notice){render();if(!$('.composer'))toast(notice)}
  else if(last)go('run','chat','',last.id);
  if(steps.some(s=>s.tool==='chat'))api('session').then(next=>{if(account.name===next.name){account=next;rail()}}).catch(()=>{});
 }
}
function attach(f){
 if(!f)return;
 if(f.size>3000000)return toast('Choose a file under 3 MB.');
 file=f;notice='';render()
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function handoff(r){
 const draft='mailto:?subject='+encodeURIComponent(r.goal.slice(0,80))+'&body='+encodeURIComponent(r.text.slice(0,900));
 show('Share or set a reminder',`<div class="stack fields"><p>Open up to 900 characters in your email app. You choose the recipient and send it.</p><a class="secondary" href="${esc(draft)}">Open email draft</a>
 <a class="secondary" rel="noopener noreferrer" target="_blank" href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;su=${encodeURIComponent(r.goal.slice(0,80))}&amp;body=${encodeURIComponent(r.text.slice(0,900))}">Open draft in Gmail</a>
 <label>Reminder time (local)<input type="datetime-local" id="date"></label>${button('googleEvent','Review in Google Calendar','calendar','secondary',r.id)}${button('calendar','Download calendar event','calendar','primary',r.id)}</div>`)
}
function eventFile(r,google=false){
 const d=new Date($('#date').value);if(isNaN(d.getTime()))throw Error('Choose a date and time.');
 const fmt=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 const name=r.goal.slice(0,90).replace(/[\r\n]+/g,' ').replace(/[\\,;]/g,'\\$&');
 if(google){
  const params=new URLSearchParams({action:'TEMPLATE',text:r.goal.slice(0,90),dates:fmt(d)+'/'+fmt(d.getTime()+1800000)});
  window.open('https://calendar.google.com/calendar/render?'+params,'_blank','noopener,noreferrer');return
 }
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sandtable//Studio//EN','BEGIN:VEVENT','UID:'+uid()+'@sandtable','DTSTAMP:'+fmt(Date.now()),'DTSTART:'+fmt(d),'DTEND:'+fmt(d.getTime()+1800000),'SUMMARY:'+name,'END:VEVENT','END:VCALENDAR',''];
 download(new Blob([lines.join('\r\n')],{type:'text/calendar'}),'sandtable.ics');modal.close()
}
function problem(error){
 if(modal.open){
  modal.querySelector('[role=alert]')?.remove();
  const div=document.createElement('div');div.className='notice warn';div.role='alert';div.textContent=error.message;modal.append(div)
 }else toast(error.message)
}
async function action(el){
 const {do:a,value:v}=el.dataset,article=el.closest('article'),r=getRun(article?.dataset.id||v);
 if(Plan.active()&&!['close','theme','cancel','export','copy'].includes(a))return toast('Stop or finish this workflow first.');
 if(busy&&a!=='cancel')return toast('A task is already running.');
 if(a!=='menu')document.body.classList.remove('open');
 switch(a){
 case 'describe':
  if(building)return;
  description=v;draft=answer=null;feedback='';render();$('#description').focus();return;
 
 case 'preview':case 'testTool':case 'saveTool':return toolAction(a);
 case 'openTool':
  if(building)return;
  draft=state.connectors[+v];description=({weather:'Weather in ',github:'Check GitHub ',research:'Find papers on ',jobs:'Find jobs for '})[draft.source]+draft.query;feedback='';answer=null;render();$('#review').scrollIntoView({block:'nearest'});return;
 case 'removeTool':return show('Remove this saved tool?',`<p>${esc(state.connectors[+v].query)}</p><div class="row">${button('confirmTool','Remove','trash','primary',v)}${button('close','Cancel')}</div>`);
 case 'confirmTool':state.connectors.splice(+v,1);save();modal.close();return render();
 case 'exportTool':
  if($('#queryValue').value.trim()!==draft.query)throw Error('Try or save your new search first.');
  return show('Use your tool in another app',`<div class="stack"><p>You can keep using your tool here. If another app supports MCP, download a copy for that app. The file includes your search and contacts Sandtable when used.</p>${button('downloadTool','Download tool','download','primary')}<details><summary>Setup for another app</summary><p>Install uv, then select a local MCP server in your app. Set the command to <code>uv</code>. Add <code>run</code>, <code>--script</code> and the full path to your downloaded file as three separate arguments.</p></details></div>`);
 case 'downloadTool':{
  const response=await fetch('/api/builder/download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});
  if(!response.ok)throw Error('The download could not start. Try your search again.');
  download(await response.blob(),'sandtable-'+draft.source+'.py');modal.close();return
 }
 case 'nav':return go(v);
 case 'menu':return document.body.classList.toggle('open');
 case 'new':go('home');return $('#goal')?.focus();
 case 'close':return modal.close();
 case 'open':return go('run','chat','',r.id);
 case 'account':return auth();
 case 'signup':return auth(true);
 case 'logout':await syncing;await api('logout',{});location.replace('/');return;
 case 'theme':{
  const dark=document.documentElement.classList.toggle('dark');
  try{localStorage.setItem('studio-theme',dark?'dark':'light')}catch{}
  return rail()
 }
 case 'usage':return usage();
 case 'help':return go('quickstart');
 case 'search':show('Find a result',`<div class="stack"><input class="filter" id="filter" placeholder="Search activity…" aria-label="Search activity"><div id="matches">${matches('')}</div></div>`);return modal.querySelector('input').focus();
 case 'example':go('chat','clean',sample);return plan();
 case 'tool':return go('chat',v);
 case 'prompt':if(tool==='jobs')filters=defaultJobs();goal=presets[tool];render();return $('#goal').focus();
 case 'attach':return $('#file').click();
 case 'removeFile':file=null;return render();
 case 'jobAI':return reviewJobs();
 case 'jobApproved':return suggestJobs(el);
 case 'jobClear':filters=defaultJobs();notice='';render();return;
 case 'execute':return plan();
 case 'cancel':return busy?.abort();
 case 'approve':modal.close();return execute(pending);
 case 'draft':
  if(!brief.trim())throw Error('Describe your workflow first.');
  if(!account.providers.length)throw Error('No AI provider available. Build your steps manually below.');
  if(account.used>=account.limit)return usage();
  return show('Draft steps with AI?',`<div class="stack"><p>Share the workflow description above with ${esc(provider==='Auto'?account.providers.slice(0,2).join(' or '):provider)}. This uses one AI call per provider attempt. No tools run until you review and run the workflow.</p><p>A draft replaces the current steps. You can undo this change.</p><div class="row">${button('draftApproved','Create draft','spark','primary')}${button('close','Cancel')}</div></div>`);
 case 'draftApproved':modal.close();return draftWorkflow();
 case 'copy':await navigator.clipboard.writeText(r.text+(r.rows.length?'\n'+JSON.stringify(r.rows,null,2):''));return toast('Copied result');
 case 'edit':go('chat',r.tool,r.goal);
  if(r.tool==='jobs'&&r.search){const {role,...prefs}=r.search;filters=prefs;goal=role}
  field=r.field||'';render();if(r.file)toast('Reattach your original file before running.');return;
 case 'share':return handoff(r);
 case 'calendar':return eventFile(r);
 case 'googleEvent':return eventFile(r,true);
 case 'keep':remember(r);return toast('Saved in Files');
 case 'export':{
  const format=article.querySelector('.export').value;el.disabled=true;
  try{download(await api('export/'+format,{title:r.goal.slice(0,150).replace(/\s+/g,' '),text:r.text,rows:r.rows}),'sandtable-'+r.tool+'.'+format)}finally{el.disabled=false}return
 }
 case 'delete':case 'clear':case 'forget':return show(a==='delete'?'Remove this result?':a==='forget'?'Delete workflow?':'Clear saved activity?',`<p>This cannot be undone. Export anything you need first.</p><div class="row">${button('confirm'+a,'Remove','trash','primary',r?.id||v)}${button('close','Cancel')}</div>`);
 case 'confirmdelete':state.runs=state.runs.filter(x=>x.id!==v);save();return go('activity');
 case 'confirmclear':state.runs=[];save();modal.close();render();return toast('Saved activity cleared');
 case 'confirmforget':state.templates.splice(+v,1);save();modal.close();return render();
 case 'prefs':state.memory=$('#memory').value.trim();state.profile=$('#profile').value.trim();save();return toast('Preferences updated');
 default:return Desk.handle(a,v,r);
 case 'disable':await api('schedule',{...jobs[0],enabled:false});jobs=[];latest=null;render();return toast('Daily check disabled')
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]');if(!el)return;
 e.preventDefault();action(el).catch(problem)
});
$('#veil').onclick=()=>document.body.classList.remove('open');
document.addEventListener('input',({target:t})=>{
 if(t.id==='description'){description=t.value;if(draft){draft=answer=null;$('#review')?.remove();$('#reply')?.remove()}$('#builderStatus').textContent='';feedback=''}
 if(t.id==='queryValue'){const p=$('#review .answer');if(p)p.textContent=t.value.trim()===draft.query?draft.summary:'Try your new search to see the updated answer.';$('#reply')?.remove();answer=null}
 if(t.dataset.job)filters[t.dataset.job]=t.dataset.job==='salary'?Number(t.value):t.value;
 if(t.id==='goal')goal=t.value;
 if(t.id==='field')field=t.value.trim();
 
 if(t.id==='brief')brief=t.value;
 
 if(t.id==='filter')t.parentNode.querySelector('#matches').innerHTML=matches(t.value)
});
document.addEventListener('change',({target:t})=>{
 if(t.dataset.job)filters[t.dataset.job]=t.dataset.job==='salary'?Number(t.value):t.value;
 if(t.id==='file')attach(t.files[0]);
 if(t.id==='tool'){tool=t.value;notice='';render();$('#goal').focus()}
 if(t.id==='provider')provider=t.value;
 if(t.id==='scheduleTool')$('#query').placeholder=presets[t.value]
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,b=f.querySelector('button:not([type="button"])');if(!b)return;b.disabled=true;
 try{
  if(f.id==='auth'){
   const form=new FormData(f);
   await api('login',{name:form.get('name'),password:form.get('password'),signup:f.dataset.signup==='true'});
   location.replace('/')
  }else if(f.id==='schedule'){
   jobs=(await api('schedule',{tool:$('#scheduleTool').value,goal:$('#query').value.trim(),enabled:true})).jobs;
   render();toast('Daily check saved')
  }
 }catch(err){problem(err)}finally{b.disabled=false}
});
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&e.target.id==='description'&&!building)toolAction('preview').catch(problem);
 if(e.key==='Escape')document.body.classList.remove('open');
 if(modal.open||busy||e.isComposing)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('.new').click()}
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&e.target.id==='goal')$('.send').click();
 if(e.key==='/'&&!e.target.matches('input,textarea,select')){e.preventDefault();$('.searchBtn').click()}
});
main.addEventListener('dragover',e=>{e.preventDefault();$('.composer')?.classList.add('hover')});
main.addEventListener('dragleave',()=>$('.composer')?.classList.remove('hover'));
main.addEventListener('drop',e=>{
 e.preventDefault();
 if($('.composer')){$('.composer').classList.remove('hover');attach(e.dataTransfer.files[0])}
});
window.addEventListener('popstate',()=>{if(!busy&&!Plan.active())route()});
try{document.documentElement.classList.toggle('dark',localStorage.getItem('studio-theme')==='dark')}catch{}
if(!navigator.platform.includes('Mac'))$('.new kbd').textContent='Ctrl K';

function wordmark(){
 const glyphs={S:[15,16,16,14,1,1,30],A:[14,17,17,31,17,17,17],N:[17,25,25,21,19,19,17],D:[30,17,17,17,17,17,30],T:[31,4,4,4,4,4,4],B:[30,17,17,30,17,17,30],L:[16,16,16,16,16,16,31],E:[31,16,16,30,16,16,31]};
 let dots='';
 [...'SANDTABLE'].forEach((c,i)=>glyphs[c].forEach((row,j)=>{for(let k=0;k<5;k++)if(row&(16>>k))dots+=`<circle cx="${i*19+k*3+2}" cy="${j*3+2}" r="1.23"/>`}));
 $('.brand').innerHTML=`<svg viewBox="0 0 183 23" fill="currentColor" aria-hidden="true">${dots}<circle cx="177" cy="17" r="4" fill="#f33124"/></svg>`
}
let unmountStack,hasViewedStack=false;
function flow(steps,editable=false){
 return `<div class="graph" aria-label="Workflow steps"><div class="track">${steps.map(([key,label],i)=>`${i?'<span class="wire" aria-hidden="true"></span>':''}<${editable?'button':'div'} class="node" ${editable?`type="button" data-do="focusStep" data-value="${i}"`:''}><small>${String(i+1).padStart(2,'0')}</small>${icon(key)}<b>${esc(label)}</b></${editable?'button':'div'}>`).join('')}</div></div>`
}

let description='',draft=null,answer=null,feedback='',building=false;
const sourceLabels={jobs:['Job search','brief','Role, skill or city'],research:['Paper finder','globe','Research topic'],weather:['Weather report','sun','City'],github:['GitHub updates','branch','Public project']};
const examples=['Find Python jobs in Jaipur','Weather in Jaipur','Papers on solar energy','Check GitHub Ash1971-sys/Sandtable'];
function builderPage(){
 const saved=state.connectors||[],s=draft&&sourceLabels[draft.source];
 return Desk.banner('mcp-builder','MCP builder','Describe what you want to check. Save it as a tool you can use again.')+
 `<div class="block fields stack maker"><label for="description">What should your tool do?</label>
 <textarea maxlength="500" id="description" placeholder="For example, find Python jobs or check the weather in Jaipur.">${esc(description)}</textarea>
 <div class="row wrap">${examples.map(x=>button('describe',x,'','example',x)).join('')}</div>
 <div class="spread"><small>Public searches only. Leave out private details.</small>${button('preview','Build tool','arrow','primary')}</div></div>
 <div id="builderStatus" role="status">${building?'<div class="notice row"><span class="spinner"></span>Working on your request…</div>':feedback?`<div class="notice warn">${esc(feedback)}</div>`:''}</div>
 ${draft?`<section id="review" class="block fields stack"><div class="spread"><h2>${esc(s[0])}</h2><span class="tag">${icon('check')}Ready to try</span></div>
 ${flow([['pencil','Your question'],[s[1],s[0]],['chat','Your answer']])}
 <div class="answer">${esc(draft.summary)}</div>
 <label>${esc(s[2])}<input id="queryValue" maxlength="180" value="${esc(draft.query)}"></label>
 <div class="row wrap">${button('testTool','Try it now','play','primary')}${button('saveTool','Save tool','plus')}${button('exportTool','Use in another app','external','plain')}</div>
 <small>Trying this tool shares your search with ${({jobs:'job boards and public employer listings',github:'GitHub',research:'Crossref',weather:'Open-Meteo'})[draft.source]}. It uses no AI calls.</small></section>`:''}
 ${answer?`<section id="reply" class="result"><div class="eyebrow">Your answer</div><div class="answer">${esc(answer.answer)}</div>
 <div class="list">${answer.rows.map(row=>{
 const label=row.Title||row.Issue||row.Role,detail=[row.Company,row.Location,row.Year,row.Publisher].filter(Boolean).join(' · ');
 return `<a class="item" href="${esc(/^https:\/\/[^\s]+$/.test(row.URL)?row.URL:'#')}" target="_blank" rel="noopener noreferrer">${icon('file')}<span><b>${esc(label)}</b><small>${esc(detail)}</small></span>${icon('external')}</a>`
 }).join('')}</div>${draft.source==='weather'?'<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">View the weather source</a>':''}</section>`:''}
 ${title('Saved tools')}<div class="list">${saved.map((x,i)=>`<div class="item">${icon(sourceLabels[x.source]?.[1])}<span><b>${esc(x.name)}</b><small>${esc(x.query)}</small></span>${button('openTool','Open','','secondary',i)}${square('removeTool','trash','Remove saved tool',i)}</div>`).join('')||'<p>Save your first tool to find it here.</p>'}</div>`
}
async function toolAction(a){
 if(building)return;
 const isNew=a==='preview';
 const payload=isNew?{request:description}:{source:draft.source,query:$('#queryValue').value.trim()};
 if(!isNew&&!payload.query)throw Error('Add your search first.');
 if(isNew&&!description.trim())throw Error('Describe what you want to look up.');
 feedback='';building=true;
 if(isNew){draft=null;$('#review')?.remove();$('#reply')?.remove()}
 if(a==='testTool'||isNew)answer=null;
 const host=$('#builderStatus');
 host.innerHTML='<div class="notice row"><span class="spinner"></span>Working on your request…</div>';
 const editor=$('#description'),search=$('#queryValue');
 editor.disabled=true;if(search)search.disabled=true;
 try{
  const value=await api('builder/'+(a==='testTool'?'test':'preview'),payload);
  if(!host.isConnected)return;
  if(a==='testTool')answer=value;
  if(draft?.query!==value.query&&a!=='testTool')answer=null;
  draft={name:value.name,source:value.source,query:value.query,summary:value.summary};
  if(a==='saveTool'){
   state.connectors=[draft,...(state.connectors||[]).filter(t=>t.source!==draft.source||t.query!==draft.query)];
   save();toast('Tool saved in MCP builder.')
  }
 }catch(e){
  feedback=/^(I[ ’']|Please |Which |Try |What |Choose )/.test(e.message)?e.message:'I couldn’t finish this search. Try a shorter request or try again later.'
 }
 finally{
  building=false;
  if(!host.isConnected&&page==='mcp-builder')render();
  if(host.isConnected){
   render();
   $(feedback?'#builderStatus':a==='testTool'?'#reply':'#review')?.scrollIntoView({block:'nearest'})
  }
 }
}

wordmark();
main.innerHTML='<div class="row"><span class="spinner"></span> Opening workspace…</div>';
loadAccount().catch(()=>{account.name=null;toast('Sync unavailable. Using this browser for guest tasks.')}).finally(route);

async function draftWorkflow(){
 const controller=new AbortController();busy=controller;progress='Drafting steps for review';render();
 try{
  const form=new FormData();
  form.set('tool','chat');form.set('provider',provider);form.set('approval','yes');
  form.set('goal',`Return only a JSON object with a short "name" and an array "steps" of 1 to 5 objects.
Each object has exactly "tool" and "goal". Allowed tools:
jobs (include the exact requested role, city, work mode and experience, e.g. fresher Python jobs in Jaipur. Do not omit the location),
research (goal is a short subject sent to Crossref),
github (goal is an exact owner/repository explicitly supplied by user),
chat (goal is an instruction to analyze or write using preceding results).
Data tools only accept literal queries. They cannot use outputs of previous steps. Finish with one chat step when the user needs analysis.
Never include private data in a public query, invent a repository name, or claim access to email, calendars or other tools.
A request to send or post something must be a draft for user review.
Design a workflow for this request:
${brief}`);
  const data=await api('run',form,controller.signal);
  const obj=JSON.parse(data.text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
  if(!Array.isArray(obj.steps)||!obj.steps.length||obj.steps.length>5)throw Error('Invalid draft');
  const steps=obj.steps.map(({tool,goal})=>{
   if(!['jobs','research','github','chat'].includes(tool)||typeof goal!=='string'||!goal.trim()||goal.length>(tool==='chat'?3000:200))throw Error('Invalid draft');
   return {tool,goal:goal.trim()}
  });
  Plan.importDraft(steps,String(obj.name||'New workflow').slice(0,80));
  toast('Draft ready. Check each query before sharing it with a public source.')
 }catch(e){
  toast(e.name==='AbortError'?'Stopped waiting.':e instanceof SyntaxError||e instanceof TypeError||e.message==='Invalid draft'?'Could not use this draft. Try a shorter request or add steps manually.':e.message)
 }finally{
  busy=null;render();
  api('session').then(next=>{if(account.name===next.name){account=next;rail()}}).catch(()=>{})
 }
}
