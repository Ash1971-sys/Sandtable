'use strict';
const Desk=(()=>{
 const modelInfo={
  Auto:['spark','Pick an available model automatically.'],
  Gemini:['spark','Write, reason and read images.'],
  Groq:['bars','Fast text responses.'],
  OpenAI:['chat','Writing, coding and analysis.'],
  'Hugging Face':['agents','Open models for text tasks.'],
  Ollama:['layers','Use a configured model server.']
 };
 const models=active=>Object.keys(modelInfo).map(m=>`<option value="${m}" ${m===active?'selected':''} ${m!=='Auto'&&!account.providers.includes(m)?'disabled':''}>${m==='Auto'?'Auto model':m}</option>`).join('');
 let popup=null,trigger=null;
 function closeMenu(focus=false){
  if(popup){popup.remove();trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-controls');if(focus)trigger.focus()}
  popup=trigger=null
 }
 let disposeGlobe=null,globePaused=false;
 function enhance(root){
  if(root===main&&disposeGlobe){disposeGlobe();disposeGlobe=null}
  root.querySelectorAll('select:not([data-custom])').forEach(s=>{
   s.dataset.custom='true';s.hidden=true;
   const label=s.getAttribute('aria-label')||s.parentElement.closest('label')?.firstChild.textContent.trim()||'Select';
   const b=document.createElement('button');b.type='button';b.className='picker';
   const isModel=s.id==='provider'||s.hasAttribute('data-model');
   if(isModel)b.classList.add('modelPick');
   const glyph=o=>isModel?modelInfo[o.value]?.[0]:tools[o.value]?.[1]||'layers';
   function update(){
    const o=s.selectedOptions[0];if(!o)return;
    b.innerHTML=icon(glyph(o))+`<span>${esc(o.text)}</span>`+icon('down');
    b.setAttribute('aria-label',label+', '+o.text)
   }
   b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-expanded','false');
   update();s.after(b);s.addEventListener('change',update);
   b.onclick=()=>{
    if(trigger===b)return closeMenu(true);
    closeMenu();trigger=b;b.setAttribute('aria-expanded','true');
    const menu=popup=document.createElement('div');
    menu.className='popMenu';menu.id='currentPicker';b.setAttribute('aria-controls',menu.id);
    const items=Array.from(s.options);
    const search=items.length>4;
    menu.innerHTML=`<div class="pophead"><b>${esc(label)}</b><small>${isModel?Math.max(0,account.limit-account.used)+' calls left today':items.length+' options'}</small></div>
    ${search?`<div class="popsearch">${icon('search')}<input aria-label="Search ${esc(label)}" type="search" placeholder="Search…" autocomplete="off"></div>`:''}
    <div class="options" role="listbox" aria-label="${esc(label)}">${items.map((o,i)=>{
     const sub=isModel?modelInfo[o.value]?.[1]:tools[o.value]?.[3];
     return `<button type="button" role="option" aria-selected="${o.selected}" data-opt="${i}" ${o.disabled?'disabled':''}><span class="pickIcon">${icon(glyph(o))}</span><span><b>${esc(o.text)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${o.disabled?'<small>Setup needed</small>':o.selected?icon('check'):isModel&&o.value!=='Auto'?'<span class="liveDot">Ready</span>':''}</button>`
    }).join('')}</div><p hidden>No matching options</p>`;
    (b.closest('dialog')||document.body).append(menu);
    const r=b.getBoundingClientRect(),space=innerHeight-r.bottom,above=space<Math.min(360,menu.offsetHeight)&&r.top>space;
    Object.assign(menu.style,{left:Math.max(10,Math.min(innerWidth-menu.offsetWidth-10,r.left))+'px',maxHeight:(above?r.top:space)-16+'px',[above?'bottom':'top']:(above?innerHeight-r.top:r.bottom)+6+'px'});
    const input=menu.querySelector('input'),buttons=Array.from(menu.querySelectorAll('[role=option]'));
    if(input)input.oninput=()=>{
     buttons.forEach(o=>o.hidden=!o.textContent.toLowerCase().includes(input.value.toLowerCase()));
     menu.querySelector('p').hidden=buttons.some(o=>!o.hidden)
    };
    menu.onclick=e=>{
     const option=e.target.closest('button');if(!option||option.disabled)return;
     s.selectedIndex=Number(option.dataset.opt);closeMenu(true);s.dispatchEvent(new Event('change',{bubbles:true}))
    };
    menu.onkeydown=e=>{
     const visible=buttons.filter(o=>!o.disabled&&!o.hidden);
     const i=visible.indexOf(document.activeElement);
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(true)}
     if(e.key==='Tab'){closeMenu(true);return}
     if(e.key==='Enter'&&document.activeElement===input){e.preventDefault();visible[0]?.click()}
     if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&visible.length){
      e.preventDefault();e.stopPropagation();
      const j=e.key==='Home'?0:e.key==='End'?visible.length-1:i<0?(e.key==='ArrowDown'?0:visible.length-1):(i+(e.key==='ArrowUp'?-1:1)+visible.length)%visible.length;
      visible[j]?.focus()
     }
    };
    (input||buttons[s.selectedIndex]||buttons[0])?.focus({preventScroll:true})
   };
   b.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();b.click()}}
  });
  root.querySelectorAll('canvas.scene:not([data-ready])').forEach(scene)
 }
 document.addEventListener('pointerdown',e=>{if(popup&&!popup.contains(e.target)&&!trigger.contains(e.target))closeMenu()},true);
 window.addEventListener('resize',()=>closeMenu());
 window.addEventListener('scroll',e=>{if(popup&&!popup.contains(e.target))closeMenu()},true);
 document.addEventListener('close',()=>closeMenu(),true);
 const art=(kind,name)=>`<canvas class="scene" width="700" height="344" data-kind="${esc(kind)}" aria-label="${esc(name)}" role="img"></canvas>`;
 // Project each face in an orthographic camera. Back faces are culled before depth sorting.
 function scene(el){
  el.dataset.ready=1;
  const ctx=el.getContext('2d');if(!ctx)return;
  const kind=el.dataset.kind,pi=Math.PI,{sin,cos}=Math;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const spinning=kind==='chat'&&tool==='chat';
  let rotation=0,queued=0,phase=0;
  function draw(){
   queued=0;ctx.setTransform(2,0,0,2,350,170);ctx.clearRect(-176,-88,352,176);
   const a=.53+rotation,ca=cos(a),sa=sin(a);
   const project=([x,y,z])=>[x*ca-z*sa,(x*sa+z*ca)*.42-y*.91,(x*sa+z*ca)*.91+y*.42];
   const shapes=[];
   function path(points,fill,stroke='#ffffff55',width=.6){
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
   }
   function dot(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill()}
   function cube(x,y,z,w,h,d,skin=0){
    const P=(i,j,k)=>project([x+i*w/2,y+j*h/2,z+k*d/2]);
    const tl=P(-1,1,-1),tr=P(1,1,-1),bl=P(-1,1,1),br=P(1,1,1);
    const paints=[
     [['#fafafa','#9fa0a5'],['#94959b','#37383d'],['#747679','#bbbcc1']],
     [['#ff735d','#f12613'],['#b01407','#fc3c27'],['#fe4b32','#8f0904']],
     [['#696a71','#242529'],['#373840','#17171a'],['#22232a','#44454b']]
    ][skin];
    [[tl,tr,br,bl],[br,tr,P(1,-1,-1),P(1,-1,1)],[bl,br,P(1,-1,1),P(-1,-1,1)]].forEach((pts,i)=>{
     const g=ctx.createLinearGradient(...pts[0].slice(0,2),...pts[2].slice(0,2));
     g.addColorStop(0,paints[i][0]);g.addColorStop(1,paints[i][1]);
     shapes.push([pts.reduce((s,p)=>s+p[2],0)/4,()=>path(pts,g)])
    })
   }
   function orb(x,y,z,r,color){
    const [u,v,t]=project([x,y,z]),g=ctx.createRadialGradient(u-r*.35,v-r*.45,.3,u,v,r);
    g.addColorStop(0,'#fff');g.addColorStop(.24,color);g.addColorStop(.86,color==='#ff3829'?'#7c0904':'#3b3c41');g.addColorStop(1,'#151516');
    shapes.push([t,()=>dot(u,v,r,g)])
   }
   function wire(p,q,color='#ffffff70'){path([project(p),project(q)],null,color,1.15)}
   if(['chat','run','busy','about','settings'].includes(kind)){
    for(let j=1;j<34;j++){
     const theta=pi*j/34,r=68*sin(theta);
     for(let i=0;i<76;i++){
      const phi=2*pi*i/76+a*2+theta*.6+phase;
      const [x,y,z]=project([r*cos(phi),68*cos(theta),r*sin(phi)]);
      if(z>0)dot(x,y,.65+z/60,j===17||j===18?'#ff402f':'rgba(237,237,241,'+(.24+z/95)+')')
     }
    }
    for(let j=0;j<96;j++){
     const u=j*pi/48+phase*1.5;const [x,y]=project([122*cos(u),18*cos(u),77*sin(u)]);
     dot(x,y,j===10?4:1,j===10?'#ff402f':'#ffffff70')
    }
   }else if(kind==='files'||kind==='docs'||kind==='quickstart'){
    for(let j=0;j<5;j++)cube(0,j*18-36,0,124,7,85,j===2?1:j===0?2:0);
    for(let j=0;j<4;j++)wire([-42,40,-22+j*11],[20-j*4,40,-22+j*11])
   }else if(kind==='activity'||kind==='schedules'){
    const counts=week();
    for(let i=0;i<7;i++){
     const h=kind==='activity'?10+counts[i]*76/Math.max(1,...counts):[26,45,68,31,15,82,39][i];
     cube(i*29-87,h/2-30,0,22,h,32,i===6?1:i%2?2:0)
    }
   }else if(kind==='mcp-builder'){
    for(const side of [-1,1]){
     cube(90*side,0,0,65,54,77,side===1?2:0);
     cube(53*side,0,0,12,47,68,1);
     for(let i=-1;i<2;i++)cube(34*side,0,i*19,25,9,9,0)
    }
   }else if(kind==='workflows'){
    const nodes=Plan.graph(),points=new Map();
    const xs=nodes.map(x=>x.x),ys=nodes.map(x=>x.y);
    for(const n of nodes){
     const x=(n.x-Math.min(...xs))/Math.max(1,Math.max(...xs)-Math.min(...xs))-.5;
     const z=(n.y-Math.min(...ys))/Math.max(1,Math.max(...ys)-Math.min(...ys))-.5;
     points.set(n.id,[Math.max(...xs)===Math.min(...xs)?0:x*190,0,Math.max(...ys)===Math.min(...ys)?0:z*90])
    }
    nodes.forEach((n,i)=>{const p=points.get(n.id);n.deps.forEach(id=>wire(points.get(id),p,'#fb6758'));cube(...p,31,25,31,i?0:1)})
   }else if(kind==='integrations'){
    for(let i=0;i<8;i++){
     const t=i*pi/4,p=[111*cos(t),26*cos(t),90*sin(t)];wire([0,0,0],p);orb(...p,10,'#cbccd1')
    }orb(0,0,0,31,'#ff3829')
   }else{
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)cube(i*46,i===0&&j===0?27:-6,j*46,40,33,40,!i&&!j?1:(i+j)%2?0:2)
   }
   shapes.sort((a,b)=>a[0]-b[0]).forEach(s=>s[1]())
  }
  draw();
  if(spinning){
   const toggle=document.createElement('button');
   toggle.type='button';
   toggle.className='square';
   toggle.style.cssText='position:absolute;top:12px;right:12px;border-radius:50%;background:#0005;color:#eee;border:1px solid #ffffff38';
   el.after(toggle);
   let visible=false,last=null,target=0;
   function tick(now){
    queued=0;
    if(!el.isConnected||!visible||document.hidden||globePaused||motion.matches)return;
    const delta=last===null?0:Math.min(now-last,80);
    if(last===null||delta>=32){
     last=now;
     // A full turn takes 18 seconds. Pointer movement adds a temporary offset.
     phase=(phase+delta*2*pi/18000)%(4*pi);
     rotation+=(target-rotation)*(1-Math.exp(-delta/120));
     draw()
    }
    queued=requestAnimationFrame(tick)
   }
   function sync(){
    cancelAnimationFrame(queued);queued=0;last=null;
    toggle.hidden=motion.matches;
    toggle.title=globePaused?'Resume globe rotation':'Pause globe rotation';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.innerHTML=globePaused?icon('play'):'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    if(visible&&!document.hidden&&!motion.matches&&!globePaused)queued=requestAnimationFrame(tick)
   }
   toggle.onclick=()=>{globePaused=!globePaused;sync()};
   el.addEventListener('pointermove',e=>{target=(e.offsetX/el.clientWidth-.5)*.8});
   el.addEventListener('pointerleave',()=>{target=0});
   const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
   observer.observe(el);
   document.addEventListener('visibilitychange',sync);
   motion.addEventListener('change',sync);
   disposeGlobe=()=>{
    cancelAnimationFrame(queued);observer.disconnect();
    document.removeEventListener('visibilitychange',sync);
    motion.removeEventListener('change',sync)
   };
   sync()
  }else if(!motion.matches){
   el.addEventListener('pointermove',e=>{rotation=(e.offsetX/el.clientWidth-.5)*.8;if(!queued)queued=requestAnimationFrame(draw)});
   el.addEventListener('pointerleave',()=>{rotation=0;if(!queued)queued=requestAnimationFrame(draw)})
  }
 }
 function week(){
  return Array.from({length:7},(_,i)=>{
   const d=new Date();d.setDate(d.getDate()-6+i);return allRuns().filter(r=>new Date(r.at).toDateString()===d.toDateString()).length
  })
 }
 const banner=(kind,h,p,buttons='')=>`<section class="page-banner"><div><div class="eyebrow"><i></i>Sandtable / 03</div><h1>${esc(h)}</h1><p>${esc(p)}</p>${buttons}</div>${art(kind,h)}</section>`;
 const nav=(k,t)=>button('nav',t,'arrow','secondary',k);
 function about(){
  return banner('about','About Sandtable','A workspace for turning questions into repeatable tasks. Check each step, decide what to share and keep the results.',nav('quickstart','Take a tour'))+
  `<section class="story"><div><small>01 / Origins</small><h2>From AgentOS to Studio</h2><p>AgentOS began as a Devpost project exploring how an AI planner could break a goal into smaller jobs. Sandtable Studio brings that idea into a visual editor where you can check the plan yourself.</p></div>
  <div><small>02 / People</small><h2>Built in the open</h2><p>Ashmit Rana maintains this personal edition. The project builds on work by Umang Vijay and the original AgentOS contributors.</p><div class="row wrap"><a href="https://devpost.com/software/agentos-e0wuf1">Devpost project ↗</a><a href="https://github.com/Ash1971-sys/Sandtable">GitHub ↗</a><a href="https://github.com/Ash1971-sys/Sandtable/graphs/contributors">Contributors ↗</a></div></div></section>
  ${title('How a task moves through Studio')}<div class="hero architecture">${stackMarkup()}<div class="heroText"><h2>Explore the three layers</h2><p>Your browser collects instructions. FastAPI runs the selected tool. You can review, save or export its answer.</p></div></div>
  <div class="story"><div><small>03 / Stack</small><h2>Under the hood</h2><p>JavaScript, Python, FastAPI and Vercel. AI requests use server-side credentials. Guest history stays in the browser. Signed-in workspaces use private storage.</p></div><div><small>04 / Roadmap</small><h2>What’s next</h2><p>More connected services, shared workspaces and larger scheduled workflows are planned.</p>${nav('docs','Read the guide')}</div></div>`
 }
 const lessons=[
 ['Run your first task','Start with the sample job tracker. It contains four entries, including one duplicate. The cleaner should keep three.','Try sample','example',''],
 ['Choose a model','Open the model menu in AI chat. Auto selects a connected model. Each AI attempt uses one shared call. You can cancel at the review step.','Open AI chat','nav','chat'],
 ['Upload a file','Choose the paperclip or drop a file onto the composer. Tables need unique column names. Use a file under 3 MB.','Open cleaner','tool','clean'],
 ['Build a reusable tool','Try “Weather in Jaipur”. Check the search, choose Try it now and save the tool. This uses no AI calls.','Build a tool','nav','mcp-builder'],
 ['Draw a workflow','Drag a tool from the shelf. Join the right circle of one box to the left of another. Double-click a box to edit. Table view offers the same steps.','Open planner','nav','workflows'],
 ['Test and approve','Edit a step and select Test step. The sample workflow pauses for you to check the rows before making a report.','Test steps','nav','workflows'],
 ['Schedule a check','Sign in to schedule one daily public data search. Jobs run in the hour starting at 04:00 UTC. No model calls are used.','See schedules','nav','schedules'],
 ['Download your results','Open a result in Files. Choose Excel for tables or PDF for reading, then select Download.','Open files','nav','files']
 ];
 let lesson=0,folder='All',month=0;
 function guide(){
  const done=state.guide||[];
  const [name,body,label,action,value]=lessons[lesson];
  return banner('quickstart','Quickstart','Walk through your first workflow at your own pace. Mark each step complete when you’re ready.')+
   `<div class="guideProgress"><div class="spread"><b>${done.length} of 8 complete</b>${button('restartGuide','Restart guide','retry','textBtn')}</div><progress value="${done.length}" max="8" aria-label="Guide progress"></progress></div>
    <div class="guideGrid"><div class="guideNav">${lessons.map(([n],i)=>button('lesson',n,done.includes(i)?'check':'right',i===lesson?'current':'',i)).join('')}</div>
    <section class="block guideCard"><small>STEP 0${lesson+1}</small><h2>${esc(name)}</h2><p>${esc(body)}</p>
    <div class="row wrap">${button(action,label,'external','secondary',value)}${button('learned',done.includes(lesson)?'Next':'Mark complete','check','primary')}</div>
    ${done.length===8?'<p role="status">Guide complete. You can revisit any lesson.</p>':''}</section></div>`
 }
 function docs(){
  const topics=[...lessons,['Managing connections','Use Integrations to check which services are available. Confirm each external action in the destination app.','Check services','nav','integrations'],
   ['Branches, loops and approvals','Connect a step to Condition and enter a phrase to match. Set each next step to Yes or No in branch settings. Repeat search accepts up to four lines. Independent paths run up to three at a time.','Try branching','nav','workflows'],
   ['Recover a failed workflow','Fix an unavailable source and click Resume before editing. Completed steps are reused while they remain in history. Editing the workflow starts a fresh run.','Open workflow','nav','workflows'],
   ['Storage and privacy','Guest history lives in this browser. Account sync has a 900 KB limit. Export results before clearing history. Only send files you can share with the selected provider.','Open settings','nav','settings'],
   ['Keyboard shortcuts','Press / to find a result. Ctrl or ⌘ + K starts a new task. Ctrl or ⌘ + Enter runs the current prompt. In the planner, use Ctrl or ⌘ + Z to undo, and Shift + Z with the same modifier to redo.','Start task','new','']];
  return banner('docs','Documentation','Find instructions for an everyday task, a workflow or your workspace.')+`<input class="filter" type="search" id="docSearch" placeholder="Search documentation…" aria-label="Search documentation">
  <div id="topics">${topics.map(([h,p,l,a,v])=>`<details class="block"><summary>${esc(h)}</summary><p>${esc(p)}</p>${button(a,l,'arrow','textBtn',v)}</details>`).join('')}</div><p hidden id="noTopic">No guide matched your search.</p>`
 }

 function calendar(){
  const now=new Date(),d=new Date(now.getFullYear(),now.getMonth()+month,1),days=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  return `<section class="block calendarGrid"><div class="spread">${square('prevMonth','up','Previous month')}<h2>${d.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2>${square('nextMonth','down','Next month')}</div>
  <div class="days">${'Mo Tu We Th Fr Sa Su'.split(' ').map(x=>`<small>${x}</small>`).join('')}${'<span></span>'.repeat((d.getDay()+6)%7)}${Array.from({length:days},(_,i)=>`<span class="${!month&&i+1===now.getDate()?'today':''} ${jobs.length&&(month>0||(!month&&i+1>now.getDate()))?'planned':''}">${i+1}</span>`).join('')}</div><small>${jobs.length?'Red dots mark upcoming daily checks.':'No upcoming checks.'}</small></section>`
 }
 function files(){
  return banner('files','Files','Organize the results you keep. Original uploads are discarded after each task.')+
   title('Collections',button('folder','New folder','plus'))+`<div class="row wrap">${['All','Unfiled',...(state.folders||[])].map(n=>button('folderView',n,'folder',n===folder?'primary':'secondary',n)).join('')}</div>
   <input id="fileSearch" class="filter" type="search" placeholder="Find a file…" aria-label="Find a file"><div id="fileList">${fileRows('')}</div>`
 }
 function fileRows(q){
  return `<div class="list">${allRuns().filter(r=>(folder==='All'||folder===(r.folder||'Unfiled'))&&(r.goal+r.file+r.text).toLowerCase().includes(q.toLowerCase())).map(r=>`<div class="item fileRow">${tile(r.tool)}<span><b>${esc(r.file||r.goal.slice(0,80))}</b><small>${esc(r.folder||'Unfiled')} · ${when(r.at)}</small></span>${button('open','Preview','','textBtn',r.id)}${r.id!==latest?.id?square('moveFile','folder','Move to folder',r.id):''}</div>`).join('')||empty('No matching files','Complete a task to keep its results here.')}</div>`
 }
 function stats(){
  const w=week();
  return `<div class="metrics">${[[w.reduce((a,b)=>a+b,0),'Runs in 7 days'],[allRuns().reduce((a,r)=>a+r.rows.length,0),'Rows saved'],[state.templates.length,'Saved versions']].map(([n,k])=>`<div><b>${n}</b><small>${k}</small></div>`).join('')}</div>`
 }
 function toolsView(){
  return banner('agents','Tools','Search, clean or create. Start with one tool or connect several in a workflow.',nav('workflows','Build a workflow'))+
  `<input type="search" id="toolSearch" class="filter" placeholder="Search tools…" aria-label="Search tools">${cards(Object.keys(tools))}<p hidden id="noTool">No matching tools.</p>`+title('Your tools',nav('mcp-builder','Open MCP builder'))+
   `<div class="cards">${(state.connectors||[]).map((x,i)=>`<button class="card" data-do="useSaved" data-value="${i}">${icon(sourceLabels[x.source][1])}<b>${esc(x.name)}</b><p>${esc(x.query)}</p></button>`).join('')}</div>`
 }
 function integrations(){
  const services=[['AI models',account.providers.join(', ')||'No AI provider configured','chat'],['GitHub','Check public repositories and issues.','github'],['Crossref','Find papers with links to the original research.','research'],['Job sources','Greenhouse, SmartRecruiters, DianApps, Phoenix, Remotive and Arbeitnow. LinkedIn and Indeed open separately.','jobs'],['Open-Meteo','Check current weather.','weather']];
  return banner('integrations','Integrations','See where a search goes before you run it.',nav('mcp-builder','Build a tool'))+
   `<div class="serviceGrid">${services.map(([n,d,k])=>`<section class="block"><span class="liveDot">${k==='chat'?(account.providers.length?'Configured':'Setup needed'):'Public data'}</span><h3>${n}</h3><p>${esc(d)}</p>${k==='weather'?nav('mcp-builder','Try weather'):button('tool','Open','external','textBtn',k)}</section>`).join('')}</div>
   ${title('Share a result')}<p>Open a saved result and choose Email or calendar. Review and send drafts in your own account. Files stay under your control.</p><div class="serviceGrid">${['Gmail · draft','Google Calendar · event','Drive · download and upload','Notion · copy and paste'].map(s=>`<div class="block"><small>Manual handoff</small><h3>${s}</h3>${nav('files','Choose result')}</div>`).join('')}</div>`
 }
 function privacy(){
  return `<div class="block"><h3>Data and access</h3><p>Download your saved history, tools and workflows. Keep the copy private.</p><div class="row wrap">${button('backup','Export workspace','download')}${account.name?(account.name.startsWith('oidc-')?'':button('recoveryKit','Recovery code','sliders'))+button('erase','Delete account','trash','plain'):button('clearDevice','Clear device data','trash','plain')}</div></div>`
 }
 function loginLinks(){
  return (account.google?'<a class="secondary" href="/api/google/start">Continue with Google</a>':'')+button('recover','Use recovery code','','textBtn')
 }
 async function handle(a,v,r){
  switch(a){
   case 'restartGuide':state.guide=[];lesson=0;save();return render();
   case 'lesson':lesson=+v;return render();
   case 'learned':
    state.guide=[...new Set([...(state.guide||[]),lesson])];lesson=(lesson+1)%lessons.length;save();render();return;
   case 'nextMonth':case 'prevMonth':month+=a==='nextMonth'?1:-1;return render();
   case 'folderView':folder=v;return render();
   case 'folder':return show('New folder',`<div class="fields stack"><label>Name<input id="folderName" maxlength="50"></label>${button('addFolder','Create folder','plus','primary')}</div>`);
   case 'addFolder':{
    const n=$('#folderName').value.trim();
    if(!n||['All','Unfiled',...(state.folders||[])].includes(n))throw Error('Enter a unique folder name.');
    state.folders=[...(state.folders||[]),n];save();modal.close();return render()
   }
   case 'moveFile':return show('Move result',`<div class="stack">${['Unfiled',...(state.folders||[])].map(n=>button('moveHere',n,'folder','secondary',n)).join('')}<input type="hidden" id="moving" value="${esc(r.id)}"></div>`);
   case 'moveHere':getRun($('#moving').value).folder=v;save();modal.close();return render();
   case 'useSaved':go('mcp-builder');return action({dataset:{do:'openTool',value:v},closest:()=>null});
   case 'backup':return download(new Blob([JSON.stringify({state,jobs,latest},null,2)],{type:'application/json'}),'sandtable-workspace.json');
   case 'clearDevice':return show('Clear this guest workspace?',`<p>This removes all guest history, workflows and settings from this browser.</p>${button('confirmDevice','Clear this device','trash','primary')}`);
   case 'confirmDevice':localStorage.removeItem(localKey);location.replace('/');return;
   case 'recoveryKit':case 'erase':return show(a==='erase'?'Delete account and saved work?':'Generate a recovery code',`<div class="stack fields"><p>${a==='erase'?'This permanently removes the workspace and schedule. Download your data first.':'Store this code somewhere private. Generating another invalidates the old one.'}</p>
    <label>${account.name.startsWith('oidc-')?'Type DELETE within five minutes of Google sign-in':'Passphrase'}<input id="verifyPassword" type="password" autocomplete="current-password"></label>${button(a==='erase'?'doErase':'makeCode',a==='erase'?'Permanently delete':'Generate code','','primary')}</div>`);
   case 'doErase':case 'makeCode':{
    await syncing;
    const data=await api(a==='doErase'?'account/delete':'account/kit',{password:$('#verifyPassword').value});
    if(a==='doErase')return location.replace('/');
    return show('Save your one-time code',`<p>Keep this code separate from your password. It will only appear once.</p><div class="notice"><code>${esc(data.code)}</code></div>`)
   }
   case 'recover':return show('Reset passphrase',`<div class="fields stack"><label>Username<input id="recoverName"></label><label>Recovery code<input type="password" id="recoverCode"></label><label>New passphrase<input type="password" id="recoverPassword" autocomplete="new-password"></label>${button('resetPass','Reset passphrase','','primary')}</div>`);
   case 'resetPass':await api('account/reset',{name:$('#recoverName').value,code:$('#recoverCode').value,password:$('#recoverPassword').value});auth();return;
  }
 }
 document.addEventListener('input',e=>{
  const t=e.target,q=(t.value||'').toLowerCase().trim();
  if(t.id==='fileSearch')$('#fileList').innerHTML=fileRows(q);
  if(['docSearch','toolSearch'].includes(t.id)){
   const docs=t.id==='docSearch',items=Array.from(document.querySelectorAll(docs?'#topics details':'main .card'));
   items.forEach(x=>{x.hidden=!x.textContent.toLowerCase().includes(q);if(docs)x.open=!!q&&!x.hidden});
   $(docs?'#noTopic':'#noTool').hidden=items.some(x=>!x.hidden)
  }
 });
 return {enhance,art,banner,models,closeMenu,toolsView,integrations,about,guide,docs,calendar,stats,privacy,files,handle,loginLinks}
})();
