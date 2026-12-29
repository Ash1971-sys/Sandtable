'use strict';
const Plan=(()=>{
 const extra={
  weather:['Weather','sun','Check a city’s current conditions.','Enter a city'],
  gate:['Condition','branch','Split the flow when a result contains a word.','Word or phrase to look for'],
  loop:['Repeat search','retry','Run one search per line, up to four.','One search per line'],
  review:['Approval','check','Pause for a person to review the result.','What needs approval?'],
  report:['Report','file','Collect incoming results for export.','Report title'],
  note:['Note','pencil','Leave a note on the canvas.','Write your note']
 };
 const catalog=()=>({...tools,...extra});
 const copy=x=>structuredClone(x);
 const limit=24,boxWidth=224,boxHeight=128;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 let doc,undo=[],redo=[],sel=[],mode='canvas',zoom=1,pan=[30,70],link='',clipboard=[],pointer,dirty,timer;
 let message='',results={},states={},controller,gateResolve,runId,lastError='',focusOnly='',opened=false;
 const list=()=>doc.nodes, steps=()=>list().filter(n=>n.tool!=='note'), node=id=>list().find(n=>n.id===id);
 const def=t=>catalog()[t];
 const emptyDoc=()=>({name:'Untitled workflow',nodes:[]});
 function newNode(t,goal='',x=0,y=0){
  return {id:uid(),tool:t,name:def(t)[0],goal,x,y,w:boxWidth,h:boxHeight,deps:[],provider:'Auto',timeout:45,retries:0,when:'always',source:'jobs',group:''}
 }
 function linear(items,name){
  const d={name,nodes:[]};
  items.forEach((v,i)=>{
   const portrait=innerWidth<660;
   const n=newNode(v.tool,v.goal,portrait?0:i*(boxWidth+62),portrait?i*(boxHeight+50):0);
   if(i)n.deps.push(d.nodes[i-1].id);
   d.nodes.push(n)
  });return d
 }
 function demo(){return linear([{tool:'clean',goal:sample},{tool:'review',goal:'Check the cleaned job tracker before exporting.'},{tool:'report',goal:'Job applications'}],'Job tracker')}
 function load(raw,keep=false){
  if(!raw||!Array.isArray(raw.nodes)||raw.nodes.length>limit)throw Error('Choose a Sandtable workflow with up to 24 boxes.');
  const d={name:String(raw.name||'Untitled workflow').slice(0,80),nodes:[]},ids=new Map();
  for(const x of raw.nodes){
   if(!x||typeof x.id!=='string'||ids.has(x.id)||!Object.hasOwn(catalog(),x.tool))throw Error('This workflow contains a missing or unknown tool.');
   const n=newNode(x.tool);if(keep&&/^[0-9a-f-]{36}$/i.test(x.id))n.id=x.id;ids.set(x.id,n.id);
   for(const f of ['x','y','w','h','timeout','retries'])if(Number.isFinite(x[f]))n[f]=Math.round(x[f]);
   n.w=clamp(n.w,162,390);n.h=clamp(n.h,104,290);n.timeout=clamp(n.timeout,5,90);n.retries=clamp(n.retries,0,2);
   n.x=clamp(n.x,-50000,50000);n.y=clamp(n.y,-50000,50000);
   n.name=String(x.name||n.name).slice(0,80);n.goal=String(x.goal||'').slice(0,12000);
   n.when=['yes','no'].includes(x.when)?x.when:'always';
   if(['jobs','research','github','weather'].includes(x.source))n.source=x.source;
   if(['Auto',...account.providers].includes(x.provider))n.provider=x.provider;
   if(typeof x.group==='string'&&/^[a-z0-9-]{1,50}$/i.test(x.group))n.group=x.group;
   d.nodes.push(n)
  }
  raw.nodes.forEach((x,i)=>{
   if(!Array.isArray(x.deps)||x.deps.some(id=>!ids.has(id)))throw Error('Check the connections in this file.');
   d.nodes[i].deps=[...new Set(x.deps.map(id=>ids.get(id)))];
  });
  layers(d.nodes);return d
 }
 // Independent siblings can run together. A join waits for every incoming edge.
 function layers(nodes=steps()){
  const pending=new Set(nodes.filter(n=>n.tool!=='note')),done=new Set(),levels=[];
  while(pending.size){
   const row=[...pending].filter(n=>n.deps.every(id=>done.has(id)));
   if(!row.length)throw Error('This connection leads back to an earlier step. Use Repeat search for a loop.');
   row.forEach(n=>{pending.delete(n);done.add(n.id)});levels.push(row)
  }
  return levels
 }
 function saveNow(){
  clearTimeout(timer);
  if(!dirty||!doc)return;
  dirty=false;state.board=copy(doc);save();
  const status=$('#savedBoard');if(status)status.textContent=account.name?'Syncing…':'Saved on device'
 }
 function changed(redraw=true,clear=true){
  if(clear){results={};states={};lastError='';state.resume=null}
  link='';message='';dirty=true;clearTimeout(timer);timer=setTimeout(saveNow,600);
  if(redraw)refresh()
 }
 function snapshot(){
  undo.push(copy(doc));if(undo.length>45)undo.shift();redo=[]
 }
 function restore(from,to){
  if(!from.length)return;
  to.push(doc);doc=from.pop();sel=[];changed()
 }
 function tidy(){
  let x=0;
  if(innerWidth<660){
   for(const row of layers()){
    let left=0;
    for(const n of row){n.y=x;n.x=left;left+=n.w+60}
    x+=Math.max(...row.map(n=>n.h))+50
   }
   return
  }
  for(const row of layers()){
   const height=row.reduce((h,n)=>h+n.h+42,0)-42;
   let y=(boxHeight-height)/2;
   for(const n of row){n.x=x;n.y=Math.round(y);y+=n.h+42}
   x+=Math.max(...row.map(n=>n.w))+62
  }
 }
 function switchDoc(d){
  snapshot();doc=d;sel=[];changed();fit()
 }
 function importDraft(arr,name){switchDoc(linear(arr,name))}
 function ensure(){
  if(doc)return;
  try{doc=state.board?load(state.board,true):demo()}catch{doc=demo();message="Could not read the saved draft. Open a saved version from Library."}
  if(state.resume?.board===JSON.stringify(doc).length&&state.resume.items){
   for(const [id,rid] of Object.entries(state.resume.items)){
    const r=getRun(rid);if(node(id)&&r){results[id]=r;states[id]='Done'}
   }
   if(Object.keys(results).length){runId=state.resume.runId;lastError='A previous run stopped. Resume from the saved steps.'}
  }
 }
 function command(act,label,ico='',val='',cls='secondary'){
  return `<button type="button" class="${cls}" data-plan="${act}" data-key="${esc(val)}">${ico?icon(ico):''}${esc(label)}</button>`
 }
 function mini(act,ico,label,val='',off=false){
  return `<button type="button" data-plan="${act}" data-key="${esc(val)}" class="square" aria-label="${esc(label)}" title="${esc(label)}" ${off?'disabled':''}>${icon(ico)}</button>`
 }
 const toolMark=t=>`<span class="port-icon ${t}">${icon(def(t)[1])}</span>`;
 const status=n=>`<span class="step-state ${states[n.id]||''}">${states[n.id]||'Ready'}</span>`;
 function toolbar(){
  return `<div class="flow-head spread">
  <div class="row"><div class="versionDot">3</div><input id="board-name" aria-label="Workflow name" maxlength="80" value="${esc(doc.name)}"><small id="savedBoard">${dirty?'Saving…':state.board?'Saved':'Draft'}</small></div>
  <div class="row wrap">${command('library','Library','folder')}${command('save','Save version','check')}${controller?command('stop','Stop','close','','primary'):command('run','Run workflow','play','','primary')}</div></div>
  <div class="flow-bar spread"><div class="segments">${[['canvas','Canvas','workflows'],['table','Table','table'],['overview','3D view','layers']].map(([v,label,i])=>command('mode',label,i,v,mode===v?'on':'')).join('')}</div>
  <div class="row edit-actions">${mini('undo','retry','Undo','',!undo.length)}${mini('redo','retry','Redo','',!redo.length)}${mini('arrange','layers','Auto layout')}${mini('copy','copy','Copy selected boxes')}${mini('paste','clip','Paste boxes')}${mini('group','folder','Group or ungroup selected boxes')}${mini('remove','trash','Delete selection')}${mini('expand','external','Toggle full screen')}${mini('options','sliders','More options')}</div></div>`
 }
 function shelf(){
  return `<div class="shelf">${Object.entries(catalog()).map(([t,[name]])=>`<button type="button" draggable="true" data-toolbox="${t}" data-plan="add" data-key="${t}" title="Add ${esc(name)}">${toolMark(t)}${esc(name)}${icon('plus')}</button>`).join('')}</div>`
 }
 // Reserve the two fixed rows, gaps, padding and borders before counting whole preview lines.
 const previewLines=h=>Math.max(1,Math.floor((h-78)/16));
 function box(n){
  return `<div tabindex="0" role="group" aria-label="${esc(n.name)}" class="wfbox ${n.tool==='note'?'memo':''} ${sel.includes(n.id)?'chosen':''} ${n.group?'grouped':''} ${states[n.id]||''}" data-box="${n.id}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
   ${n.tool==='note'?'':`<button class="jack in" data-inlet="${n.id}" title="Connect here" aria-label="Connect to ${esc(n.name)}"></button><button class="jack out" data-outlet="${n.id}" title="Drag or click to start a connection" aria-label="Connect from ${esc(n.name)}"></button>`}
   <div class="row">${toolMark(n.tool)}<b title="${esc(n.name)}">${esc(n.name)}</b>${mini('edit','pencil','Edit '+n.name,n.id)}</div>
   <div class="boxtext" style="--lines:${previewLines(n.h)}">${esc(n.goal||def(n.tool)[3])}</div>
   <div class="spread"><small>${n.group?'Group · ':''}${n.when==='always'?def(n.tool)[0]:'If '+n.when}</small>${n.tool==='note'?'':status(n)}</div>
   <span class="resize" data-resize="true"></span>
  </div>`
 }
 function path(a,u,v,h=0){
  const x=a.x+a.w,y=a.y+a.h/2,mid=(x+u)/2;
  // A forward connection never doubles back, even across a steep drop.
  if(u>x||!h)return `M ${x} ${y} C ${mid} ${y} ${mid} ${v} ${u} ${v}`;
  // For stacked or reversed boxes, cross the gap or go around both boxes.
  const top=Math.min(a.y,v-h/2),bottom=Math.max(a.y+a.h,v+h/2);
  const lane=Math.abs(v-y)>(a.h+h)/2
   ? (y+v+Math.sign(v-y)*(a.h-h)/2)/2
   : (y+v<=top+bottom?top-24:bottom+24);
  return `M ${x} ${y} C ${x+38} ${y} ${x+38} ${lane} ${x} ${lane} H ${u} C ${u-38} ${lane} ${u-38} ${v} ${u} ${v}`
 }
 function edges(target){
  const lines=[];
  for(const b of steps())for(const id of b.deps){
   const a=node(id);if(!a)continue;
   const d=path(a,b.x,b.y+b.h/2,b.h);
   lines.push(`<path d="${d}" class="edge ${states[a.id]==='Done'?'finished':''}"/><path d="${d}" class="hit" data-wire="${id} ${b.id}"><title>Click to disconnect</title></path>`)
  }
  const a=node(link);if(a&&target)lines.push(`<path class="edge drawing" d="${path(a,...target)}"/>`);
  return lines.join('')
 }
 function canvas(){
  return `<div class="board-wrap"><div class="board" tabindex="0" aria-label="Workflow canvas. Drag boxes, or use the Table view for keyboard editing.">
   <div class="world"><svg class="wires" width="1" height="1">${edges()}</svg>${list().map(box).join('')}</div>
   ${list().length?'':'<div class="drophelp">Drag a tool here or choose one from the shelf.</div>'}
   <div class="zoombar">${mini('out','down','Zoom out')}<span id="scale"></span>${mini('in','up','Zoom in')}${command('fit','Fit','','','plain')}</div><canvas class="navigator" width="260" height="138" aria-hidden="true"></canvas>
  </div></div>`
 }
 function table(){
  return `<div class="plan-table"><table><thead><tr><th>Step</th><th>Action</th><th>Input</th><th>From</th><th>Output</th><th>Status</th><th>Change</th></tr></thead><tbody>${list().map((n,i)=>`<tr data-row="${n.id}">
   <td><button class="handle" draggable="true" data-order="${n.id}" aria-label="Drag step ${i+1}">⠿ ${i+1}</button></td>
   <td><div class="row">${toolMark(n.tool)}<input aria-label="Name of step ${i+1}" maxlength="80" data-prop="name" value="${esc(n.name)}"></div></td>
   <td><textarea maxlength="12000" data-prop="goal" aria-label="Input for step ${i+1}">${esc(n.goal)}</textarea></td>
   <td>${command('edit',n.deps.map(id=>node(id)?.name).join(', ')||'Start','',''+n.id,'textBtn')}</td>
   <td>${results[n.id]?command('result','View','file',n.id,'textBtn'):esc(n.tool==='gate'?'Yes / No':n.tool==='note'?'—':n.tool==='chat'?'Answer':'Report')}</td>
   <td>${status(n)}</td><td><div class="row">${mini('up','up','Move up',n.id,i===0)}${mini('down','down','Move down',n.id,i===list().length-1)}${mini('edit','pencil','Edit '+n.name,n.id)}${mini('remove','trash','Remove '+n.name,n.id)}</div></td>
  </tr>`).join('')}</tbody></table><p class="table-help">Drag a number to reorder. A single chain reconnects in order. Branches keep their connections.</p></div>`
 }
 function noticeBar(){
  return `<div class="workflow-feedback ${lastError?'problem':''}" role="status"><span>${esc(lastError||message||(link?'Choose an input circle to complete the connection.':controller?'Running…':'Drag tools onto the canvas. Connect circles, double-click to edit, or hold Shift to select several boxes.'))}</span>
  <div class="row">${lastError&&!controller&&Object.keys(results).length?command('resume','Resume','retry'):''}${Object.keys(results).length?command('outputs','Results','file'):''}</div></div>`
 }
 function view(){
  ensure();return `<section class="planner ${opened?'expanded':''}">${toolbar()}
   <div class="plan-body">${shelf()}${mode==='canvas'?canvas():mode==='table'?table():`<div class="overview">${Desk.art('workflows','Workflow overview')}<div class="overviewList">${layers().map((row,i)=>`<div class="row wrap"><small>Stage ${i+1}</small>${row.map(n=>command('edit',n.name,def(n.tool)[1],n.id)).join('')}</div>`).join('')||'Add a step to preview the workflow.'}</div></div>`}</div>
   ${noticeBar()}
   <div class="spread flow-foot"><div class="row wrap">${command('new','New','plus','','plain')}${command('demo','Use example','layers','','plain')}${command('assistant','Draft with AI','spark','','plain')}</div><small>${steps().length} steps · ${Math.max(0,account.limit-account.used)} AI calls left</small></div>
   <input type="file" id="import-plan" hidden accept=".json"></section>`
 }
 function refresh(){
  if(page!=='workflows'||!$('.planner'))return;Desk.closeMenu();
  const x=$('.plan-table')?.scrollLeft||0,y=$('.shelf')?.scrollTop||0;
  $('.planner').outerHTML=view();
  if($('.plan-table'))$('.plan-table').scrollLeft=x;
  $('.shelf').scrollTop=y;syncView();Desk.enhance(main)
 }
 function bounds(){
  return [Math.min(...list().map(n=>n.x)),Math.min(...list().map(n=>n.y)),Math.max(...list().map(n=>n.x+n.w)),Math.max(...list().map(n=>n.y+n.h))]
 }
 function fit(){
  const b=$('.board');if(!b)return;if(!list().length){zoom=1;pan=[30,50];syncView();return}
  const [x,y,u,v]=bounds();
  zoom=clamp(Math.min((b.clientWidth-66)/(u-x),(b.clientHeight-104)/(v-y)),.26,1.15);
  pan=[(b.clientWidth-zoom*(u+x))/2,(b.clientHeight-zoom*(v+y))/2-10];syncView()
 }
 function syncView(){
  const world=$('.world'),b=$('.board');if(!world)return;
  world.style.transform=`translate(${pan[0]}px,${pan[1]}px) scale(${zoom})`;
  b.style.backgroundPosition=pan[0]+'px '+pan[1]+'px';b.style.backgroundSize=20*zoom+'px '+20*zoom+'px';
  $('#scale').textContent=Math.round(zoom*100)+'%';
  const canvas=$('.navigator'),ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,260,138);
  if(!list().length)return;
  const [x,y,u,v]=bounds(),left=Math.min(x,-pan[0]/zoom),top=Math.min(y,-pan[1]/zoom);
  const scale=Math.min(240/(Math.max(u,(b.clientWidth-pan[0])/zoom)-left),118/(Math.max(v,(b.clientHeight-pan[1])/zoom)-top));
  for(const n of list()){
   ctx.fillStyle=sel.includes(n.id)?'#fa402f':'#929398';ctx.fillRect(10+(n.x-left)*scale,10+(n.y-top)*scale,n.w*scale,n.h*scale)
  }
  ctx.strokeStyle='#f13a29';ctx.lineWidth=2;
  ctx.strokeRect(10+(-pan[0]/zoom-left)*scale,10+(-pan[1]/zoom-top)*scale,b.clientWidth*scale/zoom,b.clientHeight*scale/zoom)
 }
 function zoomAt(f,x,y){
  const b=$('.board');if(!b)return;
  x??=b.clientWidth/2;y??=b.clientHeight/2;
  const z=clamp(zoom*f,.24,2);
  pan=[x-(x-pan[0])*z/zoom,y-(y-pan[1])*z/zoom];zoom=z;syncView()
 }
 function locationOf(e){
  const r=$('.board').getBoundingClientRect();
  return [e.clientX-r.left,e.clientY-r.top].map((v,i)=>(v-pan[i])/zoom)
 }
 function add(t,coords){
  if(!Object.hasOwn(catalog(),t)||list().length>=limit)throw Error('Use up to 24 boxes in one workflow.');
  const last=node(sel[0])||steps().at(-1);
  const [x,y]=coords||(innerWidth<660?[last?.x||0,last?last.y+last.h+50:0]:[last?last.x+last.w+62:0,last?.y||0]);
  const n=newNode(t,'',Math.round(x/10)*10,Math.round(y/10)*10);
  if(!coords&&last&&last.tool!=='note'&&t!=='note')n.deps=[last.id];
  snapshot();list().push(n);sel=[n.id];changed();if(!coords){fit();edit(n)}
 }
 function connect(a,b,remove=false){
  link='';
  if(!a||!b||a===b||a.tool==='note'||b.tool==='note')return refresh();
  const prev=b.deps;
  b.deps=remove?prev.filter(x=>x!==a.id):[...new Set([...prev,a.id])];
  try{layers()}catch(err){b.deps=prev;refresh();return problem(err)}
  const next=b.deps;b.deps=prev;snapshot();b.deps=next;changed()
 }
 function reorder(id,to){
  const i=list().indexOf(node(id));if(i<0||to<0||to>=list().length||i===to)return;
  const old=steps(),linear=old.every((n,j)=>j?n.deps.length===1&&n.deps[0]===old[j-1].id:!n.deps.length);
  snapshot();list().splice(to,0,list().splice(i,1)[0]);
  if(linear){steps().forEach((n,j,a)=>n.deps=j?[a[j-1].id]:[]);tidy()}
  changed()
 }

 function edit(n){
  if(!n||controller)return;
  const ai=n.tool==='chat',note=n.tool==='note';
  show('Edit '+def(n.tool)[0],`<div class="fields stack" id="inspector" data-node="${n.id}">
   <label>Box name<input maxlength="80" id="editName" value="${esc(n.name)}"></label>
   <label>${esc(def(n.tool)[3])}<textarea id="editGoal" maxlength="12000">${esc(n.goal)}</textarea></label>
   ${n.tool==='loop'?`<label>Search each line with<select id="loopTool">${options(['jobs','research','github','weather'].map(t=>[t,def(t)[0]]),n.source)}</select></label>`:''}
   ${ai?`<label>Model<select data-model id="nodeModel">${Desk.models(n.provider)}</select></label>`:''}
   ${!note?`<fieldset class="inputs"><legend>Take results from</legend>${steps().filter(x=>x!==n).map(x=>`<label><input type="checkbox" value="${x.id}" ${n.deps.includes(x.id)?'checked':''}>${esc(x.name)}</label>`).join('')||'Add another step to connect it.'}</fieldset>
   <details ${n.when!=='always'?'open':''}><summary>Branch and run settings</summary>
   <label>After a condition<select id="when">${options([['always','Always'],['yes','If the condition matches'],['no','If it does not match']],n.when)}</select></label>
   <div class="dual"><label>Timeout in seconds<input type="number" id="timeout" min="5" max="90" value="${n.timeout}"></label>
   <label>Retries<select id="retries">${options((ai?['0']:['0','1','2']).map(x=>[x,x]),String(n.retries))}</select></label></div>
   ${ai?'<small>AI attempts use the daily pool. Retry them manually.</small>':''}</details>`:''}
   <div class="row wrap">${command('apply','Apply changes','check','','primary')}${note?'':command('test','Test step','play')}${mini('remove','trash','Delete box',n.id)}</div></div>`)
 }
 function apply(){
  const n=node($('#inspector').dataset.node);
  const deps=Array.from(document.querySelectorAll('#inspector input:checked'),e=>e.value);
  const when=$('#when')?.value||'always';
  if(when!=='always'&&!deps.some(id=>node(id).tool==='gate'))throw Error('Select a Condition box as an input first.');
  layers(steps().map(x=>x===n?{...n,deps}:x));
  const prev=copy(n);
  Object.assign(n,{name:$('#editName').value.trim()||def(n.tool)[0],goal:$('#editGoal').value.trim(),deps,when,provider:$('#nodeModel')?.value||'Auto',
   timeout:clamp(Math.round(+$('#timeout')?.value||45),5,90),retries:+$('#retries')?.value||0,source:$('#loopTool')?.value||'jobs'});
  if(JSON.stringify(n)!==JSON.stringify(prev)){
   const next=copy(n);Object.assign(n,prev);snapshot();Object.assign(n,next);changed()
  }
  modal.close();return n
 }
 function library(){
  show('Workflow library',`<div class="stack">${command('demo','Sample job tracker','layers')}${command('research','Research digest','globe')}
   <h3>Saved versions</h3><div class="list">${state.templates.map((x,i)=>`<div class="item">${icon('workflows')}<span><b>${esc(x.name)}</b><small>${x.date?when(x.date):'Earlier version'} · ${x.nodes?.length??x.chain?.length} boxes</small></span>${command('load','Open','',i)}${square('forget','trash','Remove version',i)}</div>`).join('')||'<p>Use Save version to keep a snapshot.</p>'}</div></div>`)
 }
 function setStatus(){
  if(page!=='workflows')return;
  document.querySelectorAll('[data-box],[data-row]').forEach(el=>{
   const n=node(el.dataset.box||el.dataset.row);
   el.querySelector('.step-state')?.replaceWith(fragment(status(n)));
   el.classList.toggle('Running',states[n.id]==='Running')
  });
  if($('.wires'))$('.wires').innerHTML=edges();
  if($('.workflow-feedback'))$('.workflow-feedback').outerHTML=noticeBar()
 }
 function fragment(html){const t=document.createElement('template');t.innerHTML=html;return t.content}
 function check(nodes){
  if(!nodes.length)throw Error('Add a tool to run your workflow.');
  for(const n of nodes){
   if(!n.goal.trim()&&!['report','review'].includes(n.tool)&&!(n.tool==='clean'&&n.deps.length))throw Error('Enter an input for '+n.name+'.');
   if(n.when!=='always'&&!n.deps.some(x=>node(x).tool==='gate'))throw Error('Connect '+n.name+' to a Condition or choose Always.');
   if(n.tool==='loop'&&n.goal.trim().split(/\n+/).length>4)throw Error('Use at most four lines per Repeat search.');
   if(n.tool==='gate'&&!n.deps.length)throw Error('Connect a step to the condition first.')
  }
 }
 function requestRun(test='',resume=false){
  saveNow();focusOnly=test;
  const selected=test?[node(test)]:steps().filter(n=>!resume||!results[n.id]);
  check(selected);layers();
  const ai=selected.filter(n=>n.tool==='chat');
  if(ai.length&&!account.providers.length)throw Error('AI is unavailable. Choose a data tool instead.');
  if(ai.length&&account.used>=account.limit)return usage();
  const sources=selected.filter(n=>['github','jobs','weather','research','loop'].includes(n.tool));
  if(!ai.length&&!sources.length)return run(resume);
  show('Review this run',`<div class="stack"><p>${selected.length} steps selected.</p>
    ${sources.map(n=>`<div class="notice">${def(n.tool==='loop'?n.source:n.tool)[0]} will search for “${esc(n.goal.slice(0,290))}”.</div>`).join('')}
    ${ai.length?`<p>Send each AI instruction, connected results and saved preferences to ${esc([...new Set(ai.flatMap(n=>n.provider==='Auto'?account.providers.slice(0,2):[n.provider]))].join(' or '))}. Each attempt counts toward the shared daily limit. ${account.limit-account.used} calls left.</p>`:''}
    <div class="row">${command('approved','Approve and run','play',resume?'resume':'','primary')}${button('close','Cancel')}</div></div>`)
 }
 function approve(n,inputs){
  show(n.goal||'Review the result',`<div class="stack"><div class="approval">${inputs.map(x=>`<div class="answer">${esc(x.text)}</div>${x.rows.slice(0,12).map(r=>`<p>${esc(Object.values(r).join(' · '))}</p>`).join('')}`).join('')}</div>
    <p>Continue to the next step?</p><div class="row">${command('yes','Continue','check','','primary')}${button('close','Stop')}</div></div>`);
  return new Promise((resolve,reject)=>{
   gateResolve=resolve;
   const stop=()=>{if(modal.open)return;modal.removeEventListener('close',stop);if(gateResolve===resolve)gateResolve=null;reject(Error('Review stopped. Resume when ready.'))};modal.addEventListener('close',stop)
  })
 }
 async function perform(n,inputs,signal){
  const rows=inputs.flatMap(v=>v.rows).slice(0,1500),text=inputs.map(v=>v.text).join('\n').slice(-35000);
  const local=(summary,values=rows)=>({text:summary,rows:values,tool:n.tool,steps:[{label:n.name,ms:0}]});
  if(n.tool==='review'){await approve(n,inputs);return local('Approved. '+text)}
  if(n.tool==='gate'){
   const pass=(text+JSON.stringify(rows)).toLowerCase().includes(n.goal.toLowerCase());
   return {...local(pass?'The condition matched.':'No match found.'),pass}
  }
  if(n.tool==='report')return local((n.goal||n.name)+'\n'+(text||'No connected results.'));
  async function get(tool,q){
   if(tool==='weather'){
    const r=await api('builder/test',{source:tool,query:q},signal);return local(r.answer,[])
   }
   const form=new FormData();form.set('tool',tool);form.set('goal',q||n.name);
   if(tool==='chat'){
    form.set('context',state.memory+'\n'+(text+'\n'+JSON.stringify(rows)).slice(-14000));
    form.set('provider',n.provider);form.set('approval','yes')
   }
   if(tool==='clean'&&rows.length){
    form.set('file',new File([JSON.stringify(rows)],'input.json',{type:'application/json'}));
    if(n.goal.trim())form.set('field',n.goal.trim())
   }
   return api('run',form,signal)
  }
  if(n.tool==='loop'){
   const out=[];
   for(const q of n.goal.trim().split(/\n+/))out.push(await get(n.source,q.trim()));
   return local(out.map(x=>x.text).join('\n'),out.flatMap(x=>x.rows))
  }
  return get(n.tool,n.goal)
 }
 async function one(n){
  const inputs=n.deps.map(id=>results[id]).filter(Boolean);
  if(!focusOnly&&((n.deps.length&&!inputs.length)||(n.when!=='always'&&!inputs.some(x=>x.pass===(n.when==='yes'))))){
   states[n.id]='Skipped';setStatus();return
  }
  states[n.id]='Running';message='Running '+n.name+'…';setStatus();
  for(let attempt=0;;attempt++){
   const start=performance.now();
   try{
    const signal=n.tool==='review'?controller.signal:AbortSignal.any([controller.signal,AbortSignal.timeout(n.timeout*1000)]);
    const output=await perform(n,inputs,signal);
    signal.throwIfAborted();
    const result={...output,tool:n.tool,id:uid(),goal:n.goal||n.name,at:new Date().toISOString(),thread:runId,workflow:doc.name,box:n.id,ms:Math.round(performance.now()-start)};
    results[n.id]=result;states[n.id]='Done';
    state.resume={board:JSON.stringify(doc).length,runId,items:Object.fromEntries(Object.entries(results).map(([id,r])=>[id,r.id]))};
    remember(result);setStatus();return
   }catch(e){
    if(controller.signal.aborted){states[n.id]='Stopped';throw Error('Run stopped.')}
    if(attempt>=n.retries||['review','chat','clean'].includes(n.tool)){states[n.id]='Failed';throw Error(n.name+' — '+(e.name==='TimeoutError'?'Time ran out. Increase the timeout and retry.':e.message))}
    await new Promise(done=>setTimeout(done,500*(attempt+1)))
   }
  }
 }
 async function run(resume){
  if(controller)return;
  state.board=copy(doc);modal.close();controller=new AbortController();lastError='';message='Starting…';
  if(!resume&&!focusOnly){results={};states={};state.resume=null}
  if(!resume)runId=uid();refresh();
  try{
   for(const layer of focusOnly?[[node(focusOnly)]]:layers()){
    const todo=layer.filter(n=>!resume||!results[n.id]);
    const batch=async nodes=>{
     const tasks=await Promise.allSettled(nodes.map(one));const fail=tasks.find(r=>r.status==='rejected');if(fail)throw fail.reason
    };
    const parallel=todo.filter(n=>n.tool!=='review');
    for(let i=0;i<parallel.length;i+=3)await batch(parallel.slice(i,i+3));
    for(const review of todo.filter(n=>n.tool==='review'))await one(review)
   }
   message=focusOnly?'Test complete. Open Results to review.':'Workflow complete. Open Results to review or export.';
   state.resume=null;save()
  }catch(e){lastError=e.message;message=''}
  finally{
   controller=null;busy=null;refresh();if(!lastError&&Object.keys(results).length)outputs();
   api('session').then(x=>{if(account.name===x.name){account=x;rail()}}).catch(()=>{})
  }
 }
 function outputs(){
  show('Workflow results',`<div class="list">${steps().filter(n=>results[n.id]).map(n=>`<div class="item">${toolMark(n.tool)}<span><b>${esc(n.name)}</b><small>${esc(results[n.id].text.slice(0,160))}</small></span>${command('result','View','',n.id)}</div>`).join('')}</div>`)
 }
 function act(key,v){
  if(controller&&!['stop','yes'].includes(key))return;
  switch(key){
   case 'mode':mode=v;refresh();if(mode==='canvas')fit();return;
   case 'add':return add(v);
   case 'apply':return apply();
   case 'edit':return edit(node(v));
   case 'test':return requestRun(apply().id);
   case 'run':return requestRun();
   case 'resume':return requestRun('',true);
   case 'approved':return run(v==='resume');
   case 'yes':gateResolve?.();modal.close();return;
   case 'stop':controller?.abort();modal.close();return;
   case 'outputs':return outputs();
   case 'result':return show(node(v).name,result(results[v]));
   case 'undo':return restore(undo,redo);
   case 'redo':return restore(redo,undo);
   case 'fit':return fit();
   case 'in':case 'out':return zoomAt(key==='in'?1.2:1/1.2);
   case 'expand':opened=!opened;refresh();return fit();
   case 'arrange':snapshot();tidy();changed(true,false);return fit();
   case 'copy':clipboard=copy(list().filter(n=>sel.includes(n.id)));return toast(clipboard.length?'Copied selection':'Select boxes first.');
   case 'paste':{
    if(!clipboard.length||list().length+clipboard.length>limit)throw Error('Copy a selection first. Maximum 24 boxes.');
    snapshot();const map=new Map(clipboard.map(n=>[n.id,uid()]));
    list().push(...clipboard.map(n=>({...n,id:map.get(n.id),group:'',deps:n.deps.filter(d=>map.has(d)).map(d=>map.get(d)),x:n.x+30,y:n.y+160})));
    sel=[...map.values()];changed();return fit()
   }
   case 'group':{
    if(sel.length<2)throw Error('Shift-click two or more boxes to group.');
    snapshot();const id=node(sel[0]).group?'':uid();sel.forEach(k=>node(k).group=id);return changed(true,false)
   }
   case 'remove':{
    if(v)sel=[v];if(!sel.length)return toast('Select a box first.');
    modal.close();snapshot();doc.nodes=list().filter(n=>!sel.includes(n.id));list().forEach(n=>n.deps=n.deps.filter(x=>!sel.includes(x)));
    sel=[];return changed()
   }
   case 'up':case 'down':return reorder(v,list().indexOf(node(v))+(key==='up'?-1:1));
   case 'demo':modal.close();return switchDoc(demo());
   case 'research':modal.close();return switchDoc(linear([{tool:'research',goal:presets.research},{tool:'chat',goal:'Summarize the paper titles and include the source links.'}],'Research digest'));
   case 'new':modal.close();return switchDoc(emptyDoc());
   case 'save':
    state.templates.unshift({...copy(doc),date:new Date().toISOString()});dirty=true;saveNow();return toast('Saved version in Library');
   case 'library':return library();
   case 'load':{
    const entry=state.templates[+v];modal.close();return switchDoc(entry.nodes?load(entry):linear(entry.chain,entry.name))
   }
   case 'assistant':return show('Draft a workflow',`<div class="fields stack"><label>What should happen?<textarea id="brief" maxlength="2500" placeholder="Search for design jobs and make an interview checklist.">${esc(brief)}</textarea></label>${button('draft','Review request','spark','primary')}</div>`);
   case 'options':return show('Workflow options',`<div class="stack">${command('import','Import workflow','file')}${command('export','Export workflow','download')}${command('schedule','Schedule a public search','calendar')}${button('nav','Open guide','help','secondary','quickstart')}<p>Use Shift to select several boxes. Delete removes a selection. Ctrl or ⌘ with C, V, Z and Shift+Z copies, pastes, undoes and redoes. Drag the background to pan.</p></div>`);
   case 'export':modal.close();return download(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),'sandtable-workflow.json');
   case 'import':modal.close();return $('#import-plan').click();
   case 'schedule':{
    const candidates=steps().filter(n=>['jobs','github','research'].includes(n.tool));
    if(!candidates.length)throw Error('Include a job search, research or GitHub check to schedule it.');
    const n=candidates[0];go('schedules');if($('#query')){$('#query').value=n.goal;$('#scheduleTool').value=n.tool;$('#scheduleTool').dispatchEvent(new Event('change',{bubbles:true}));toast('Review the first public search before enabling it.')}return
   }
  }
 }

 function safe(fn){try{Promise.resolve(fn()).catch(problem)}catch(e){problem(e)}}
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-plan]');if(!btn)return;
  e.preventDefault();safe(()=>act(btn.dataset.plan,btn.dataset.key))
 });
 document.addEventListener('keydown',e=>{
  if(page!=='workflows'||modal.open||controller||e.target.closest('input,textarea,select,[role=listbox]'))return;
  const cmd=e.ctrlKey||e.metaKey;
  const key=cmd?({z:e.shiftKey?'redo':'undo',y:'redo',c:'copy',v:'paste',s:'save'})[e.key.toLowerCase()]:({Delete:'remove',Escape:opened?'expand':null})[e.key];
  if(key){e.preventDefault();safe(()=>act(key))}
  if(e.key==='Escape'){link='';message='';refresh()}
  if(e.key==='Enter'&&e.target.dataset.box)edit(node(e.target.dataset.box));
  if(e.key==='Enter'||e.key===' '){
   const {inlet,outlet}=e.target.dataset;
   if(outlet){e.preventDefault();link=outlet;message='Choose an input circle.';setStatus()}
   if(inlet){e.preventDefault();if(link)connect(node(link),node(inlet));else edit(node(inlet))}
  }
 });
 document.addEventListener('change',async e=>{
  if(e.target.id!=='import-plan')return;
  const file=e.target.files[0];if(!file)return;
  try{
   if(file.size>320000)throw Error('Choose a workflow under 320 KB.');
   const d=load(JSON.parse(await file.text()));switchDoc(d)
  }catch(err){problem(err instanceof SyntaxError?Error('Choose a valid workflow file.'):err)}
 });
 document.addEventListener('focusin',e=>{
  if(e.target.matches('#board-name,[data-prop]')&&!controller)snapshot()
 });
 document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='board-name'){doc.name=t.value;changed(false,false)}
  if(t.dataset.prop){node(t.closest('tr').dataset.row)[t.dataset.prop]=t.value;changed(false);setStatus()}
 });
 document.addEventListener('dragstart',e=>{
  const t=e.target.closest('[data-toolbox],[data-order]');if(!t||controller)return;
  e.dataTransfer.setData('application/x-sandtable',t.dataset.toolbox||t.dataset.order);e.dataTransfer.effectAllowed=t.dataset.order?'move':'copy'
 });
 document.addEventListener('drop',e=>{
  if(page!=='workflows'||controller)return;
  const id=e.dataTransfer.getData('application/x-sandtable');if(!id)return;
  const row=e.target.closest('[data-row]');
  if(node(id)&&row)return reorder(id,list().indexOf(node(row.dataset.row)));
  if(e.target.closest('.board')&&Object.hasOwn(catalog(),id)){
   const [x,y]=locationOf(e);safe(()=>add(id,[x-93,y-58]))
  }else if(row&&Object.hasOwn(catalog(),id))safe(()=>add(id))
 });
 document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('.board');if(!b||controller||!e.isPrimary||e.button!==0||e.target.closest('.zoombar,[data-plan]'))return;
  const box=e.target.closest('[data-box]'),id=box?.dataset.box,n=node(id);
  if(e.target.dataset.wire){const [a,z]=e.target.dataset.wire.split(' ');return connect(node(a),node(z),true)}
  if(link&&n&&id!==link)return connect(node(link),n);
  let type='pan';
  if(e.target.dataset.outlet){link=id;type='wire';message='Choose an input circle.';setStatus()}
  else if(n){
   type=e.target.dataset.resize?'resize':'move';
   if(e.shiftKey)sel=sel.includes(id)?sel.filter(x=>x!==id):[...sel,id];
   else if(!sel.includes(id))sel=n.group?list().filter(x=>x.group===n.group).map(x=>x.id):[id];
   if(e.target.dataset.inlet)return edit(n)
  }else{sel=[];link='';message='';setStatus()}
  document.querySelectorAll('[data-box]').forEach(x=>x.classList.toggle('chosen',sel.includes(x.dataset.box)));
  pointer={type,id,at:[e.clientX,e.clientY],origin:[...pan],before:copy(doc),moved:false,pid:e.pointerId};
  if(type!=='move'||e.pointerType==='touch')b.setPointerCapture(e.pointerId)
 });
 document.addEventListener('pointermove',e=>{
  if(!pointer||pointer.pid!==e.pointerId||!$('.board'))return;
  const {type,at,origin,before,id}=pointer,dx=e.clientX-at[0],dy=e.clientY-at[1];
  if(Math.hypot(dx,dy)<4&&!pointer.moved)return;
  if(!pointer.moved)$('.board').setPointerCapture(e.pointerId);
  pointer.moved=true;
  if(type==='pan')pan=[origin[0]+dx,origin[1]+dy];
  else if(type==='wire')$('.wires').innerHTML=edges(locationOf(e));
  else{
   for(const x of before.nodes){
    if(type==='resize'?x.id!==id:!sel.includes(x.id))continue;
    const n=node(x.id),box=document.querySelector('[data-box="'+n.id+'"]');
    if(type==='resize'){
     n.w=clamp(Math.round(x.w+dx/zoom),162,390);n.h=clamp(Math.round(x.h+dy/zoom),104,290);
     box.querySelector('.boxtext').style.setProperty('--lines',previewLines(n.h))
    }
    else{n.x=Math.round((x.x+dx/zoom)/10)*10;n.y=Math.round((x.y+dy/zoom)/10)*10}
    Object.assign(box.style,{left:n.x+'px',top:n.y+'px',width:n.w+'px',height:n.h+'px'})
   }
   $('.wires').innerHTML=edges()
  }
  syncView()
 });
 function release(e){
  if(!pointer||pointer.pid!==e.pointerId)return;
  const {type,moved,before,id}=pointer;pointer=null;
  if(!moved)return;
  if(type==='wire')return connect(node(id),node(document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-box]')?.dataset.box));
  if(type!=='pan'){undo.push(before);redo=[];changed(true,false)}
 }
 document.addEventListener('pointerup',release);document.addEventListener('pointercancel',release);
 document.addEventListener('dblclick',e=>{const b=e.target.closest('[data-box]');if(b&&!controller)edit(node(b.dataset.box))});
 document.addEventListener('wheel',e=>{
  const board=e.target.closest('.board');if(!board||!(e.ctrlKey||e.metaKey))return;
  e.preventDefault();const r=board.getBoundingClientRect();zoomAt(e.deltaY<0?1.12:.9,e.clientX-r.left,e.clientY-r.top)
 },{passive:false});
 window.addEventListener('pagehide',saveNow);
 window.addEventListener('resize',()=>{if(page==='workflows'&&mode==='canvas')fit()});
 return {view,fit,graph:steps,saveNow,importDraft,active:()=>!!controller,extra,ensure};
})();
