const { chromium } = require('playwright');
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const out=mkdtempSync(join(tmpdir(),'brain-mobile-'))+'/';
console.log('Screenshots',out);
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX,timeout:20000})
try{
// Each language has its own page: a zoom left from one size must not reach the next check.
const assert=require('node:assert/strict')
const check=async lang=>{
const page=await (await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU'})).newPage()
page.on('pageerror',err=>{console.error(err);process.exitCode=1})
await page.goto(pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href)
await page.waitForTimeout(500)
const click=selector=>page.locator(selector).first().tap({timeout:3000})

// Simulated Android bridge. No Play accounts, network requests or real payments.
page.setDefaultTimeout(4000)
await page.addInitScript(()=>{
  window.bridgeCalls=[]
  window.BrainGameAndroid={
    setLanguage:lang=>bridgeCalls.push(['language',lang]),
    setReminderEnabled:(...args)=>bridgeCalls.push(['remind',...args]),
    played:()=>bridgeCalls.push(['played']),
    nudge:(...args)=>bridgeCalls.push(['nudge',...args]),
    askReminder:()=>bridgeCalls.push(['ask']),
    shareChallenge:code=>bridgeCalls.push(['share',code]),
    setBars:(...args)=>bridgeCalls.push(['bars',...args]),
    storeQuery:id=>bridgeCalls.push(['query',id]),
    storeBuy:id=>bridgeCalls.push(['buy',id]),
    storeRestore:()=>bridgeCalls.push(['restore'])
  }
})
  await page.evaluate(lang=>{localStorage.clear();localStorage.setItem(LANG_KEY,lang)},lang)
  await page.setViewportSize({width:360,height:740})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.reload()
  const invitation=await page.evaluate(()=>{
    if(view==='welcome')leaveWelcome()
    const points=[{ok:true,sec:3},{ok:true,sec:5},{ok:false,sec:4}]
    const code=chalEncode(24322,points),reply=chalEncode(24322,points,[{ok:true,sec:7},...points.slice(1)])
    const input=chalEncode(1717,points)
    remember(code,'sent')
    state.week.shells=97;persist()
    state.week.shells=102;persist()
    localStorage.setItem(storageKey,'{"week":')
    return {code,reply,input}
  })
  await page.reload()
  assert.deepEqual(await page.evaluate(()=>[state.week.shells,!!$('.notice'),state.friends.recent[0].role]),[97,true,'sent'])
  await page.evaluate(()=>{persist();window.updateReminder(true,true,'18:45');openSheet()})
  // 0.9.0 · No time to set: the note shows Chip's pick, and the game tells the phone what it waits with.
  assert.equal(await page.locator('#remind-time').count(),0)
  assert.match(await page.textContent('#remind-note'),lang==='en'?/about 18:45/:/около 18:45/)
  assert.equal(await page.evaluate(lang=>bridgeCalls.some(([k,v])=>k==='language'&&v===lang)&&bridgeCalls.some(([k])=>k==='nudge'),lang),true)
  assert.deepEqual(await page.evaluate(()=>{
    bridgeCalls.length=0
    const day=dateKey(new Date())
    state.draft={day,ids:['flash','flash','flash'],results:[{}]};persist();persist()
    state.days.add(day);persist();persist()
    // 0.9.1 · The fourth number is the count of streak shields, for the evening reminder.
    return bridgeCalls.map(c=>c[0]==='nudge'?[...c.slice(0,4),c[4]===(state.week.shields|0)?'S':c[4]].join(':'):c.join(':'))
  }),['nudge:2:true:0:S','played','nudge:2:true:1:S'])
  await page.evaluate(()=>{state.draft=null;state.days.clear();persist()})
  // 0.12 · Settings are a screen of their own and keep their colour of the bars until they close.
  await page.evaluate(()=>closeSheet())
  await page.waitForFunction(()=>!sheetOpen&&scrim.hidden)
  // 0.10 · The status and navigation bars take the colour of the screen, dark icons only on a light one.
  assert.deepEqual(await page.evaluate(()=>{
    bridgeCalls.length=0
    startFlow('single',['arith'],'medium');startFlow('single',['flash'],'medium');quitFlow();show('today')
    const bars=bridgeCalls.filter(c=>c[0]==='bars')
    return [bars.map(c=>c[2]),bars.every(c=>/^#[0-9a-f]{6}$/.test(c[1])),bars[0][1]!==bars[1][1]]
  }),[[true,false,false],true,true])
  await page.evaluate(()=>{closeSheet();openSheet();closeSheet()})
  await page.waitForFunction(()=>!sheetOpen&&scrim.hidden&&!scrim.classList.contains('open'))
  await page.evaluate(()=>{startFlow('single',['flash'],'medium');beginRun();startNow()})
  assert.deepEqual(await page.evaluate(code=>{
    const q=run.q
    window.pauseIfPlaying()
    window.openChallenge(code)
    window.resumeSounds()
    return [view,run.phase,run.q===q,hasInbox()]
  },invitation.input),['run','pause',true,true])
  await click('[data-action=quit]')
  await page.reload()
  await click('[data-tab=progress]')
  await click('[data-action=friends]')
  assert.equal(await page.locator('[data-chal].unread').count(),1)
  await page.screenshot({path:out+'inbox-'+lang+'.png'})
  await click('[data-chal].unread')
  assert.equal(await page.evaluate(()=>!hasInbox()&&friends.phase==='intro'),true)
  await page.screenshot({path:out+'invite-'+lang+'.png'})
  await click('[data-action=friends-back]')
  await click('[data-chal="'+invitation.code+'"]')
  await click('[data-action=chal-share]')
  assert.equal(await page.evaluate(()=>bridgeCalls.find(([k])=>k==='share')?.[1]),invitation.code)
  await click('[data-action=friends-home]')
  const full=(lang==='ru'?'Мой ответ на вызов в Brain Game.\nКод: ':'My answer to a Brain Game challenge.\nCode: ')+invitation.reply+'\nhttps://ashap.dev/brain/#'+invitation.reply
  if(!await page.locator('#chal-code').isVisible())await click('.chal-enter>summary')
  await page.fill('#chal-code',full)
  await click('[data-action=chal-open]')
  assert.deepEqual(await page.evaluate(()=>[friends.phase,friends.chal.role]),['compare','mine'])
  assert.equal(await page.locator('.chal-gap').innerText(),lang==='ru'?'Ты быстрее на 4 с':'You were 4 s faster')
  await page.screenshot({path:out+'compare-'+lang+'.png'})
  await page.evaluate(()=>{friends=null;show('today');openShop();storeEvent({type:'products',available:true,price:'1,99 €'})})
  await click('[data-action=shop-buy]')
  await page.evaluate(()=>{shopClick({action:'shop-buy'});storeEvent({type:'purchase',status:'pending'})})
  assert.deepEqual(await page.evaluate(()=>[bridgeCalls.filter(([k])=>k==='buy').length,store.pending,ownsShore()]),[1,true,false])
  await page.evaluate(()=>{window.pauseIfPlaying();window.resumeSounds();storeEvent({type:'owned',ids:[],pending:true})})
  assert.equal(await page.locator('[data-action=shop-buy]').count(),0)
  await page.screenshot({path:out+'pending-'+lang+'.png'})
  await page.evaluate(()=>storeEvent({type:'owned',ids:['shore_set'],pending:false}))
  assert.deepEqual(await page.evaluate(()=>[store.pending,ownsShore()]),[false,true])
  await click('[data-action=shop-restore]')
  await page.evaluate(()=>storeEvent({type:'restoreError'}))
  assert.equal(await page.evaluate(()=>!store.restoring&&ownsShore()),true)
  await page.evaluate(()=>storeEvent({type:'owned',ids:[]}))
  assert.equal(await page.locator('[data-action=shop-buy]').count(),1)
  await click('[data-action=shop-buy]')
  await page.evaluate(()=>storeEvent({type:'purchase',status:'cancelled'}))
  assert.equal(await page.evaluate(()=>!store.buying&&!ownsShore()),true)
  assert.deepEqual(await page.evaluate(()=>{
    storeEvent({type:'products',available:true,price:''})
    const hidden=!document.querySelector('[data-action=shop-buy]')
    storeEvent({type:'purchase',status:'purchased',token:'test-only'})
    storeEvent({type:'purchase',status:'purchased',token:'test-only'})
    storeEvent({type:'owned',ids:null})
    const preserved=ownsShore()
    storeEvent({type:'owned',ids:[]})
    return [hidden,preserved,state.shop.stats.buys,ownsShore()]
  }),[true,true,1,false])
  await page.evaluate(()=>{document.documentElement.style.fontSize='130%'})
  for(const [width,height] of [[320,568],[360,740],[412,892]]){
    await page.setViewportSize({width,height})
    const bad=await page.evaluate(()=>{
      const bad=[]
      const check=name=>{
        if(document.documentElement.scrollWidth>innerWidth+1)bad.push([name,document.documentElement.scrollWidth])
        if(LANG==='en'&&/[а-яё]/i.test(main.innerText))bad.push([name,main.innerText.match(/.{0,12}[а-яё].{0,15}/i)[0]])
      }
      show('shop');check('shop')
      openFriends();check('inbox')
      chalOpen(state.friends.recent.find(r=>r.role==='reply').code);check('compare')
      chalOpen(state.friends.recent.find(r=>r.role==='got').code);check('invite')
      friends=null;show('today');check('home')
      show('road');check('map')
      show('progress');check('profile')
      show('games');check('games')
      return bad
    })
    assert.deepEqual(bad,[],lang+' '+width+' '+JSON.stringify(bad))
  }
}
await Promise.all(['ru','en'].map(check))
console.log('0.7.6 · Recovery, reminders, incoming links, pause, replies, purchase events and larger text passed')
}finally{await browser.close()}
})().catch(err=>{console.log(err.stack.slice(-1000));process.exitCode=1})
