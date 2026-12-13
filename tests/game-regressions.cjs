const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/index.html'), 'utf8');
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1];
const elements = new Map();
const classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
const element = {
  checked: false, textContent: '', innerHTML: '', classList, dataset: {},
  style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, addEventListener() {},
  append() {}, remove() {}, focus() {}, querySelectorAll() { return []; }
};
const document = {
  body: element, addEventListener() {}, createElement() { return { ...element }; },
  querySelector(selector) {
    if (!elements.has(selector)) elements.set(selector, { ...element, querySelector: this.querySelector.bind(this) });
    return elements.get(selector);
  }
};

let saved = JSON.stringify({
  diff: 'medium', days: ['2026-01-01'],
  tests: [{ day: '2026-01-01', diff: 'medium', total: 999 }]
});
let time = 0;
const context = vm.createContext({
  console, document, assert, window: { addEventListener() {}, scrollTo() {} }, navigator: {},
  localStorage: { getItem() { return saved; }, setItem(_key, value) { saved = value; } },
  setTimeout() { return 1; }, setInterval() { return 1; }, clearTimeout() {}, clearInterval() {},
  performance: { now() { return time; } }, setTestTime(value) { time = value; }
});
new vm.Script(script).runInContext(context);
vm.runInContext(`
  for (const game of GAMES) {
    for (let stage = 0; stage <= MAX_LEVEL; stage++) {
      R = seeded(701 + stage);
      for (let trial = 0; trial < 100; trial++) {
        const q = game.make(Math.floor(stage / 2), stage);
        assert.equal(typeof game.prompt(q), 'string', game.id);
        assert.equal(typeof game.render(q), 'string', game.id);
        if (q.opts && q.answer !== undefined) assert(q.opts.includes(q.answer), game.id);
        if(game.id==='code'){assert.equal(game.pick(q,q.answer),null);q.show=false;}
        if (game.id === 'missing') {
          assert.equal(q.opts.length, stage < 5 ? 3 : 4);
          q.hidden = true;
        }
        if (q.answer !== undefined) assert.equal(game.pick(q, String(q.answer)), 'ok', game.id);
      }
    }
  }
  console.log(GAMES.length * (MAX_LEVEL + 1) * 100 + ' generated problems checked');
  assert.equal(new Set(dailyGames().map((id) => GAME[id].area)).size, 3);

  startFlow('single', ['flash'], 'hard');
  beginRun();
  run.phase = 'play';
  run.started = true;
  startClock();
  assert.equal(run.L, 0);
  nextQuestion();
  const question = run.q;
  const timerDeadline = run.qTimer.deadline;
  setTestTime(200);
  pauseRun();
  assert.equal(run.pausedQuestion.left, timerDeadline - 200);
  setTestTime(3000);
  resumeRun();
  assert.equal(run.q, question);
  assert.equal(run.qTimer.deadline - 3000, timerDeadline - 200);
  for (let i = 0; i < 30; i++) award(true);
  assert.equal(run.L, MAX_LEVEL);
  award(false);
  assert.equal(run.L, MAX_LEVEL - 1);
  question.show = false;
  run.left = 1;
  setTestTime(3002);
  pauseRun();
  assert.equal(run.phase, 'over');
  stopRun();

  assert.equal(bestTest('medium'), 999);
  assert(state.days.has('2026-01-01'));
  for (let i = 0; i < 30; i++) {
    flow = {kind:'test', diff:'medium', day: dateKey(new Date()), ids:[],
      results:[{area:'memory',id:'flash',score:10}]};
    finishFlow();
  }
  assert.equal(state.tests.length, 30);
  assert.equal(state.testCount, 31);
  assert.equal(bestTest('medium'), 999);
  assert.equal(loadProgress().testBest.medium, 999);

  shortRounds.checked = true;
  const ids = ['flash','match','balance'];
  startFlow('daily', ids, 'medium');
  const day = flow.day;
  for (const id of ids) {
    beginRun();
    assert.equal(run.def.id, id);
    assert.equal(run.total, 15000);
    run.score = 50;
    run.correct = 4;
    finishRun();
  }
  assert(!state.days.has(day));
  assert(!state.stamps.has(day));
  assert(!state.daily[day]);
  assert.equal(state.plays.flash, 0);
  assert.equal(state.draft, null);

  shortRounds.checked = false;
  startFlow('daily', ids, 'medium');
  beginRun();
  assert.equal(run.total, 60000);
  nextQuestion();
  const pattern = [...run.q.cells];
  quitFlow();
  startFlow('daily', ids, 'medium');
  beginRun();
  nextQuestion();
  assert.deepEqual([...run.q.cells], pattern);
  run.correct = 4;
  finishRun();
  assert.equal(state.draft.results.length, 1);
  quitFlow();
  state = loadProgress();
  startFlow('daily', ids, 'medium');
  assert.equal(flow.i, 1);
  for (const id of ids.slice(1)) {
    beginRun();
    assert.equal(run.def.id, id);
    run.correct = 4;
    finishRun();
  }
  assert(state.days.has(day));
  assert(state.stamps.has(day));
  assert.equal(state.draft, null);
  console.log('Progression, pausing, deadlines, legacy records, debug isolation, daily checkpoints and stamps passed');
  // Calendar is deterministic and never reuses a game on consecutive days.
  let previousIds = [];
  const seen = new Set();
  for (let i=0;i<730;i++) {
    const date = new Date(2026,0,i+1,12);
    const current = dailyGames(date);
    assert.deepEqual(current,dailyGames(date));
    assert.equal(new Set(current.map(id=>GAME[id].area)).size,3);
    assert(!current.some(id=>previousIds.includes(id)));
    current.forEach(id=>seen.add(id));
    previousIds = current;
  }
  assert.equal(seen.size,25);

  state.days.delete(day);
  state.stamps.delete(day);
  delete state.daily[day];
  state.records = {};
  state.log = {};
  startFlow('daily',ids,'medium');
  beginRun();
  finishRun();
  assert.equal(flow.results.length,0);
  assert(!state.days.has(day));
  assert.equal(flow.i,0);
  beginRun();
  for(let i=0;i<6;i++) award(true);
  finishRun();
  assert(state.days.has(day));
  assert(!Object.hasOwn(state.daily,day));
  assert.equal(state.draft.results.length,1);
  assert.equal(recordOf('daily','flash','medium').solved,14);
  beginRun();
  finishRun();
  assert.equal(flow.results.length,1);
  assert.equal(flow.i,1);
  assert(!state.stamps.has(day));
  beginRun();
  award(false);
  finishRun();
  beginRun();
  award(true);
  finishRun();
  assert.equal(view,'final');
  assert.equal(state.log[day].sets,1);
  assert.equal(state.log[day].rounds,3);
  assert.equal(focusRound(lastFinal).id,'match');
  retryRound();
  assert.equal(run.total,60000);
  assert.equal(run.def.id,'match');
  award(true);
  finishRun();
  assert.equal(view,'result');
  assert.equal(state.log[day].retries,1);
  assert.equal(state.log[day].sets,1);
  assert.equal(recordOf('retry','match','medium').best,10);
  assert.equal(recordOf('daily','match','medium').best,0);
  window.handleBack();
  assert.equal(view,'final');
  const bestDaily = recordOf('daily','flash','medium').best;
  startFlow('single',['flash'],'medium');
  beginRun();
  assert.equal(run.total,60000);
  award(true);
  finishRun();
  assert.equal(lastSingle.prevBest,0);
  assert.equal(lastSingle.solved,1);
  assert.equal(recordOf('single','flash','medium').best,10);
  state = loadProgress();
  assert.equal(recordOf('daily','flash','medium').best,bestDaily);
  startFlow('daily',ids,'medium');
  beginRun();
  assert.equal(run.L,0);
  award(true);
  assert.equal(run.L,3);
  award(true); assert.equal(run.L,6);
  award(true); assert.equal(run.L,9);
  award(true); assert.equal(run.L,12);
  award(false);
  award(false);
  assert.equal(run.L,9);
  quitFlow();
  assert.equal(mondayOf('2027-01-03'),'2026-12-28');
  assert.equal(mondayOf('2027-01-04'),'2027-01-04');

  show('today');
  newDuel();
  for(let i=1;i<=3;i++) {
    const q = duel.q;
    duelPick(q.answer);
    assert.equal(duel.phase,'pass');
    assert.equal(duel.score[0],i-1);
    assert(!main.innerHTML.includes('data-a='));
    duelPick(0);
    assert.equal(duel.picks.length,1);
    duel.phase = 'second';
    assert.equal(duel.q,q);
    duelPick((q.answer+1)%(q.n*q.n));
    assert.equal(duel.score[0],i);
    assert.equal(duel.score[1],0);
    if(i<3) nextDuel();
  }
  assert.equal(state.log[day].duels,1);
  assert.equal(state.log[day].rounds,5);
  state.scores.flash.medium=9999;
  persist();
  state=loadProgress();
  assert.equal(state.scores.flash.medium,9999);
  assert.equal(recordOf('single','flash','medium').best,10);
  assert.equal(state.log[day].duels,1);
  assert.equal(challengeOf({id:'path',challenge:{n:3,start:0,pick:1,moves:['u','l']}}),null);
  startFlow('single',['path'],'medium');
  beginRun();
  run.phase='play';
  run.started=true;
  startClock();
  nextQuestion();
  const original = run.q;
  onPick({dataset:{a:String((original.answer+1)%9)}});
  finishRun();
  giveRoute();
  assert.equal(duel.phase,'pass');
  assert.equal(duel.q.start,original.start);
  assert.deepEqual(duel.q.moves,original.moves);
  assert.equal(duel.q.answer,original.answer);
  duel.phase='second';
  duelPick(original.answer);
  assert.deepEqual(duel.score,[0,1]);
  leaveExtra();
  assert.equal(view,'result');
  assert.equal(routeCode({n:4,start:5,moves:['u','l','d','d']},7),'v145uldd7');
  show('today');
  newDuel(true);
  assert.equal(duel.q.n,4);
  duelPick(duel.q.answer);
  assert(main.innerHTML.includes('send-route'));
  let sent = '';
  navigator.share = ({url})=>{sent=url};
  sendChallenge({});
  assert.equal(sent,'https://ashap-route.inform76.chatgpt.site/#'+routeCode(duel.q,duel.picks[0]));
  assert.equal(state.log[day].duels,2);
  leaveExtra();
  assert.equal(view,'today');
  console.log('Calendar, empty runs, mastery, adaptive pace, replay, records, weekly totals and duels passed');
`, context);

vm.runInContext(`
  for (const g of GAMES) {
    startFlow('single',[g.id],'medium');
    assert(prompts[g.id] || g.how);
    assert(main.innerHTML.includes(prompts[g.id] || g.how));
    assert(main.innerHTML.includes('class="chameleon'));
    assert(main.innerHTML.includes('data-action="begin"'));
    quitFlow();
  }
  assert(postcard('2026-12-07',4).includes('Чип у окна'));
  state.voice=false;
  persist();
  assert.equal(loadProgress().voice,false);
  const line = $('#chip-line');
  line.dataset.full=prompts.path;
  line.closest=()=>({classList:document.body.classList});
  line.replaceChildren=(first,rest)=>{line.first=first;line.rest=rest;};
  document.createTextNode=data=>({data});
  startFlow('single',['path'],'medium');
  assert.equal(line.first.data,'К');
  assert.equal(line.first.data+line.rest.textContent,prompts.path);
  finishSpeech();
  assert.equal(line.textContent,prompts.path);
  window.matchMedia=()=>({matches:true});
  line.first=null;
  speakChip();
  assert.equal(line.first,null);
  console.log('Chip instructions, skip, reduced motion, album and voice setting passed');
`,context);

vm.runInContext(`
  for(const area of AREA_ORDER) assert.equal(GAMES.filter(g=>g.area===area).length,5);
  for(const g of GAMES) for(let stage=0;stage<20;stage++){
    for(let i=0;i<100;i++){
      const seed=Math.imul(314159265,i*20+stage)>>>0;
      const q=makeBoard(g,stage,seed);
      assert.deepEqual(makeBoard(g,stage,seed),q,g.id);
      if(g.since!=='0.5.3')continue;
      if(q.opts)assert.equal(new Set(q.opts).size,q.opts.length);
      if(g.id==='flock')assert.equal(q.arrows[(q.arrows.length-1)/2],q.answer);
      if(g.id==='pair'){
        assert.equal(q.values.length,stage<4?4:stage<12?6:8);
        const pairs=q.values.flatMap((v,i)=>q.values.slice(i+1).filter(w=>w+v===q.target));
        assert.equal(pairs.length,1);
        assert.equal(g.pick(q,q.pair[0]),'part');
        assert.equal(g.pick(q,q.pair[0]),'part');
        assert.equal(q.selected,null);
        assert.equal(g.pick(q,q.pair[1]),'part');
        assert.equal(g.pick(q,q.pair[0]),'ok');
      }
      if(g.id==='blocks'){
        const {heights:h,n}=q;
        assert.equal(h.reduce((a,b)=>a+b),q.answer);
        h.forEach((v,j)=>{
          if(j>=n)assert(v<=h[j-n]);
          if(j%n)assert(v<=h[j-1]);
        });
      }
      if(g.id==='switch'){
        let callback;
        const later=(ms,fn)=>{assert(ms>0);callback=fn;};
        assert.notEqual(q.cells[q.changed],q.replacement);
        g.start(q,later,()=>{});
        assert.equal(g.pick(q,q.changed),null);
        callback();
        assert.equal(q.phase,'blank');
        assert.equal(g.pick(q,q.changed),null);
        callback();
        assert.equal(g.pick(q,q.changed),'ok');
      }
      if(g.id==='fold'){
        const {n,answer:a,start:b}=q;
        assert(a>=0&&a<n*n&&a!==b);
        const x=b%n,y=Math.floor(b/n);
        assert.deepEqual([a%n,Math.floor(a/n)],[[n-1-x,y],[x,n-1-y],[y,x],[n-1-y,n-1-x]][q.axis]);
      }
      if(g.id==='change')assert.equal(q.bill-q.prices.reduce((a,b)=>a+b),q.answer);
      if(g.id==='queue'){
        const rank=Object.fromEntries(q.opts.map(name=>[name,0]));
        for(const [a,rel,b] of q.clues) {
          const [first,second]=rel==='за'?[b,a]:[a,b];
          assert.equal(q.order.indexOf(first)+1,q.order.indexOf(second));
          rank[second]++;
        }
        assert.equal(Object.values(rank).filter(x=>x===0).length,1);
        assert.equal(q.order[q.rank],q.answer);
      }
    }
  }
  assert.equal(missedBoards([{id:'pair',mistakes:[{stage:-2,seed:4},{stage:4,seed:null}]}]).length,0);
  assert.equal(missedBoards([{id:'pair',mistakes:Array(5).fill({stage:19,seed:0})}]).length,3);
  const old=state;
  state={plays:{},days:new Set(),records:{},stamps:new Set()};
  assert.deepEqual(coatProgress(),[1,0,0,0,0,0]);
  for(const g of GAMES){
    state.plays[g.id]=1;
    for(const d of DIFF_ORDER)state.records[recordKey('single',g.id,d)]={peak:10};
  }
  assert.deepEqual(coatProgress(),[1,25,0,0,25,25]);
  state=old;
  console.log('25 games, deterministic practice, new puzzle invariants and color unlocks passed');
`,context);

vm.runInContext(`
  assert.equal(new Set(islands.flatMap(i=>i.ids)).size,20);
  assert.equal(islands.length,5);
  assert.equal(routes.length,4);
  assert.equal(readVolume(0,65),0);
  assert.equal(readVolume(-3,65),65);
  assert.equal(readVolume(101,80),80);
  const empty=readVoyage({best:{flash:99},island:-1,draft:{id:'missing',answers:[true]}});
  assert.deepEqual(empty,{island:0,best:{},draft:null});
  const checkpoints=readVoyage({best:{flash:3},island:0,draft:{id:'missing',answers:[true,false]}});
  assert.deepEqual(checkpoints.draft.answers,[true,false]);
  assert(!readVoyage({draft:{id:'flash',answers:[1,0]}}).draft);
  assert(!readVoyage({draft:{id:'flash',answers:Array(5).fill(true)}}).draft);
  assert(!readVoyage({draft:{id:'rogue',answers:[false]}}).draft);
  state.voyage=empty;
  for(const [index,land] of islands.entries()){
    assert.equal(explored(land),0);
    for(const [stage,id] of land.ids.entries()){
      assert.equal(GAME[id].area,land.area);
      assert(canVisit(id,empty.best));
      if(stage<3)assert(!canVisit(land.ids[stage+1],empty.best));
      for(let j=0;j<5;j++){
        const t={index,stage,id,answers:Array(j).fill(true)};
        const q=tripBoard(t);
        assert.deepEqual(q,tripBoard(t));
        assert(GAME[id].render(q).includes('data-a')||id==='missing');
      }
      empty.best[id]=3;
    }
    assert.equal(explored(land),4);
  }
  state.voyage=readVoyage(null);
  const untouched=JSON.stringify({records:state.records,daily:state.daily,draft:state.draft});
  const before=state.plays.arith;
  visit('compare');
  assert.equal(trip,null);
  visit('arith');
  for(let i=0;i<5;i++){
    show('task');
    const correct=String(trip.q.answer);
    tripPick(correct);tripPick(correct);
    assert.equal(trip.answers.length,i+1);
    state=loadProgress();
    if(i<4)assert.equal(state.voyage.draft.answers.length,i+1);
    else assert.equal(state.voyage.draft,null);
  }
  assert.equal(state.plays.arith,before+1);
  assert.equal(state.voyage.best.arith,5);
  visit('arith');
  for(let i=0;i<5;i++){
    show('task');
    tripPick(String(trip.q.opts.find(o=>o!==trip.q.answer)));
  }
  assert.equal(state.voyage.best.arith,5);
  assert.deepEqual({records:state.records,daily:state.daily,draft:state.draft},JSON.parse(untouched));
  assert(canVisit('compare',state.voyage.best));
  leaveTrip();
  assert.equal(view,'islands');
  show('album');window.handleBack();
  assert.equal(view,'islands');
  console.log('100 island boards, checkpoints, stars, repeat attempts, navigation and record isolation passed');
`,context);

vm.runInContext(`
{
  for(const kind of ['daily','single','test','retry'])assert.equal(roundDuration(kind,false),60000);
  const oldKey='5/daily/25/medium/flash';
  const archive=readQuarterRecords({records:{[oldKey]:{best:123}}});
  assert.equal(archive[oldKey],123);
  assert.equal(readQuarterRecords({archive25:archive})[oldKey],123);
  assert.notEqual(recordKey('daily','flash','medium'),oldKey);
  shortRounds.checked=false;
  for(const id of ['flash','switch','missing']){
    setTestTime(10000);
    startFlow('single',[id],'medium');
    beginRun();
    run.phase='play';run.started=true;startClock();nextQuestion();
    const q=run.q;
    const completeTimer=()=>{const fn=run.qTimer.fn;cancelQuestionTimer();fn()};
    setTestTime(11000);tick();
    assert.equal(run.left,60000);
    if(id==='flash'){
      const tap=i=>onPick({dataset:{a:String(i)}});
      const good=[...q.cells][0],bad=[0,1,2].find(i=>!q.cells.has(i));
      tap(good);
      assert.equal(q.found.size,0);
      revealFlash();revealFlash();
      assert.equal(q.show,false);
      assert.equal(run.qTimer,null);
      setTestTime(11500);tap(bad);tap(bad);
      assert.equal(run.q,q);assert.equal(q.found.size,1);assert.equal(run.wrong,0);
      setTestTime(12000);tap(good);
      assert.equal(q.done.ok,false);assert.equal(run.wrong,1);
      setTestTime(13200);tick();assert.equal(run.left,59000);
      completeTimer();assert.notEqual(run.q,q);
      completeTimer();
      for(const i of run.q.cells)tap(i);
      assert.equal(run.correct,1);
    }else{
      completeTimer();
      if(id==='switch'){
        setTestTime(11275);tick();assert.equal(run.left,60000);completeTimer();
      }
      setTestTime(12275);tick();
      assert.equal(run.left,id==='switch'?59000:58725);
    }
    stopRun();
  }
  console.log('60-second clocks, study phases, early reveal, duplicate taps, delayed scoring and 25-second archive passed');
}
`,context);

vm.runInContext(`
{
  const valid={id:'path',seed:0,stage:0};
  assert.deepEqual(readReview([null,{...valid,id:'toString'},{...valid,stage:20},{...valid,seed:-1},valid,valid]),[valid]);
  assert.equal(readReview(Array.from({length:18},(_,seed)=>({...valid,seed}))).length,12);
  for(let stage=0;stage<=MAX_LEVEL;stage++){
    const q=makeBoard(GAME.path,stage,stage);
    assert(!GAME.path.render(q).includes('route-trace'));
    q.done={ok:false,a:String((q.answer+1)%(q.n*q.n))};
    const trace=routeTrace(q);
    assert(trace.includes('cx="'+(q.answer%q.n+.5)+'" cy="'+(Math.floor(q.answer/q.n)+.5)+'"'));
    assert(GAME.path.render(q).includes(trace));
  }
  startFlow('single',['flash'],'medium');
  toggleFavorite(document.querySelector('button'));
  assert(loadProgress().favorites.includes('flash'));
  beginRun();startNow();const q=run.q;startNow();assert.equal(run.q,q);
  stopRun();
  console.log('Review queue validation, 20 route traces, saved favorites and countdown skip passed');
}
`,context);
vm.runInContext(`
{
  for(const id of mailIds)for(let stage=0;stage<20;stage++)for(let seed=0;seed<100;seed++){
    const g=GAME[id],q=makeBoard(g,stage,seed);
    if(q.opts)assert.equal(new Set(q.opts).size,q.opts.length);
    if(id==='code'){
      assert.equal(q.digits[q.at],q.answer);
      assert.deepEqual(q.opts.filter(v=>q.digits.includes(v)),[q.answer]);
      g.start(q,(ms,fn)=>fn(),()=>{});
    }
    if(id==='typo')assert.deepEqual(q.top.flatMap((v,i)=>v===q.bottom[i]?[]:[i]),[q.answer]);
    if(id==='beads')assert.equal(q.row[(q.hole+q.row.length/2)%q.row.length],q.answer);
    if(id==='cargo')assert.equal(q.left.reduce((a,b)=>a+b),q.right.reduce((a,b)=>a+b)+q.answer);
    if(id==='helm'){
      let d=q.start;
      for(const step of q.steps)d=(d+(step===1?1:3))%4;
      assert.equal(q.answer,d);
    }
    assert.equal(g.pick(q,String(q.answer)),'ok');
    assert.equal(g.pick(q,String(q.answer+1)),'bad');
  }
  assert.equal(readMail({scores:[0,5],hat:4,draft:{k:1,answers:[true]}}).hat,0);
  assert.equal(readMail({draft:{k:0,answers:[1]}}).draft,null);
  state.mail=readMail(null);
  const old=JSON.stringify([state.records,state.voyage,state.daily,state.draft]);
  startMail(1);assert(!trip);
  startMail(0);
  for(let j=0;j<5;j++){
    show('task');revealFlash();tripPick(String((trip.q.answer+1)%10));
  }
  assert.equal(delivered(),0);leaveTrip();
  const seeds=new Set();
  for(let k=0;k<25;k++){
    startMail(k);assert.equal(trip.k,k);
    assert.equal(delivered(),k);
    for(let j=0;j<5;j++){
      show('task');
      const q=trip.q;
      seeds.add(mailSeed(k,j));
      assert.deepEqual(q,makeBoard(GAME[mailId(k)],mailStage(k,j),mailSeed(k,j)));
      if(q.show)revealFlash();
      tripPick(String(q.answer));tripPick(String(q.answer));
      assert.equal(trip.answers.length,j+1);
      if(j===1){
        leaveTrip();state.mail=loadProgress().mail;startMail(k);
        assert.equal(trip.answers.length,2);
      }
    }
    assert.equal(delivered(),k+1);
    assert.equal(state.mail.hat,Math.floor((k+1)/5));
    assert.equal(state.mail.draft,null);
    show('dock');leaveTrip();
  }
  assert.equal(seeds.size,125);
  assert.equal(loadProgress().mail.hat,5);
  assert.equal(JSON.stringify([state.records,state.voyage,state.daily,state.draft]),old);
  console.log('10,000 postal puzzles, all 25 stops, 125 board seeds, old saves, failures, retries and hats passed');
}
`,context);
vm.runInContext(`
{
  const snapshot=JSON.stringify([state.records,state.daily,state.draft,state.voyage,state.mail,state.review,state.plays]);
  const playCorrect=()=>{
    const q=cup.q;
    if(q.show)revealFlash();
    if(cup.id==='missing')q.hidden=true;
    if(cup.id==='switch')q.phase='find';
    const inputs=cup.id==='flash'?[...q.cells]:cup.id==='order'?q.pos:q.pair||[q.answer??q.changed??q.odd];
    for(const a of inputs)cupPick(String(a));
  }
  shortRounds.checked=false;
  state.cups=readCups(null);
  assert(!readMatch({boards:Array(3).fill({id:'invalid',stage:0,seed:0}),hands:[],first:0}));
  show('today');
  for(const n of [3,5,7]){
    const ids=cupLineup(n);assert.equal(new Set(ids).size,n);
    assert.equal(new Set(ids.slice(0,5).map(id=>GAME[id].area)).size,Math.min(n,5));
  }
  for(const g of GAMES){
    cupOpen();cup.ids=cupLineup(3,g.id);cupStart('new');
    for(let i=0;i<3;i++){
      assert.equal(mover(cup.match),i%2);
      cupPlay();const q=cup.q;
      const b=cup.match.boards[i];
      assert.deepEqual(q,makeBoard(g,b.stage,b.seed));
      playCorrect();
      assert.equal(cup.phase,'ready',g.id);
      assert.deepEqual(cupScores(cup.match),[i,i]);
      assert(!main.innerHTML.includes('data-a='));
      cupClose();state.cups=loadProgress().cups;cupOpen();cupStart('resume');
      assert.equal(mover(cup.match),1-i%2);
      cupPlay();
      assert.deepEqual(cup.q,makeBoard(g,b.stage,b.seed));
      playCorrect();assert.equal(cup.phase,'reveal',g.id);
      assert.deepEqual(cupScores(cup.match),[i+1,i+1]);
      cup.inspect=i;
      for(const player of [0,1]){cup.player=player;assert(cupReview().includes('data-player='))}
      if(i<2)cup.phase='ready';
    }
    assert.equal(state.cups.draft,null);
    assert.deepEqual(cupScores(loadProgress().cups.recent[0]),[3,3]);
    cupClose();
  }
  assert.equal(state.cups.recent.length,8);
  assert.equal(JSON.stringify([state.records,state.daily,state.draft,state.voyage,state.mail,state.review,state.plays]),snapshot);
  cupOpen();cup.ids=cupLineup(3,'arith');cupStart('new');
  for(let i=0;i<3;i++){
    for(let j=0;j<2;j++){
      cupPlay();cupPick(String(cup.q.answer+mover(cup.match)));
    }
    if(i<2)cup.phase='ready';
  }
  assert.deepEqual(cupScores(cup.match),[3,0]);
  const old=cup.match;
  cupStart('rematch');assert.equal(mover(cup.match),1);
  assert(cup.match.boards.every((b,i)=>b.seed!==old.boards[i].seed&&b.id===old.boards[i].id));
  cupPlay();window.pauseIfPlaying();assert.equal(cup.phase,'ready');
  cupClose();cupOpen();cupStart('new');assert.equal(cup.phase,'replace');
  cupStart('resume');assert.equal(mover(cup.match),1);
  cupClose();
  console.log('Cup passed: all 25 games, same boards, hidden moves, replay, 75 restores, scoring, rematch and solo isolation');
}
`,context);
vm.runInContext(`
{
  const day=dateKey(new Date()),tomorrow=dateKey(shiftDate(new Date(),1));
  state.records={};state.draft=null;
  state.garden=readGarden(null);
  const g=makeGoal(day);
  assert.equal(g.need,3);
  assert(dailyCandidates(day).includes(g.id));
  const attempt=(correct,level=1)=>{
    startFlow('single',[g.id],'medium');
    beginRun();run.correct=correct;run.wrong=1;run.solved=level;run.bestCombo=correct;
    finishRun();
  };
  attempt(2,3);
  assert.equal(state.garden.goal.hits,2);assert.equal(skillBook().total,1);
  assert.equal(lastSingle.badges,1);
  const kept=JSON.stringify(state.garden);
  shortRounds.checked=true;attempt(10,20);shortRounds.checked=false;
  assert.equal(JSON.stringify(state.garden),kept);assert.equal(skillBook().total,1);
  state=loadProgress();assert.equal(state.garden.goal.hits,2);
  attempt(1,7);assert.equal(lastSingle.bloom,true);
  attempt(1,1);assert(!lastSingle.bloom);
  assert.deepEqual(state.garden.flowers,[day]);
  assert.equal(skillBook().peak[g.id],7);
  for(let i=0;i<10;i++)attempt(i,i+1);
  assert.equal(state.garden.trends[g.id].length,7);
  assert.equal(state.garden.trends[g.id][0].correct,3);
  attempt(21,20);assert.equal(lastSingle.scarf,AREA_ORDER.indexOf(GAME[g.id].area)+1);
  openGarden('trees',lastSingle.scarf-1);
  gardenClick({action:'garden-scarf'});assert.equal(loadProgress().garden.scarf,lastSingle.scarf);
  assert.equal(freezeGoal(tomorrow).hits,0);
  assert.equal(state.garden.flowers.length,1);
  assert.equal(readGarden({goal:{day,id:'bad',hits:1,need:2},scarf:6}).goal,null);
  assert.deepEqual(readGarden({flowers:[day,day,'x']}).flowers,[day]);
  assert.equal(readTrends({flash:[null,{}, {day,level:50,correct:1,wrong:0,diff:'hard'}]}).flash.length,0);
  for(const game of GAMES)for(const kind of ['single','test','daily','retry']){
    state.records[recordKey(kind,game.id,'medium')]={peak:20,solved:1};
  }
  assert.equal(skillBook().total,100);assert.deepEqual(skillBook().areas,[20,20,20,20,20]);
  state.days=new Set(['2026-12-30','2026-12-31','2027-01-01','2027-01-04']);
  assert.equal(longestChain(),3);
  console.log('Garden goals, restart, duplicate rewards, seven attempts, short mode, scarves, dates and all 100 signs passed');
}
`,context);
