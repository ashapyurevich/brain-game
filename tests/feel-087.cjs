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
        return [cs.animationName,getComputedStyle(bad,'::after').width,cs.borderTopWidth]
      }
    }
  })
  assert.equal(miss[0],motion==='reduce'?'none':'step-back')
  assert.equal(miss[1],'12px')
  assert.equal(miss[2],'3px')
  // A passed lesson: saved first, then Chip walks on the map. A failed one or reduced motion: no walk.
  const hop=await page.evaluate(()=>{
    const out=[]
    const play=(best,right)=>{
      state.road=readRoad({best,chests:[]});const k=roadCurrent(),pack=newPack(k),n=taskCount({k,pack})
      trip={k,id:pack.id,pack,answers:Array.from({length:n},(_,i)=>i<right(n)),road:true};roadSave(trip,true)
      out.push(JSON.stringify(roadHop),state.road.best.length)
      show('dock');leaveTrip()
      const art=document.querySelector('.lesson-node.here .level-chip')?.firstElementChild
      out.push(view,art?art.getAnimations().length:-1,roadHop)
    }
    play([5,4,5],n=>n)
    play([5,4,5],()=>0)
    return out
  })
  assert.equal(hop[0],'{"from":3,"to":4}')
  assert.equal(hop[1],4,'stored before the walk')
  assert.equal(hop[2],'road')
  assert.equal(hop[3],motion==='reduce'?0:1,'walk animation')
  assert.equal(hop[4],null,'hop used once')
  assert.equal(hop[5],'null','no walk after a failed lesson')
  assert.equal(hop[8],0)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'map too wide')
  // «Берег помнит»: no lantern until the first module (10 lessons) is finished, then it stays, off the path.
  const lamp=await page.evaluate(()=>{
    const at=n=>{state.road=readRoad({best:Array(n).fill(3),chests:[]});show('today');
      const l=document.querySelector('.coast .shore-lantern');if(!l)return 'none'
      const b=l.getBoundingClientRect(),hit=[...document.querySelectorAll('.coast .pier')].some(p=>{const r=p.getBoundingClientRect();return r.left<b.right&&b.left<r.right&&r.top<b.bottom&&b.top<r.bottom})
      return [getComputedStyle(l).pointerEvents,l.getAttribute('aria-hidden'),hit].join(' ')}
    return [at(9),at(10),at(47),at(99)]
  })
  assert.deepEqual(lamp,['none','none true false','none true false','none true false'])
  await page.close()
}
console.log('0.8.7 · Miss steps back with a cross, Chip walks to the next stop after a win (reduced motion: no walk), lantern after the first module passed')
}finally{await browser.close()}
})()
