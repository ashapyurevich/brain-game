// 0.8.7 · Response: a miss steps back once (no shake) and gets a cross; after a win Chip walks to the next stop.
// node tests/feel-087.cjs · env CHROME, CHROME_NO_SANDBOX as for mobile-smoke
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX})
try{
const url=pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href
for(const motion of ['no-preference','reduce']){
  const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:motion})
  page.on('pageerror',err=>{console.error(err);process.exitCode=1})
  await page.goto(url)
  await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.vibe=false})
  // A miss on an answer button: shape as well as colour, no sideways shake.
  const miss=await page.evaluate(()=>{
    for(let k=0;k<100;k++){
      const pack=newPack(k);trip={k,id:pack.id,pack,answers:[],road:true};show('task')
      const q=trip.q
      if(q.opts&&document.querySelector('.ans')){
        tripPick(String(q.opts.find(o=>String(o)!==String(q.answer))))
        const bad=document.querySelector('.ans.bad'),cs=getComputedStyle(bad)
        return [cs.animationName,getComputedStyle(bad,'::after').width]
      }
    }
  })
  assert.equal(miss[0],motion==='reduce'?'none':'step-back')
  assert.equal(miss[1],'26px')
  // A finished lesson: saved first, then Chip hops along the branch. A replayed lesson or reduced motion: no hop.
  const hop=await page.evaluate(()=>{
    const out=[]
    // 0.12 · The campfire has its own screen after the first lesson of the day. Here it has been seen already.
    state.fireDay=dateKey(new Date())
    const play=(best,right,again=false)=>{
      state.road=readRoad({best,chests:[]});const k=again?0:roadCurrent(),pack=newPack(k),n=taskCount({k,pack})
      trip={k,id:pack.id,pack,answers:Array.from({length:n},(_,i)=>i<right(n)),road:true};roadSave(trip,true)
      out.push(JSON.stringify(roadHop),state.road.best.length)
      show('dock');leaveTrip()
      out.push(view,document.querySelector('.walker').getAnimations().length,roadHop)
    }
    play([5,4,5],n=>n)
    play([5,4,5],()=>0,true)
    return out
  })
  assert.equal(hop[0],'{"k":3}')
  assert.equal(hop[1],4,'stored before the walk')
  assert.equal(hop[2],'today')
  assert.equal(hop[3],motion==='reduce'?0:1,'walk animation')
  assert.equal(hop[4],null,'hop used once')
  assert.equal(hop[5],'null','no hop after a replay')
  assert.equal(hop[8],0)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'map too wide')
  // 0.9.1 · The old shore home with its lantern gave way to the path; nothing to check there.
  await page.close()
}
console.log('0.8.7 · Miss steps back with a cross, Chip hops to the next lesson after a finished one (reduced motion: no hop) passed')
}finally{await browser.close()}
})()
