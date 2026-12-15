const {chromium}=require('playwright');const {pathToFileURL}=require('node:url');
const tag=process.argv[3]||'before';const out=`/private/tmp/claude-501/s/661156156949/scratchpad/path/${tag}/`;require('fs').mkdirSync(out,{recursive:true});
(async()=>{let view0;
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--single-process','--in-process-gpu','--disable-gpu']});
for(const [w,h,z,lang] of [[360,740,100,'ru'],[320,568,130,'ru'],[412,915,100,'en']]){
const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(pathToFileURL(process.argv[2]).href);await p.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang);await p.reload();await p.waitForTimeout(300);
await p.emulateMedia({reducedMotion:'reduce'});
if(z!==100)await p.addStyleTag({content:`html{font-size:${z}%!important}`});
const n=`${w}-${z}-${lang}-`;const shot=async s=>{await p.waitForTimeout(300);await p.screenshot({path:out+n+s+'.png'})};
await shot('0-first');
await p.evaluate(()=>{if(view==='welcome')leaveWelcome();state.road=readRoad({best:[5,5,4,5,5,4,5]});state.xp=640;persist();show('today')});await shot('1-today');
await p.evaluate(()=>show('road'));await shot('2-map');
await p.tap('[aria-current=step]');await shot('3-card');
await p.tap('.level-card .btn');await shot('4-landing');
await p.tap('[data-action=sail]');await p.waitForTimeout(200);
if(await p.locator('[data-action=ready-now]').count())await p.tap('[data-action=ready-now]');
await shot('5-task');
const solve=async(ok)=>{
 if(await p.locator('[data-action=ready-now]').count())await p.tap('[data-action=ready-now]');
 const q=await p.evaluate(()=>trip?.q?{cells:trip.q.cells?[...trip.q.cells].map(String):null,ans:trip.q.answer!=null?String(trip.q.answer):null}:null);if(!q)return false;
 const all=await p.evaluate(()=>[...document.querySelectorAll('#trip-board [data-a]')].map(e=>e.dataset.a));
 const good=q.cells||(q.ans!=null?[q.ans]:[]);
 if(!ok){const w=all.find(a=>!good.includes(a));if(w){if(q.cells&&good[0])await p.tap('#trip-board [data-a="'+good[0]+'"]');await p.tap('#trip-board [data-a="'+w+'"]');return true}}
 for(const x of good)if(await p.locator('#trip-board [data-a="'+x+'"]:not([disabled])').count())await p.tap('#trip-board [data-a="'+x+'"]');
 if(!good.length)await p.evaluate(()=>tripPick(String(trip.q.answer)));return true};
await solve(false);await shot('6-error');
for(let j=0;j<6;j++){if(await p.locator('[data-action=onward]').count()){await p.tap('[data-action=onward]');await p.waitForTimeout(200)}
 if(view0=await p.evaluate(()=>view),view0!=='task')break;await solve(true)}
await shot('7-review');
for(let j=0;j<8;j++){const v=await p.evaluate(()=>view);if(v!=='practice')break;
 const q=await p.evaluate(()=>{const q=practice.q;return q?{done:!!q.done,cells:q.cells?[...q.cells].map(String):null,ans:q.answer!=null?String(q.answer):null}:null});
 if(q&&!q.done){const good=q.cells||[q.ans];for(const x of good)if(await p.locator('#practice-board [data-a="'+x+'"]:not([disabled])').count())await p.tap('#practice-board [data-a="'+x+'"]');await p.waitForTimeout(200);if(j===0)await shot('8-review-ok')}
 const nx=p.locator('#practice-actions .btn-primary').first();if(await nx.count())await nx.tap();await p.waitForTimeout(250)}
await shot('9-result');
const fin=p.locator('.dock .btn-primary').first();if(await fin.count()){await fin.tap();await shot('10-back')}
console.log(n,errs);await p.close()}
await b.close()})();
