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
 for(const id of ['path','code','typo','beads','cargo','helm']){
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
assert.equal(await page.locator('.gcard').count(),5)
await page.waitForTimeout(380);await page.screenshot({path:out+'games.png'})
await click('[data-filter=all]')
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
const withoutReview=()=>page.evaluate(()=>{const data=JSON.parse(localStorage.getItem(storageKey));delete data.review;return data})
const saved=await withoutReview()
assert.equal(await page.evaluate(()=>loadProgress().review[0].id),'change')
await click('[data-action=practice]')
assert.deepEqual(await page.evaluate(()=>practice.q),original)
await click('[data-a="'+wrong+'"]')
await click('[data-action=practice-again]')
await click('[data-a="'+original.answer+'"]')
await click('[data-action=practice-next]')
assert.deepEqual(await withoutReview(),saved)
assert.equal(await page.evaluate(()=>loadProgress().review.length),0)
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

await page.emulateMedia({reducedMotion:'reduce'})
await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>{gameFilter='all';show('games')})
await click('[data-game=path]')
await click('[data-action=favorite]')
await click('[data-action=begin]')
await click('[data-action=skip-count]')
const route=await page.evaluate(()=>({seed:run.seed,answer:run.q.answer,n:run.q.n}))
await click('[data-a="'+((route.answer+1)%(route.n**2))+'"]')
await page.waitForSelector('.route-trace')
await page.screenshot({path:out+'trace.png'})
await page.evaluate(()=>finishRun())
await page.reload()
await click('[data-tab=games]')
await click('[data-filter=star]')
assert.equal(await page.locator('.gcard').count(),1)
await page.screenshot({path:out+'favorites.png'})
await click('[data-action=review]')
assert.equal(await page.evaluate(()=>practice.items[0].seed),route.seed)
await click('[data-a="'+route.answer+'"]')
assert.equal(await page.evaluate(()=>loadProgress().review.some(m=>m.id==='path')),false)
await click('[data-action=practice-exit]')
await click('[data-game=path]')
await click('[data-action=favorite]')
await click('[data-action=quit]')
assert.equal(await page.locator('.gcard').count(),25)
console.log('Real taps, favorites, route replay after reload and review removal passed')

await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>show('today'))
await click('[data-action=mail]')
await page.screenshot({path:out+'mail.png'})
await click('[data-letter="0"]')
await page.screenshot({path:out+'mail-intro.png'})
await click('[data-action=sail]')
await click('[data-action=ready-now]')
const num=await page.evaluate(()=>trip.q.answer)
await click('[data-a="'+num+'"]')
await page.reload()
await click('[data-action=mail]')
await click('[data-letter="0"]')
await click('[data-action=sail]')
assert.equal(await page.evaluate(()=>trip.answers.length),1)
for(let j=1;j<5;j++){
 await click('[data-action=ready-now]')
 await click('[data-a="'+await page.evaluate(()=>trip.q.answer)+'"]')
 await click('[data-action=onward]')
}
assert.equal(await page.evaluate(()=>delivered()),1)
await click('[data-letter="1"]')
await click('[data-action=chart]')
await click('[data-action=map-back]')
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 const issues=await page.evaluate(()=>{
  const errs=[];
  state.mail=readMail({scores:Array(25).fill(5),hat:5});
  for(let k=0;k<25;k++){
    startMail(k)
    if(document.documentElement.scrollWidth>innerWidth+1)errs.push([k,'intro'])
    for(const j of [0,4]){
      trip.answers=Array(j).fill(true);show('task')
      if(trip.q.show)revealFlash()
      tripPick(String(trip.q.answer))
      const outside=[...document.querySelectorAll('.stage button,.bead,.cargo b')].some(b=>b.getBoundingClientRect().right>innerWidth)
      if(outside||document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)errs.push([k,j,document.documentElement.scrollHeight])
    }
    leaveTrip()
  }
  return errs
 })
 console.log('Mail layouts',width,issues)
 assert.deepEqual(issues,[])
}
await page.setViewportSize({width:360,height:740})
await click('[data-action=wardrobe]')
await click('[data-hat="5"]')
await page.screenshot({path:out+'captain.png'})
await click('[data-action=back-tab]')
assert.equal(await page.evaluate(()=>view),'mail')
await click('[data-action=map-back]')
await page.screenshot({path:out+'end.png'})
console.log('Mail interactions, checkpoint after reload and wardrobe navigation passed')
await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>window.scrollTo(0,0))
assert(await page.evaluate(()=>document.querySelector('.launch').getBoundingClientRect().bottom+3<=nav.getBoundingClientRect().top))

await page.setViewportSize({width:360,height:740})
await click('[data-action=duel]')
await page.screenshot({path:out+'cup.png'})
await click('[data-slot="1"]')
await click('[data-pool=pair]')
await click('[data-length="7"]')
assert.equal(await page.evaluate(()=>cup.ids[1]),'pair')
await click('[data-length="3"]')
await click('[data-action=cup-pick]')
await click('[data-pool=flash]')
await click('[data-action=cup-new]')
for(let i=0;i<3;i++){
 for(let j=0;j<2;j++){
  if(i===0&&j===1){
    await page.screenshot({path:out+'pass.png'})
    await page.reload()
    await click('[data-action=duel]')
    await click('[data-action=cup-resume]')
  }
  await click('[data-action=cup-play]')
  await click('[data-action=ready-now]')
  const cells=await page.evaluate(()=>[...cup.q.cells])
  if(i===0&&j===1)cells[0]=[0,1,2].find(x=>!cells.includes(x))
  for(const v of cells)await click('[data-a="'+v+'"]')
 }
 if(i===0){
   await page.screenshot({path:out+'reveal.png'})
   await click('[data-breakdown="0"]')
   await click('[data-player="1"]')
   await page.screenshot({path:out+'review.png'})
   await click('[data-action=cup-back]')
 }
 await click('[data-action=cup-next]')
}
assert.deepEqual(await page.evaluate(()=>cupScores(cup.match)),[3,2])
await page.screenshot({path:out+'result.png'})
await click('[data-action=cup-rematch]')
assert.equal(await page.evaluate(()=>mover(cup.match)),1)
await click('[data-action=cup-back]')
await click('[data-past="0"]')
await click('[data-action=cup-copy]')
assert.deepEqual(await page.evaluate(()=>cup.ids),['flash','flash','flash'])
await click('[data-action=cup-back]')
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 const issues=await page.evaluate(()=>{
  const problems=[]
  const inspect=id=>{
    const d=document.documentElement;
    if(d.scrollWidth>innerWidth+1||d.scrollHeight>innerHeight+1)problems.push([id,d.scrollWidth,d.scrollHeight])
  }
  cupOpen();
  for(const g of GAMES){
    cup.ids=[g.id,g.id,g.id];
    cupStart('replace');
    inspect(g.id+' start')
    cup.match.boards[0].stage=12;cupPlay();inspect(g.id+' play')
    cupBack()
  }
  cupClose()
  return problems
 })
 console.log('Cup layouts',width,issues)
 assert.deepEqual(issues,[])
}
console.log('Cup taps, handover, reload, review, rematch and history passed')

await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>{localStorage.removeItem(storageKey)})
await page.reload()
await click('[data-action=garden]')
await page.screenshot({path:out+'goal.png'})
await page.locator('[data-flower]').last().tap()
const target=await page.evaluate(()=>gardenGoal().id)
await click('[data-grow]')
await click('[data-action=begin]')
await click('[data-action=skip-count]')
await page.evaluate(()=>{award(true);award(true);finishRun()})
assert.equal(await page.evaluate(()=>state.garden.goal.hits),2)
await page.reload()
await click('[data-action=garden]')
assert.equal(await page.locator('[data-flower]').count(),0)
await click('[data-grow]')
await click('[data-action=begin]')
await click('[data-action=skip-count]')
await page.evaluate(()=>{award(true);run.solved=20;finishRun()})
assert.equal(await page.evaluate(()=>lastSingle.bloom),true)
await page.screenshot({path:out+'bloom.png'})
await click('.garden-win')
await click('[data-action=garden-scarf]')
assert(await page.evaluate(()=>state.garden.scarf>0))
await click('[data-skill="'+target+'"]')
await click('[data-attempt="0"]')
await page.screenshot({path:out+'chart.png'})
await click('[data-action=skill-close]')
await click('[data-gpanel=awards]')
await page.screenshot({path:out+'badges.png'})
await page.evaluate(()=>{
  GAMES.forEach((g,j)=>{state.records[recordKey('single',g.id,'easy')]={peak:[0,4,7,12,20][j%5],solved:0}});
  state.garden.flowers=Array.from({length:10},(_,i)=>dateKey(shiftDate(new Date(),-i)))
})
await click('[data-tree="0"]')
await page.screenshot({path:out+'trees.png'})
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 const issues=await page.evaluate(()=>{
   const errors=[];
   for(const g of GAMES){
     gardenDetail=g.id;gardenArea=AREA_ORDER.indexOf(g.area);renderGarden()
     if(document.documentElement.scrollWidth>innerWidth+1)errors.push(g.id+' chart')
     startFlow('single',[g.id],'medium');beginRun();clearTimers(run.uiTimers);overlay('')
     run.flower={hits:9,need:14};run.L=19;run.score=1350;run.combo=7;renderRun();nextQuestion();award(true)
     if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)errors.push(g.id+' HUD')
     stopRun();show('garden')
   }
   for(const panel of ['day','trees','awards']){
     gardenDetail=null;gardenPanel=panel;renderGarden();
     if(document.documentElement.scrollWidth>innerWidth+1)errors.push(panel)
   }
   return errors
 })
 console.log('Garden layouts',width,issues)
 assert.deepEqual(issues,[])
}
console.log('Garden interaction, daily reward, mastery details and chart taps passed')

await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>startFlow('single',['sequence'],'medium'))
const beforeFree=await page.evaluate(()=>localStorage.getItem(storageKey))
await page.screenshot({path:out+'free-intro.png'})
await click('[data-action=free]')
await page.selectOption('#free-stage','13')
const firstFree=await page.evaluate(()=>practice.q)
await click('[data-a="'+firstFree.opts.find(x=>x!==firstFree.answer)+'"]')
await page.screenshot({path:out+'lesson.png'})
await click('[data-action=practice-again]')
assert.deepEqual(await page.evaluate(()=>practice.q),firstFree)
for(let turn=0;turn<4;turn++){
  const answer=await page.evaluate(()=>practice.q.answer)
  await click('[data-a="'+answer+'"]')
  assert.equal(await page.evaluate(()=>practice.chain),turn)
  if(turn<3)await click('[data-action=free-next]')
}
await page.screenshot({path:out+'level.png'})
await click('[data-action=free-up]')
assert.deepEqual(await page.evaluate(()=>[practice.items[0].stage,practice.chain]),[13,0])
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>view),'intro')
assert.equal(await page.evaluate(()=>localStorage.getItem(storageKey)),beforeFree)
await page.evaluate(()=>startFlow('single',['flash'],'medium'))
await click('[data-action=free]')
await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,practice.q.ms+120)))
assert.equal(await page.evaluate(()=>practice.q.show),true)
await click('[data-action=ready-now]')
assert.equal(await page.evaluate(()=>practice.q.show),false)
for(const i of await page.evaluate(()=>[...practice.q.cells]))await click('[data-a="'+i+'"]')
assert.equal(await page.evaluate(()=>practice.q.done.ok),true)
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 const freeIssues=await page.evaluate(()=>{
   const errors=[]
   for(const game of GAMES){
     startFlow('single',[game.id],'medium')
     freeStart()
     for(const stage of [0,10,19]){
       freeBoard(stage)
       const q=practice.q
       if(document.documentElement.scrollWidth>innerWidth+1)errors.push([game.id,stage,'width'])
       q.done={ok:false,a:'0'}
       const note=lesson(game.id,q)
       if(!note||/undefined|NaN/.test(note))errors.push([game.id,stage,note])
       practice.paint()
       $('#practice-note').textContent=note
       $('#practice-actions').innerHTML=freeActions(practice,false)
       if(document.documentElement.scrollWidth>innerWidth+1)errors.push([game.id,stage,'result'])
     }
     exitPractice()
   }
   return errors
 })
 console.log('Free play',width,freeIssues)
 assert.deepEqual(freeIssues,[])
}
console.log('Untimed study, repeat, level promotion, explanations and isolated progress passed')
for(const id of ['missing','switch']){
 await page.evaluate(id=>{startFlow('single',[id],'medium');freeStart()},id)
 await click('[data-action=free-hide]')
 const answer=await page.evaluate(()=>practice.q.changed??practice.q.answer)
 await click('[data-a="'+answer+'"]:enabled')
 assert.equal(await page.evaluate(()=>practice.q.done.ok),true)
 await click('[data-action=practice-exit]')
}

await page.emulateMedia({reducedMotion:'reduce'})
for(const [width,height,k] of [[320,568,0],[360,740,1],[390,844,2],[412,892,3]]){
 await page.setViewportSize({width,height})
 await page.evaluate(k=>{
   show('today')
   const hero=document.querySelector('.shore')
   hero.querySelector('.shore-art').outerHTML=shoreArt(k)
   document.querySelector('#chip-line').textContent=shores[k][7]
 },k)
 assert(await page.evaluate(()=>document.querySelector(".launch").getBoundingClientRect().right<document.querySelector(".daily-pack").getBoundingClientRect().right))
 await page.screenshot({path:out+'coast'+k+'.png',fullPage:k===2})
 for(let i=0;i<4;i++){
   await click('.shore')
   const valid=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.bubble').getBoundingClientRect().bottom<=document.querySelector('.shore').getBoundingClientRect().bottom)
   assert(valid,'speech layout '+width)
 }
}
await page.emulateMedia({reducedMotion:'no-preference'})
await click('.shore')
await click('.shore')
assert.equal(await page.evaluate(()=>$('#chip-line').textContent===$('#chip-line').dataset.full),true)
await click('[data-tab=games]')
await click('[data-tab=today]')
await page.waitForTimeout(360)
assert.equal(await page.evaluate(()=>view==='today'&&!document.querySelector('.shore.talking')),true)
console.log('Shore layouts, speech, skip and navigation passed')

}finally{await browser.close()}
})().catch(err=>{console.log(err.stack.slice(-1000));process.exitCode=1})
