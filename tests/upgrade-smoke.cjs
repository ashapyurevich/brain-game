// Load both versions from one offline origin so Chromium retains the original WebView storage.
const {chromium}=require('playwright')
const {readFileSync}=require('node:fs')
const {execFileSync}=require('node:child_process')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const root=resolve(__dirname,'..'),asset='app/src/main/assets/index.html'
const current=readFileSync(resolve(root,asset))
const old=ref=>execFileSync('git',['show',ref+':'+asset],{cwd:root,maxBuffer:8*1024*1024})
const prior=[['068',process.env.BRAIN_068],['071',process.env.BRAIN_071],['075',process.env.BRAIN_075]]
const origin='https://brain.test/index.html'
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX})
 try{
  const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  let html
  await page.route('**/*',route=>route.request().url()===origin?route.fulfill({contentType:'text/html; charset=utf-8',body:html}):route.abort())
  for(const [v,path] of prior){
   if(v==='075'&&!path)continue
   html=path?readFileSync(path):old(v==='068'?'fdcfc13':'75dfca1')
   await page.goto(origin)
   await page.evaluate(()=>localStorage.clear())
   await page.reload()
   assert.match(await page.title(),new RegExp(v.split('').join('\\.')))
   const fixtures=await page.evaluate(v=>{
    if(view==='welcome')leaveWelcome()
    const today=dateKey(new Date()),ids=dailyGames()
    state.week.shells=149;state.week.shields=2;state.week.opened[today]=[1,0,1]
    state.days.add(today);state.stamps.add(today)
    state.shop.owned=[SHORE_SET];state.favorites=['flash','path']
    state.musicVolume=27;state.sound=false;state.voice=false
    state.draft={day:today,ids,results:[{id:ids[0],correct:5,wrong:2,bestCombo:3,maxL:4,score:340}]}
    state.plan=readPlan({day:today,ids,original:ids})
    const a=[{ok:true,sec:1},{ok:false,sec:7},{ok:true,sec:12}]
    const code=chalEncode(1873,a),reply=chalEncode(1873,a,a)
    remember(code,'sent')
    const all=[]
    for(let k=0;k<100;k++){
      state.road=readRoad({best:Array(k).fill(5),theme:2})
      const pack=v==='068'?null:newPack(k)
      if(pack)state.road.packs[k]=pack
      const answers=Array.from({length:Math.min(2,(pack?.seeds.length||5)-1)},(_,i)=>i===0)
      const t={road:true,k,id:pack?.id||roadGames[k],answers,pack}
      roadSave(t,false)
      const q=tripBoard(t)
      all.push({road:state.road,id:t.id,q})
    }
    state.road=all[24].road
    persist()
    return {all,code,reply,boards:chalBoards(1873),today,ids}
   },v)
   html=current
   await page.reload()
   const issues=await page.evaluate(({all,code,reply,boards,today,ids})=>{
    const bad=[]
    const check=(ok,name)=>{if(!ok)bad.push(name)}
    // 0.12 made these tasks anew: an interrupted lesson goes on with its answers and stage, on a new board.
    // A route that ends where it starts is drawn again since 0.8, so a rare old route changes too.
    const remade=['flash','order','shade','stroop','sequence','missing','switch','blocks','queue','code','beads','shoal','ferry','inlay','lone','pop','rule','helm','seats','typo','balance','fold','parts','vault','flock','compare','mirror','rails','pair','change','cargo','arith']
    check(state.week.shells===149&&state.week.shields===2&&state.week.opened[today].join()==='1,0,1','rewards')
    check(state.days.has(today)&&state.stamps.has(today),'days')
    check(ownsShore()&&shownTheme()===2,'shore')
    check(state.favorites.join()==='flash,path'&&!state.sound&&!state.voice&&state.musicVolume===27,'settings')
    check(state.draft?.ids.join()===ids.join()&&state.draft.results.length===1&&state.plan?.ids.join()===ids.join(),'daily')
    check(state.friends.recent[0]?.code===code&&chalDecode(CHAL_LINK+reply)?.set===1873&&JSON.stringify(boards)===JSON.stringify(chalBoards(1873)),'friends')
    check(state.road.draft?.k===24&&state.road.best.length===24,'old save')
    const first=state.road
    for(const [k,entry] of all.entries()){
      state.road=readRoad(entry.road)
      roadVisit(k)
      const q=tripBoard(trip)
      check(trip.id===entry.id&&trip.answers.join()==='true,false'&&(remade.includes(entry.id)?!!q&&JSON.stringify(q)===JSON.stringify(tripBoard(trip)):JSON.stringify(q)===JSON.stringify(entry.q)||entry.id==='path'&&entry.q.answer===entry.q.start),'board '+k+' '+entry.id)
    }
    state.road=first;roadVisit(24);persist()
    return bad
   },fixtures)
   assert.deepEqual(issues,[],v+' '+JSON.stringify(issues.slice(0,12)))
   const board=await page.evaluate(()=>JSON.stringify(trip.q))
   await page.reload()
   await page.evaluate(()=>roadVisit(roadCurrent()))
   assert.equal(await page.evaluate(()=>JSON.stringify(trip.q)),board)
   assert.deepEqual(errors,[])
   console.log(v,'→ current · 100 interrupted stages, second restart, daily plan, rewards, settings, old links and shop passed')
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1100));process.exitCode=1})
