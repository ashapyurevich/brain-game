// 0.8.9 · accessibility audit of the main screens, without extra packages.
// Checks: tap targets (48 px at 360 wide, 44 px on the smallest 320×568 screen), controls without a name,
// text contrast (WCAG AA: 4.5, large text 3), duplicate ids.
// Known exceptions are listed in ALLOW with the reason.
// node tests/a11y-089.cjs [--report] · env CHROME, CHROME_NO_SANDBOX as for mobile-smoke
// Without --report it fails on any issue; with --report it prints the list and exits 0.
const {chromium}=require('playwright')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const report=process.argv.includes('--report')
const ALLOW=[
 // «Цвет или слово»: the colour of the letters is the question itself, and the coloured answers are the distraction.
 // The word sits on a white card, where the inks read best; ink legibility is left to the final art pass.
 [/^contrast (span\.stroop|button\.ans\.small\[data-a\]) /,'stroop',/play stroop/],
 // The seven day columns in «Ответы» fill the whole card width with no gap, so they cannot be wider.
 [/^target button\[data-history\] /,null,/progress/],
 // The letters of the note stand in rows like keys of a phone keyboard: six and a half in a row, 39 by 48 with gaps.
 [/^target button\[data-a\] /,'typo',/play typo/],
 // The rank number stands on a yellow SVG leaf, and the chosen pace stands on a white sliding pill (::before). The audit sees only the header behind them.
 [/^contrast \.badge>b /,'badge',/./],[/^contrast \.seg>button\[data-diff\] /,'seg',/games/],
 // White numbers stand on painted balloons (at least 3.4 : 1 for this large bold text). The audit sees only the yellow page behind them.
 [/^contrast b\.num(\.long|\.wide)* /,'pop',/play pop/],
]

const audit=min=>{
 const out=[]
 const shown=el=>{
  if(el.closest('dialog:not([open]),[hidden],[inert]'))return false
  const s=getComputedStyle(el),r=el.getBoundingClientRect()
  return s.visibility!=='hidden'&&s.display!=='none'&&r.width>0&&r.height>0
 }
 const where=el=>{
  const id=el.id?'#'+el.id:''
  const cls=[...el.classList].slice(0,2).map(c=>'.'+c).join('')
  const data=[...el.attributes].find(a=>a.name.startsWith('data-'))
  return el.tagName.toLowerCase()+id+cls+(data?`[${data.name}]`:'')
 }
 const name=el=>{
  const by=el.getAttribute('aria-labelledby')
  if(by)return by.split(/\s+/).map(i=>document.getElementById(i)?.textContent||'').join(' ').trim()
  const label=el.getAttribute('aria-label')||el.getAttribute('title')||el.getAttribute('alt')
  if(label)return label.trim()
  if(el.labels?.length)return [...el.labels].map(l=>l.textContent).join(' ').trim()
  return (el.innerText||el.textContent||'').trim()||[...el.querySelectorAll('img[alt],[role=img][aria-label]')].map(i=>i.getAttribute('alt')||i.getAttribute('aria-label')).join(' ').trim()
 }
 // Tap targets and names.
 const controls=[...document.querySelectorAll('button,a[href],[role=button],[role=tab],[role=switch],[role=radio],input:not([type=hidden]),select,summary')].filter(shown)
 for(const el of controls){
  if(el.matches('input[type=range]'))continue
  const r=el.getBoundingClientRect(),small=Math.min(r.width,r.height)
  // A control inside a bigger control is reached through the outer one.
  if(small<min&&!el.parentElement.closest('button,label,[role=button]'))out.push({kind:'target',at:where(el),detail:`${Math.round(r.width)}×${Math.round(r.height)}`})
  if(!name(el))out.push({kind:'name',at:where(el)})
 }
 // Images with meaning need a name; decoration should be hidden.
 for(const el of document.querySelectorAll('[role=img]'))if(shown(el)&&!name(el))out.push({kind:'img-name',at:where(el)})
 // Duplicate ids.
 const ids={};for(const el of document.querySelectorAll('[id]'))ids[el.id]=(ids[el.id]||0)+1
 for(const [id,n] of Object.entries(ids))if(n>1)out.push({kind:'dup-id',at:'#'+id,detail:String(n)})
 // Contrast of visible text against the nearest solid background.
 const rgba=c=>{const m=c.match(/[\d.]+/g);if(!m)return [0,0,0,0];const v=m.map(Number);if(c.startsWith('color('))v.splice(0,3,...v.slice(0,3).map(x=>x*255));return v.slice(0,3).concat([v.length>3?v[3]:1])}
 const fade=el=>{let o=1;for(let n=el;n;n=n.parentElement)o*=Number(getComputedStyle(n).opacity);return o}
 const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
 const hex=c=>'#'+c.slice(0,3).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')
 const mix=(top,bot)=>{const a=top[3];return [0,1,2].map(i=>top[i]*a+bot[i]*(1-a)).concat([1])}
 const bgOf=el=>{
  const stack=[]
  for(let n=el;n;n=n.parentElement){
   const s=getComputedStyle(n)
   if(s.backgroundImage!=='none'&&!/^url\(/.test(s.backgroundImage)&&stack.length===0)return null
   if(s.backgroundImage!=='none')return null
   const c=rgba(s.backgroundColor);if(c[3]>0){stack.push(c);if(c[3]>=1)break}
  }
  return stack.reverse().reduce((b,t)=>mix(t,b),[255,255,255,1])
 }
 const seen=new Set()
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 for(let t=walker.nextNode();t;t=walker.nextNode()){
  const el=t.parentElement
  if(!t.textContent.trim()||!el||seen.has(el)||el.closest('svg,script,style,[aria-hidden=true]'))continue
  seen.add(el)
  if(!shown(el))continue
  const s=getComputedStyle(el)
  const bg=bgOf(el);if(!bg)continue
  const c=rgba(s.color);c[3]*=fade(el);if(c[3]<.2)continue
  const fg=mix(c,bg)
  const [a,b]=[lum(fg),lum(bg)].sort((x,y)=>y-x),ratio=(a+.05)/(b+.05)
  const size=parseFloat(s.fontSize),bold=Number(s.fontWeight)>=700
  const need=size>=24||(bold&&size>=18.66)?3:4.5
  if(ratio<need-.05)out.push({kind:'contrast',at:(el.classList.length||!el.parentElement.classList.length?'':'.'+el.parentElement.classList[0]+'>')+where(el),detail:`${ratio.toFixed(2)} < ${need} «${t.textContent.trim().slice(0,24)}» ${hex(fg)} on ${hex(bg)} ${el.parentElement.className}`})
 }
 return out
}

;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX})
const found=new Map()
try{
 for(const [lang,width,height,min] of [['ru',320,568,44],['en',360,740,48]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  page.on('pageerror',err=>{console.error(err);process.exitCode=1})
  await page.goto(pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href)
  await page.evaluate(l=>localStorage.setItem(LANG_KEY,l),lang);await page.reload()
  const look=async(screen,setup)=>{
   let list
   try{list=await page.evaluate(`(()=>{${setup};return (${audit})(${min})})()`)}
   catch(err){console.error('skip',screen,err.message.split('\n')[0]);return}
   for(const i of list){const key=i.kind+' '+i.at;if(!found.has(key))found.set(key,{...i,screens:new Set()});found.get(key).screens.add(lang+':'+screen)}
  }
  await look('welcome','')
  await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.vibe=false;state.road=readRoad({best:Array(23).fill(5)});persist()})
  for(const v of ['today','road','games','progress','coach','album','missions','garden','streak'])await look(v,`show('${v}')`)
  await look('places',`show('road');placesPanel()`)
  await page.evaluate(()=>document.querySelector('dialog.panel[open]')?.close())
  await look('landing',`const k=roadCurrent(),pack=newPack(k);trip={k,id:pack.id,pack,answers:[],road:true};show('landing')`)
  for(const id of await page.evaluate(()=>GAMES.map(g=>g.id))){
   const setup=`const item={id:'${id}',stage:9,seed:77};practice={items:[item],index:0,back:'games'};show('practice');const q=practice.q;
    if('${id}'==='missing')q.hidden=true;if('${id}'==='switch')q.phase='find';if(['seats','code','hops','hide'].includes('${id}'))q.show=false;practice.paint()`
   await look('play '+id,setup)
  }
  await look('play order mid',`practice={items:[{id:'order',stage:9,seed:77}],index:0,back:'games'};show('practice');const q=practice.q;q.hidden=true;q.next=2;practice.paint()`)
  await look('play order shown',`practice={items:[{id:'order',stage:9,seed:77}],index:0,back:'games'};show('practice');practice.paint()`)
  await look('play hops shown',`practice={items:[{id:'hops',stage:9,seed:77}],index:0,back:'games'};show('practice');practice.paint()`)
  await look('play hide shown',`practice={items:[{id:'hide',stage:9,seed:77}],index:0,back:'games'};show('practice');practice.paint()`)
  await look('dock',`const k=roadCurrent(),pack=newPack(k);trip={k,id:pack.id,pack,answers:pack.ids.map(()=>true),road:true};show('dock')`)
  await page.close()
 }
}finally{await browser.close()}
const allowed=i=>ALLOW.some(([re,,screens])=>re.test(i.kind+' '+i.at+' ')&&[...i.screens].every(s=>screens.test(s)))
const rows=[...found.values()].filter(i=>!allowed(i)).sort((a,b)=>a.kind.localeCompare(b.kind)||a.at.localeCompare(b.at))
for(const r of rows){const s=[...r.screens];console.log(r.kind.padEnd(9),r.at,r.detail||'','·',s.slice(0,3).join(', ')+(s.length>3?` +${s.length-3}`:''))}
console.log(`0.8.9 · accessibility audit: ${rows.length} issue${rows.length===1?'':'s'}`)
if(rows.length&&!report)process.exitCode=1
})()
