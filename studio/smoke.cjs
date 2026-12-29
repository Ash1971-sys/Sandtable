// Run against a local test instance. No third-party data or AI calls.
const {chromium}=require("playwright")
const assert=require("node:assert/strict")
;(async()=>{
 const browser=await chromium.launch()
 try{
  const errors=[]
  const p=await browser.newPage({viewport:{width:1360,height:840}})
  p.setDefaultTimeout(6500)
  p.on("pageerror",e=>errors.push(e.message))
  const L=s=>p.locator(s),click=s=>L(s).first().click(),plan=k=>click('[data-plan="'+k+'"]')
  const go=async path=>{await p.goto('http://localhost:'+(process.env.PORT||8000)+'/'+path);await L('#nav a').first().waitFor({state:'attached'})}
  const escape=()=>p.keyboard.press('Escape')
  await go('workflows')
  await plan("run")
  await L('[data-plan=yes]').waitFor()
  await escape()
  await L('[data-plan=resume]').waitFor()
  await p.reload()
  await plan('resume')
  await plan('yes')
  await plan('result')
  assert.equal(await L('dialog tbody tr').count(),3)
  const file=p.waitForEvent('download')
  await click('dialog [data-do=export]')
  assert.match((await file).suggestedFilename(),/\.xlsx$/)
  await escape()
  await L('[data-toolbox=note]').dragTo(L('.board'),{targetPosition:{x:230,y:90}})
  assert.equal(await L('.wfbox').count(),4)
  await plan('undo')
  assert.equal(await L('.wfbox').count(),3)
  await click('[data-key=table]')
  await L('[data-prop=name]').first().fill('Deduplicate')
  await L('[data-order]').nth(2).dragTo(L('[data-row]').nth(1))
  assert.deepEqual(await L('[data-prop=name]').evaluateAll(ns=>ns.map(n=>n.value)),['Deduplicate','Report','Approval'])
  await click('[data-key=overview]')
  await L('.overview canvas').waitFor()
  await click('[data-key=canvas]')
  await plan('save')
  await p.reload()
  await L('.wfbox').first().waitFor()
  assert.match(await L('.wfbox').first().innerText(),/Deduplicate/)
  await L('.wfbox').first().dblclick()
  await L('#editName').fill('Cleaner')
  await plan('apply')
  assert.match(await L('.wfbox').first().innerText(),/Cleaner/)
  const nodes=[
    ['a','clean','id,name\n1,first\n1,first',[]],
    ['b','gate','first',['a']],
    ['c','report','Matched',['b'],'yes'],
    ['d','report','No match',['b'],'no'],
    ['e','report','Parallel',['a']],
    ['f','report','Joined',['c','d','e']]
  ].map(([id,tool,goal,deps,when],i)=>({id,tool,name:id,goal,deps,when,x:i*240,y:0}))
  await L('#import-plan').setInputFiles({name:'branch.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({name:'Branch test',nodes}))})
  await L('.wfbox').nth(5).waitFor()
  await plan('run')
  await L('[data-plan=result]').first().waitFor()
  assert.equal(await L('[data-plan=result]').count(),5)
  assert.match(await L('dialog').innerText(),/Joined/)
  await escape()
  await go('quickstart')
  await click('[data-do=learned]')
  await p.reload()
  await L('progress[value="1"]').waitFor()
  await go('chat')
  await click('.modelPick')
  await p.keyboard.press('ArrowDown')
  await escape()
  assert.equal(await L('.popMenu').count(),0)
  await go('mcp-builder')
  await L('#description').fill('Weather in Jaipur')
  await click('[data-do=preview]')
  await L('#review').waitFor()
  assert.match(await L('#review').innerText(),/Jaipur/)
  for(const width of [1360,390,320]){
   await p.setViewportSize({width,height:844})
   for(const path of ['','chat','workflows','agents','schedules','mcp-builder','activity','settings','files','about','quickstart','docs','integrations']){
    await go(path)
    assert(await L('main').evaluate(m=>m.innerText.length>35&&document.documentElement.scrollWidth<=innerWidth),path+' '+width)
   }
  }
  assert.deepEqual(errors,[])
  console.log('Studio smoke checks passed')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
