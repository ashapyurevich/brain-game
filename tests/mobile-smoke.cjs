const { chromium } = require('playwright');
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const out=mkdtempSync(join(tmpdir(),'brain-mobile-'))+'/';
console.log('Screenshots',out);
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX,timeout:20000,args:process.platform==='darwin'?['--single-process','--in-process-gpu','--disable-gpu']:[]})
try{
const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU'})
page.on('pageerror',err=>{console.error(err);process.exitCode=1})
await page.goto(pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href)
await page.waitForTimeout(500)
console.log(await page.title())
const assert=require('node:assert/strict')
const click=selector=>page.locator(selector).first().tap({timeout:3000})
// 0.9.1 · The path is home: the current stone opens its card, the card starts the lesson.
const launch=async()=>{await page.evaluate(()=>show('today'));await click('.lesson-node[aria-current="step"]');await click('.level-card [data-stop]')}
assert.equal(await page.evaluate(()=>view),'welcome')
const tutorTap=id=>click('[data-action="welcome-'+id+'"]')
const tile=i=>click('#lesson-grid [data-a="'+i+'"]')
const pattern=await page.evaluate(()=>[...welcome.q.cells])
const blanks=Array.from({length:9},(_,i)=>i).filter(i=>!pattern.includes(i))
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(300)
 await page.screenshot({path:out+'welcome'+width+'.png',fullPage:true})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1),'welcome overflow '+width)
}
await page.setViewportSize({width:320,height:568})
const fitsWelcome=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1))
assert.equal(await page.locator('#lesson-grid button:enabled').count(),9)
await tile(pattern[0])
await fitsWelcome()
await tutorTap('peek')
assert.deepEqual(await page.evaluate(()=>[...welcome.q.cells]),pattern)
await tile(blanks[0]);await tile(blanks[1])
await page.waitForTimeout(1300)
await fitsWelcome()
await page.screenshot({path:out+'oops.png'})
assert.equal(await page.locator('#lesson-grid .hint').count(),2)
assert.equal(await page.evaluate(()=>state.introduced),false)
await tutorTap('peek')
await tile(pattern[1]);await tile(pattern[0])
await page.waitForTimeout(1300)
await fitsWelcome()
await page.screenshot({path:out+'success.png'})
assert.deepEqual(await page.evaluate(()=>[state.introduced,state.days.size,state.plays.flash,state.review.length,Object.keys(state.records).length,state.road.best.length]),[true,0,0,0,0,0])
await tutorTap('road')
assert.equal(await page.evaluate(()=>view),'today')
await page.reload()
assert.equal(await page.evaluate(()=>view),'today')
const oldProgress=await page.evaluate(()=>localStorage.getItem(storageKey))
await page.evaluate(()=>settingsButton.click())
await click('#learn-again')
await page.waitForTimeout(330)
assert.equal(await page.evaluate(()=>view),'welcome')
await page.evaluate(()=>window.handleBack())
assert.deepEqual(await page.evaluate(()=>[view,sheetOpen,localStorage.getItem(storageKey)]),['today',true,oldProgress])
await click('#sheet-close')
await page.evaluate(()=>localStorage.removeItem(storageKey))
await page.reload()
await tutorTap('out')
await page.reload()
assert.equal(await page.evaluate(()=>view),'today')
await page.evaluate(()=>localStorage.removeItem(storageKey))
await page.emulateMedia({reducedMotion:'reduce'})
await page.reload()
assert.equal(await page.evaluate(()=>$('#chip-line').textContent===$('#chip-line').dataset.full),true)
await tile(pattern[0]);await tile(pattern[1]);await tutorTap('daily')
assert.equal(await page.evaluate(()=>flow.kind),'daily')
await page.reload()
await page.setViewportSize({width:360,height:740})
console.log('First launch, peek, miss, retry, replay, skip, reduced motion and both destinations passed')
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
await page.emulateMedia({reducedMotion:'no-preference'})
await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>show('today'))
await click('[data-tab=progress]')
await click('[data-action="colors"]')
await page.waitForTimeout(380);await page.screenshot({path:out+'album.png'})
await click('[data-action="back-tab"]')
await click('[data-tab=games]')
await click('[data-filter=new]')
assert.equal(await page.locator('.gcard').count(),await page.evaluate(()=>GAMES.filter(g=>g.since===FRESH_SINCE).length))
await page.waitForTimeout(380);await page.screenshot({path:out+'games.png'})
await click('[data-filter=all]')
await click('[data-game=change]')
await page.waitForTimeout(300)
console.log('audio',await page.evaluate(()=>[audio?.state,!!fx,cueNames.length]))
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
await click('[data-tab=missions]');await click('[data-action=coach]')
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
await click('[data-tab=missions]');await click('[data-action=resume-training]')
assert.equal(await page.evaluate(()=>flow.i),1)
console.log('resume ok')
await click('[data-action=quit]');await click('[data-tab=progress]');await click('[data-history]');await page.waitForTimeout(400);await page.waitForTimeout(380);await page.screenshot({path:out+'progress.png'})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>show('games'))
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
  await page.evaluate(()=>show('games'))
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
await page.evaluate(()=>settingsButton.click())
await page.waitForTimeout(400)
await page.locator('#effects-level').fill('40')
await page.locator('#speech-level').fill('25')
await page.waitForTimeout(240)
await page.screenshot({path:out+'settings.png'})
assert.equal(await page.evaluate(()=>!!fx&&cueNames.length),9)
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
assert.equal(await page.locator('.gcard').count(),await page.evaluate(()=>GAMES.length))
console.log('Real taps, favorites, route replay after reload and review removal passed')

await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>show('today'))
await click('[data-tab=progress]')
await click('[data-action=mail]')
await page.screenshot({path:out+'mail.png'})
await click('[data-letter="0"]')
await page.screenshot({path:out+'mail-intro.png'})
await click('[data-action=sail]')
await click('[data-action=ready-now]')
const num=await page.evaluate(()=>trip.q.answer)
await click('[data-a="'+num+'"]')
await page.reload()
await click('[data-tab=progress]')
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
await page.evaluate(()=>show('today'))
// 0.9.1 · The path ends above the menu, nothing hides under it.
assert(await page.evaluate(()=>document.querySelector('.road-wrap').getBoundingClientRect().bottom<=nav.getBoundingClientRect().top+1))

await page.setViewportSize({width:360,height:740})
await click('[data-tab=progress]')
await click('.tile-friends')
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
    await click('[data-tab=progress]')
    await click('.tile-friends')
    await click('[data-action=duel]')
    await click('[data-action=cup-resume]')
  }
  await click('[data-action=cup-play]')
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
await tutorTap("out")
await click('[data-tab=progress]')
await click('.tile-garden')
await page.screenshot({path:out+'goal.png'})
await page.locator('[data-flower]').last().tap()
const target=await page.evaluate(()=>gardenGoal().id)
await click('[data-grow]')
await click('[data-action=begin]')
await click('[data-action=skip-count]')
await page.evaluate(()=>{award(true);award(true);finishRun()})
assert.equal(await page.evaluate(()=>state.garden.goal.hits),2)
await page.reload()
await click('[data-tab=progress]')
await click('.tile-garden')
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
assert.equal(await page.locator('[data-action=ready-now]').count(),0)
for(const i of await page.evaluate(()=>[...practice.q.cells])){
 await click('[data-a="'+i+'"]')
 assert.equal(await page.evaluate(()=>practice.q.show),false)
}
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
   show('coach')
   const hero=document.querySelector('.shore')
   hero.querySelector('.shore-art').outerHTML=shoreArt(k)
   document.querySelector('#chip-line').textContent=shores[k][7]
 },k)
 assert(await page.evaluate(()=>document.querySelector('[data-action=daily]').getBoundingClientRect().right<=innerWidth))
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
await click('[data-action=coach-back]')
await click('[data-tab=games]')
await click('[data-tab=today]')
await page.waitForTimeout(360)
assert.equal(await page.evaluate(()=>view==='today'&&!document.querySelector('.shore.talking')),true)
console.log('Shore layouts, speech, skip and navigation passed')

await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{state.road=readRoad(null);persist();show('today')})
await page.evaluate(()=>show('road'))
await click('.lesson-node[data-lesson="0"]')
await click('.level-card .btn[data-stop="0"]')
await click('[data-action=sail]')
for(let j=0;j<5;j++){
  if(await page.locator('[data-action=ready-now]').count())await click('[data-action=ready-now]')
  for(const cell of await page.evaluate(()=>[...trip.q.cells]))await click('#trip-board [data-a="'+cell+'"]')
  if(j===1){
    await page.reload()
    await page.evaluate(()=>show('road'))
    await click('.road [aria-current=step]')
    await click('.level-card .btn')
    await click('[data-action=sail]')
    assert.equal(await page.evaluate(()=>trip.answers.length),2)
  }else await click('[data-action=onward]')
}
assert.equal(await page.evaluate(()=>state.road.best[0]),5)
// 0.8.3 · A new player has one open lesson, so it is the surprise of the day and pays once.
assert.deepEqual(await page.evaluate(()=>[state.road.surprise.k,state.road.surprise.paid,state.week.shells]),[0,true,20])
assert.equal(await page.locator('.dock .surprise-note').count(),1)
assert.equal(await page.locator('[data-prize="1"]').count(),1)
await click('[data-action=chart]')
assert.equal(await page.locator('.lesson-node.surprise').count(),0)
// The glow and the review stone on the map.
await page.evaluate(()=>{const r=state.road;r.surprise={day:dateKey(new Date()),k:0,paid:false};r.skills.memory={miss:2,day:dateKey(new Date())};renderRoad()})
assert.equal(await page.locator('.lesson-node.surprise').count(),1)
await click('.lesson-node.surprise')
assert.equal(await page.locator('.lesson-card .surprise-note').count(),1)
await click('.lesson-node.surprise')
await click('.mend-stone')
assert.match(await page.locator('.mend-card b').textContent(),/Повтор · Память/)
await click('[data-mend-go]')
assert.equal(await page.evaluate(()=>view+'/'+practice.mend+'/'+practice.items.length),'practice/memory/3')
assert.equal(await page.evaluate(()=>practice.items.every(b=>GAME[b.id].area==='memory')),true)
await page.evaluate(()=>{practice.index=2;renderPractice();finishMend(practice)})
await click('[data-action=practice-exit]')
assert.equal(await page.evaluate(()=>view),'today')
assert.equal(await page.locator('.mend-stone').count(),0)
await page.evaluate(()=>{state.road.surprise.paid=true;persist()})
console.log('Surprise of the day glow, payout note and review stone passed')
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 const errors=await page.evaluate(()=>{
   const errors=[]
   for(const p of [0,1]){
     renderRoad();const pane=document.querySelector('.road-scroll');pane.scrollTop=p*pane.scrollHeight;
     if(document.querySelectorAll('.lesson-node').length!==100)errors.push('missing lessons')
     if(document.querySelectorAll('.level-plate').length!==20)errors.push('missing levels')
     if(document.documentElement.scrollWidth>innerWidth+1)errors.push(p)
     for(const label of document.querySelectorAll('.lesson-node,.map-sign,.level-plate,.map-chest')){
       const box=label.getBoundingClientRect()
       if(box.left<0||box.right>innerWidth)errors.push([p,box.left,box.right])
     }
   }
   renderRoad()
   return errors
 })
 console.log('Atlas',width,errors)
 await page.screenshot({path:out+'atlas'+width+'.png',fullPage:true})
 assert.deepEqual(errors,[])
}
await click('[data-tab=progress]');await click('[data-action=studio]')
await click('[data-fit="1"]')
await page.screenshot({path:out+'studio.png'})
assert.equal(await page.locator('[data-action=wear]').count(),0)
assert.equal(await page.evaluate(()=>shownTheme()),0)
await page.evaluate(()=>{storeEvent({type:'purchase',status:'purchased',token:'smoke'})})
await click('[data-action=wear]')
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.road.theme,shownTheme(),state.road.best]),[1,1,[5]])
console.log('Journey first win, reload, studio, locked theme and bought theme passed')

await page.evaluate(()=>show('today'))
await page.emulateMedia({reducedMotion:'reduce'})
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 for(const id of ['seats','shoal','vault','ferry','inlay']){
   const issues=await page.evaluate(id=>{
    const bad=[]
    const check=tag=>{const el=document.documentElement;if(el.scrollWidth>innerWidth+1||el.scrollHeight>innerHeight+1)bad.push([tag,el.scrollWidth,el.scrollHeight])}
    startFlow('single',[id],'medium');check('intro')
    beginRun();clearTimers(run.uiTimers);overlay('');run.phase='play'
    for(let i=0;i<20;i++){
      run.L=i;nextQuestion();$('#lv').textContent='Ступень '+(i+1)+'/20';check(i)
      if(run.q.show)revealFlash()
      check('hidden '+i)
    }
    return bad
   },id)
   assert.deepEqual(issues,[],width+' '+id+' '+JSON.stringify(issues.slice(0,5)))
   if(width===320||width===360)await page.screenshot({path:out+id+width+'.png',fullPage:true})
   await page.evaluate(()=>quitFlow())
 }
}
console.log('All 20 levels in five new games fit three phone sizes')
await page.evaluate(()=>{
  stopRun();state.draft=null;state.daily={};state.plan=null;state.garden=readGarden(null);
  state.introduced=true;state.review=[];state.plays={};shortRounds.checked=false;show('today')
})
await page.emulateMedia({reducedMotion:'reduce'})
for(const [width,height] of [[320,568],[360,740],[412,892]]){
  await page.setViewportSize({width,height})
  await click('[data-tab=missions]');await click('[data-action=coach]')
  assert.equal(await page.locator('[data-swap]').count(),3)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:out+'coach'+width+'.png',fullPage:true})
  const first=await page.evaluate(()=>state.plan.ids[0])
  await click('[data-swap="0"]')
  assert.equal(await page.locator('[data-pickgame]').count(),await page.evaluate(()=>choicesFor(state.plan.ids,0).length))
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:out+'swap'+width+'.png'})
  const swapId=await page.locator('[data-pickgame]').first().getAttribute('data-pickgame')
  await click('[data-pickgame]')
  assert.equal(await page.evaluate(()=>state.plan.ids[0]),swapId)
  await page.reload()
  assert.equal(await page.evaluate(()=>state.plan.ids[0]),swapId)
  await click('[data-tab=missions]');await click('[data-action=coach]')
  await click('[data-action=coach-reset]')
  assert.equal(await page.evaluate(()=>state.plan.ids[0]),first)
  await click('[data-swap="1"]')
  await page.evaluate(()=>window.handleBack())
  assert.equal(await page.locator('[data-swap]').count(),3)
  await page.evaluate(()=>window.handleBack())
  assert.equal(await page.evaluate(()=>view),'today')
}
console.log('Coach picker, Android back, saved choice and reset passed')
await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>{
  const day=dateKey(new Date()),ago=n=>dateKey(shiftDate(new Date(),-n));
  state.draft=state.plan=null;
  state.garden=readGarden({trends:{
    seats:[{day:ago(2),level:4,diff:'medium',correct:4,wrong:3}],
    vault:[{day:ago(8),level:3,diff:'medium',correct:6,wrong:0}]
  }})
  state.review=[{id:'seats',stage:12,seed:1234}];show('today')
})
await page.emulateMedia({reducedMotion:'no-preference'})
await click('[data-tab=missions]');await click('[data-action=coach]')
await click('.shore')
await page.waitForTimeout(360)
assert.deepEqual(await page.evaluate(()=>state.plan.ids.slice(0,2)),['seats','vault'])
await page.screenshot({path:out+'coach-history.png',fullPage:true})
await page.emulateMedia({reducedMotion:'reduce'})
await click('[data-revisit=seats]')
assert.equal(await page.evaluate(()=>practice.items[0].seed),1234)
await click('[data-action=ready-now]')
await click('[data-a="'+await page.evaluate(()=>practice.q.answer)+'"]')
assert.equal(await page.evaluate(()=>state.review.length),0)
await click('[data-action=practice-next]')
assert.equal(await page.evaluate(()=>view),'coach')
const planned=await page.evaluate(()=>state.plan.ids)
await click('[data-action=daily]')
assert.deepEqual(await page.evaluate(()=>flow.ids),planned)
await click('[data-action=begin]')
await page.evaluate(()=>{if(run.phase==='count')startNow()})
await click('[data-action=ready-now]')
await click('[data-a="'+await page.evaluate(()=>run.q.answer)+'"]')
assert.equal(await page.evaluate(()=>run.correct),1)
await page.evaluate(()=>finishRun())
await page.reload()
await click('[data-tab=missions]');await click('[data-action=resume-training]')
assert.equal(await page.evaluate(()=>planLocked(dateKey(new Date()))),true)
assert.deepEqual(await page.evaluate(()=>[flow.i,flow.ids]),[1,planned])
await click('[data-action=quit]')
console.log('Coach selected a repeat and an older game, reviewed exact board, started and resumed the right round')
for(const id of ['seats','shoal','vault','ferry','inlay']){
  await page.evaluate(id=>startFlow('single',[id],'medium'),id)
  await click('[data-action=free]')
  await page.evaluate(()=>freeBoard(19))
  if(id==='seats'){
    await page.waitForTimeout(await page.evaluate(()=>practice.q.ms+80))
    assert(await page.evaluate(()=>practice.q.show))
    await click('[data-action=ready-now]')
  }
  const [badPick,goodPick]=await page.evaluate(()=>[practice.q.opts.find(a=>a!==practice.q.answer),practice.q.answer])
  await click('[data-a="'+badPick+'"]')
  assert.equal(await page.evaluate(()=>practice.q.done.ok),false)
  await click('[data-action=practice-again]')
  if(id==='seats')await click('[data-action=ready-now]')
  await click('[data-a="'+goodPick+'"]')
  assert(await page.evaluate(()=>practice.q.done.ok))
  await click('[data-action=practice-exit]')
  await click('[data-action=quit]')
}
console.log('All five new games passed touch, mistake, repeat and untimed play')

await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.road=readRoad(null);state.room=readCabin(null,0);show('today')})
await click('[data-tab=progress]')
await click('[data-action=cabin]')
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 for(const j of [0,1,2]){
  const issues=await page.evaluate(j=>{
   state.road.theme=j===2?1:0;state.road.best=Array(j*50).fill(5);state.room=Array(5).fill(j)
   const errors=[]
   for(let i=4;i>=0;i--)for(let k=2;k>=0;k--){
    room.i=i;room.j=k;renderRoom()
    const html=document.documentElement
    if(html.scrollHeight>innerHeight+1||html.scrollWidth>innerWidth+1)errors.push([i,k,html.scrollWidth,html.scrollHeight])
   }
   room.i=0;room.j=j;renderRoom();return errors
  },j)
  assert.deepEqual(issues,[])
  await page.screenshot({path:out+'room'+width+j+'.png',fullPage:true})
 }
}
await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>{trip={k:99,road:true,advanced:true,id:roadGames[99],answers:Array(5).fill(true)};show('dock')})
await page.screenshot({path:out+'prize.png',fullPage:true})
console.log('room layouts done')
await click('[data-prize="100"]')
assert.equal(await page.evaluate(()=>view),'room')
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>view),'today')
await page.evaluate(()=>{
 state.road=readRoad({best:[5],draft:{k:1,answers:[true,false]}})
 state.room=readCabin(null,1);persist();show('today')
})
await click('[data-tab=progress]')
await click('.tile-cabin')
await click('[data-decor="2"]')
assert.equal(await page.locator('[data-action=room-set]').count(),0)
await click('[data-decor="1"]')
await click('[data-action=room-set]')
await page.reload()
assert.deepEqual(await page.evaluate(()=>state.room),[1,0,0,0,0])
await click('[data-tab=progress]')
await page.locator('.tile-cabin').scrollIntoViewIfNeeded()
await page.screenshot({path:out+'room-home.png'})
await click('.tile-cabin')
await click('[data-action=room-next]')
assert.deepEqual(await page.evaluate(()=>[room.i,room.j]),[1,1])
await click('[data-action=room-map]')
assert.equal(await page.evaluate(()=>view),'today')
await click('[data-tab=progress]');await click('[data-action=cabin]')
for(let k=0;k<5;k++){
 await click('.spot-'+k)
 assert.equal(await page.evaluate(()=>room.i),k)
}
await click('.room-tabs [data-place="0"]')
const roomSave=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem(storageKey));const room=Object.values(s.log).reduce((n,row)=>n+(row.room||0),0);delete s.log;return [JSON.stringify(s),room]})
// The map stores today's surprise the first time it is drawn. Fix it before the snapshot.
await page.evaluate(()=>{daySurprise();persist()})
const [roomBefore,roomGames]=await roomSave()
await click('[data-action=room-play]')
for(let n=1;n<=3;n++){
 assert.equal(await page.evaluate(()=>room.quiz.round),n)
 await click('[data-action=room-ready]')
 assert(await page.locator('[data-action=room-check]').isDisabled())
 const targets=await page.evaluate(()=>room.quiz.changes)
 const select=i=>click('[data-find="'+i+'"]')
 const wrong=[0,1,2,3,4].find(i=>!targets.includes(i))
 await select(wrong)
 await select(wrong)
 assert.deepEqual(await page.evaluate(()=>room.quiz.selected),[])
 for(const k of targets)await select(k)
 await click('[data-action=room-check]')
 assert.equal(await page.locator('.spot .yes').count(),n)
 assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1))
 await click('[data-action=room-compare]')
 assert.equal(await page.evaluate(()=>room.quiz.compare),true)
 if(n===3){
   assert((await page.locator('.room-quiz h2').textContent()).includes('6 из 6'))
   await page.screenshot({path:out+'room-recall.png',fullPage:true})
 }
 await click('[data-action=room-more]')
}
await click('[data-action=room-ready]')
const wrongRoom=await page.evaluate(()=>[0,1,2,3,4].find(i=>!room.quiz.changes.includes(i)))
await click('[data-find="'+wrongRoom+'"]')
await click('[data-action=room-check]')
assert.equal(await page.locator('.spot .skip').count(),1)
assert.equal(await page.locator('.spot .miss').count(),1)
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>!!room.quiz),false)
assert.deepEqual(await roomSave(),[roomBefore,roomGames+1])
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>view),'progress')
assert.deepEqual(await page.evaluate(()=>state.road.draft),{k:1,answers:[true,false]})
await page.emulateMedia({reducedMotion:'no-preference'})
await click('[data-tab=progress]');await click('[data-action=cabin]')
await click('[data-decor="0"]')
await click('.cabin-chat')
assert(await page.evaluate(()=>!document.querySelector('.cabin.talking')))
await page.evaluate(()=>{window.handleBack();show('today')})
console.log('Room gifts, locked previews, saved decor, stage draft, speech, three rounds and unchanged scores passed')

await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>{
 state.road=readRoad(null);state.week=readWeek(null);state.xp=0
 state.log[dateKey(new Date())]={sets:1,correct:40,rounds:9,road:1,trips:1,room:1}
 persist();show('today')
})
await click('[data-tab=missions]')
const amount=await page.evaluate(()=>dayMissions(dateKey(new Date()))[0].reward)
await click('[data-chest="0"]')
assert(await page.locator('dialog.treasure[open]').isVisible())
await page.screenshot({path:out+'reward.png'})
await page.evaluate(()=>window.handleBack())
await page.reload()
assert.equal(await page.evaluate(()=>state.week.shells),amount)
await click('[data-tab=missions]')
assert(await page.locator('[data-chest="0"]').isDisabled())
await click('[data-tab=today]')
await launch()
await click('[data-action=sail]')
const startBoard=await page.evaluate(()=>trip.board)
for(let j=0;j<5;j++){
 const picks=await page.evaluate(()=>[...trip.q.cells])
 if(!j)picks[0]=[0,1,2].find(i=>!picks.includes(i))
 for(const cell of picks)await click('#trip-board [data-a="'+cell+'"]')
 if(!j){
   assert(await page.locator('.oops').isVisible())
   assert(await page.evaluate(()=>gridMessage(trip.q).includes('❌')))
   await page.screenshot({path:out+'chip-help.png'})
 }
 await click('[data-action=onward]')
 if(j===1){
   const b=await page.evaluate(()=>trip.board)
   await page.reload();await launch();await click('[data-action=sail]')
   assert.deepEqual(await page.evaluate(()=>trip.board),b)
 }
}
assert.deepEqual(await page.evaluate(()=>practice.items[0]),startBoard)
assert.equal(await page.evaluate(()=>state.xp),50)
for(const v of await page.evaluate(()=>[...practice.q.cells]))await click('#practice-board [data-a="'+v+'"]')
await click('[data-action=practice-next]')
assert.deepEqual(await page.evaluate(()=>[view,state.xp,state.road.best[0]]),['dock',50,4])
// The first lesson of a new player is the surprise of the day.
assert.equal(await page.evaluate(()=>state.road.surprise.paid),true)
await page.evaluate(()=>show('progress'))
await page.fill('#nickname','ashap')
await page.locator('#nickname').blur()
await page.reload()
assert.equal(await page.evaluate(()=>state.nickname),'ashap')
console.log('Full-screen chest, Android back, exact retry, XP, nickname and saved journey passed')


// 0.7.1 · The checkpoint uses five actual games, including a mid-stage reload.
await page.setViewportSize({width:320,height:568})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{
 state.road=readRoad({best:[5,5,4,5]});state.review=[];state.xp=0;persist();show('today')
})
await launch()
assert.equal(await page.locator('.skills-strip span').count(),5)
await page.screenshot({path:out+'mix.png'})
await click('[data-action=sail]')
for(const [j,id] of ['shoal','ferry','flash','vault','inlay'].entries()){
 assert.equal(await page.evaluate(()=>trip.id),id)
 if(j===2){
   const before=await page.evaluate(()=>trip.board)
   await page.reload()
   await launch();await click('[data-action=sail]')
   assert.deepEqual(await page.evaluate(()=>trip.board),before)
 }
 const taps=await page.evaluate(()=>trip.q.cells?[...trip.q.cells]:[trip.q.answer])
 for(const a of taps)await click('#trip-board [data-a="'+a+'"]')
 assert.equal(await page.evaluate(()=>trip.q.done.ok),true)
 await click('[data-action=onward]')
}
assert.deepEqual(await page.evaluate(()=>[state.xp,state.road.best[4],view]),[70,5,'dock'])
await click('[data-stop="5"]')
assert.equal(await page.evaluate(()=>trip.id),'seats')
await page.evaluate(()=>{state.road=readRoad({best:Array(100).fill(5)});persist();show('today')})
await click('[data-finals]')
await click('[data-action=sail]')
const startFinal=await page.evaluate(()=>trip.board)
await page.reload();await click('[data-finals]');await click('[data-action=sail]')
assert.deepEqual(await page.evaluate(()=>trip.board),startFinal)
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>view),'today')
console.log('0.7.1 · Checkpoint taps, exact continuation, neighbours, week route and back passed')

// Render every board and every success screen in both languages on the compact display.
for(const lang of ['ru','en']){
 await page.evaluate(lang=>{localStorage.setItem(LANG_KEY,lang)},lang)
 await page.reload()
 await page.setViewportSize({width:320,height:568})
 const issues=await page.evaluate(()=>{
  const bad=[],check=name=>{
   const el=document.documentElement;
   if(el.scrollWidth>innerWidth+1||el.scrollHeight>innerHeight+1)bad.push([name,el.scrollWidth,el.scrollHeight])
  }
  state.sound=false;state.vibe=false;
  Math.random=seeded(71);
  state.road=readRoad(null)
  for(let k=0;k<100;k++){
    const pack=newPack(k)
    const t=trip={k,id:pack.id,pack,answers:[],road:true}
    show('landing');check('landing '+k)
    for(let i=0;i<pack.ids.length;i++){
      show('task')
      const q=t.q
      if(t.id==='missing')q.hidden=true
      if(t.id==='switch')q.phase='find'
      if(['seats','code','hops'].includes(t.id))q.show=false
      t.paint()
      check('task '+k+' '+t.id)
      const taps=['flash','hops'].includes(t.id)?[...q.cells]:t.id==='order'?q.pos:t.id==='pair'?q.pair:[q.answer??q.changed??q.odd]
      for(const a of taps)tripPick(String(a))
      if(!q.done?.ok)throw Error('wrong '+t.id)
      check('answer '+k+' '+t.id)
    }
    show('dock');check('dock '+k)
  }
  return bad
 })
 assert.deepEqual(issues,[],lang+' journey overflow '+JSON.stringify(issues.slice(0,4)))
 await page.evaluate(()=>{show('today')})
 await page.screenshot({path:out+lang+'last.png'})
}


console.log('0.7.1 · Whole journey fits 320x568 in Russian and English')

await page.emulateMedia({reducedMotion:'reduce'})
for(const lang of ['ru','en']){
 await page.evaluate(lang=>{localStorage.setItem(LANG_KEY,lang)},lang)
 await page.reload()
 await page.setViewportSize({width:320,height:568})
 const details=await page.evaluate(()=>{
  if(view==='welcome')leaveWelcome()
  state.vibe=false;state.sound=false;const bad=[]
  for(const {id} of GAMES)for(const stage of [0,11,19]){
   const item={id,stage,seed:543}
   practice={items:[item],index:0,back:'games'};show('practice')
   const q=practice.q
   if(id==='missing')q.hidden=true
   if(id==='switch')q.phase='find'
   if(['seats','code'].includes(id))q.show=false
   practice.paint()
   const correct=q.answer??q.changed??q.odd
   const inputs=[...document.querySelectorAll('#practice-board [data-a]')].map(e=>e.dataset.a)
   const picks=id==='flash'?inputs.filter(a=>!q.cells.has(+a)).slice(0,1).concat([...q.cells].slice(1)):
      id==='hops'?[q.cells[1]]:
      id==='order'?[q.pos[0],inputs.find(v=>!q.pos.includes(+v))]:id==='pair'?inputs.filter(a=>!q.pair.includes(+a)).slice(0,2):[inputs.find(a=>a!==String(correct))]
   for(const a of picks)practicePick(String(a))
   const el=document.documentElement
   if(!q.done||q.done.ok||el.scrollWidth>innerWidth+1||el.scrollHeight>innerHeight+1||/undefined|NaN/.test(el.innerText))bad.push([id,stage,el.scrollHeight,el.scrollWidth,q.done?.ok])
  }
  return bad
 })
 assert.deepEqual(details,[],lang+' practice errors '+JSON.stringify(details.slice(0,4)))
}


// Verify the whole follow-up loop, with no external share or reward.
await page.evaluate(()=>localStorage.setItem(LANG_KEY,'ru'))
await page.reload()
await page.setViewportSize({width:320,height:568})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{
 if(view==='welcome')leaveWelcome()
 state.mentor=readMentor(null);state.vibe=false;state.sound=false
 state.review=[{id:'ferry',stage:19,seed:77}]
 state.road=readRoad({best:Array(52).fill(5)})
 Object.defineProperty(navigator,'share',{configurable:true,value:async({text})=>{
  window.sentPuzzle=text;throw new DOMException('Cancel','AbortError')
 }})
 show('today')
})
assert.equal(await page.evaluate(()=>view),'today')
assert.equal(await page.locator('.lesson-node').count(),100)
await page.evaluate(()=>document.querySelector('.road-scroll').scrollTop=0)
await click('[data-action=locate-stage]')
assert(await page.evaluate(()=>{
 const p=document.querySelector('[aria-current=step]'),r=p.getBoundingClientRect()
 return p.dataset.lesson==='52'&&r.top>0&&r.bottom<innerHeight
}))
await click('[aria-current=step]')
await click('.level-card .btn')
assert.equal(await page.evaluate(()=>view),'landing')
await page.evaluate(()=>show('games'))
const beforeReview=await page.evaluate(()=>[state.xp,state.week.shells,state.mentor.count])
await click('[data-action=review]')
const answerPractice=async(ok)=>{
 const v=await page.evaluate(ok=>ok?practice.q.answer:practice.q.opts.find(v=>v!==practice.q.answer),ok)
 await click('#practice-board [data-a="'+v+'"]')
}
await answerPractice(false)
assert(await page.locator('.practice-help').isVisible())
await click('[data-action=share-grid]')
assert(await page.evaluate(()=>window.sentPuzzle.startsWith('Brain Game · Паром')&&!window.sentPuzzle.includes('ashap')))
await click('[data-action=practice-again]')
await answerPractice(true)
await click('[data-action=related]')
assert.deepEqual(await page.evaluate(()=>[practice.items[0].stage,practice.items[0].seed!==77,state.review.length]),[19,true,0])
await answerPractice(true)
assert.equal(await page.locator('[data-action=related]').count(),0)
await click('[data-action=practice-next]')
assert.deepEqual(await page.evaluate(()=>[state.xp,state.week.shells,state.mentor.count]),beforeReview)
await page.evaluate(()=>{
 state.mentor=readMentor({count:2,due:[{id:'vault',seed:543,stage:17,after:2}]})
 persist();show('missions')
})
await click('[data-action=recall-due]')
await click('[data-action=practice-exit]')
assert.equal(await page.evaluate(()=>state.mentor.due.length),1)
await click('[data-action=recall-due]')
await answerPractice(true)
await click('[data-action=practice-next]')
assert.deepEqual(await page.evaluate(()=>[view,state.mentor.due.length,state.xp]),['missions',0,beforeReview[0]])
const inventory=await page.evaluate(()=>JSON.stringify(state.week))
await page.evaluate(()=>settingsButton.click())
await page.emulateMedia({reducedMotion:'no-preference'})
for(const i of [0,1,2,3]){
 await click('[data-demo-tier="'+i+'"]')
 assert.equal(await page.locator('.treasure[open] .tier-'+i).count(),1)
 assert(await page.evaluate(()=>document.querySelector('.treasure[open]').scrollHeight<=innerHeight+1))
 assert(await page.evaluate(()=>document.querySelector('.treasure[open] .case-lid').getAnimations().length>0))
 await click('.treasure[open] button')
}
await click('#sheet-close')
assert.equal(await page.evaluate(()=>JSON.stringify(state.week)),inventory)
await page.emulateMedia({reducedMotion:'reduce'})
console.log('0.7.2 · Map, share cancellation, exact, similar and delayed practice, all four chests passed')



await page.evaluate(()=>localStorage.setItem(LANG_KEY,'ru'))
await page.reload()
await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>{
  if(view==='welcome')leaveWelcome()
  gradePicker.value='auto';gradePicker.dispatchEvent(new Event('change'))
  show('test')
})
await click('[data-action=test]')
assert.equal(await page.evaluate(()=>flow.ids.length),5)
await page.evaluate(()=>{
  flow.debug=false
  flow.results=flow.ids.map((id,i)=>({area:GAME[id].area,id,score:[950,950,900,800,900][i],correct:5,wrong:1}))
  finishFlow()
})
assert.equal(await page.locator('.grade-mark').innerText(),'5+')
await page.evaluate(()=>settingsButton.click())
await page.locator('#grade-pick').selectOption('letters')
await click('#sheet-close')
assert.equal(await page.locator('.grade-mark').innerText(),'A+')
await page.reload()
await click('[data-tab=progress]');await click('.tile-test')
assert.equal(await page.locator('.grade-mark').innerText(),'A+')
assert.equal(await page.evaluate(()=>state.tests[0].total),900)
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
await click('.grade-info:last-child summary')
assert.equal(await page.locator('.grade-info:last-child .between').count(),6)
console.log('0.7.2 · Grade switch, results and persistence passed')

await page.evaluate(()=>{localStorage.removeItem(storageKey);localStorage.setItem(LANG_KEY,'ru')})
await page.reload()
await page.evaluate(()=>{leaveWelcome();state.xp=480;state.seenLevel=1;persist();show('today')})
await click('[data-tab=progress]')
assert.equal(await page.locator('.me-tiles button').count(),8)
await page.evaluate(()=>window.handleBack())
await click('[data-tab=missions]')
await click('[data-goal="0"]')
assert.equal(await page.evaluate(()=>view),'coach')
await page.evaluate(()=>window.handleBack())
await launch()
await click('[data-action=sail]')
for(let j=0;j<5;j++){
  for(const cell of await page.evaluate(()=>[...trip.q.cells]))await click('#trip-board [data-a="'+cell+'"]')
  await click('[data-action=onward]')
}
assert.equal(await page.locator('dialog.level-up[open] strong').innerText(),'2')
assert.deepEqual(await page.evaluate(()=>[view,state.xpHistory.length,state.xpHistory[0].xp,state.xp-480]),['dock',1,70,70])
await click('.level-up .btn')
await page.evaluate(()=>show('today'))
await click('#home-profile')
await click('[data-action=pick-face]')
await click('[data-face="2"]')
assert.equal(await page.evaluate(()=>state.avatar),2)
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.avatar,state.xp,state.seenLevel,document.querySelectorAll('dialog[open]').length]),[2,550,2,0])
await click('#home-profile')
await click('.xp-log summary')
assert.equal(await page.locator('.xp-log div').count(),1)
await page.evaluate(()=>{
  startFlow('single',['flash'],'hard')
  beginRun();clearTimers(run.uiTimers);overlay('')
  Object.assign(run,{phase:'play',correct:8,wrong:2,xp:100,score:400})
  endRun()
})
await page.waitForFunction(()=>view==='result')
await page.evaluate(()=>settingsButton.click())
await click('#score-samples summary')
assert((await page.locator('#score-samples').innerText()).includes('Бонус +20 XP'))
await click('#sheet-close')
console.log('0.7.3 · Missions, panel back, level-up from a real stage, saved profile and solo samples passed')
for(const lang of ['ru','en']){
  await page.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang)
  await page.reload()
  for(const [width,height] of [[320,568],[360,740],[412,892]]){
    await page.setViewportSize({width,height})
    const bad=await page.evaluate(()=>{
      const bad=[]
      for(let k=0;k<=100;k++){
        state.road=readRoad({best:Array(k).fill(5)});show('today')
        const end=document.querySelector('.road-wrap').getBoundingClientRect().bottom
        if(document.documentElement.scrollWidth>innerWidth+1||end>nav.getBoundingClientRect().top+1)bad.push([k,Math.round(end-nav.getBoundingClientRect().top)])
      }
      return bad
    })
    assert.deepEqual(bad,[],lang+' '+width+' home overflow '+JSON.stringify(bad.slice(0,6)))
  }
}
console.log('0.7.3 · Home stage controls fit 101 stops in two languages on three screen sizes')


await page.evaluate(()=>{state.week=readWeek(null);state.log={};show('today')})
await click('[data-tab=missions]')
await click('#shell-chip')
await click('[data-action=shop-back]')
assert.equal(await page.evaluate(()=>view),'missions')
await page.evaluate(()=>{state.log[dateKey(new Date())]={sets:1};render()})
await click('[data-goal="0"]')
assert(await page.locator('dialog.treasure[open]').isVisible())
await page.evaluate(()=>window.handleBack())
assert(await page.locator('[data-goal="0"]').isDisabled())
await page.evaluate(()=>{
  const monday=new Date(weekProgress().monday+'T12:00:00')
  for(let i=0;i<5;i++)state.week.opened[dateKey(shiftDate(monday,i))]=[1,1,1]
  render()
})
const beforeWeekly=await page.evaluate(()=>state.week.shells)
await click('.weekly-label')
assert(await page.locator('dialog.treasure[open]').isVisible())
await page.evaluate(()=>{window.handleBack();weekClick({chest:'gold'})})
assert.deepEqual(await page.evaluate(()=>[state.week.shells,state.week.shields]),[beforeWeekly+40,1])
console.log('0.7.3 · Return from shop and single claim via daily and weekly reward labels passed')



// 0.7.4 · Real touch targets, adaptive time and local audio assets.
await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>{localStorage.setItem(LANG_KEY,'ru');localStorage.removeItem(storageKey)})
await page.reload()
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{if(view==='welcome')leaveWelcome();show('today')})
await click('[data-tab=games]')
await page.waitForFunction(()=>!!music?.buffer,null,{timeout:5000})
const sounds=await page.evaluate(async()=>{
  await clipsReady;await trackReady
  const names=Object.keys(bank),buf=bank.shore
  const silent=names.filter(name=>!bank[name].getChannelData(0).some(v=>Math.abs(v)>.001))
  const loop=music.loop
  stopClips()
  const voiceClip=syllableFor('чу',0)
  const hitClip=tone('hit',5)
  const routed=voiceClip.buffer===bank.oo&&hitClip.buffer===bank.hit4
  voice.checked=false;stopClips('speech')
  const muted=!syllableFor('чи',1)&&!playing.has(voiceClip)&&playing.has(hitClip)
  sound.checked=false;stopClips();musicFollow()
  const stopped=!music&&!playing.size&&!tone('time')
  voice.checked=sound.checked=true;musicFollow()
  const resumed=music?.buffer===buf
  window.pauseIfPlaying()
  return [names.length,silent,Math.round(buf.duration*10),loop,routed,muted,stopped,resumed,!music]
})
assert.deepEqual(sounds,[27,[],1536,true,true,true,true,true,true])
console.log('0.7.4 · All 28 audio files decoded, music loop, independent voice mute and background stop passed')
await page.evaluate(()=>window.resumeSounds())
const activeRun=async id=>page.evaluate(id=>{
  stopRun();startFlow('single',[id],'medium');beginRun();startNow();clearInterval(run.tick)
},id)
for(const id of ['code','seats']){
  await activeRun(id)
  assert.equal(await page.locator('#run-clock.watching #tt').innerText(),'1:00')
  assert.equal(await page.locator('.study-card').count(),1)
  await click('.study-card')
  assert.deepEqual(await page.evaluate(()=>[run.q.show,clockHeld(),!!run.qTimer]),[false,false,false])
  const pick=await page.evaluate(()=>run.q.opts.find(o=>o!==run.q.answer))
  await click('#stage [data-a="'+pick+'"]')
  const left=await page.evaluate(()=>run.left)
  assert.equal(await page.locator('.chip-answer').count(),1)
  await click('[data-action=pause]')
  assert(await page.locator('.pause-box').isVisible())
  await click('[data-action=resume]')
  await click('.chip-answer')
  assert.deepEqual(await page.evaluate(()=>[run.left,run.wrong,run.correct,run.q.show,!!run.q.done]),[left,1,0,true,false])
}
await activeRun('flash')
const lights=await page.evaluate(()=>[...run.q.cells])
await click('#stage [data-a="'+lights[0]+'"]')
assert.deepEqual(await page.evaluate(()=>[run.q.found.size,run.q.show,!!run.qTimer,$('#run-clock').classList.contains('watching')]),[1,false,false,false])
await page.evaluate(()=>{run.left=9300;drawClock()})
assert.equal(await page.locator('#run-clock.low #tt').innerText(),'0:10')
await page.evaluate(()=>{run.left=3000;drawClock()})
assert.equal(await page.locator('#tbar').getAttribute('aria-valuenow'),'3')
await page.evaluate(()=>{run.left=5;run.lastTs=performance.now()-10;tick()})
assert.deepEqual(await page.evaluate(()=>[run.phase,$('#tt').textContent,run.wrong]),['over','0:00',0])
await page.evaluate(()=>{stopRun();show('today')})
console.log('0.7.4 · Direct card reveals, first light, frozen feedback, pause, skip, final seconds and zero passed')

for(const lang of ['ru','en']){
  await page.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang)
  await page.reload()
  for(const [width,height] of [[320,568],[360,740],[412,892]]){
    await page.setViewportSize({width,height})
    const bad=await page.evaluate(()=>{
      if(view==='welcome')leaveWelcome()
      sound.checked=vibe.checked=false
      Math.random=seeded(74)
      const bad=[]
      const check=label=>{
        const el=document.documentElement
        if(el.scrollWidth>innerWidth+1||el.scrollHeight>innerHeight+1)bad.push([label,el.scrollWidth,el.scrollHeight])
      }
      for(const game of GAMES){
        startFlow('single',[game.id],'medium');beginRun();startNow()
        for(const level of [0,9,19]){
          run.L=level;run.flower={hits:9,need:14};run.score=1000;run.combo=5
          renderRun();nextQuestion()
          const name=game.id+' '+level
          check(name+' start')
          const q=run.q
          if(game.id==='missing')q.hidden=true
          if(game.id==='switch')q.phase='find'
          if(['seats','code','flash'].includes(game.id))q.show=false
          if(game.id==='order')q.hidden=true
          if(game.id==='pair')q.selected=q.pair[0]
          drawStage()
          const key=q.answer??q.changed??q.odd
          const a=[...document.querySelectorAll('#stage [data-a]')].find(el=>!el.disabled&&el.dataset.a!==String(key))?.dataset.a
          if(game.id==='flash')q.found.add(Number(a))
          q.done={ok:false,a}
          drawStage();runHint();check(name+' hint')
        }
        stopRun()
      }
      show('today')
      for(let t=0;t<4;t++){
        showTreasure([9,12,15,40][t],t,t===3)
        const box=document.querySelector('dialog.treasure[open]')
        if(box.scrollHeight>innerHeight+1||getComputedStyle(box.querySelector('.earned')).opacity!=='1')bad.push(['reward',t])
        box.close()
      }
      return bad
    })
    console.log('0.7.4 layout',lang,width,bad.slice(0,8))
    assert.deepEqual(bad,[],lang+' '+width+' '+JSON.stringify(bad.slice(0,10)))
  }
}
console.log('0.7.4 · Start and hint layouts in 30 games at 3 levels, 2 languages, 3 sizes and 4 rewards passed')


// 0.7.5 · Results, chapter transitions and the Android audio bridge.
for(const lang of ['ru','en']){
  await page.evaluate(lang=>{localStorage.setItem(LANG_KEY,lang);localStorage.removeItem(storageKey)},lang)
  await page.reload()
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>{if(view==='welcome')leaveWelcome();show('today')})
  await click('[data-tab=games]')
  await page.waitForFunction(()=>!!music?.buffer,null,{timeout:5000})
  await page.waitForTimeout(140)
  assert.deepEqual(await page.evaluate(async()=>{
    window.pauseIfPlaying()
    const offset=musicOffset
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    unlockSound();await clipsReady
    const suspended=!music&&!tone('time')&&!playing.size
    window.resumeSounds()
    const track=music
    window.resumeSounds()
    return [suspended,offset>0,!!track&&track===music,musicOffset===offset]
  }),[true,true,true,true])
  for(const [width,height] of [[320,568],[360,740],[412,892]]){
    await page.setViewportSize({width,height})
    const errors=await page.evaluate(()=>{
      const bad=[]
      for(let c=1;c<=5;c++){
        const k=c*20-1
        state.road=readRoad({best:Array(k).fill(5)});state.room=readCabin(null,k)
        const pack=newPack(k)
        trip={k,id:pack.id,pack,answers:pack.seeds.map(()=>true),road:true}
        state.xp=0;state.seenLevel=1
        roadSave(trip,true);show('dock')
        const line=$('.arrival #chip-line'),button=$('.road-end>.btn-primary')
        if(!trip.greeted||!line||line.textContent.endsWith('.')||!button||!$('.room-prize'))bad.push([c,'contents'])
        if(c<5&&(+button.dataset.stop!==k+1||!button.textContent.includes(roads[c][0])))bad.push([c,'next stage'])
        if(![...playing].some(([node,channel])=>channel==='arrival'&&node.buffer===bank['arrive'+c]))bad.push([c,'sound'])
        const box=$('.arrival .bubble').getBoundingClientRect()
        if(document.documentElement.scrollWidth>innerWidth||$('.road-options').getBoundingClientRect().bottom>innerHeight||
           box.bottom>$('.arrival').getBoundingClientRect().bottom||line.scrollWidth>line.clientWidth+1)bad.push([c,'layout'])
        stopClips();show('dock')
        if(playing.size)bad.push([c,'replayed'])
        roadSave(trip,true);show('dock')
        if($('.arrival')||[...playing.values()].includes('arrival'))bad.push([c,'retry'])
      }
      return bad
    })
    assert.deepEqual(errors,[],lang+' '+width+' '+JSON.stringify(errors))
  }
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>{
    const k=19,pack=newPack(k)
    state.road=readRoad({best:Array(19).fill(5)});state.room=readCabin(null,k)
    trip={k,id:pack.id,pack,answers:pack.seeds.map(()=>true),road:true}
    state.xp=495;state.seenLevel=1;roadSave(trip,true);show('dock')
  })
  assert.equal(await page.evaluate(()=>!!$('dialog.level-up[open]')&&!trip.greeted),true)
  await click('.level-up .btn')
  await page.waitForFunction(()=>trip.greeted)
  assert.equal(await page.evaluate(()=>!!$('.arrival.talking')),true)
  await click('.arrival')
  assert.equal(await page.evaluate(()=>!$('.arrival.talking')&&$('#chip-line').textContent===$('#chip-line').dataset.full),true)
  await click('.room-prize')
  assert.equal(await page.evaluate(()=>view==='room'&&![...playing.values()].includes('arrival')),true)
  await click('[data-action=room-back]')
  assert.equal(await page.evaluate(()=>view==='today'&&!trip),true)
}
console.log('0.7.5 · Background guards, music position, five first crossings and retries, level-up, speech skip and room return passed')


}finally{await browser.close()}
})().catch(err=>{console.log(err.stack.slice(-1000));process.exitCode=1})
