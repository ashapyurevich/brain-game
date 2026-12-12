const { chromium } = require('playwright');
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const out=mkdtempSync(join(tmpdir(),'brain-mobile-'))+'/';
console.log('Screenshots',out);
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:true,timeout:20000,args:process.platform==='darwin'?['--single-process','--in-process-gpu','--disable-gpu']:[]})
try{
const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true})
page.on('pageerror',err=>{console.error(err);process.exitCode=1})
await page.goto(pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href)
await page.waitForTimeout(500)
console.log(await page.title())
await page.waitForTimeout(380);await page.screenshot({path:out+'home.png'})
await page.emulateMedia({reducedMotion:'reduce'})
for(const [width,height] of [[360,740],[320,568],[412,892]]){
await page.setViewportSize({width,height})
const bad=await page.evaluate(()=>{
 const issues=[];
 function check(id) {
  const b=document.documentElement;
  if(b.getBoundingClientRect().width>innerWidth+1||main.getBoundingClientRect().right>innerWidth+1||b.scrollWidth>innerWidth+1||b.scrollHeight>innerHeight+1) issues.push([id,b.scrollWidth,b.scrollHeight])
 }
 for(const game of GAMES){
  startFlow('single',[game.id],'medium'); check('intro '+game.id);
  beginRun();clearTimers(run.uiTimers);overlay('');
  for(const stage of [0,10,19]){
    run.L=stage;nextQuestion();check(game.id+stage)
  }
  quitFlow()
 }
 return issues
})
console.log(width,bad);if(bad.length)throw Error('overflow')
if(width===360){
 for(const id of ['path','blocks','fold','queue','switch','pair','flock','change']){
 await page.evaluate(id=>{startFlow('single',[id],'medium')},id)
 if(id==='path')await page.screenshot({path:out+'intro.png'})
 await page.evaluate(()=>{beginRun();clearTimers(run.uiTimers);overlay('');run.L=19;nextQuestion()})
 await page.screenshot({path:out+id+'.png'})
 await page.evaluate(()=>quitFlow())
 }
}
}
const assert=require('node:assert/strict')
const click=selector=>page.locator(selector).first().tap({timeout:3000})
await page.emulateMedia({reducedMotion:'no-preference'})
await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>show('today'))
await click('[data-action="colors"]')
await page.waitForTimeout(380);await page.screenshot({path:out+'album.png'})
await click('[data-action="back-tab"]')
await click('[data-tab=games]')
await click('[data-filter=new]')
assert.equal(await page.locator('.gcard').count(),7)
await page.waitForTimeout(380);await page.screenshot({path:out+'games.png'})
await click('[data-game=change]')
await page.waitForTimeout(300)
console.log('audio',await page.evaluate(()=>[audio?.state,bank.pluck?.length,bank.chirp?.length,Object.keys(bank).length]))
await click('.speech')
await click('[data-action=begin]')
await page.waitForSelector('#stage .ans',{timeout:5000})
const wrong=await page.evaluate(()=>run.q.opts.find(x=>x!==run.q.answer))
const original=await page.evaluate(()=>run.q)
await click('[data-a="'+wrong+'"]')
await page.evaluate(()=>finishRun())
await page.waitForTimeout(380);await page.screenshot({path:out+'score.png'})
const saved=await page.evaluate(()=>localStorage.getItem(storageKey))
await click('[data-action=practice]')
assert.deepEqual(await page.evaluate(()=>practice.q),original)
await click('[data-a="'+wrong+'"]')
await click('[data-action=practice-again]')
await click('[data-a="'+original.answer+'"]')
await click('[data-action=practice-next]')
assert.equal(await page.evaluate(()=>localStorage.getItem(storageKey)),saved)
console.log('practice OK')
await click('[data-action=home]')
await click('[data-action=daily]')
await page.waitForTimeout(1700)
await page.waitForTimeout(380);await page.screenshot({path:out+'daily.png'})
await click('[data-action=begin]')
await page.waitForSelector('#stage button',{timeout:5000})
await click('[data-action=pause]')
await click('[data-action=resume]')
await page.evaluate(()=>{award(true);finishRun()})
await page.reload()
await page.waitForTimeout(400)
await page.waitForTimeout(380);await page.screenshot({path:out+'saved.png'})
await click('[data-action=daily]')
assert.equal(await page.evaluate(()=>flow.i),1)
console.log('resume ok')
await click('[data-action=quit]');await click('[data-tab=progress]');await click('[data-history]');await page.waitForTimeout(400);await page.waitForTimeout(380);await page.screenshot({path:out+'progress.png'})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>show('today'))
await click('.passport')
for(let j=0;j<5;j++){
 await click('[data-island="'+j+'"]')
 await page.screenshot({path:out+'isle'+j+'.png'})
}
await click('[data-island="3"]')
await click('[data-visit="arith"]')
await page.screenshot({path:out+'landing.png'})
await click('[data-action="sail"]')
for(let j=0;j<5;j++){
 const a=await page.evaluate(()=>trip.q.answer)
 await click('[data-a="'+a+'"]')
 if(j===1){
  await page.reload()
  await click('.passport')
  await click('[data-visit="arith"]')
  await click('[data-action="sail"]')
  assert.equal(await page.evaluate(()=>trip.answers.length),2)
  continue
 }
 await click('[data-action="onward"]')
}
await page.screenshot({path:out+'dock.png'})
assert.equal(await page.evaluate(()=>state.voyage.best.arith),5)
await click('[data-visit=compare]')
await click('[data-action=chart]')
await click('[data-action=island-album]')
await click('[data-action=back-tab]')
assert.equal(await page.evaluate(()=>view),'islands')
await page.emulateMedia({reducedMotion:'no-preference'})
await click('.talk-island')
await page.waitForTimeout(1700)
assert.equal(await page.locator('#island-chat').innerText(),await page.evaluate(()=>islands[state.voyage.island].line))
await page.screenshot({path:out+'chat.png'})
await click('[data-action=map-back]')
await click('#settings')
await page.waitForTimeout(400)
await page.locator('#effects-level').fill('40')
await page.locator('#speech-level').fill('25')
await page.waitForTimeout(240)
await page.screenshot({path:out+'settings.png'})
assert.equal(await page.evaluate(()=>Object.keys(bank).length),9)
await click('#sound')
assert(await page.locator('#effects-level').isDisabled())
assert(await page.locator('#speech-level').isDisabled())
await click('#sound')
await click('#voice')
assert(await page.locator('#speech-level').isDisabled())
assert(await page.locator('#effects-level').isEnabled())
await click('#sheet-close')
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.effectsVolume,state.speechVolume,state.voice]),[40,25,false])
console.log('sound settings and island dialogue passed')
await page.emulateMedia({reducedMotion:'reduce'})

console.log('islands OK')
for(const [width,height] of [[320,568],[360,740],[412,892]]){
await page.setViewportSize({width,height})
const bad=await page.evaluate(()=>{
 const issues=[]
 function check(label){
  const doc=document.documentElement;
  if(doc.scrollWidth>innerWidth+1||doc.scrollHeight>innerHeight+1)issues.push([label,doc.scrollWidth,doc.scrollHeight])
 }
 for(const i of islands){
  for(const id of i.ids){
   state.voyage.best[id]=5
   visit(id)
   check('landing '+id)
   for(let j=0;j<5;j++){
    trip.answers=Array(j).fill(true)
    show('task')
    const q=trip.q
    if(id==='switch')q.phase='find'
    if(id==='flash')q.show=false
    if(id==='missing')q.hidden=true
    if(id==='pair')tripPick(String(q.pair[0]))
    tripPick(String(q.answer??q.pair?.[1]??q.odd??q.changed??0))
    check(id+j)
   }
   leaveTrip()
  }
 }
 return issues
})
console.log('island layouts',width,bad);assert.deepEqual(bad,[])
}

}finally{await browser.close()}
})().catch(err=>{console.log(err.stack.slice(-1000));process.exitCode=1})
