// Screenshots of the core path for visual review (not a pass/fail test).
// node tests/shots.cjs <out-dir>   · env CHROME, CHROME_NO_SANDBOX as for mobile-smoke
// Screens: welcome, today, map, map card, landing, task, miss, result, review.
// env EXTRA_CSS: a style block added on every screen (palette trials).
// Sizes 320x568, 360x740, 412x892 · ru/en · text 100% and 130% (Android text zoom cap).
const {chromium}=require('playwright')
const {mkdirSync}=require('node:fs')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const out=resolve(process.argv[2]||'shots')+'/'
mkdirSync(out,{recursive:true})
const sizes=(process.env.SIZES||'320x568,360x740,412x892').split(',').map(s=>s.split('x').map(Number))
const langs=(process.env.LANGS||'ru,en').split(',')
const zooms=(process.env.ZOOMS||'100,130').split(',').map(Number)
const only=process.env.ONLY?.split(',')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX})
const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',deviceScaleFactor:2})
page.on('pageerror',err=>{console.error(err);process.exitCode=1})
const url=pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href
const steps={
 welcome:()=>{localStorage.removeItem(storageKey);return 'reload'},
 today:()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.vibe=false;
  state.road=readRoad({best:[5,4,5,3,5,5,4],chests:[]});persist();show('today')},
 map:()=>{show('road')},
 card:()=>{mapOpen=roadCurrent();renderRoad()},
 landing:()=>{roadVisit(roadCurrent())},
 task:()=>{Math.random=seeded(9);const k=roadCurrent(),pack=newPack(k);trip={k,id:pack.id,pack,answers:[],road:true};show('task');
  const q=trip.q;if(['seats','code'].includes(trip.id))q.show=false;if(trip.id==='flash')q.show=false;trip.paint?.()},
 miss:()=>{const q=trip.q,opts=q.opts?.filter(o=>String(o)!==String(q.answer));
  tripPick(String(opts?.[0]??(q.cells?[...Array(9).keys()].find(i=>!q.cells.includes(i)):'999')))},
 review:()=>{trip.answers=[false,true,false,true];practice={items:pathErrors(trip),index:0,back:'dock'};show('practice');
  const q=practice.q;if(q&&['seats','code','flash'].includes(practice.items[0].id))q.show=false;practice.paint?.()},
 fixed:()=>{const q=practice.q;practicePick(String(q.answer??q.cells?.[0]??q.changed??q.odd??0))},
 result:()=>{trip.answers=[true,false,true,true,false];roadSave(trip,true);show('dock')}
}
for(const lang of langs)for(const zoom of zooms)for(const [w,h] of sizes){
 await page.setViewportSize({width:w,height:h})
 await page.goto(url);await page.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang)
 for(const [name,fn] of Object.entries(steps)){
  try{
   const r=await page.evaluate(fn)
   if(r==='reload')await page.reload()
   if(process.env.EXTRA_CSS)await page.addStyleTag({content:process.env.EXTRA_CSS})
   if(zoom!==100)await page.addStyleTag({content:`html{-webkit-text-size-adjust:${zoom}%;text-size-adjust:${zoom}%}`})
   await page.waitForTimeout(350)
   if(only&&!only.includes(name))continue
   const over=await page.evaluate(()=>{const d=document.documentElement;return [d.scrollWidth>innerWidth+1,d.scrollHeight>innerHeight+1]})
   await page.screenshot({path:`${out}${name}-${lang}-${w}-${zoom}.png`,fullPage:true})
   if(over[0])console.log('wide',name,lang,w,zoom)
  }catch(e){console.log('fail',name,lang,w,zoom,e.message.split('\n')[0])}
 }
}
await browser.close()
console.log('Screenshots',out)
})()
