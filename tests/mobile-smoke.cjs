// The phone check of the whole game. Every part opens its own page with an empty save, so parts run side by side.
// node tests/mobile-smoke.cjs [part ...] · env CHROME, CHROME_NO_SANDBOX, JOBS (pages at once, 4)
const { chromium } = require('playwright');
const assert=require('node:assert/strict')
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const root=mkdtempSync(join(tmpdir(),'brain-mobile-'))+'/';
console.log('Screenshots',root);
const parts=[]
const part=(name,run)=>parts.push([name,run])
const home=pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href
// The page knows every right answer as a list of taps. A board that is still being shown opens for the answer at once.
const helpers=require('./moves.cjs')+`
window.movesOf=movesOf;window.missOf=missOf;
window.hostOf=name=>name==='trip'?[trip,trip.id]:name==='practice'?[practice,practice.items[practice.index].id]:name==='run'?[run,run.def.id]:name==='cup'?[cup,cup.id]:[welcome,welcome.id];
window.openBoard=(q,id)=>{if('show' in q)q.show=false;if(id==='missing')q.hidden=true;if(id==='switch')q.phase='find'};
window.planTaps=(name,ok)=>{const [h,id]=hostOf(name),q=h.q;clearTimeout(h.timer);if(name==='run')cancelQuestionTimer();openBoard(q,id);name==='run'?drawStage():h.paint();return (ok?movesOf:missOf)(id,q).map(String)};
`
async function open(browser,name,log){
 const context=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU'})
 await context.addInitScript(helpers)
 const page=await context.newPage()
 page.on('pageerror',err=>{log.push('page error '+err.stack);process.exitCode=1})
 await page.goto(home)
 await page.waitForTimeout(200)
 // 0.12 · The campfire opens once a day after the first finished lesson. The part «fire» checks it, the others start with it seen.
 await page.evaluate(()=>{state.fireDay=dateKey(new Date())})
 // 0.11 · The old board leaves before the next one comes in, so a step to the next task takes a moment.
 const settled=()=>page.waitForFunction(()=>!trip?.leaving,null,{timeout:3000,polling:20})
 const click=async selector=>{await page.locator(selector).first().tap({timeout:3000});await settled()}
 // 0.10 · The branch is home: the card under it starts the current lesson. The rule screen shows only for a new game.
 const launch=async()=>{await page.evaluate(()=>show('today'));await click('.branch-card [data-stop]')}
 const begin=async()=>{await launch();if(await page.evaluate(()=>view)==='landing')await click('[data-action=sail]')}
 // A right answer moves on by itself after a moment. The test does not wait for it.
 const go=async()=>{await page.evaluate(()=>onward());await settled()}
 const back=()=>page.evaluate(()=>window.handleBack())
 const tutorTap=id=>click('[data-action="welcome-'+id+'"]')
 if(name!=='welcome')await page.evaluate(()=>{if(view==='welcome')leaveWelcome()})
 // Answers the open board with real taps, right or wrong.
 // A lesson mixes games. Before a game the player has not met, its rule is shown with one button.
 const ready=async()=>{
  const seen=await page.waitForFunction(()=>view!=='task'?'other':document.querySelector('#trip-board')?'board':document.querySelector('main .btn-primary')&&!trip?.leaving?'rule':'',null,{timeout:3000,polling:20})
  if(await seen.jsonValue()==='rule'){await click('main .btn-primary');await page.waitForSelector('#trip-board',{timeout:3000})}
 }
 const solve=async(name='trip',ok=true,scope='')=>{if(name==='trip')await ready();for(const a of await page.evaluate(([name,ok])=>planTaps(name,ok),[name,ok]))await click(scope+'[data-a="'+a+'"]:enabled')}
 return {context,page,click,solve,ready,launch,begin,go,back,tutorTap,out:root+name+'-',console:{log:(...a)=>log.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '))}}
}

part('welcome',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
const fitsWelcome=async label=>assert.deepEqual(await page.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth+1,document.documentElement.scrollHeight<=innerHeight+1]),[true,true],'welcome overflow '+label)
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(300)
 await page.screenshot({path:out+'welcome'+width+'.png',fullPage:true})
 await fitsWelcome(width)
}
await page.setViewportSize({width:320,height:568})
// Five games by five boards. The first two boards wait for the real timer, a miss included.
await tutorTap('go')
await page.waitForFunction(()=>welcome.phase==='play')
for(let game=0;game<5;game++){
 await page.waitForFunction(g=>welcome.i===g&&welcome.n===0&&!!document.querySelector('.meet-rule'),game)
 for(let i=0;i<5;i++){
  await fitsWelcome('board '+game+' '+i)
  const miss=game===0&&i===1
  await solve('welcome',!miss,'#trip-board ')
  assert.equal(await page.evaluate(()=>welcome.q.done.ok),!miss)
  await fitsWelcome('answer '+game+' '+i)
  if(!game&&i<2)await page.waitForFunction(n=>welcome.n===n&&!welcome.q.done,i+1)
  else await page.evaluate(()=>{clearTimeout(welcome.timer);meetNext()})
 }
}
await page.waitForFunction(()=>welcome.phase==='ready'&&!!document.querySelector('[data-action="welcome-road"]'))
await fitsWelcome('ready')
await page.screenshot({path:out+'success.png'})
assert.deepEqual(await page.evaluate(()=>[state.introduced,state.days.size,state.review.length,Object.keys(state.records).length,state.road.best.length,state.xp]),[true,0,0,0,0,0])
assert.equal(await page.evaluate(()=>MEET_GAMES.every(id=>state.mentor.levels[id])),true)
await tutorTap('road')
assert.equal(await page.evaluate(()=>view),'today')
await page.reload()
assert.equal(await page.evaluate(()=>view),'today')
const oldProgress=await page.evaluate(()=>localStorage.getItem(storageKey))
await page.evaluate(()=>settingsButton.click())
await click('#learn-again')
await page.waitForTimeout(330)
assert.equal(await page.evaluate(()=>view),'welcome')
await back()
assert.deepEqual(await page.evaluate(()=>[view,sheetOpen,localStorage.getItem(storageKey)]),['today',true,oldProgress])
await click('#sheet-close')
await page.evaluate(()=>localStorage.removeItem(storageKey))
await page.reload()
await tutorTap('out')
await page.reload()
assert.equal(await page.evaluate(()=>view),'today')
await page.setViewportSize({width:360,height:740})
console.log('First launch: five games, a miss, saved steps, first branch, replay from settings and skip passed')
})

part('games-fit',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
})

part('basics',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.emulateMedia({reducedMotion:'no-preference'})
await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>show('today'))
await click('[data-tab=progress]')
await click('[data-action="colors"]')
await page.waitForTimeout(380);await page.screenshot({path:out+'album.png'})
await click('[data-action="back-tab"]')
await click('[data-tab=games]')
assert.equal(await page.locator('.band').count(),5)
await click('[data-band=attention]')
assert.equal(await page.locator('.band.open [data-game]').count(),await page.evaluate(()=>GAMES.filter(g=>g.area==='attention').length))
await page.waitForTimeout(380);await page.screenshot({path:out+'games.png'})
await page.evaluate(()=>{openBand=GAME.change.area;show('games')});await click('[data-game=change]')
await page.waitForTimeout(300)
console.log('audio',await page.evaluate(()=>[audio?.state,!!fx,cueNames.length]))
await click('.landing-rule')
await click('[data-action=begin]')
await page.waitForSelector('#stage [data-a]',{timeout:5000})
const original=await page.evaluate(()=>({coins:run.q.coins,answer:run.q.answer}))
await solve('run',false)
await page.evaluate(()=>finishRun())
await page.waitForTimeout(380);await page.screenshot({path:out+'score.png'})
const withoutReview=()=>page.evaluate(()=>{const data=JSON.parse(localStorage.getItem(storageKey));delete data.review;return data})
const saved=await withoutReview()
assert.equal(await page.evaluate(()=>loadProgress().review[0].id),'change')
await click('[data-action=practice]')
assert.deepEqual(await page.evaluate(()=>({coins:practice.q.coins,answer:practice.q.answer})),original)
await solve('practice',false)
await click('[data-action=practice-again]')
await solve('practice')
await click('[data-action=practice-next]')
assert.deepEqual(await withoutReview(),saved)
assert.equal(await page.evaluate(()=>loadProgress().review.length),0)
console.log('practice OK')
await page.evaluate(()=>show('today'))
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
})

part('islands',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.evaluate(()=>{startFlow('single',['flash'],'medium');beginRun();startNow();award(true);finishRun();show('progress')});await click('.me-stats>summary');await click('[data-history]');await page.waitForTimeout(400);await page.waitForTimeout(380);await page.screenshot({path:out+'progress.png'})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>show('games'))
await click('.games-more [data-action=chart]')
for(let j=0;j<5;j++){
 await click('[data-island="'+j+'"]')
 await page.screenshot({path:out+'isle'+j+'.png'})
}
await click('[data-island="3"]')
await click('[data-visit="arith"]')
await page.screenshot({path:out+'landing.png'})
await click('[data-action="sail"]')
for(let j=0;j<5;j++){
 await solve()
 if(j===1){
  await page.reload()
  await page.evaluate(()=>show('games'))
  await click('.games-more [data-action=chart]')
  await click('[data-visit="arith"]')
  await click('[data-action="sail"]')
  assert.equal(await page.evaluate(()=>trip.answers.length),2)
  continue
 }
 await go()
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
await page.locator('#speech-level').fill('20')
await page.waitForTimeout(240)
await page.screenshot({path:out+'settings.png'})
assert.equal(await page.evaluate(()=>!!fx&&cueNames.length),9)
// 0.12 · A muted sound shows no leaves and a grey row. Its slider still works and turns the sound back on.
const rows=()=>page.evaluate(()=>['effects-level','speech-level'].map(id=>$('#'+id).closest('.set-row').classList.contains('off')))
await click('#mute')
assert.deepEqual(await rows(),[true,true])
await click('#mute')
await click('.toy-chip')
assert.deepEqual(await rows(),[false,true])
await click('#sheet-close')
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.effectsVolume,state.speechVolume,state.voice]),[40,20,false])
console.log('sound settings and island dialogue passed')
await page.emulateMedia({reducedMotion:'reduce'})

console.log('islands OK')
})

part('islands-fit',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
    for(const a of q.prints||[q.answer??q.pair?.[1]??q.odd??q.changed??0])tripPick(String(a))
    check(id+j)
   }
   leaveTrip()
  }
 }
 return issues
})
console.log('island layouts',width,bad);assert.deepEqual(bad,[])
}
})

part('favorites',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.emulateMedia({reducedMotion:'reduce'})
await page.setViewportSize({width:320,height:568})
await page.evaluate(()=>{openBand='spatial';show('games')})
await click('[data-game=path]')
await click('[data-action=favorite]')
await click('[data-action=begin]')
await page.evaluate(()=>{if(run?.phase==='count')startNow()})
const route=await page.evaluate(()=>({seed:run.seed,answer:run.q.answer,n:run.q.n}))
await click('[data-a="'+((route.answer+1)%(route.n**2))+'"]')
await page.waitForSelector('.route-trace')
await page.screenshot({path:out+'trace.png'})
await page.evaluate(()=>finishRun())
await page.reload()
await click('[data-tab=games]')
await click('[data-band=star]')
assert.equal(await page.locator('.band.open [data-game]').count(),1)
await page.screenshot({path:out+'favorites.png'})
await click('[data-action=review]')
assert.equal(await page.evaluate(()=>practice.items[0].seed),route.seed)
await click('[data-a="'+route.answer+'"]')
assert.equal(await page.evaluate(()=>loadProgress().review.some(m=>m.id==='path')),false)
await click('[data-action=practice-exit]')
if(!await page.locator('.band.open [data-game=path]').count())await click('[data-band=star]')
await click('.band.open [data-game=path]')
await click('[data-action=favorite]')
await click('[data-action=quit]')
assert.equal(await page.locator('[data-band=star]').count(),0)
console.log('Real taps, favorites, route replay after reload and review removal passed')
})

part('mail',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>show('today'))
await click('[data-tab=progress]')
await click('[data-action=mail]')
await page.screenshot({path:out+'mail.png'})
await click('[data-letter="0"]')
await page.screenshot({path:out+'mail-intro.png'})
await click('[data-action=sail]')
await click('[data-action=ready-now]')
await solve()
await page.reload()
await click('[data-tab=progress]')
await click('[data-action=mail]')
await click('[data-letter="0"]')
await click('[data-action=sail]')
assert.equal(await page.evaluate(()=>trip.answers.length),1)
for(let j=1;j<5;j++){
 await click('[data-action=ready-now]')
 await solve()
 await go()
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
      for(const a of movesOf(trip.id,trip.q))tripPick(String(a))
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
assert(await page.evaluate(()=>document.querySelector('.branch-card').getBoundingClientRect().bottom<=nav.getBoundingClientRect().top+1))
})

part('cup',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.setViewportSize({width:360,height:740})
await click('[data-tab=progress]')
await click('[data-action=friends]')
await click('[data-action=duel]')
await page.screenshot({path:out+'cup.png'})
// The list of games opens on one skill, the others unfold by a tap.
const pool=async id=>{if(!await page.evaluate(id=>document.querySelector('[data-pool='+id+']').closest('details').open,id))await click('details:has([data-pool='+id+'])>summary');await click('[data-pool='+id+']')}
await click('[data-slot="1"]')
await pool('pair')
await click('[data-length="7"]')
assert.equal(await page.evaluate(()=>cup.ids[1]),'pair')
await click('[data-length="3"]')
await click('[data-action=cup-pick]')
await pool('flash')
await click('[data-action=cup-new]')
for(let i=0;i<3;i++){
 for(let j=0;j<2;j++){
  if(i===0&&j===1){
    await page.screenshot({path:out+'pass.png'})
    await page.reload()
    await click('[data-tab=progress]')
    await click('[data-action=friends]')
    await click('[data-action=duel]')
    await click('[data-action=cup-resume]')
  }
  await click('[data-action=cup-play]')
  await solve('cup',!(i===0&&j===1))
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
})

part('garden',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.setViewportSize({width:360,height:740})
await page.evaluate(()=>{localStorage.removeItem(storageKey)})
await page.reload()
await tutorTap("out")
await click('[data-tab=progress]')
await click('[data-action=garden]')
await page.screenshot({path:out+'goal.png'})
await page.locator('[data-flower]').last().tap()
const target=await page.evaluate(()=>gardenGoal().id)
await click('[data-grow]')
await click('[data-action=begin]')
await page.evaluate(()=>{if(run?.phase==='count')startNow()})
await page.evaluate(()=>{award(true);award(true);finishRun()})
assert.equal(await page.evaluate(()=>state.garden.goal.hits),2)
await page.reload()
await click('[data-tab=progress]')
await click('[data-action=garden]')
assert.equal(await page.locator('[data-flower]').count(),0)
await click('[data-grow]')
await click('[data-action=begin]')
await page.evaluate(()=>{if(run?.phase==='count')startNow()})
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
})

part('free',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
       openBoard(q,game.id)
       const bad=missOf(game.id,q).map(String);for(const a of bad)game.pick(q,a)
       q.done={ok:false,a:bad.at(-1)}
       const note=explainPick(game.id,q)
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
 await solve('practice')
 assert.equal(await page.evaluate(()=>practice.q.done.ok),true)
 await click('[data-action=practice-exit]')
}
})

part('coast',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
})

part('road',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.emulateMedia({reducedMotion:'reduce'})
// The clock of a lesson must not run out while the test taps.
const answerAll=async(from,to)=>{for(let j=from;j<to;j++){
  await solve('trip',true,'#trip-board ')
  assert.equal(await page.evaluate(()=>trip.q.done?.ok),true)
  await go()
}}
await page.evaluate(()=>{state.road=readRoad(null);state.mentor=readMentor(null);state.plays={...state.plays,flash:0};persist();show('today')})
assert.equal(await page.locator('.stop-hit').count(),5)
await launch()
assert.equal(await page.evaluate(()=>view),'landing','a new game shows its rule once')
await click('[data-action=sail]')
const len=await page.evaluate(()=>taskCount(trip))
await answerAll(0,2)
await page.reload()
await begin()
assert.equal(await page.evaluate(()=>trip.answers.length),2)
await answerAll(2,len)
assert.equal(await page.evaluate(()=>state.road.best[0]),5)
assert.equal(await page.evaluate(()=>view),'dock')
assert.match(await page.locator('.hung').getAttribute('aria-label'),new RegExp('^Верно 100%(, время \\d:\\d\\d)?, опыт плюс '+await page.evaluate(()=>state.xp)+'$'))
// 0.11.2: items lie in the chests, the result itself gives none.
assert.equal(await page.evaluate(()=>cabinOwned().length),0)
await click('[data-action=chart]')
assert.deepEqual(await page.evaluate(()=>[view,roadCurrent(),state.road.draft]),['today',1,null])
// The surprise of the day: named on the card, paid once.
await page.evaluate(()=>{state.road.surprise={day:dateKey(new Date()),k:1,paid:false};persist();show('today')})
assert.match(await page.locator('.branch-card').textContent(),/Сегодня \+20 ракушек/)
const wallet=await page.evaluate(()=>state.week.shells)
await begin()
// A lesson can also hide one golden task, it pays its own shells.
const golden=await page.evaluate(()=>trip.pack.gold>0?GOLD_SHELLS:0)
await answerAll(0,await page.evaluate(()=>taskCount(trip)))
assert.equal(await page.locator('.dock .surprise-note').count(),1)
assert.deepEqual(await page.evaluate(()=>[state.road.surprise.paid,state.week.shells]),[true,wallet+20+golden])
await click('[data-action=chart]')
// A finished lesson can be played again and changes nothing in the open one.
await page.evaluate(()=>{const r=state.road;r.packs[2]=newPack(2);r.draft={k:2,answers:[true]};persist();show('today')})
await click('.stop-hit[data-lesson="0"]')
assert.equal(await page.locator('.branch-card [data-stop="0"]').count(),1)
await click('.branch-card [data-stop="0"]')
assert.deepEqual(await page.evaluate(()=>[view,trip.k,trip.answers.length]),['task',0,0])
await answerAll(0,1)
await back()
assert.deepEqual(await page.evaluate(()=>[view,state.road.draft]),['today',{k:2,answers:[true]}])
// A lesson that is still ahead only says so.
await click('.stop-hit[data-lesson="4"]')
assert.equal(await page.evaluate(()=>view+pickedStop),'todaynull')
await click('[data-gift="0"]')
assert.equal(await page.evaluate(()=>state.road.gifts.length),0)
console.log('First win on the branch, reload, percent and time, surprise, replay and locked stops passed')
// The end of a branch: chest once, then the next branch, then the list of places.
await page.evaluate(()=>{state.road=readRoad({schema:2,best:[5,5,5,5,5],gifts:[]});persist();show('today')})
const purse=await page.evaluate(()=>state.week.shells)
await click('.branch-card [data-gift="0"]')
assert(await page.locator('dialog.treasure[open]').isVisible())
await page.evaluate(()=>document.querySelector('dialog.treasure[open]').querySelector('button.btn').click())
await page.waitForFunction(()=>!document.querySelector('dialog.treasure[open]'))
assert.deepEqual(await page.evaluate(()=>[state.road.gifts,state.week.shells]),[[0],purse+20])
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.road.gifts,state.week.shells]),[[0],purse+20])
await page.evaluate(()=>{restBranch=0;show('today')})
await click('[data-next-branch]')
await page.waitForFunction(()=>homeBranch()===1)
await click('.to-places')
// Only places that are open have branch numbers. The rest are a quiet line with a picture.
assert.deepEqual(await page.evaluate(()=>[document.querySelectorAll('.place-leaves button').length,document.querySelectorAll('.place-list li.far').length]),[4,4])
await click('[data-branch="3"]')
assert.equal(await page.evaluate(()=>homeBranch()),3)
await click('[data-home-branch]')
assert.equal(await page.evaluate(()=>homeBranch()),1)
console.log('Branch chest once, next branch and the list of places passed')
for(const lang of ['ru','en']){
 await page.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang);await page.reload()
 for(const [width,height] of [[320,568],[360,740],[412,892]]){
  await page.setViewportSize({width,height})
  const errors=await page.evaluate(()=>{
   const errors=[]
   for(let L=0;L<20;L++)for(const done of [0,3,5]){
     state.road=readRoad({schema:2,best:Array(L*5+done).fill(5),gifts:Array.from({length:L},(_,i)=>i)});viewBranch=restBranch=pickedStop=null;show('today')
     const top=nav.getBoundingClientRect().top,card=document.querySelector('.branch-card').getBoundingClientRect()
     if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)errors.push([L,done,'page'])
     if(card.bottom>top+1||card.left<0||card.right>innerWidth)errors.push([L,done,'card'])
     for(const e of document.querySelectorAll('.stop-hit,.walker,.to-places')){const b=e.getBoundingClientRect();if(b.left<-1||b.right>innerWidth+1||b.bottom>card.top+30)errors.push([L,done,e.className,Math.round(b.left),Math.round(b.right),Math.round(b.bottom-card.top)])}
     for(const e of document.querySelectorAll('.branch-card h2,.branch-card p,.where h1,.where p'))if(e.scrollWidth>e.clientWidth+1)errors.push([L,done,'text',e.textContent])
   }
   return errors
  })
  assert.deepEqual(errors,[],lang+' '+width+' '+JSON.stringify(errors.slice(0,8)))
 }
}
await page.evaluate(()=>{localStorage.setItem(LANG_KEY,'ru');state.road=readRoad({schema:2,best:[5],gifts:[]});persist()});await page.reload()
await page.setViewportSize({width:360,height:740})
console.log('20 branches fit in two languages on three screen sizes')
await click('[data-tab=progress]');await click('[data-action=shop]');await click('[data-action=studio]')
await click('[data-fit="1"]')
await page.screenshot({path:out+'studio.png'})
assert.equal(await page.locator('[data-action=wear]').count(),0)
assert.equal(await page.evaluate(()=>shownTheme()),0)
await page.evaluate(()=>{storeEvent({type:'purchase',status:'purchased',token:'smoke'})})
await click('[data-action=wear]')
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.road.theme,shownTheme(),state.road.best]),[1,1,[5]])
console.log('Studio, locked theme and bought theme passed')
})

part('new-games-fit',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
})

part('coach',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
await solve('practice')
assert.equal(await page.evaluate(()=>state.review.length),0)
await click('[data-action=practice-next]')
assert.equal(await page.evaluate(()=>view),'coach')
const planned=await page.evaluate(()=>state.plan.ids)
await click('[data-action=daily]')
assert.deepEqual(await page.evaluate(()=>flow.ids),planned)
await click('[data-action=begin]')
await page.evaluate(()=>{if(run.phase==='count')startNow()})
await solve('run')
assert.equal(await page.evaluate(()=>run.correct),1)
await page.evaluate(()=>finishRun())
await page.reload()
await click('[data-tab=missions]');await click('[data-action=resume-training]')
assert.equal(await page.evaluate(()=>planLocked(dateKey(new Date()))),true)
assert.deepEqual(await page.evaluate(()=>[flow.i,flow.ids]),[1,planned])
await click('[data-action=quit]')
console.log('Coach selected a repeat and an older game, reviewed exact board, started and resumed the right round')
})

part('new-games',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
for(const id of ['seats','shoal','vault','ferry','inlay']){
  await page.evaluate(id=>startFlow('single',[id],'medium'),id)
  await click('[data-action=free]')
  await page.evaluate(()=>freeBoard(19))
  if(id==='seats'){
    // The bus plays by itself here too: two passengers change places, then the curtains close. It can be seen again.
    for(let i=0;i<2;i++){
      await page.waitForFunction(()=>practice.q.moved&&practice.q.show,null,{timeout:6000})
      await page.waitForFunction(()=>!practice.q.show,null,{timeout:3000})
      if(!i)await click('[data-action=hide-again]')
    }
  }
  await solve('practice',false)
  assert.equal(await page.evaluate(()=>practice.q.done.ok),false)
  await click('[data-action=practice-again]')
  await solve('practice')
  assert(await page.evaluate(()=>practice.q.done.ok))
  await click('[data-action=practice-exit]')
  await click('[data-action=quit]')
}
console.log('All five new games passed touch, mistake, repeat and untimed play')
})

part('room',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.road=readRoad(null);state.kept=[];state.room=readCabin(null,[],[]);show('today')})
await click('[data-tab=progress]')
await click('[data-action=cabin]')
for(const [width,height] of [[320,568],[360,740],[412,892]]){
 await page.setViewportSize({width,height})
 for(const j of [0,1,2,3,4]){
  const issues=await page.evaluate(j=>{
   state.road.theme=j===2?1:0;state.road.gifts=Array.from({length:j*5},(_,i)=>i);state.room=Array(5).fill(j)
   const errors=[]
   for(let i=4;i>=0;i--)for(let k=4;k>=0;k--){
    room.i=i;room.j=k;renderRoom()
    const html=document.documentElement
    // The smallest phone scrolls the cabin, the others see it whole.
    if(innerHeight>600&&html.scrollHeight>innerHeight+1||html.scrollWidth>innerWidth+1)errors.push([i,k,html.scrollWidth,html.scrollHeight])
   }
   room.i=0;room.j=j;renderRoom();return errors
  },j)
  assert.deepEqual(issues,[])
  await page.screenshot({path:out+'room'+width+j+'.png',fullPage:true})
 }
}
await page.setViewportSize({width:320,height:568})
console.log('room layouts done')
// A branch chest gives its item: the item rises over the chest and one tap takes it to the cabin.
await page.evaluate(()=>{room=null;trip=null;state.road=readRoad({schema:2,best:Array(5).fill(5),gifts:[]});state.kept=[];state.room=[0,0,0,0,0];show('today')})
await click('[data-gift="0"].btn')
await page.waitForSelector('.treasure[open] .to-room',{state:'visible'})
assert.match(await page.locator('#prize-name').textContent(),/Маяк/)
await page.waitForFunction(()=>getComputedStyle(document.querySelector('.to-room')).visibility==='visible')
await page.screenshot({path:out+'prize.png'})
await click('.to-room')
assert.deepEqual(await page.evaluate(()=>[room.i,room.j,cabinOwned().length,state.road.gifts.join(),document.querySelectorAll('.treasure[open]').length]),[3,1,1,'0',0])
assert.equal(await page.evaluate(()=>view),'room')
// One tap is enough: the item is already in its place, saved, and not marked as new.
assert.deepEqual(await page.evaluate(()=>[state.room.join(),JSON.parse(localStorage.getItem(storageKey)).room.join(),document.querySelectorAll('.room-preview').length,state.unseen.length]),['0,0,0,1,0','0,0,0,1,0',0,0])
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>view),'today')
// An 0.11.0 save with ten opened chests: Chip says once what turned up, new items carry a dot until they are looked at.
await page.evaluate(()=>{
 state.road=readRoad({schema:2,best:Array(50).fill(5),gifts:[0,1,2,3,4,5,6,7,8,9]});state.room=[0,0,0,0,0];persist()
 const s=JSON.parse(localStorage.getItem(storageKey));delete s.kept;delete s.unseen;localStorage.setItem(storageKey,JSON.stringify(s))
})
await page.reload()
const fresh=await page.evaluate(()=>state.unseen.length)
assert(fresh>1)
await click('[data-tab=progress]')
assert.equal(await page.locator('[data-action=cabin] i').count(),1)
await click('[data-action=cabin]')
assert.equal(await page.locator('#chip-line').getAttribute('data-full'),'Я разобрал старые сундуки. Смотри, что нашлось')
assert(await page.locator('.room-tabs i.new').count()>0)
await page.evaluate(()=>{for(let i=0;i<5;i++)for(let j=0;j<5;j++){room.i=i;room.j=j;renderRoom()}})
assert.deepEqual(await page.evaluate(()=>[state.unseen.length,document.querySelectorAll('.cabin i.new').length]),[0,0])
await page.evaluate(()=>{room=null;show('progress')})
assert.equal(await page.locator('[data-action=cabin] i').count(),0)
// A chest whose item was already given in 0.11.0 is not empty: it holds the next missing item.
await page.evaluate(()=>{state.road.best=Array(55).fill(5);show('today')})
const had=await page.evaluate(()=>{const p=cabinGifts.find(p=>p.from===10);return [cabinAllowed(p.i,p.j),cabinOwned().length]})
assert.equal(had[0],true)
await click('[data-gift="10"].btn')
await page.waitForFunction(()=>{const b=document.querySelector('.treasure[open] .to-room');return b&&getComputedStyle(b).visibility==='visible'})
assert.equal(await page.evaluate(()=>cabinOwned().length),had[1]+1)
await click('.to-room')
await page.reload()
assert.equal(await page.evaluate(()=>cabinOwned().length),had[1]+1)
await page.evaluate(()=>{
 state.road=readRoad({best:[5],draft:{k:1,answers:[true,false]}})
 state.kept=['0/1'];state.room=readCabin(null,[],state.kept);persist();show('today')
})
await click('[data-tab=progress]')
await click('[data-action=cabin]')
await click('[data-decor="2"]')
assert.equal(await page.locator('[data-action=room-set]').count(),0)
await click('[data-decor="1"]')
await click('[data-action=room-set]')
await page.reload()
assert.deepEqual(await page.evaluate(()=>state.room),[1,0,0,0,0])
await click('[data-tab=progress]')
await page.locator('[data-action=cabin]').scrollIntoViewIfNeeded()
await page.screenshot({path:out+'room-home.png'})
await click('[data-action=cabin]')
await click('[data-action=room-next]')
assert.deepEqual(await page.evaluate(()=>[room.i,room.j]),[3,1])
assert.match(await page.locator('.cabin').textContent(),/Лежит в сундуке\. Тихая бухта, ветка 1/)
await click('[data-action=room-map]')
assert.equal(await page.evaluate(()=>view),'today')
// The chest of a closed branch cannot be seen yet, so the map stays with Chip. An open branch with a waiting chest is shown.
await page.evaluate(()=>{enterRoom({i:4,j:2})})
await click('[data-action=room-map]')
assert.deepEqual(await page.evaluate(()=>[view,viewBranch,branchView().L===homeBranch(),branchView(19).open]),['today',null,true,false])
const saved=await page.evaluate(()=>{const s=JSON.stringify(state.road);state.road=readRoad({schema:2,best:Array(55).fill(5),gifts:[0,1,2,3,4,5,6,7]});const p=cabinGifts.find(p=>p.from===9);enterRoom(p);return s})
await click('[data-action=room-map]')
assert.deepEqual(await page.evaluate(()=>[view,branchView().L,branchView(9).open]),['today',9,true])
await page.evaluate(s=>{state.road=readRoad(JSON.parse(s));viewBranch=null;persist();render()},saved)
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
})

part('chest',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
await page.evaluate(()=>{state.road.surprise={day:dateKey(new Date()),k:3,paid:false};state.mentor=readMentor(null);state.plays={};state.review=[];persist();show('today')})
await begin()
const startBoard=await page.evaluate(()=>trip.board),total=await page.evaluate(()=>taskCount(trip))
for(let j=0;j<total;j++){
 await solve('trip',j>0,'#trip-board ')
 if(!j){
   assert(await page.locator('.oops').isVisible())
   assert(await page.evaluate(()=>gridMessage(trip.q).includes('❌')))
   await page.screenshot({path:out+'chip-help.png'})
   await click('.oops [data-action=onward]')
 }else await go()
 if(j===1){
   const b=await page.evaluate(()=>trip.board)
   await page.reload();await begin()
   assert.deepEqual(await page.evaluate(()=>trip.board),b)
 }
}
// 0.12 · The missed board comes back before the result, and the lesson ends only when it is solved.
assert.equal(await page.evaluate(()=>view),'task','a miss is not the end of the lesson')
await click('[data-action=fix-go]')
const returned=()=>page.evaluate(()=>[trip.id,movesOf(trip.id,trip.q),trip.answers.length])
const again=await returned()
assert.equal(again[0],startBoard.id,'the missed game comes back with a new board')
await page.reload();await begin()
if(await page.locator('[data-action=fix-go]').count())await click('[data-action=fix-go]')
assert.deepEqual(await returned(),again,'the return survives a restart')
await solve('trip',true,'#trip-board ')
await go()
const xp=await page.evaluate(()=>state.xp)
assert(xp>0)
assert.equal(await page.locator('[data-action=dock-retry]').count(),0)
assert.deepEqual(await page.evaluate(()=>[view,state.xp,state.road.best[0]]),['dock',xp,4])
await page.evaluate(()=>show('progress'))
await page.fill('#nickname','ashap')
await page.locator('#nickname').blur()
await page.reload()
assert.equal(await page.evaluate(()=>state.nickname),'ashap')
console.log('Full-screen chest, Android back, exact retry, XP, nickname and saved journey passed')
})

part('mixed',async({page,click,solve,ready,launch,begin,go,back,tutorTap,out,console})=>{
// 0.7.1 · The checkpoint uses five actual games, including a mid-stage reload.
await page.setViewportSize({width:320,height:568})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{
 state.road=readRoad({best:[5,5,4,5]});state.review=[];state.xp=0;persist();show('today')
})
await launch()
const size=await page.evaluate(()=>trip.pack.ids.length)
assert(size>=6,'a mixed lesson has more than five tasks')
assert.equal(await page.evaluate(()=>view),'task')
const areas=await page.evaluate(()=>trip.pack.ids.map(id=>GAME[id].area))
assert.equal(new Set(areas).size,5)
for(let j=0;j<size;j++){
 if(j===2){
   await ready()
   const before=await page.evaluate(()=>trip.board)
   await page.reload()
   await begin()
   await ready()
   assert.deepEqual(await page.evaluate(()=>trip.board),before)
 }
 await solve('trip',true,'#trip-board ')
 assert.equal(await page.evaluate(()=>trip.q.done.ok),true)
 await go()
}
assert.deepEqual(await page.evaluate(()=>[state.xp===state.xpHistory[0].xp,state.road.best[4],view]),[true,5,'dock'])
await click('[data-action=chart]')
assert.equal(await page.evaluate(()=>giftReady(0)&&homeBranch()),0)
await page.evaluate(()=>{state.road=readRoad({best:Array(100).fill(5),chests:[0,1,2,3,4,5,6,7,8,9]});persist();show('today')})
assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.branch-card [data-finals]')].length),1)
await click('[data-finals]')
await click('[data-action=sail]')
const startFinal=await page.evaluate(()=>trip.board)
await page.reload();await click('[data-finals]');await click('[data-action=sail]')
assert.deepEqual(await page.evaluate(()=>trip.board),startFinal)
await page.evaluate(()=>window.handleBack())
assert.equal(await page.evaluate(()=>view),'today')
console.log('0.7.1 · Mixed lesson taps, exact continuation, week route and back passed')
})

for(const only of ['ru','en'])part('journey-'+only,async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
// Render every board and every success screen in both languages on the compact display.
for(const lang of [only]){
 await page.evaluate(lang=>{localStorage.setItem(LANG_KEY,lang)},lang)
 await page.reload()
 await page.setViewportSize({width:320,height:568})
 const issues=await page.evaluate(()=>{
  const bad=[],check=name=>{
   const el=document.documentElement;
   if(el.scrollWidth>innerWidth+1||el.scrollHeight>innerHeight+1)bad.push([name,el.scrollWidth,el.scrollHeight])
  }
  state.sound=false;state.vibe=false;
  Math.random=seeded(71);state.plays={};
  state.road=readRoad(null)
  for(let k=0;k<100;k++){
    const pack=newPack(k)
    const t=trip={k,id:pack.id,pack,answers:[],road:true}
    show('landing');check('landing '+k)
    for(let i=0;i<pack.ids.length;i++){
      show('task')
      // A game the player has not met shows its rule first.
      if(!document.querySelector('#trip-board')){check('rule '+k+' '+pack.ids[i]);main.querySelector('.btn-primary').click()}
      const q=t.q
      openBoard(q,t.id)
      t.paint()
      check('task '+k+' '+t.id)
      for(const a of movesOf(t.id,q))tripPick(String(a))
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
})

part('misses',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
   openBoard(q,id)
   practice.paint()
   for(const a of missOf(id,q))practicePick(String(a))
   const el=document.documentElement
   if(!q.done||q.done.ok||el.scrollWidth>innerWidth+1||el.scrollHeight>innerHeight+1||/undefined|NaN/.test(el.innerText))bad.push([id,stage,el.scrollHeight,el.scrollWidth,q.done?.ok])
  }
  return bad
 })
 assert.deepEqual(details,[],lang+' practice errors '+JSON.stringify(details.slice(0,4)))
}
})

part('follow-up',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
// Verify the whole follow-up loop, with no external share or reward.
await page.evaluate(()=>localStorage.setItem(LANG_KEY,'ru'))
await page.reload()
await page.setViewportSize({width:320,height:568})
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{
 if(view==='welcome')leaveWelcome()
 state.mentor=readMentor(null);state.vibe=false;state.sound=false
 state.review=[{id:'ferry',stage:19,seed:77}]
 state.road=readRoad({best:Array(52).fill(5),chests:[0,1,2,3,4]})
 Object.defineProperty(navigator,'share',{configurable:true,value:async({text})=>{
  window.sentPuzzle=text;throw new DOMException('Cancel','AbortError')
 }})
 show('today')
})
assert.equal(await page.evaluate(()=>view),'today')
assert.equal(await page.evaluate(()=>homeBranch()+'/'+branchView().step),'10/2')
await page.evaluate(()=>show('games'))
const beforeReview=await page.evaluate(()=>[state.xp,state.week.shells,state.mentor.count])
await click('[data-action=review]')
const answerPractice=async(ok)=>{
 await solve('practice',ok,'#practice-board ')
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
await click('#set-about-open')
await page.evaluate(()=>document.querySelectorAll('#set-about details').forEach(d=>d.open=true))
await page.emulateMedia({reducedMotion:'no-preference'})
for(const i of [0,1,2,3]){
 await click('[data-demo-tier="'+i+'"]')
 assert.equal(await page.locator('.treasure[open] .tier-'+i).count(),1)
 assert(await page.evaluate(()=>document.querySelector('.treasure[open]').scrollHeight<=innerHeight+1))
 await page.waitForFunction(()=>document.querySelector('.treasure[open] .big-chest').getAnimations().length>0)
 await page.evaluate(()=>document.querySelector('.treasure[open] button.btn').click());await page.waitForFunction(()=>!document.querySelector('.treasure[open]'))
}
await click('#sheet-close')
assert.equal(await page.evaluate(()=>$('#set-main').hidden),false,'back leads from About to the settings')
await click('#sheet-close')
assert.equal(await page.evaluate(()=>JSON.stringify(state.week)),inventory)
await page.emulateMedia({reducedMotion:'reduce'})
console.log('0.7.2 · Map, share cancellation, exact, similar and delayed practice, all four chests passed')
})

part('grades',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
assert.equal(await page.locator('.round-end h1').innerText(),'Новый рекорд: 5+')
await page.evaluate(()=>settingsButton.click())
await click('#grade-pick [value=letters]')
await click('#sheet-close')
assert.equal(await page.locator('.round-end h1').innerText(),'Новый рекорд: A+')
await page.reload()
await click('[data-tab=games]');await click('[data-action=goto-test]')
assert.equal(await page.locator('.grade-mark').innerText(),'A+')
assert.equal(await page.evaluate(()=>state.tests[0].total),900)
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
await click('.grade-info:last-child summary')
assert.equal(await page.locator('.grade-info:last-child .between').count(),6)
console.log('0.7.2 · Grade switch, results and persistence passed')
})

part('rank',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.evaluate(()=>{localStorage.removeItem(storageKey);localStorage.setItem(LANG_KEY,'ru')})
await page.reload()
await page.evaluate(()=>{leaveWelcome();state.fireDay=dateKey(new Date());state.xp=480;state.seenLevel=1;persist();show('today')})
await click('[data-tab=progress]')
assert.equal(await page.locator('.me-doors button').count(),6)
await page.evaluate(()=>window.handleBack())
await click('[data-tab=missions]')
await click('[data-goal="0"]')
assert.equal(await page.evaluate(()=>view),'today','the first task leads to the branch')
await click('[data-tab=missions]')
await click('[data-action=coach]')
assert.equal(await page.evaluate(()=>view),'coach')
await page.evaluate(()=>window.handleBack())
await begin()
const boards=await page.evaluate(()=>taskCount(trip))
for(let j=0;j<boards;j++){
  await solve('trip',true,'#trip-board ')
  await go()
}
assert.equal(await page.locator('dialog.level-up[open] strong').innerText(),'2')
const gained=await page.evaluate(()=>state.xp-480)
assert(gained>=10*boards,'every right task brings at least ten points')
assert.deepEqual(await page.evaluate(()=>[view,state.xpHistory.length,state.xpHistory[0].xp]),['dock',1,gained])
await click('.level-up .btn')
await page.evaluate(()=>show('today'))
await click('#home-profile')
await click('[data-action=pick-face]')
await click('[data-face="2"]')
assert.equal(await page.evaluate(()=>state.avatar),2)
await page.reload()
assert.deepEqual(await page.evaluate(()=>[state.avatar,state.xp,state.seenLevel,document.querySelectorAll('dialog[open]').length]),[2,480+gained,2,0])
await click('#home-profile')
await click('.me-stats>summary');await click('.xp-log summary')
assert.equal(await page.locator('.xp-log div').count(),1)
await page.evaluate(()=>{
  startFlow('single',['flash'],'hard')
  beginRun();clearTimers(run.uiTimers);overlay('')
  Object.assign(run,{phase:'play',correct:8,wrong:2,xp:100,score:400})
  endRun()
})
await page.waitForFunction(()=>view==='result')
await page.evaluate(()=>settingsButton.click())
await click('#set-about-open')
await page.evaluate(()=>document.querySelectorAll('#set-about details:not(#score-samples)').forEach(d=>d.open=true))
await click('#score-samples summary')
assert((await page.locator('#score-samples').innerText()).includes('Бонус +20 XP'))
await click('#sheet-close')
console.log('0.7.3 · Missions, panel back, level-up from a real stage, saved profile and solo samples passed')
})

part('shop',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.evaluate(()=>{state.week=readWeek(null);state.log={};show('today')})
await click('[data-tab=missions]')
await click('#shell-chip')
await click('[data-action=shop-back]')
assert.equal(await page.evaluate(()=>view),'missions')
await page.evaluate(()=>{state.log[dateKey(new Date())]={sets:1};render()})
await click('[data-goal="0"]')
assert(await page.locator('dialog.treasure[open]').isVisible())
await page.evaluate(()=>window.handleBack())
await page.waitForFunction(()=>document.querySelector('[data-goal="0"]')?.disabled)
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
})

part('audio',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
  // 0.11.2: sounds of places are decoded one at a time, here all five on purpose.
  const places=[0,1,2,3,4].map(i=>'place'+i),keep={...bank}
  for(const n of places)await decodeClip(n)
  const nature=places.map(n=>[Math.round(bank[n].duration),bank[n].numberOfChannels,bank[n].sampleRate,bank[n].getChannelData(0).some(v=>Math.abs(v)>.01)])
  for(const n of places)if(!keep[n])delete bank[n]
  const names=Object.keys(bank).filter(n=>!/^place/.test(n)),buf=bank.shore
  const silent=names.filter(name=>!bank[name].getChannelData(0).some(v=>Math.abs(v)>.001))
  const loop=music.loop
  stopClips()
  voice.checked=true;state.voice=true;sayAloud(voicePlan('Привет'));const voiceClip=[...playing].find(([,kind])=>kind==='speech')?.[0]
  const hitClip=tone('hit',5)
  const routed=voiceClip.buffer===bank.voice&&hitClip.buffer===bank.hit4
  voice.checked=false;stopClips('speech')
  const muted=!sayAloud(voicePlan('Привет'))&&!playing.has(voiceClip)&&playing.has(hitClip)
  sound.checked=false;stopClips();musicFollow()
  const stopped=!music&&!playing.size&&!tone('time')
  voice.checked=sound.checked=true;musicFollow()
  const resumed=music?.buffer===buf
  window.pauseIfPlaying()
  return [names.length,silent,Math.round(buf.duration*10),loop,routed,muted,stopped,resumed,!music,nature,buf.sampleRate]
})
assert.deepEqual(sounds,[24,[],1536,true,true,true,true,true,true,Array(5).fill([22,1,16000,true]),24000])
console.log('0.7.4 · All audio files decoded, music loop, independent voice mute and background stop passed')
})

part('reveals',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
await page.evaluate(()=>window.resumeSounds())
const activeRun=async id=>page.evaluate(id=>{
  stopRun();startFlow('single',[id],'medium');beginRun();startNow();clearInterval(run.tick)
},id)
for(const id of ['code','seats']){
  await activeRun(id)
  assert.equal(await page.locator('#run-clock.watching #tt').innerText(),'1:00')
  // The door phone closes by a tap. The bus shows its passengers for a set time and closes the curtains itself.
  if(id==='code')await click('#stage [data-action=ready-now]')
  else{assert.equal(await page.locator('#stage [data-action=ready-now]').count(),0);await page.waitForFunction(()=>!run.q.show,null,{timeout:7000})}
  assert.deepEqual(await page.evaluate(()=>[run.q.show,clockHeld(),!!run.qTimer]),[false,false,false])
  await solve('run',false,'#stage ')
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
})

part('hints-fit',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
          openBoard(q,game.id)
          drawStage()
          const bad=missOf(game.id,q).map(String);for(const a of bad)game.pick(q,a)
          q.done={ok:false,a:bad.at(-1)}
          drawStage();runHint();check(name+' hint')
        }
        stopRun()
      }
      show('today')
      for(let t=0;t<4;t++){
        showTreasure([9,12,15,40][t],t,t===3)
        const box=document.querySelector('dialog.treasure[open]')
        if(box.scrollHeight>innerHeight+1||!box.textContent.includes('+'+[9,12,15,40][t]))bad.push(['reward',t])
        box.close()
      }
      return bad
    })
    console.log('0.7.4 layout',lang,width,bad.slice(0,8))
    assert.deepEqual(bad,[],lang+' '+width+' '+JSON.stringify(bad.slice(0,10)))
  }
}
console.log('0.7.4 · Start and hint layouts in 30 games at 3 levels, 2 languages, 3 sizes and 4 rewards passed')
})

part('arrival',async({page,click,solve,launch,begin,go,back,tutorTap,out,console})=>{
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
  // The last branch of a place leads to the next place, and Chip greets it once with his own sound.
  await page.evaluate(()=>{state.road=readRoad({schema:2,best:Array(20).fill(5),gifts:[0,1,2,3]});restBranch=3;show('today')})
  await click('[data-next-branch]')
  await page.waitForFunction(()=>homeBranch()===4)
  assert.equal(await page.evaluate(()=>[...playing].some(([node,channel])=>channel==='arrival'&&node.buffer===bank.arrive1)),true)
  await page.waitForFunction(()=>!!document.querySelector('.tip'))
  // The result, a new rank over it and the way to the room gift.
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>{
    const k=19,pack=newPack(k)
    state.road=readRoad({best:Array(19).fill(5)})
    trip={k,id:pack.id,pack,answers:pack.seeds.map(()=>true),road:true}
    state.fireDay=dateKey(new Date());state.xp=495;state.seenLevel=1;roadSave(trip,true);show('dock')
  })
  assert.equal(await page.evaluate(()=>!!$('dialog.level-up[open]')),true)
  await click('.level-up .btn')
  assert.equal(await page.locator('.dock .room-prize,[data-prize]').count(),0)
  await click('[data-action=chart]')
  assert.equal(await page.evaluate(()=>view==='today'&&!trip),true)
}
console.log('0.7.5 · Background guards, music position, a new place, level-up over the result and room return passed')
})


part('warmup',async({page,click,solve,console})=>{
 // 0.11.2: a mistake from an earlier day opens the next new lesson. It is not timed and not counted.
 const start=(day,extra='')=>page.evaluate(([day,extra])=>{
  if(view==='welcome')leaveWelcome()
  trip=null;state.sound=false;state.road=readRoad({schema:2,best:[5,5],gifts:[]});for(const g of GAMES)state.plays[g.id]=1
  const today=dateKey(new Date()),back=n=>{const d=new Date();d.setDate(d.getDate()-n);return dateKey(d)}
  state.mentor=readMentor({count:3,levels:{},due:[{id:'arith',stage:4,seed:77,after:5,day:extra==='today'?today:back(day)}]})
  persist();show('today')
 },[day,extra])
 const go=async()=>{await click('.branch-card [data-stop]');await page.waitForTimeout(350);if(await page.evaluate(()=>view!=='task'))await click('main .btn-primary');await page.waitForFunction(()=>view==='task')}
 for(const right of [true,false]){
  await start(1);await go()
  assert.deepEqual(await page.evaluate(()=>[trip.warm?.entry.id,!!trip.clock,document.querySelector('#path-progress').textContent.trim(),trip.answers.length]),['arith',false,'Сначала разберём вчерашнюю ошибку',0])
  await page.evaluate(right=>{for(const a of (right?movesOf:missOf)(trip.id,trip.q))tripPick(String(a))},right)
  await page.waitForTimeout(200)
  assert.deepEqual(await page.evaluate(()=>[trip.answers.length,state.mentor.due.map(d=>d.id+(d.day===dateKey(new Date())?' today':' old')).join()]),[0,right?'':'arith today'])
  assert.equal(await page.evaluate(()=>document.querySelector('#path-progress').textContent.trim()),right?'Исправлено':'Вернёмся к ней завтра')
  if(!right)await click('[data-action=onward]')
  await page.waitForFunction(()=>!trip.warm&&!!trip.clock)
  assert.equal(await page.evaluate(()=>trip.answers.length),0)
 }
 await start(5);await go();assert.equal(await page.evaluate(()=>document.querySelector('#path-progress').textContent.trim()),'Сначала разберём старую ошибку')
 await start(0,'today');await go();assert.equal(await page.evaluate(()=>!!trip.warm),false)
 console.log('0.11.2 · An old mistake opens the lesson, costs no time and no star; today\'s mistake waits')
})
part('chip',async({page,click,solve,console})=>{
 await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.road=readRoad({schema:2,best:[5,5],gifts:[]});show('today');flown=true})
 const cls=()=>page.evaluate(()=>[...chipHost().classList].filter(c=>['drowsy','asleep'].includes(c)).join())
 assert.equal(await cls(),'')
 await page.evaluate(()=>{idleFrom=performance.now()-(NAP.today-3)*1000})
 await page.waitForFunction(()=>chipHost().classList.contains('drowsy'))
 await page.evaluate(()=>{idleFrom=performance.now()-(NAP.today+1)*1000})
 await page.waitForFunction(()=>chipHost().classList.contains('asleep')&&!chipHost().classList.contains('drowsy'))
 await click('.walker')
 assert.equal(await cls(),'')
 assert.equal(await page.locator('.tip').first().textContent(),'Я не спал. Я думал')
 // He never dozes off while a person thinks over a task.
 assert.deepEqual(await page.evaluate(()=>[NAP.task,NAP.practice]),[undefined,undefined])
 // Reduced motion: he never dozes off.
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.evaluate(()=>{show('today');idleFrom=performance.now()-60000});await page.waitForTimeout(1300)
 assert.equal(await cls(),'')
 // Sounds of places: one at a time, only on the path, silent with the music off.
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.evaluate(()=>{state.sound=sound.checked=true;state.music=musicToggle.checked=true;state.musicVolume=state.musicVolume||50;state.road=readRoad({schema:2,best:Array(60).fill(5),gifts:[0,1,2,3,4,5,6,7,8,9,10,11]});viewBranch=0;show('today');unlockSound()})
 const place=n=>page.waitForFunction(n=>(nature?.p??null)===n,n)
 for(const p of [0,1,2,0]){await page.evaluate(p=>{viewBranch=p*4;render()},p);await place(p)}
 await page.evaluate(()=>{for(const p of [1,2,3,0,2]){viewBranch=p*4;render()}});await place(2)
 assert(await page.evaluate(()=>Object.keys(bank).filter(k=>/^place/.test(k)).length<=2))
 await page.evaluate(()=>show('games'));await place(null)
 await page.evaluate(()=>show('today'));await page.waitForFunction(()=>!!nature)
 await page.evaluate(()=>{musicToggle.checked=false;musicToggle.dispatchEvent(new Event('change'))});await place(null)
 console.log('0.11.2 · Nap, waking phrase, reduced motion and sounds of places passed')
})

part('fire',async({page,click,solve,launch})=>{
await page.emulateMedia({reducedMotion:'reduce'})
await page.evaluate(()=>{state.introduced=true;state.fireDay='';state.days=new Set();state.road=readRoad(null);persist();show('today')})
const finish=()=>page.evaluate(()=>{const k=roadCurrent(),pack=newPack(k);trip={k,id:pack.id,pack,answers:pack.seeds.map(()=>true),road:true};roadSave(trip,true);show('dock')})
// The first lesson of the day lights the fire on the way to the next one.
await finish()
await click('.go-on')
assert.equal(await page.evaluate(()=>view),'streak')
await click('[data-action=continue]')
assert.equal(await page.evaluate(()=>['landing','task'].includes(view)&&trip.k),1,'the lesson chosen before the fire opens after it')
// The second lesson goes on without it.
await finish()
await click('.go-on')
assert.equal(await page.evaluate(()=>['landing','task'].includes(view)&&trip.k),2)
await page.reload()
assert.equal(await page.evaluate(()=>fireDue()),false)
// A missed board that stays missed waits in the list of mistakes, the lesson still ends.
const left=await page.evaluate(()=>{
 state.review=[];const pack={v:90,id:'arith',ids:Array(5).fill('arith'),seeds:[1,2,3,4,5],levels:Array(5).fill(3)},t=trip={k:roadCurrent(),id:'arith',pack,answers:[],road:true}
 show('task')
 const step=right=>{for(const a of (right?movesOf:missOf)(t.id,t.q))tripPick(String(a));onward()}
 for(let i=0;i<5;i++)step(i>0)
 const card=view==='task'&&!!t.fix;document.querySelector('[data-action=fix-go]').click()
 step(false);const again=t.fix.left.length;step(false)
 return [card,again,t.fix.left.length,view,state.review.length]
})
assert.deepEqual(left,[true,1,0,'dock',1])
console.log('0.12 · Campfire once a day on the way, the next lesson after it, a stubborn mistake ends the lesson passed')
})

;(async()=>{
const only=process.argv.slice(2),queue=parts.filter(([n])=>!only.length||only.includes(n)),failed=[]
// The clock of a real sound device can stand still when the computer sleeps. The built-in silent output always runs.
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--disable-audio-output'],chromiumSandbox:!process.env.CHROME_NO_SANDBOX,timeout:20000})
// The first AudioContext of a browser starts its audio service, which can take seconds. The first parts must not wait for it.
{const warm=await browser.newPage();await warm.evaluate(()=>void new AudioContext());await warm.close()}
const worker=async()=>{for(let next;next=queue.shift();){
 const [name,run]=next,log=[],from=Date.now();let kit
 try{kit=await open(browser,name,log);await run(kit)}
 catch(err){failed.push(name);log.push(String(err.stack).split('\n').filter(l=>/mobile-smoke|Error|exceeded|waiting|!==|^[+-] |^'/.test(l)).slice(0,9).join('\n   ').slice(0,700));await kit?.page.screenshot({path:root+name+'-failed.png'}).catch(()=>{})}
 await kit?.context.close().catch(()=>{})
 console.log(`${failed.includes(name)?'✗':'✓'} ${name} ${((Date.now()-from)/1000).toFixed(1)} s${log.length?'\n   '+log.join('\n   '):''}`)
}}
try{await Promise.all(Array.from({length:Number(process.env.JOBS)||4},worker))}finally{await browser.close()}
if(failed.length){console.log('failed: '+failed.join(' '));process.exitCode=1}
})()
