// 0.8.6 · Riddle of the day: same board per date, three tries, no answer in the shared line, streak only on solve.
// node tests/riddle-086.cjs · env CHROME, CHROME_NO_SANDBOX as for mobile-smoke
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX})
try{
const url=pathToFileURL(resolve(__dirname,'../app/src/main/assets/index.html')).href
const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'})
page.on('pageerror',err=>{console.error(err);process.exitCode=1})
await page.goto(url)
await page.evaluate(()=>{if(view==='welcome')leaveWelcome();state.sound=false;state.vibe=false})
// 730 dates: one board each, stable, no hidden arrows, numbers go up by one a day.
const dates=await page.evaluate(()=>{
  const seen=new Set(),out=[];let prev=0
  for(let i=0;i<730;i++){
    const d=new Date(2026,11,1+i),day=dateKey(d),n=riddleNumber(day)
    if(n!==prev+1)return 'number '+day+' '+n
    if(riddleDay(n)!==day)return 'day '+day+' '+riddleDay(n)
    prev=n
    const a=makeBoard(GAME.path,RIDDLE_STAGE,riddleSeed(day)),b=makeBoard(GAME.path,RIDDLE_STAGE,riddleSeed(day))
    if(JSON.stringify(a)!==JSON.stringify(b))return 'unstable '+day
    if(a.ms)return 'timer '+day
    const key=JSON.stringify([a.start,a.moves])
    if(out.slice(-60).includes(key))return 'repeat within 60 days '+day
    out.push(key);seen.add(key)
  }
  return seen.size
})
assert.equal(typeof dates,'number',dates)
assert(dates>650,'too many repeats: '+dates)
// Two riddles: miss, miss, solve on the third try; then miss three times.
const day=await page.evaluate(()=>dateKey(new Date()))
const open=async()=>{await page.evaluate(()=>show('missions'));await page.locator('[data-action="riddle"]').tap();await page.waitForTimeout(100)}
await open()
assert.match(await page.locator('.run .between b').textContent(),/Загадка дня №\d+/)
const {answer,wrong}=await page.evaluate(()=>{const q=practice.q;return {answer:q.answer,wrong:[...Array(q.n*q.n).keys()].filter(i=>i!==q.answer)}})
await page.locator(`#practice-board [data-a="${wrong[0]}"]`).tap()
assert.equal(await page.locator('#practice-note').textContent(),'Не тут. Осталось попыток: 2')
assert.equal(await page.locator(`#practice-board [data-a="${wrong[0]}"]`).isDisabled(),true)
assert.equal(await page.locator('#practice-board .hint').count(),0,'answer shown after first miss')
// Leave and come back: the miss is kept, the board is the same.
await page.locator('[data-action="practice-exit"]').tap()
assert.match(await page.locator('[data-action="riddle"] p').textContent(),/Осталось попыток: 2/)
assert.equal(await page.evaluate(d=>state.days.has(d),day),false)
await open()
assert.equal(await page.evaluate(()=>practice.q.answer),answer)
assert.equal(await page.locator(`#practice-board [data-a="${wrong[0]}"]`).isDisabled(),true)
await page.locator(`#practice-board [data-a="${wrong[1]}"]`).tap()
const shells=await page.evaluate(()=>state.week.shells)
await page.locator(`#practice-board [data-a="${answer}"]`).tap()
assert.equal(await page.locator('#practice-note').textContent(),'Разгадана с третьей попытки')
assert.equal(await page.evaluate(d=>state.days.has(d),day),true)
assert.equal(await page.evaluate(()=>state.week.shells),shells,'riddle paid shells')
const msg=await page.evaluate(()=>riddleMessage(practice.riddle.day))
assert.match(msg,/^Brain Game · Загадка №\d+ · с третьей попытки · \d+:\d\d\n🟥🟥🟩$/)
assert(!/Ряд|столбец|\d+, \d+/.test(msg.split('\n')[1]),'answer in shared line')
// Over: no more picks, reload keeps it, today shows the next line.
await page.evaluate(()=>riddlePick(practice,'0',false))
assert.equal(await page.evaluate(d=>state.riddles[d].picks.length,day),3)
await page.reload()
await page.evaluate(()=>{state.sound=false;show('missions')})
assert.match(await page.locator('.mission-page').textContent(),/Разгадана с третьей попытки|Решишь ещё одну/)
// A failed riddle shows the route and gives no streak.
const lost=await page.evaluate(()=>{
  const day='2027-03-03';state.days.delete(day)
  practice={items:[riddleItem(day)],index:0,back:'missions',riddle:{day,opened:Date.now()},temporary:true};show('practice')
  const q=practice.q,w=[...Array(q.n*q.n).keys()].filter(i=>i!==q.answer)
  for(const i of w.slice(0,3))practicePick(String(i))
  return [state.riddles[day].picks.length,document.querySelector('#practice-note').textContent,!!document.querySelector('#practice-board .hint, .route-trace, #practice-board svg'),state.days.has(day),riddleMessage(day).split('\n')[1]]
})
assert.deepEqual(lost.slice(0,2),[3,'Вот путь жука. Новая загадка завтра'])
assert.equal(lost[3],false)
assert.equal(lost[4],'🟥🟥🟥')
// Broken saves are dropped, not trusted.
assert.deepEqual(await page.evaluate(()=>readRiddles({'2027-01-01':{picks:[1,2,3,4]},'x':{picks:[1]},'2027-01-02':{picks:[-1]},'2027-01-03':{picks:[5],spent:-3}})),{'2027-01-03':{picks:[5],spent:0}})
// «Вчера я тут ошибся»: the due line names yesterday, the result compares, the day survives a reload.
const y=await page.evaluate(()=>{
  state.mentor=readMentor({count:2,due:[{id:'arith',seed:543,stage:6,after:2,day:dayBefore()}]});persist()
  return readMentor(JSON.parse(JSON.stringify(state.mentor))).due[0].day===dayBefore()})
assert(y,'day lost on reload')
await page.evaluate(()=>show('missions'))
assert.equal(await page.locator('[data-action="recall-due"] p').textContent(),'Вчера была ошибка. Решишь похожую?')
await page.locator('[data-action="recall-due"]').tap()
await page.evaluate(()=>{for(const d of String(practice.q.answer))practicePick(d)})
assert.equal(await page.locator('#practice-note .day-pair').getAttribute('aria-label'),'Вчера ошибка, сегодня верно')
assert.deepEqual(await page.locator('#practice-note .day-pair>span').allTextContents().then(v=>v.map(t=>t.trim())),['Вчера','Сегодня'])
assert(await page.evaluate(()=>{const [a,b]=document.querySelectorAll('.day-pair>span');return a.getBoundingClientRect().top===b.getBoundingClientRect().top}),'yesterday and today side by side')
assert.equal(await page.evaluate(()=>state.mentor.due.length),0)
// A new miss is dated today and waits for later.
await page.evaluate(()=>{state.mentor=readMentor({count:5,due:[]});updateMentor([{id:'arith',stage:6,correct:0,wrong:1}],[{id:'arith',stage:6,seed:99}],dateKey(new Date()));persist()})
assert.equal(await page.evaluate(()=>state.mentor.due[0].day),day)
assert.equal(await page.evaluate(()=>dueWhen(state.mentor.due[0].day)),'Решишь ещё одну?')
await page.evaluate(()=>{state.mentor=readMentor(null);persist()})
// «Как я играю»: one game at one step, three earlier days before «Обычно».
const skill=await page.evaluate(()=>{
  const out=[]
  state.skillLog={};show('test');out.push(!!document.querySelector('.skill-card'))
  let b
  for(let k=0;k<100&&!b;k+=3){const pack=newPack(k);trip={road:true,k,pack,id:pack?.ids?.[0]??pack?.id,answers:[]};show('task')
    if(trip.q.opts){b=trip.board;tripPick(String(trip.q.opts[0]))}}
  const key=b.id+'/'+b.stage,today=dateKey(new Date())
  out.push(JSON.stringify(state.skillLog[key][today]))
  show('test');out.push(document.querySelector('.skill-card small').textContent)
  state.skillLog={[key]:{[dayBefore(3)]:[3,5],[dayBefore(2)]:[2,5],[dayBefore(1)]:[3,5],[today]:[4,5]}}
  show('test');out.push(document.querySelector('.skill-card small').textContent)
  state.skillLog={[key]:{[dayBefore(1)]:[3,5],[today]:[4,5]}}
  show('test');out.push(document.querySelector('.skill-card small').textContent)
  out.push(JSON.stringify(readSkillLog({'nope/3':{'2027-01-01':[1,1]},'arith/40':{'2027-01-01':[1,1]},'arith/3':{'2027-01-01':[2,1],'2027-01-02':[1,2]}})))
  state.skillLog={};persist()
  return out
})
assert.equal(skill[0],false,'empty card shown')
assert.match(skill[1],/^\[[01],1\]$/)
assert.match(skill[2],/^Сегодня [01] из 1\. Пока сравнить не с чем$/)
assert.equal(skill[3],'Сегодня 4 из 5. Обычно 3 из 5')
assert.equal(skill[4],'Сегодня 4 из 5')
assert.equal(skill[5],'{"arith/3":{"2027-01-02":[1,2]}}')
// Harder favourite: only when nothing is due and today's riddle is over; one step above the best clean result.
const harder=await page.evaluate(()=>{
  const t=dateKey(new Date()),out=[]
  state.mentor.due=[];state.favorites=[]
  state.skillLog={'arith/6':{[dayBefore(3)]:[5,5],[dayBefore(2)]:[2,5],[t]:[4,5]},'flash/4':{[t]:[3,3]}}
  state.riddles={};show('missions');out.push(!!document.querySelector('[data-action="harder"]'))
  state.riddles={[t]:{picks:[riddleState(t).answer],spent:5}};show('missions');out.push(document.querySelector('[data-action="harder"] p')?.textContent)
  out.push(document.querySelector('[data-action="harder"] h2').textContent)
  state.favorites=['flash'];show('missions');out.push(document.querySelector('[data-action="harder"] h2').textContent)
  document.querySelector('[data-action="harder"]').click();out.push(view+' '+practice.free+' '+practice.items[0].id+'/'+practice.items[0].stage+' '+practice.back)
  exitPractice();out.push(view)
  state.skillLog={'arith/6':{[t]:[4,5]}};state.favorites=[];show('missions');out.push(!!document.querySelector('[data-action="harder"]'),!!document.querySelector('[data-action="riddle"]'))
  state.skillLog={};state.riddles={};persist()
  return [out,GAME.arith.name,GAME.flash.name]
})
assert.deepEqual(harder[0],[false,'На ступень выше, без таймера',harder[1]+', ступень 8',harder[2]+', ступень 6','practice true flash/5 missions','missions',false,true])
// English and the narrow screen.
await page.evaluate(()=>localStorage.setItem(LANG_KEY,'en'));await page.reload()
await page.evaluate(()=>{state.riddles={};show('missions')})
assert.match(await page.locator('[data-action="riddle"]').textContent(),/Riddle of the day\s*One for everyone, three tries/)
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'today too wide')
console.log('0.8.6 · Riddle of the day (730 dates, three tries, streak on solve, no answer shared) and yesterday’s miss passed')
}finally{await browser.close()}
})()
