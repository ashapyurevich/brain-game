const {chromium}=require('playwright')
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:false})
const url=pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href
const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2})
const cdp=await page.context().newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.RATE||4)})
await page.addInitScript(()=>{window.__long=[];new PerformanceObserver(l=>{for(const e of l.getEntries())window.__long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})})
for(let run=0;run<2;run++){
 const t0=Date.now();await page.goto(url,{waitUntil:'load'});
 const nav=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),long:window.__long}})
 console.log('load',run,JSON.stringify(nav),'wall',Date.now()-t0)
 if(run===0){await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.vibe=false;state.road=readRoad({best:Array(47).fill(5)});persist()})}
}
const time=async(name,fn)=>{const ms=await page.evaluate(fn);console.log(name,ms)}
await time('today',()=>{const t=performance.now();show('today');return Math.round(performance.now()-t)})
await time('road',()=>{const t=performance.now();show('road');return Math.round(performance.now()-t)})
await time('places',()=>{const t=performance.now();placesPanel();document.querySelector('.place-list').getBoundingClientRect();const ms=Math.round(performance.now()-t);document.querySelector('dialog.panel[open]').close();return ms})
await time('games',()=>{const t=performance.now();show('games');return Math.round(performance.now()-t)})
await time('progress',()=>{const t=performance.now();show('progress');return Math.round(performance.now()-t)})
await time('task',()=>{const t=performance.now();const k=roadCurrent(),pack=newPack(k);trip={k,id:pack.id,pack,answers:[],road:true};show('task');return Math.round(performance.now()-t)})
await time('newPack x20',()=>{const t=performance.now();for(let k=0;k<20;k++)newPack(k*5);return Math.round(performance.now()-t)})
await time('persist',()=>{const t=performance.now();persist();return Math.round(performance.now()-t)})
await time('save size',()=>JSON.stringify(localStorage).length)
console.log('long tasks',JSON.stringify(await page.evaluate(()=>window.__long.slice(-10))))
await browser.close()
})()
