// 0.8.5 · core path checks: map title, miss hint, result line, lessons on hold in the profile.
// node tests/path-085.cjs · env CHROME, CHROME_NO_SANDBOX as for mobile-smoke
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX})
try{
const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'})
page.on('pageerror',err=>{console.error(err);process.exitCode=1})
await page.goto(pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href)
const fits=async label=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' too wide')
for(const lang of ['ru','en']){
 await page.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang);await page.reload()
 // Map title names the place, the plates name the level.
 const title=await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.vibe=false;
  state.road=readRoad({best:Array(23).fill(5)});show('road');return document.querySelector('.jump-trigger').textContent.trim()})
 assert.equal(title,await page.evaluate(()=>roads[1][0]))
 assert.equal(await page.locator('.jump-trigger').getAttribute('aria-label')!==null,true)
 await fits('map '+lang)
 // Home path and big map mark the same lessons the same way.
 const marks=await page.evaluate(()=>{state.road=readRoad({best:[5,4,5,3,5,5,4]});show('today')
  const home=[...document.querySelectorAll('.coast .pier')].map(p=>p.classList.contains('locked')?'locked':p.classList.contains('perfect')?'perfect':p.classList.contains('passed')?'passed':'open')
  show('road');const map=[5,6,7,8,9].map(k=>document.querySelector(`.lesson-node[data-lesson="${k}"]`)).map(b=>['locked','perfect','passed'].find(c=>b.classList.contains(c))||'open')
  return [home,map]})
 assert.deepEqual(marks[0],marks[1])
 // A miss: when the reason only repeats what the board now shows, Chip says the short line.
 const hints=await page.evaluate(()=>{
  const out=[]
  for(let k=0;k<100&&out.length<12;k+=7){
   const pack=newPack(k);trip={road:true,k,pack,id:pack?.ids?.[0]??pack?.id,answers:[]};show('task')
   const q=trip.q,o=q.opts?.filter(x=>String(x)!==String(q.answer));if(!o?.length)continue
   tripPick(String(o[0]));const why=explainPick(GAME[trip.id].id,q)
   if(trip.answers[0]!==false)continue
   out.push([why,document.querySelector('#chip-line').textContent,document.querySelector('#trip-board').textContent])
  }
  return out})
 assert(hints.length>=3,'too few misses: '+hints.length)
 const flat=x=>String(x).replace(/[\s.,]+/g,'').toLowerCase()
 const short=lang==='en'?'The right answer is marked on the board':'Верный ответ отмечен на поле'
 for(const [why,said,board] of hints){
  const echo=flat(why).length>=5&&flat(board).includes(flat(why))
  assert.equal(said,echo?short:why.replace(/\.$/,''),'hint for '+why)
 }
 console.log('  '+lang+': '+hints.length+' misses, '+hints.filter(h=>h[1]===short).length+' shortened')
 // A miss with a reasoning hint keeps the reasoning.
 const kept=await page.evaluate(()=>{
  const why='Сложи два последних числа. 14 + 23 = 37';
  return freshHint(why,{textContent:'5 9 14 23 ?'})===why&&freshHint('10',{textContent:'9+1=10'})==='10'})
 assert(kept)
 // Result line counts right answers, one «Дальше» on the screen.
 const line=await page.evaluate(()=>{const c=taskCount(trip);trip.answers=Array.from({length:c},(_,i)=>i!==1);roadSave(trip,true);show('dock');
  return [document.querySelector('.road-end>p').textContent,c,[...document.querySelectorAll('.road-end button')].filter(b=>/Дальше|Next/.test(b.textContent)).length]})
 assert.equal(line[0],lang==='en'?(line[1]-1)+' of '+line[1]+' right':(line[1]-1)+' из '+line[1]+' верно')
 assert.equal(line[2],1)
 await fits('result '+lang)
 // Lessons on hold: visible in the profile and one tap away, nothing paid.
 await page.evaluate(()=>{leaveTrip?.();state.road=readRoad({best:Array(7).fill(5)});
  const r=state.road;r.packs[7]=newPack(7);r.draft={k:7,answers:[true,false]};selectStop(r,40);persist();show('progress')})
 assert.equal(await page.locator('.parked-list [data-parked]').count(),1)
 await fits('profile '+lang)
 const before=await page.evaluate(()=>[state.week.shells,wonCount(state.road)])
 await page.locator('[data-parked="7"]').tap()
 await page.waitForTimeout(150)
 assert.deepEqual(await page.evaluate(()=>[view,trip?.k,trip?.answers.length]),['landing',7,2])
 assert.deepEqual(await page.evaluate(()=>[state.week.shells,wonCount(state.road),state.road.parked[7]??null]),[...before,null])
 // With another lesson open, the profile asks first and keeps both.
 await page.evaluate(()=>{const r=state.road;r.packs[40]=r.packs[40]||newPack(40);selectStop(r,40);r.draft={k:40,answers:[true]};
  r.packs[7]=r.packs[7]||newPack(7);r.parked[7]={k:7,answers:[true,false]};persist();show('progress')})
 await page.locator('[data-parked="7"]').tap()
 await page.waitForTimeout(150)
 assert.deepEqual(await page.evaluate(()=>[view,!!document.querySelector('[data-set-stop="7"]'),state.road.draft.k,!!state.road.parked[7]]),['road',true,40,true])
 await page.evaluate(()=>{state.road=readRoad(null);persist();show('progress')})
 assert.equal(await page.locator('.parked-list').count(),0)
 // 0.8.9 · A lesson card opens and closes in place: one card, the map itself is not drawn again.
 await page.evaluate(()=>{state.road=readRoad({best:Array(12).fill(5)});mapOpen=null;persist();show('road');window.__pane=main.querySelector('.road-scroll')})
 const node=page.locator('.lesson-node[data-lesson="12"]')
 await node.tap();await page.waitForTimeout(80)
 assert.deepEqual(await page.evaluate(()=>[document.querySelectorAll('.level-pop').length,main.querySelector('.road-scroll')===window.__pane]),[1,true])
 assert.equal(await node.getAttribute('aria-expanded'),'true')
 await fits('map card '+lang)
 await page.locator('.lesson-node[data-lesson="10"]').tap();await page.waitForTimeout(80)
 assert.deepEqual(await page.evaluate(()=>[document.querySelectorAll('.level-pop').length,document.querySelectorAll('[aria-expanded="true"]').length,main.querySelector('.road-scroll')===window.__pane]),[1,1,true])
 await page.locator('.lesson-node[data-lesson="10"]').tap();await page.waitForTimeout(80)
 assert.deepEqual(await page.evaluate(()=>[document.querySelectorAll('.level-pop').length,mapOpen,main.querySelector('.road-scroll')===window.__pane]),[0,null,true])
}
console.log('0.8.5 · Map title, miss hint, result line and lessons on hold in the profile passed in two languages')
}finally{await browser.close()}
})()
