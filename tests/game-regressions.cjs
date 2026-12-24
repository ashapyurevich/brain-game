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
  append() {}, remove() {}, focus() {}, replaceChildren(...a) { this.textContent = a.map(x => x.textContent ?? x).join(''); }, closest() { return this; }, querySelectorAll() { return []; }
};
const document = {
  body: element, addEventListener() {}, querySelectorAll() { return []; }, createElement() { return { ...element }; }, createElementNS() { return { ...element, querySelector() { return { ...element }; } }; },
  querySelector(selector) {
    if (!elements.has(selector)) elements.set(selector, { ...element, querySelector: this.querySelector.bind(this) });
    return elements.get(selector);
  }
};

const saved = new Map([['brain-game-debug-0.1', JSON.stringify({
  diff: 'medium', days: ['2026-01-01'],
  tests: [{ day: '2026-01-01', diff: 'medium', total: 999 }]
})]]);
let time = 0;
const context = vm.createContext({
  console, document, assert, addEventListener() {}, window: { addEventListener() {}, scrollTo() {} }, navigator: { language: 'ru-RU' },
  localStorage: { getItem(key) { return saved.get(key)??null; }, setItem(key, value) { saved.set(key,value); }, removeItem(key) { saved.delete(key); } },
  requestAnimationFrame(){return 1},cancelAnimationFrame(){},setTimeout() { return 1; }, setInterval() { return 1; }, clearTimeout() {}, clearInterval() {},
  performance: { now() { return time; } }, setTestTime(value) { time = value; }
});
new vm.Script(script).runInContext(context);
// Неразрывные пробелы держат строку на экране, для сравнения текста они обычные
vm.runInContext("{const say=explainPick;explainPick=(...a)=>say(...a).replace(/\u00a0/g,' ')}",context);
vm.runInContext(require('./moves.cjs')+`
  for (const game of GAMES) {
    for (let stage = 0; stage <= MAX_LEVEL; stage++) {
      R = seeded(701 + stage);
      for (let trial = 0; trial < 100; trial++) {
        const q = game.make(Math.floor(stage / 2), stage);
        assert.equal(typeof game.prompt(q), 'string', game.id);
        assert.equal(typeof game.render(q), 'string', game.id);
        if (q.opts && q.answer !== undefined) assert(q.opts.includes(q.answer), game.id);
        if(['code','seats','hide'].includes(game.id))assert.equal(game.pick(q,movesOf(game.id,q)[0]),null,game.id+' waits');
        afterShow(game.id, q);
        if (game.id === 'missing') {
          assert(q.shown.length >= 3 && q.shown.length <= 7 && q.pool.length > q.shown.length && q.shown.every(k => q.pool.includes(k)));
          q.hidden = true;
        }
        let end = null;
        const moves = movesOf(game.id, q);
        moves.forEach((a, i) => { end = game.pick(q, a); if (i < moves.length - 1) assert(!['ok', 'bad'].includes(end), game.id + ' ended early'); });
        assert.equal(end, 'ok', game.id);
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

  assert.equal(state.archive6.testBest.medium,999);assert.equal(bestTest('medium'),0);
  assert(state.days.has('2026-01-01'));
  for (let i = 0; i < 30; i++) {
    flow = {kind:'test', diff:'medium', day: dateKey(new Date()), ids:[],
      results:[{area:'memory',id:'flash',score:10}]};
    finishFlow();
  }
  assert.equal(state.tests.length, 30);
  assert.equal(state.testCount, 31);
  assert.equal(bestTest('medium'), 10);
  assert.equal(loadProgress().testBest.medium, 10);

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
  assert.equal(seen.size,GAMES.length);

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
  assert.equal(recordOf('retry','match','medium').best,43);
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
  assert.equal(recordOf('single','flash','medium').best,roundPoints(boardSeconds.flash,1,0));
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
  assert.equal(recordOf('single','flash','medium').best,roundPoints(boardSeconds.flash,1,0));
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
  // 0.11 · The whole phrase is on the screen from the start, Chip only says it aloud.
  line.replaceChildren=()=>{throw new Error('the phrase must not be typed letter by letter')};
  startFlow('single',['path'],'medium');
  assert(main.innerHTML.includes('>'+prompts.path+'</span>'));
  finishSpeech();
  assert.equal(line.textContent,prompts.path);
  window.matchMedia=()=>({matches:true});
  speakChip();
  console.log('Chip instructions, skip, reduced motion, album and voice setting passed');
`,context);

vm.runInContext(`
  // Six original games per skill; 0.8.8 and 0.11 add new ones on top.
  for(const area of AREA_ORDER) assert.equal(GAMES.filter(g=>g.area===area&&!['0.8.8','0.11'].includes(g.since)).length,6);
  for(const area of AREA_ORDER) assert(GAMES.some(g=>g.area===area&&g.since==='0.11'),'a new game for '+area);
  for(const g of GAMES) for(let stage=0;stage<20;stage++){
    for(let i=0;i<100;i++){
      const seed=Math.imul(314159265,i*20+stage)>>>0;
      const q=makeBoard(g,stage,seed);
      assert.deepEqual(makeBoard(g,stage,seed),q,g.id);
      if(g.since!=='0.5.3'&&g.id!=='missing')continue;
      if(q.opts)assert.equal(new Set(q.opts).size,q.opts.length);
      if(g.id==='flock')assert.equal(q.arrows[(q.arrows.length-1)/2],q.answer);
      if(g.id==='pair'){
        // Меньшим числом лимонов нужное число не набрать, верный набор из нужных чисел есть
        const subsets=(k,from=0,sum=0)=>k?q.values.some((v,i)=>i>=from&&subsets(k-1,i+1,sum+v)):sum===q.target;
        assert.equal(new Set(q.values).size,q.values.length);
        assert.equal(q.pair.reduce((a,b)=>a+b),q.target);
        for(let k=1;k<q.pair.length;k++)assert(!subsets(k),'pair shortcut '+stage+'/'+seed);
        const at=q.pair.map(v=>q.values.indexOf(v));
        assert.equal(g.pick(q,at[0]),'part');assert.equal(g.pick(q,at[0]),'part');assert.equal(q.bag.length,0);
        at.forEach((a,i)=>assert.equal(g.pick(q,a),i===at.length-1?'ok':'part'));
      }
      if(g.id==='missing'){
        assert.equal(new Set(q.pool).size,q.pool.length);
        assert(q.shown.every(k=>q.pool.includes(k))&&q.pool.length>=q.shown.length+2);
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
        const {n,line}=q;
        assert.equal(q.blots.length,stage<5?1:stage<10?2:3);assert.equal(new Set([...q.blots,...q.prints]).size,q.blots.length*2,'no print under a blot');
        q.blots.forEach((b,i)=>{
          const x=b%n,y=Math.floor(b/n),a=q.prints[i];
          assert.deepEqual([a%n,Math.floor(a/n)],[[2*line-1-x,y],[x,2*line-1-y],[y,x],[n-1-y,n-1-x]][q.axis],'fold '+stage+'/'+seed);
          assert(a>=0&&a<n*n);
        });
      }
      if(g.id==='change')assert.equal(q.bill-q.prices.reduce((a,b)=>a+b),q.answer);
      if(g.id==='queue'){
        const rank=Object.fromEntries(q.order.map(o=>[o.kind,0])),line=q.order.map(o=>o.kind);
        for(const [a,rel,b] of q.clues) {
          const [first,second]=rel==='after'?[b,a]:[a,b];
          assert.equal(line.indexOf(first)+1,line.indexOf(second));
          rank[second]++;
        }
        assert.equal(Object.values(rank).filter(x=>x===0).length,1);
        assert.equal(new Set(line).size,line.length);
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
  assert.deepEqual(coatProgress(),[1,GAMES.length,0,0,GAMES.length,GAMES.length]);
  state=old;
  console.log('30 games, deterministic practice, new puzzle invariants and color unlocks passed');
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
    const typed=movesOf('arith',trip.q);
    typed.forEach(a=>tripPick(a));tripPick(typed.at(-1));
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
    const typed=movesOf('arith',trip.q);typed.push(String((Number(typed.pop())+1)%10));
    typed.forEach(a=>tripPick(a));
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
      assert.equal(q.found.size,1);
      assert.equal(q.show,false);
      assert.equal(run.qTimer,null);
      setTestTime(11500);tap(good);tap(good);
      assert.equal(run.q,q);assert.equal(q.found.size,1);assert.equal(run.wrong,0);
      setTestTime(12000);for(let i=0,n=q.cells.size-1;n;i++)if(!q.cells.has(i)){tap(i);n--}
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
    assert(trace.includes((q.answer%q.n+.5)+','+(Math.floor(q.answer/q.n)+.5)+'" pathLength'),'the line ends on the answer');
    assert.equal(trace.split('rotate(').length-1,q.moves.length,'an arrowhead on every step');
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
      g.start(q,(ms,fn)=>fn(),()=>{});
    }
    if(id==='typo'){
      const diff=q.top.flatMap((v,i)=>v===q.bottom[i]?[]:[i]);
      assert.deepEqual(diff,q.twin<0?[q.answer]:[q.answer,q.twin]);assert(!diff.some(i=>q.top[i]===' '||q.bottom[i]===' '));
      if(q.twin>=0){assert.equal(q.twin,q.answer+1);assert.equal(g.pick(q,String(q.twin)),'ok')}
    }
    if(id==='beads'){
      assert(q.row.length>=2*q.n);q.row.forEach((v,i)=>i>=q.n&&assert.equal(v,q.row[i-q.n]));assert.equal(q.row[q.hole],q.answer);
      // Whatever other bead stands in the hole, no shorter pattern explains the string.
      for(const other of q.opts)if(other!==q.answer){
        const row=q.row.slice();row[q.hole]=other;
        for(let p=1;p<=row.length/2;p++)assert(!row.every((v,i)=>i<p||v===row[i-p]),'second answer '+row+' / '+p);
      }
    }
    if(id==='cargo')assert.equal(q.left.reduce((a,b)=>a+b),q.right.reduce((a,b)=>a+b)+q.answer);
    if(id==='helm'){
      let d=q.start;
      for(const step of q.steps)d=(d+step+4)%4;
      assert.equal(q.answer,d);
    }
    assert.equal(movesOf(id,q).map(a=>g.pick(q,a)).at(-1),'ok');
    const again=makeBoard(g,stage,seed);if('show' in again)again.show=false;
    assert.equal(missOf(id,again).map(a=>g.pick(again,a)).at(-1),'bad',id);
  }
  assert.equal(readMail({scores:[0,5],hat:4,draft:{k:1,answers:[true]}}).hat,0);
  assert.equal(readMail({draft:{k:0,answers:[1]}}).draft,null);
  state.mail=readMail(null);
  const old=JSON.stringify([state.records,state.voyage,state.daily,state.draft]);
  startMail(1);assert(!trip);
  startMail(0);
  for(let j=0;j<5;j++){
    show('task');revealFlash();missOf(trip.id,trip.q).forEach(a=>tripPick(a));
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
      const m=movesOf(trip.id,q);m.forEach(a=>tripPick(a));tripPick(m.at(-1));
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
    clearTimeout(cup.timer);afterShow(cup.id,q);
    for(const a of movesOf(cup.id,q))cupPick(a);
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
      const clean=makeBoard(g,b.stage,b.seed);for(const k of ['answer','opts','cells','cards','order','shown','values','target','pair','hints','top','bottom'])assert.deepEqual(q[k],clean[k],g.id+' '+k);
      playCorrect();
      assert.equal(cup.phase,'ready',g.id);
      assert.deepEqual(cupScores(cup.match),[i,i]);
      assert(!main.innerHTML.includes('data-a='));
      cupClose();state.cups=loadProgress().cups;cupOpen();cupStart('resume');
      assert.equal(mover(cup.match),1-i%2);
      cupPlay();
      const same=makeBoard(g,b.stage,b.seed);for(const k of ['answer','opts','cells','cards','order','shown','values','target','pair','hints','top','bottom'])assert.deepEqual(cup.q[k],same[k],g.id+' '+k);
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
      cupPlay();for(const a of (mover(cup.match)?missOf:movesOf)('arith',cup.q))cupPick(a);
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
  console.log('Cup passed: all 30 games, same boards, hidden moves, replay, 90 restores, scoring, rematch and solo isolation');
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
    state.records[recordKey(kind,game.id,'medium')]={best:210,last:80,correct:8,wrong:2,peak:20,solved:1};
  }
  assert.equal(skillBook().total,GAMES.length*4);assert.deepEqual(skillBook().areas,AREA_ORDER.map(a=>GAMES.filter(g=>g.area===a).length*4));
  state.days=new Set(['2026-12-30','2026-12-31','2027-01-01','2027-01-04']);
  assert.equal(longestChain(),3);
  console.log('Garden goals, restart, duplicate rewards, seven attempts, short mode, scarves, dates and all signs passed');
}
`,context);

vm.runInContext(`
{
  assert.equal(roadGames.length,100);
  for(const g of GAMES)assert.equal(originalRoad.filter(id=>id===g.id).length,["0.6.2","0.8.8","0.11"].includes(g.since)?0:4);
  state.road=readRoad(null);
  const old=JSON.stringify([state.mail,state.voyage,state.garden,state.records]);
  const seeds=new Set();
  for(let k=0;k<100;k++){
    const t={road:true,id:roadGames[k],k,answers:[]};
    for(let j=0;j<5;j++){
      assert(roadLevel(k,j)>=0&&roadLevel(k,j)<=19);
      const q=tripBoard(t);
      assert.deepEqual(tripBoard(t),q);
      seeds.add(roadSeed(k,j));
      t.answers.push(j<3);
      roadSave(t,j===4);
      state.road=readRoad(state.road);
      if(j<4)assert.deepEqual(state.road.draft.answers,t.answers);
    }
    assert.equal(state.road.draft,null);
    assert.equal(state.road.best.length,k+1);
    assert.equal(state.road.best[k],3);
  }
  assert.equal(seeds.size,500);
  assert.equal(JSON.stringify([state.mail,state.voyage,state.garden,state.records]),old);
  roadSave({k:0,id:'flash',answers:[true,true,true,true,true]},true);
  roadSave({k:0,id:'flash',answers:[false,false,false,false,false]},true);
  assert.equal(state.road.best[0],5);
  assert.equal(roadCurrent(),99);
  assert.equal(readRoad({draft:{k:4,answers:[true]}}).draft,null);
  assert.equal(readRoad({best:[4,0,5]}).best.length,1);
  assert.equal(readRoad({theme:8}).theme,0);
  console.log('Road: 100 stages, 500 seeds, 400 checkpoints, replay and save isolation passed');
}
`,context);
vm.runInContext(`
{
  const fresh=['seats','shoal','vault','ferry','inlay'];
  assert.deepEqual(GAMES.filter(g=>g.since==='0.6.2').map(g=>g.id),fresh);
  for(let stage=0;stage<=MAX_LEVEL;stage++)for(let seed=0;seed<100;seed++){
    for(const id of fresh){
      const game=GAME[id],q=makeBoard(game,stage,seed);
      assert.deepEqual(q,makeBoard(game,stage,seed));
      if(q.opts){assert.equal(new Set(q.opts).size,q.opts.length,id);assert(q.opts.includes(q.answer))}
      if(id==='seats'){
        assert.equal(new Set(q.row.map(v=>q.cast[v].kind+'/'+q.cast[v].coat)).size,q.row.length,'nobody looks the same');
        assert(q.asks.length&&q.asks.every(v=>q.row.includes(v))&&new Set(q.asks).size===q.asks.length);
        assert.equal(game.pick(q,movesOf(id,q)[0]),null);
        q.show=false;
      }else if(id==='shoal'){
        const count=q.fish.filter(f=>f.right===q.right&&
          (q.band==null||f.band===q.band)&&(!q.bubble||f.bubble)).length;
        assert(!q.bubble||q.fish.some(f=>f.bubble===false)||q.answer===q.fish.length);
        assert.equal(count,q.answer);assert(count>0&&count<q.fish.length);
      }else if(id==='vault'){
        // Код один, каждая попытка нужна, в каждой есть лишняя цифра
        const codes=[];(function grow(c){if(c.length===q.size){codes.push(c);return}for(const d of q.keys)if(!c.includes(d))grow(c+d)})('');
        const left=hints=>codes.filter(c=>hints.every(h=>codeFits(c,h)));
        assert.deepEqual(left(q.hints),[q.key]);
        for(const h of q.hints){
          assert.deepEqual([...codeMarks(q.key,h.guess)],[...h.marks]);assert(h.marks.includes(0));
          assert(left(q.hints.filter(o=>o!==h)).length>1,'vault '+stage+'/'+seed+' has a spare hint');
          if(stage<5)assert(!h.marks.includes(1),'the first locks only know in place and absent');
        }
        assert.equal(q.key.length,stage<15?3:4);
      }else if(id==='ferry'){
        assert(q.start<q.end&&q.end<27*60);
        assert.equal(q.end-q.start,q.answer);
        assert.equal(q.end>=24*60,stage>=18);
        assert.equal(game.render(q).includes('Завтра'),stage>=18);
        assert.equal((q.end%1440-q.start+1440)%1440,q.answer);
        assert(q.opts.every(n=>n>0));
      }else{
        const solutions=q.choices.filter(v=>new Set([...v,...q.tiles]).size===q.n*q.n);
        assert.deepEqual(solutions,[q.choices[q.answer]]);
        assert.equal(new Set(q.choices.map(v=>v.join(','))).size,q.opts.length);
      }
      if(!q.opts){
        const miss=makeBoard(game,stage,seed);if('show' in miss)miss.show=false;
        assert.equal(movesOf(id,q).map(a=>game.pick(q,a)).at(-1),'ok');assert.equal(missOf(id,miss).map(a=>game.pick(miss,a)).at(-1),'bad',id);
        miss.done={ok:false,a:missOf(id,miss).at(-1)};assert(explainPick(id,miss)&&!/undefined|NaN/.test(explainPick(id,miss)),id);
      }else for(const value of q.opts){
        const ok=value===q.answer;
        assert.equal(game.pick(q,String(value)),ok?'ok':'bad');
        q.done={ok,a:String(value)};
        assert(!/undefined|NaN/.test(explainPick(id,q)),id);assert.equal(!!explainPick(id,q),!ok,id+' explains only a miss');
        q.done=null;
      }
    }
  }
  console.log('10,000 seeded boards: unique answers, locks, masks, travel times, neighbours and fish counts passed');
}
`,context);
vm.runInContext(`
{
  const today=new Date(),day=dateKey(today),daysAgo=n=>dateKey(shiftDate(today,-n));
  const row=(n,correct=5,wrong=0,diff='medium',ms=0)=>({day:daysAgo(n),level:4,correct,wrong,diff,
    ...(ms?{times:[[0,ms],[1,ms],[2,ms],[3,ms]]}:{})});
  const fresh=()=>{
    stopRun();shortRounds.checked=false;state.garden=readGarden(null);
    state.draft=null;state.daily={};state.plan=null;state.plays={};state.review=[];
  };
  fresh();
  assert.deepEqual(recommend(day).ids,dailyGames(today));
  assert.equal(readPlan({day,ids:['flash','flash','vault']}),null);
  assert(!planIds(['seats','code','vault']));
  assert(!planIds(['seats','toString','vault']));
  assert(!planIds(['__proto__','shoal','vault']));
  const badTimes=[false,[1],[0,20],[-1,800],[20,250],[5,60001],['0',300],[2,600,0]];
  assert.deepEqual(readPace(badTimes),{});
  assert.deepEqual(readPace([...badTimes,[0,100]]),{times:[[0,100]]});
  const slow=[row(4,5,0,'medium',800),row(3,5,0,'medium',1200),row(1,5,0,'medium',1500)];
  assert.equal(paceRatio(slow),1.5);
  assert.equal(paceRatio(slow.slice(1)),1);
  assert.equal(paceRatio([...slow.slice(0,2),row(1,5,0,'hard',2500)]),1);
  assert.equal(paceRatio([...slow.slice(0,2),{...slow[2],times:[[3,1800],[4,2000],[5,2300]]}]),1);
  assert.equal(paceRatio([...slow.slice(0,2),{...slow[2],times:[[0,400],[1,600],[2,8500]]}]),.6);
  assert.equal(paceRatio([row(4),row(3),row(1)]),1);
  state.garden.trends={vault:slow,seats:[row(29)],shoal:[row(6)]};
  const pick=recommend(day);
  assert.deepEqual(pick.ids.slice(0,2),['vault','seats']);
  assert.deepEqual(pick.reasons.map(r=>r.type),['speed','gap','new']);
  assert.deepEqual(readPlan(pick),pick);
  assert.deepEqual(readTrends(state.garden.trends),state.garden.trends);
  state.garden.trends.ferry=[row(2,1,7)];
  const p=recommend(day);
  assert.deepEqual(p.ids.slice(0,2),['ferry','seats']);
  assert.deepEqual(p.reasons[0],{type:'accuracy',misses:7,total:8});
  assert.deepEqual(dailyCandidates(day),p.ids);
  state.garden.trends.inlay=[row(0,0,40)];
  assert.deepEqual(dailyCandidates(day),p.ids);
  assert.deepEqual(loadProgress().plan,p);
  state.plan=readPlan(p);
  state.garden.goal={day,id:'ferry',hits:1,need:3};
  show('coach');
  coachClick({swap:'0'});assert.equal(coachSlot,null);
  coachClick({swap:'1'});coachClick({pickgame:'arith'});
  assert.deepEqual(state.plan.ids,p.ids);
  coachClick({pickgame:'flash'});
  assert.equal(state.plan.ids[1],'flash');
  assert.equal(loadProgress().plan.ids[1],'flash');
  assert.equal(state.garden.goal.hits,1);
  coachClick({action:'coach-reset'});assert.deepEqual(state.plan,p);
  state.garden.goal.hits=0;
  coachClick({swap:'0'});coachClick({pickgame:'arith'});
  assert.equal(state.garden.goal.id,'arith');
  assert.equal(state.plan.ids[0],'arith');
  const played=state.plan.ids.slice();
  startFlow('daily',dailyCandidates(day),'medium');beginRun();
  run.correct=3;run.solved=3;finishRun();
  assert(planLocked(day));assert.deepEqual(state.draft.ids,played);
  state.plan=null;
  assert.deepEqual(dailyCandidates(day),played);
  show('coach');assert(!main.innerHTML.includes('data-swap'));
  coachClick({swap:'1'});assert.equal(coachSlot,null);
  startFlow('daily',dailyCandidates(day),'medium');
  assert.equal(flow.i,1);assert.deepEqual(flow.ids,played);
  for(let i=1;i<3;i++){beginRun();run.correct=1;run.solved=1;finishRun()}
  assert(planLocked(day));assert.deepEqual(dailyCandidates(day),played);
  fresh();
  state.daily[day]=95;assert.deepEqual(recommend(day).ids,dailyGames(today,true));
  fresh();
  const seen=new Set();
  for(let i=0;i<730;i++){
    const d=daysAgo(730-i);
    state.garden.trends={vault:[{...row(0,2,6),day:d}],seats:[row(1000)]};
    const next=recommend(d);
    assert.deepEqual(next,recommend(d));assert(planIds(next.ids));
    assert(!next.ids.some(id=>state.plan?.ids.includes(id)));
    state.plan=next;next.ids.forEach(id=>seen.add(id));
  }
  assert.equal(seen.size,GAMES.length);
  fresh();
  setTestTime(1000);startFlow('single',['seats'],'medium');beginRun();run.phase='play';run.started=true;startClock();nextQuestion();
  const respond=()=>movesOf('seats',run.q).forEach(a=>onPick({dataset:{a}}));
  setTestTime(2500);respond();assert.equal(run.left,60000);assert.equal(run.correct,0);
  revealFlash();setTestTime(2750);pauseRun();setTestTime(7750);resumeRun();
  setTestTime(8300);respond();respond();
  assert.deepEqual(run.times,[[0,800]]);
  setTestTime(9300);tick();assert.equal(run.left,59200);
  nextQuestion();setTestTime(12000);revealFlash();setTestTime(12800);respond();
  assert.deepEqual(run.times,[[0,800],[1,800]]);
  finishRun();
  assert.deepEqual(loadProgress().garden.trends.seats[0].times,[[0,800],[1,800]]);
  console.log('Coach: 730 dates, gaps, errors, comparable timings, active clock, invalid data, manual changes, goals and draft lock passed');
}
`,context);
vm.runInContext(`
{
  // 0.11.2: every branch chest holds exactly one cabin item, four from each place, and names never repeat.
  assert.deepEqual(cabinGifts.map(p=>p.from),Array.from({length:20},(_,i)=>i));
  assert.equal(new Set(cabin.flatMap(r=>r[4].map(v=>v[0]))).size,25);
  assert(cabin.every(r=>r[4].length===5&&r[4][0][1]===null));
  for(const {i,j} of cabinGifts){
    assert(!/undefined|NaN/.test(cabinIcon(i,j)+rugTop(Math.min(j,4))));
    const line=roomLine(i,j);assert(line&&typeof line==='string',i+'/'+j);
  }
  assert.deepEqual(readCabin([null,1,'2',-1,9],[12],[]),[0,1,0,0,0]);
  assert.deepEqual(readCabin([2,2,2,2,2],[3,7,11],[]),[2,2,2,0,0]);
  // An 0.11.0 save: items came for lessons. What was owned stays, chests opened earlier give their items.
  assert.deepEqual(readKept(undefined,0),[]);
  assert.deepEqual(readKept(undefined,16),['0/1','1/1','2/1','3/1','4/1']);
  assert.equal(readKept(undefined,100).length,10);
  assert.deepEqual(readKept([],100),[]);
  assert.deepEqual(readKept(['4/2','9/9',7,'0/0'],0),['4/2']);
  {
    const before=JSON.stringify({...state,days:[...state.days],stamps:[...state.stamps]}),old=JSON.parse(before);
    delete old.kept;old.road={schema:2,best:Array(42).fill(5),gifts:[0,1]};old.room=[2,2,1,1,1];
    localStorage.setItem(storageKey,JSON.stringify(old));state=loadProgress();
    assert.deepEqual(state.room,[2,2,1,1,1]);
    assert.deepEqual(state.kept,['0/1','1/1','2/1','3/1','4/1','0/2','1/2']);
    assert(cabinAllowed(3,1)&&cabinAllowed(2,3)&&!cabinAllowed(0,3));
    persist();state.road.best=Array(100).fill(5);persist();state=loadProgress();
    assert.equal(state.kept.length,7,'lessons no longer give items');
    localStorage.setItem(storageKey,before);state=loadProgress();
  }
  state.road=readRoad(null);state.kept=[];
  state.room=readCabin(null,[],[]);
  persist();state=loadProgress();
  assert(Object.keys(state.records).length>0);assert(state.garden.goal?.need>=3);
  const original=JSON.stringify([state.garden,state.mail,state.voyage,state.plan,state.daily,state.records]);
  for(let k=0;k<100;k++){
    // A lesson played to the end always counts.
    const t={road:true,k,id:roadGames[k],answers:[true,true,false,false,false]};
    roadSave(t,true);
    assert.equal(state.road.best[k],3);
    assert.equal(cabinOwned().length,0,'a lesson alone gives no item');
    persist();state=loadProgress();
    assert.equal(cabinOwned().length,0);
  }
  for(let L=0;L<20;L++){
    assert.equal(nextGift().from,L);
    state.road.gifts.push(L);persist();state=loadProgress();
    assert.deepEqual(cabinOwned().map(p=>p.from),Array.from({length:L+1},(_,i)=>i));
  }
  assert.equal(nextGift(),undefined);
  assert.equal(JSON.stringify([state.garden,state.mail,state.voyage,state.plan,state.daily,state.records]),original);
  for(let code=0;code<3125;code+=7){
    const layout=cabin.map((_,k)=>Math.floor(code/5**k)%5);
    assert.deepEqual(readCabin(layout,state.road.gifts,[]),layout);
    const markup=cabinArt(layout,code%24);
    assert(!/undefined|NaN/.test(markup));
    for(let n=1;n<=3;n++){
      const q=roomPuzzle(layout,n,seeded(code*3+n));
      assert.deepEqual(q.before,layout);
      assert.equal(new Set(q.changes).size,n);
      assert(q.after.every((v,i)=>v>=0&&v<5&&(q.changes.includes(i)?v!==layout[i]:v===layout[i])));
      assert.equal(q.after.filter((v,k)=>v!==layout[k]).length,n);
      assert.deepEqual(readCabin(q.after,state.road.gifts,[]),q.after);
      assert(q.changes.every(k=>q.before[k]!==q.after[k]));
    }
  }
  console.log('Cabin: 100 timeouts, 100 first clears, 100 replays, 20 chest items, 447 layouts and 1341 memory puzzles, an 0.11.0 save passed');
}
`,context);

vm.runInContext(`
{
  // 0.6.4 · missions, chests, streak protection and the weekly chest
  const at=(s)=>new Date(s+'T12:00:00');
  let start=at('2026-01-01');
  for(let n=0;n<730;n++){
    const key=dateKey(shiftDate(start,n));
    state.log={};
    const list=dayMissions(key);
    assert.deepEqual(list,dayMissions(key));
    assert.equal(list.length,3);
    assert.equal(list[0].kind,'sets');
    assert.equal(new Set(list.map(m=>m.kind)).size,3);
    for(const m of list){
      assert(m.need>=1&&m.reward>=8&&m.reward<=15&&!m.done&&m.have===0);
      assert(!/undefined|NaN/.test(m.text));
    }
    state.log[key]={sets:1,correct:30,rounds:9,road:2,trips:1,room:1};
    assert(dayMissions(key).every(m=>m.done&&m.have===m.need));
  }

  // Garbage in the save is dropped piece by piece.
  assert.deepEqual(readWeek({shells:-4,shields:9,frozen:['x','2026-01-02','2026-01-02'],opened:{bad:[1],'2026-01-03':[1,'1',0]},gold:[3]}),
    {shells:0,shields:2,frozen:['2026-01-02'],opened:{'2026-01-03':[1,0,0]},gold:[],saved:0});
  assert.deepEqual(readWeek(null),{shells:0,shields:0,frozen:[],opened:{},gold:[],saved:0});

  // Two missed days, two protections: the chain holds, the count does not grow.
  const today=at('2026-03-12');
  state.days=new Set(['2026-03-06','2026-03-07','2026-03-08','2026-03-09']);
  state.week=readWeek({shields:2,shells:5});
  assert.equal(applyShields(today),2);
  assert.deepEqual(state.week.frozen,['2026-03-10','2026-03-11']);
  assert.equal(state.week.shields,0);
  assert.equal(getStreak(today,state.days,new Set(state.week.frozen)),4);
  assert.equal(applyShields(today),0);
  state.days.add('2026-03-12');
  assert.equal(getStreak(today,state.days,new Set(state.week.frozen)),5);
  assert.equal(getStreak(today,state.days),1);
  // Three missed days, two protections: nothing is spent and the streak ends.
  state.days=new Set(['2026-03-08']);state.week=readWeek({shields:2});
  assert.equal(applyShields(today),0);
  assert.equal(state.week.shields,2);
  assert.equal(getStreak(today,state.days,new Set(state.week.frozen)),0);
  // A fresh profile and a player who played yesterday spend nothing.
  state.days=new Set();assert.equal(applyShields(today),0);
  state.days=new Set(['2026-03-11']);assert.equal(applyShields(today),0);
  // The protection survives a reload. Spring clock change does not shift days.
  state.days=new Set(['2026-03-27']);state.week=readWeek({shields:1});
  assert.equal(applyShields(at('2026-03-29')),1);
  persist();state=loadProgress();
  assert.deepEqual(state.week.frozen,['2026-03-28']);
  assert.equal(getStreak(at('2026-03-29'),state.days,new Set(state.week.frozen)),1);

  // Chests open once, only after the mission. The gold chest needs five closed days this week.
  view='missions';
  const RealDate=Date;
  const fixed=(s)=>{Date=class extends RealDate{constructor(...a){super(...(a.length?a:[s+'T12:00:00']))}static now(){return new RealDate(s+'T12:00:00').getTime()}};};
  state.week=readWeek({});state.log={};state.days=new Set();
  const week=['2026-03-09','2026-03-10','2026-03-11','2026-03-12','2026-03-13','2026-03-14','2026-03-15'];
  try{
    for(const [n,key] of week.entries()){
      fixed(key);
      assert(weekClick({chest:'0'}));
      assert.equal(state.week.opened[key],undefined);
      state.log[key]={sets:1,correct:40,rounds:9,road:1,trips:1,room:1};
      const before=state.week.shells,list=dayMissions(key);
      for(const m of list)weekClick({chest:String(m.slot)});
      assert.equal(state.week.shells,before+list.reduce((a,m)=>a+m.reward,0));
      weekClick({chest:'1'});
      assert.equal(state.week.shells,before+list.reduce((a,m)=>a+m.reward,0));
      assert.equal(weekProgress(new Date()).n,n+1);
      const shells=state.week.shells;
      weekClick({chest:'gold'});
      if(n<4)assert.equal(state.week.shells,shells);
      if(n===4){assert.equal(state.week.shells,shells+40);assert.equal(state.week.shields,1);assert.deepEqual(state.week.gold,['2026-03-09']);}
      if(n>4)assert.equal(state.week.shells,shells);
    }
    fixed('2026-03-16');
    assert.deepEqual(weekProgress(new Date()),{monday:'2026-03-16',n:0});
    // Buying protection: price, the limit of two and too few shells.
    state.week.shells=65;state.week.shields=0;
    weekClick({action:'shield-buy'});weekClick({action:'shield-buy'});weekClick({action:'shield-buy'});
    assert.equal(state.week.shields,2);assert.equal(state.week.shells,5);
    state.week.shields=1;weekClick({action:'shield-buy'});assert.equal(state.week.shields,1);
    assert(!/undefined|NaN/.test(missionsCard(new Date())));
  }finally{Date=RealDate;}
  view='today';
  console.log('Week: 730 mission days, chests once, gold chest after 5 days, new week, protection buys, gaps, reload and clock change passed');
}
`,context);

// 0.6.5 · challenge codes and split-screen scoring
vm.runInContext(`
{
  const sets=[0,1,2,1048575];for(let i=0;i<500;i++)sets.push(Math.floor(Math.random()*1048576));
  for(const set of sets){
    const boards=chalBoards(set);
    if(boards.length!==3||new Set(boards.map(b=>GAME[b.id].area)).size!==3)throw new Error('challenge needs 3 areas '+set);
    if(JSON.stringify(boards)!==JSON.stringify(chalBoards(set)))throw new Error('challenge boards differ '+set);
    for(const b of boards){const q=makeBoard(GAME[b.id],b.stage,b.seed);if(!q)throw new Error('no board '+b.id);}
    const a=[0,1,2].map(i=>({ok:Math.random()<.5,sec:Math.floor(Math.random()*70)})),bb=[0,1,2].map(i=>({ok:Math.random()<.5,sec:Math.floor(Math.random()*20)}));
    const one=chalEncode(set,a),two=chalEncode(set,a,bb);
    if(one.length!==11||two.length!==15)throw new Error('code length');
    const d1=chalDecode(fmtCode(one).toLowerCase()),d2=chalDecode('https://ashap.dev/brain/#'+two);
    const cap=r=>r.map(x=>({ok:x.ok,sec:Math.min(63,x.sec)}));
    if(d1.set!==set||JSON.stringify(d1.a)!==JSON.stringify(cap(a))||d1.b)throw new Error('decode challenge');
    if(d2.set!==set||JSON.stringify(d2.b)!==JSON.stringify(cap(bb)))throw new Error('decode reply');
    // one changed character must not pass
    const k=Math.floor(Math.random()*11),c=CROCK[(CROCK.indexOf(one[k])+1+Math.floor(Math.random()*30))%32];
    const broken=one.slice(0,k)+c+one.slice(k+1);
    if(broken!==one&&chalDecode(broken)?.set===set&&JSON.stringify(chalDecode(broken).a)===JSON.stringify(d1.a))throw new Error('typo accepted');
  }
  for(const bad of ['', 'abc', 'ZZZZZZZZZZZ', 'v14a0udr3', '!!!!-????'])if(chalDecode(bad))throw new Error('bad code accepted '+bad);
  if(chalWinner([{ok:1,sec:9},{ok:1,sec:9},{ok:0,sec:1}],[{ok:1,sec:5},{ok:1,sec:5},{ok:0,sec:1}])!==1)throw new Error('time tiebreak');
  if(chalWinner([{ok:1,sec:60},{ok:1,sec:60},{ok:1,sec:60}],[{ok:1,sec:1},{ok:1,sec:1},{ok:0,sec:1}])!==0)throw new Error('answers first');
  const f=readFriends({recent:[{code:'bad',day:'2026-12-13',role:'sent'},{code:chalEncode(5,[{ok:true,sec:3},{ok:true,sec:3},{ok:true,sec:3}]),day:'2026-12-13',role:'sent'},{code:chalEncode(5,[{ok:true,sec:3},{ok:true,sec:3},{ok:true,sec:3}]),day:'x',role:'sent'}]});
  if(f.recent.length!==1)throw new Error('friends sanitize');
  // split scores: fast bonus counts double, old matches stay the same
  const m=readMatch({boards:[1,2,3].map(seed=>({id:'arith',stage:1,seed})),first:0,split:true,hands:[{ok:true,inputs:['1'],fast:true},{ok:true,inputs:['1']}]});
  if(cupScores(m).join()!=='2,1'||!m.split)throw new Error('split score');
  const old=readMatch({boards:[1,2,3].map(seed=>({id:'arith',stage:1,seed})),first:0,hands:[{ok:true,inputs:['1'],fast:'yes'},{ok:true,inputs:['1']}]});
  if(cupScores(old).join()!=='1,1'||old.split)throw new Error('old match score');
  console.log('Friends: 504 challenge sets, codes, replies, typos, tiebreaks, saved list and split scores passed');
}
`, context);

// 0.6.6 · shop: ownership comes from the store, events can repeat, refunds remove it
vm.runInContext(`
{
  const save=state.shop,theme=state.road.theme,r0=render;
  render=()=>{};
  state.shop=readShop(null,{theme:0});
  if(state.shop.legacy||ownsShore())throw new Error('new player owns shore');
  if(!readShop(undefined,{theme:1}).legacy||readShop({legacy:false},{theme:1}).legacy)throw new Error('legacy');
  state.road.theme=2;
  if(shownTheme()!==0)throw new Error('theme without set');
  storeEvent({type:'products',available:true,price:'1,99 €'});
  if(store.status!=='ready'||store.price!=='1,99 €')throw new Error('price from store');
  storeEvent({type:'purchase',status:'cancelled'});
  storeEvent({type:'purchase',status:'pending'});
  if(ownsShore()||!store.pending)throw new Error('pending');
  storeEvent({type:'purchase',status:'purchased',token:'t1'});
  storeEvent({type:'purchase',status:'purchased',token:'t1'});
  if(!ownsShore()||state.shop.stats.buys!==1||shownTheme()!==2)throw new Error('purchase once');
  const back=readShop(JSON.parse(JSON.stringify(state.shop)),state.road);
  if(!back.owned.includes('shore_set')||back.tokens.length!==1)throw new Error('reload');
  storeEvent({type:'owned',ids:[]});
  if(ownsShore()||shownTheme()!==0)throw new Error('refund');
  storeEvent({type:'owned',ids:['shore_set']});
  if(!ownsShore())throw new Error('restore');
  storeEvent(null);storeEvent({type:'products',available:true,price:{}});
  if(store.price!=='')throw new Error('bad price');
  state.shop=save;state.road.theme=theme;render=r0;
  console.log('Shop: store price, cancel, pending, purchase once, reload, refund, restore and early players passed');
}
`, context);

vm.runInContext(`
{
  assert.deepEqual(Object.keys(boardSeconds).sort(),GAMES.map(g=>g.id).sort());
  assert.equal(roundPoints(0,0,0),0);
  for(const g of GAMES){
    const sec=boardSeconds[g.id];
    assert(sec>0);
    // Ровный темп даёт тысячу, ошибки отнимают свою долю, предела сверху нет
    assert.equal(roundPoints(90,12,0),1000);
    assert.equal(roundPoints(60,12,0),800);
    assert.equal(roundPoints(60,12,3),640);
    assert(roundPoints(200,20,0)>roundPoints(120,20,0));
  }
  assert.equal(experience([true,true,true,true,true]),70);
  assert.equal(experience([true,true,false,true,true]),40);
  assert.deepEqual([8,10,11,13,14,15].map(chestTier),[0,0,1,1,2,2]);
  state.road=readRoad(null);
  state.log={};
  const day=dateKey(new Date());
  for(let k=0;k<100;k++){
    const pack=newPack(k),count=pack.seeds.length;
    assert(count>=6&&count<=LESSON_MAX);assert.deepEqual(pack.ids,branchPlan(Math.floor(k/5)).slots[k%5]);
    state.road.packs[k]=pack;
    const t={road:true,k,id:pack.id,pack,answers:[]};
    for(let i=0;i<count;i++){
      roadSave(t,false);
      const restored=readRoad(JSON.parse(JSON.stringify(state.road)));
      const copy={...restored.draft,pack:restored.packs[k],road:true,id:t.id};
      assert.deepEqual(tripBoard(t),tripBoard(copy));
      t.answers.push(i<clearGoal(count)-1);
    }
    const before=state.log[day]?.road||0;
    assert.equal(pathErrors(t).length,count-clearGoal(count)+1);
    t.answers[clearGoal(count)-1]=true;
    roadSave(t,true);
    assert.equal(state.log[day].road,before+1);
    assert.equal(state.road.best.length,k+1);
    const retry=newPack(k);
    assert.notDeepEqual(retry.seeds,pack.seeds);
  }
  const old=newPack(1,true);
  assert.equal(old.id,'shade');
  assert.equal(old.seeds.length,5);
  assert.equal(old.seeds[3],roadSeed(1,3));
  assert.equal(roadPack({id:'flash',seeds:[1,2,3,4,-1]},0),null);
  assert.equal(playerName('<b>ashap</b>'),'bashapb');
  console.log('0.7 · scores, combo XP, chest tiers, 100 live packs, resume, replay, mission thresholds and classic boards passed');
}
`,context);

vm.runInContext(`
{
  state.road=readRoad(null);
  state.log={};state.oldMissionDay=null;
  const day=dateKey(new Date());
  let puzzles=0,checks=0;
  const played=new Set(),lengths=new Set();
  for(let k=0;k<100;k++){
    const pack=newPack(k),count=taskCount({road:true,pack});
    lengths.add(count);
    if(k%5===4){
      assert.deepEqual(new Set(pack.ids.map(id=>GAME[id].area)),new Set(AREA_ORDER));
      assert(count>=6&&count<=LESSON_MAX);checks++;
    }else assert(new Set(pack.ids).size<=3,'a lesson mixes at most three games');
    state.road.packs[k]=pack;
    const t={road:true,k,id:pack.id,pack,answers:[]};
    for(let i=0;i<count;i++){
      const q=tripBoard(t),g=GAME[t.id];
      assert.equal(t.id,pack.ids[i]);played.add(t.id);
      afterShow(t.id,q);
      const result=movesOf(t.id,q).map(a=>g.pick(q,a));
      assert.equal(result.at(-1),'ok',k+' '+i+' '+t.id);
      t.answers.push(true);
      roadSave(t,i===count-1);
      puzzles++;
    }
    assert.equal(state.road.best[k],5);
    if(k===0){
      assert.equal(dayMissions(day)[0].have,1);
      roadSave({...t,answers:[true,true,true,true,true]},true);
      assert.equal(dayMissions(day)[0].have,1);
      state.log=readLog(state.log);
      assert.equal(dayMissions(day)[0].done,false);
    }
    if(k===1){
      assert(dayMissions(day)[0].done);
      state.oldMissionDay=day;
      assert(!dayMissions(day)[0].done);
      state.oldMissionDay=null;
    }
  }
  // «Найди знак» is too close to «Без пары» to teach something: it stays in the list of games only.
  assert.equal(GAMES.filter(g=>!played.has(g.id)).map(g=>g.id).sort().join(),'cargo,helm,inlay,match','games the plan never asks for');assert.equal(checks,20);
  assert(Math.min(...lengths)>=6&&Math.max(...lengths)<=LESSON_MAX&&lengths.size>=4,[...lengths].join());
  // Things come from the branch chests, so a hundred lessons with closed chests give none.
  assert.equal(cabinOwned().length,0);
  state.road.gifts=Array.from({length:20},(_,i)=>i);assert.equal(cabinOwned().length,20);state.road.gifts=[];
  const old=JSON.stringify([state.road.best,state.road.packs,state.records]);
  const key='2026-12-07',pack=weekPack(key);
  assert.deepEqual(pack,weekPack(key));
  assert.notDeepEqual(pack,weekPack('2026-12-14'));
  assert.equal(new Set(pack.ids).size,10);
  const t={road:true,weekKey:key,k:99,id:pack.id,pack,answers:[]};
  const boards=[];
  for(let j=0;j<10;j++){
    tripBoard(t);boards.push(t.board);
    t.answers.push(j%3!==0);roadSave(t,j===9);
    state.road=readRoad(JSON.parse(JSON.stringify(state.road)));
    if(j<9)assert.deepEqual(state.road.finals.draft.answers,t.answers);
  }
  assert.deepEqual(pathErrors(t),boards.filter((b,j)=>j%3===0));
  assert.equal(state.road.finals.draft,null);
  assert.equal(state.road.finals.history[key],6);
  roadSave({...t,answers:Array(10).fill(false)},true);
  assert.equal(state.road.finals.history[key],6);
  assert.equal(JSON.stringify([state.road.best,state.road.packs,state.records]),old);
  for(let k=0;k<100;k++){
    const id=road70[k],seeds=Array.from({length:count70(k)},(_,j)=>k*10+j);
    const raw={best:Array(k).fill(4),draft:{k,answers:[true,true]},packs:{[k]:{id,seeds,classic:false}}};
    const r=readRoad(raw);
    assert.deepEqual(r.packs[k],raw.packs[k]);
    const trial={road:true,k,id,pack:r.packs[k],answers:r.draft.answers};
    assert.deepEqual(tripBoard(trial),makeBoard(GAME[id],k<5?2:roadLevel(k,2),seeds[2]));
  }
  console.log('0.7.1 · '+puzzles+' solved tasks, 30 games, 20 checkpoints, distinct stages, old drafts, week isolation and retries passed');
}
`,context);

vm.runInContext(`{
  const day='2026-12-01',error={id:'ferry',stage:12,seed:77};
  state.mentor=readMentor(null);
  const a={id:'ferry',stage:8,correct:4,wrong:0};
  updateMentor([a],[error],day);
  assert.equal(trainedLevel('ferry',day),10);
  assert.equal(trainedLevel('ferry','2026-12-08'),9);
  assert.equal(trainedLevel('ferry','2026-12-15'),8);
  assert.equal(trainedLevel('flash',day),null);
  assert.equal(dueItem(),undefined);
  updateMentor([{...a,slow:true}],[error],day);
  assert.equal(trainedLevel('ferry',day),10);
  assert.equal(dueItem(),undefined);
  updateMentor([{...a,correct:1,wrong:2}],[],day);
  assert.equal(trainedLevel('ferry',day),8);
  persist();state.mentor=loadProgress().mentor;
  assert.deepEqual(dueItem(),{...error,after:3,day});
  const p={due:dueItem(),index:0,items:[similarBoard(error)]};
  settleDue(p,false);settleDue(p,true);
  assert.equal(state.mentor.due.length,1);
  assert.equal(state.mentor.due[0].after,5);
  assert.equal(dueItem(),undefined);
  assert.equal(readMentor({due:[{...error,after:-1},null,{...error,after:3}]}).due.length,0);
  assert(!stageBar({road:true,answers:[true,false]}).includes('/5'));
  let variations=0,shared=0;
  for(const g of GAMES){
    let alternate=0;
    for(let stage=0;stage<=MAX_LEVEL;stage++){
      const item={id:g.id,stage,seed:77},q=makeBoard(g,stage,item.seed),other=similarBoard(item);
      if(other){
        assert.equal(other.id,item.id);assert.equal(other.stage,stage);
        assert.notEqual(taskSignature(g.id,q),taskSignature(g.id,makeBoard(g,stage,other.seed)));
        alternate++;variations++;
      }
      assert.equal(puzzleMessage(g.id,q),'');
      q.done={ok:false,a:g.id==='lamp'?'t'+Object.keys(q.who).find(c=>+c!==q.answer):g.id==='order'?movesOf('order',q).at(-1):String(q.opts?.find(a=>a!==q.answer)??0)};
      const why=explainPick(g.id,q);
      assert(why&&!/undefined|NaN|=>|PAPER|<[a-z]|[.]$/.test(why),g.id+' '+stage+' '+why);
      const text=puzzleMessage(g.id,q);
      if(canSendProblem(g.id)){
        assert(text.length>0&&text.length<=320&&!/undefined|NaN/.test(text),g.id+' '+text);
        shared++;
      }else assert.equal(text,'');
      if(g.id==='inlay')assert.notEqual(patchError(q).gap,undefined);
      if(g.id==='vault')assert(clueConflict(q));
      q.done.ok=true;assert.equal(puzzleMessage(g.id,q),'');
    }
    assert(alternate>0,g.id);
  }
  assert.equal(shared,160);
  assert.equal(new Set([0,1,2,3].map(i=>chestArt('ready',i).replace(/#[a-f0-9]{6}/gi,''))).size,4);
  console.log('0.7.2 · Recall persistence, pace and tips passed · '+variations+' variants, '+shared+' shareable tasks');
}`,context);


vm.runInContext(`
{
  assert.equal(gradeStyle('ru-RU','auto'),'numbers');
  assert.equal(gradeStyle('en-RU','auto'),'numbers');
  assert.equal(gradeStyle('ru-US','auto'),'letters');
  assert.equal(gradeStyle('en-US','numbers'),'numbers');
  assert.equal(gradeStyle('ru-RU','letters'),'letters');
  const scores=[0,399,400,499,500,599,600,749,750,899,900,1000];
  assert.deepEqual(scores.map(n=>gradeFor(n,'numbers')),['2','2','3','3','3','3','4','4','5','5','5+','5+']);
  assert.deepEqual(scores.map(n=>gradeFor(n,'letters')),['F','F','D','D','C','C','B','B','A','A','A+','A+']);
  console.log('0.7.2 · Grade boundaries, manual preferences and device regions passed');
}
`,context);

vm.runInContext(`{
  localStorage.setItem(storageKey,JSON.stringify({xp:1540,avatar:-1,nickname:'ashap'}));
  state=loadProgress();
  assert.deepEqual([state.xp,state.avatar,state.seenLevel,state.xpHistory.length],[1540,0,4,0]);
  grantXP(0,'single','flash');
  assert.equal(state.xpHistory.length,0);
  for(let id=0;id<33;id++)grantXP(20,'road',id);
  grantXP(10,'single','flash');
  state.avatar=4;
  persist();
  state=loadProgress();
  assert.deepEqual([state.xp,state.avatar,state.seenLevel,state.xpHistory.length],[2210,4,4,30]);
  assert.equal(playerLevel(state.xp),5);
  assert.equal(state.xpHistory.at(-1).id,4);
  const x=state.xpHistory[0];
  assert.deepEqual(readXpHistory([null,{...x,xp:-1},{...x,kind:'road',id:100},{...x,id:'toString'},x]),[x]);
  console.log('0.7.3 · Old XP, level thresholds, avatar and 30 most recent awards passed');
  const round={def:GAME.flash,diff:'easy',phase:'over',total:60000,left:0,correct:8,wrong:2,score:400,xp:100};
  app.debug=false;
  sampleRound('single',round);
  app.debug=true;
  for(const kind of ['retry','test','daily'])sampleRound(kind,round);
  for(const change of [{total:15000},{phase:'pause'},{left:200},{correct:0,wrong:0}])sampleRound('single',{...round,...change});
  assert.deepEqual(state.roundSamples,{});
  for(const game of GAMES)for(const diff of DIFF_ORDER){
    for(let i=0;i<32;i++)sampleRound('single',{...round,def:game,diff,score:i});
  }
  persist();
  state=loadProgress();
  assert.equal(Object.keys(state.roundSamples).length,GAMES.length*DIFF_ORDER.length);
  assert.deepEqual(sampleStats(state.roundSamples['flash/easy']),{count:30,score:16.5,cap:0,misses:20,bonus:20});
  const rows=readRoundSamples({'flash/hard':[[1000,10,0,20],[500,3,2,5],[1500,2,0,0],[0,0,0,0],null]});
  assert.deepEqual(sampleStats(rows['flash/hard']),{count:3,score:1000,cap:2,misses:12,bonus:5});
  console.log('0.7.3 · Solo 60 s samples, difficulty separation, bonus, cap, error rate and medians passed');
}`,context);

vm.runInContext(`{
  for(const start of ['2024-12-13','2024-12-14','2026-01-01','2026-06-17']){
    const date=new Date(start+'T12:00:00'),all=new Set();
    state.garden=readGarden(null);state.plays={};state.daily={};state.draft=state.plan=null;
    for(let i=0;i<730;i++){
      const d=dateKey(shiftDate(date,i));
      state.garden.trends={vault:[{day:d,level:4,correct:2,wrong:6,diff:'medium'}],seats:[{day:'2022-01-01',level:4,correct:5,wrong:0,diff:'medium'}]};
      const plan=recommend(d);
      assert(planIds(plan.ids));
      assert(!plan.ids.some(id=>state.plan?.ids.includes(id)));
      plan.ids.forEach(id=>all.add(id));
      state.plan=plan;
    }
    assert.equal(all.size,GAMES.length,start+' misses '+GAMES.filter(g=>!all.has(g.id)).map(g=>g.id));
  }
  console.log('0.7.4 · All games reachable with alternating coach slots over 4 x 730 dates');
  for(let stage=0;stage<20;stage++)for(let seed=0;seed<40;seed++){
    const q=makeBoard(GAME.ferry,stage,seed),stops=ferryStops(q);
    assert.equal(stops[0],q.start);
    assert.equal(stops.at(-1),q.end);
    let elapsed=0;
    for(let i=1;i<stops.length;i++){
      assert(stops[i]>stops[i-1]&&stops[i]-stops[i-1]<=60);
      elapsed+=stops[i]-stops[i-1];
    }
    assert.equal(elapsed,q.answer);
    assert(!GAME.ferry.render(q).includes('class="stops"'));
    q.done={ok:false};assert(GAME.ferry.render(q).includes('class="stops"'));
    const fold=makeBoard(GAME.fold,stage,seed);
    assert(!foldTrace(fold));fold.done={ok:false};assert.equal(foldTrace(fold).split('fold-way').length-1,fold.blots.length);
  }
  const plain=s=>s.replace(/\\u00a0/g,' ');
  assert.equal(plain(tripMinutes({start:1438,end:1440,answer:2})),'24:00 − 23:58 = 2 мин');
  assert.equal(plain(tripMinutes({start:1430,end:1510,answer:80})),'Всего 1 ч 20 мин');
  console.log('0.7.4 · 800 ferry crossings, 800 reflections and two midnight boundaries passed');
}`,context);

vm.runInContext(`{
  const keep=state.road;
  // 0.10 · A lesson is named by its place, branch and number. Every branch ends with one chest.
  assert.equal(levelText(0),'Тихая бухта, ветка 1, занятие 1');
  assert.equal(levelText(47),'Грибной лес, ветка 2, занятие 3');
  assert.equal(new Set(Array.from({length:100},(_,k)=>levelText(k))).size,100);
  assert.deepEqual(Array.from({length:20},(_,L)=>giftTier(L)),Array.from({length:20},(_,L)=>[1,1,2,3][L%4]));
  // Saves from 0.9: branches behind the player count as opened, a module chest left unopened still waits.
  state.road=readRoad({best:Array(20).fill(3),chests:[1,0,0,7,-1,2.5,'3']});
  assert.deepEqual(state.road.chests,[0,1]);
  assert.deepEqual(state.road.gifts,[0,1,2,3]);
  state.road=readRoad({best:Array(30).fill(3)});
  assert.deepEqual(state.road.gifts,[0,2,4]);
  assert.deepEqual([0,1,2,3,4,5,6].map(giftReady),[false,true,false,true,false,true,false]);
  // A saved list is trusted only for branches that are really finished.
  assert.deepEqual(readRoad({schema:2,best:Array(12).fill(5),gifts:[1,0,0,2,-1,40,'1']}).gifts,[0,1]);
  assert.equal(readRoad({schema:2,best:[5],plan:{L:0,slots:[['flash']]}}).plan,null);
  state.road=keep;
  console.log('0.10 · 100 lesson names, chest tiers, chests carried over from 0.9 passed');
}`,context);

vm.runInContext(`{
  const keep=state.road,shells=state.week.shells;
  // 730 dates: the surprise is a lesson still ahead on the open branch, it stays fixed for the day and pays once.
  const start=new Date(2026,0,1,12);
  for(let i=0;i<730;i++){
    const day=dateKey(shiftDate(start,i)),count=i%101;
    state.road=readRoad({best:Array(count).fill(4)});
    const s=daySurprise(day);
    assert.ok(s.k>=Math.min(99,count)&&s.k<100&&Math.floor(s.k/5)===Math.floor(Math.min(99,count)/5),day);
    state.road.best.push(4);
    assert.equal(daySurprise(day).k,s.k);
    assert.deepEqual(readRoad(JSON.parse(JSON.stringify(state.road))).surprise,s);
  }
  assert.equal(readRoad({best:[4],surprise:{day:'2026-12-14',k:5,paid:false}}).surprise,null);
  const day=dateKey(new Date());
  state.road=readRoad({best:[4,4,4]});
  const k=daySurprise(day).k,t={road:true,k,pack:{v:71,ids:courseGames(k),seeds:courseGames(k).map((_,j)=>j),levels:courseGames(k).map(()=>0)},answers:[]};
  t.answers=Array(t.pack.seeds.length).fill(true);
  const before=state.week.shells;
  roadSave(t,true);
  assert.equal(state.week.shells,before+SURPRISE_SHELLS);
  assert.equal(glowingLesson(),-1);
  const again={...t,surprise:0};roadSave(again,true);
  assert.equal(state.week.shells,before+SURPRISE_SHELLS);
  // 0.10 · The branch follows the player: a weak skill gets two lessons of five and leaves once it catches up.
  const mentor=state.mentor,plays={...state.plays},today=dateKey(new Date());
  const skill=levels=>{state.mentor=readMentor(null);AREA_ORDER.forEach((a,i)=>{const g=GAMES.find(g=>g.area===a);state.mentor.levels[g.id]={level:levels[i],day:today}})};
  const areas=L=>planBranch(L).slots.map(ids=>new Set(ids.map(id=>GAME[id].area)).size===5?'mix':GAME[ids[0]].area);
  for(const [levels,want] of [[[8,8,8,8,8],null],[[8,8,2,8,8],AREA_ORDER[2]],[[9,3,9,9,8],AREA_ORDER[1]],[[8,8,8,7,8],null]]){
    skill(levels);state.road=readRoad({best:Array(10).fill(4)});
    assert.equal(pickFocus().focus,want,levels.join());
    const row=areas(2);assert.equal(row[4],'mix');
    if(want)assert.deepEqual([row[1],row[3]],[want,want]);else assert.equal(new Set(row.slice(0,4)).size,4);
    if(want)assert(row[0]!==want&&row[2]!==want);
    for(const ids of planBranch(2).slots)assert(ids.length>=6&&ids.length<=LESSON_MAX&&ids.every(id=>GAME[id]));
  }
  // It stays in focus until it is one step behind the average, so the plan does not flicker.
  skill([8,8,6.5,8,8]);assert.equal(pickFocus(AREA_ORDER[2]).focus,AREA_ORDER[2]);assert.equal(pickFocus().focus,null);
  skill([8,8,7.5,8,8]);assert.equal(pickFocus(AREA_ORDER[2]).focus,null);
  // The plan of the open branch is saved and survives a reload. A new player gets every skill in turn.
  skill([8,8,2,8,8]);state.road=readRoad({best:Array(10).fill(4)});
  const plan=branchPlan(2);assert.equal(branchPlan(2),plan);
  assert.deepEqual(readRoad(JSON.parse(JSON.stringify(state.road))).plan,plan);
  state.mentor=readMentor(null);state.road=readRoad(null);
  assert.equal(new Set(areas(0).slice(0,4)).size,4);
  // A new game starts two steps below the skill, a known one at its own step.
  skill([9,9,9,9,9]);
  const [known,fresh]=GAMES.filter(g=>g.area===AREA_ORDER[0]);
  assert.equal(startStep(known.id),9);assert.equal(startStep(fresh.id),7);
  // Practice of one skill from the profile.
  const boards=mendBoards(AREA_ORDER[0],today);
  assert.equal(boards.length,3);assert.ok(boards.every(b=>GAME[b.id].area===AREA_ORDER[0]&&b.stage>=0&&b.stage<=MAX_LEVEL));
  assert.deepEqual(readRoad({skills:{memory:{miss:9,day:'x'}}}).skills.memory,{miss:2,day:null});
  state.mentor=mentor;state.plays=plays;
  state.road=keep;state.week.shells=shells;
  console.log('0.8.3 · 730 surprise dates, one payout, branch plan, focus and starting steps passed');
}`,context);

vm.runInContext(`{
  const snapshot=state.road;
  const roundTrip=r=>readRoad(JSON.parse(JSON.stringify(r)));
  assert.equal(readRoad({best:[4,0,5],extra:{50:5},cursor:50}).cursor,null);
  assert.equal(readRoad({schema:2,extra:{1:9,2:4.5,100:5},cursor:100}).cursor,null);
  state.road=readRoad(null);
  let r=state.road;
  r.packs[0]=newPack(0);r.draft={k:0,answers:[true,false]};
  const initial=JSON.stringify(r.packs[0]);
  selectStop(r,95);
  r=state.road=roundTrip(r);
  assert.equal(roadCurrent(),95);
  assert.equal(wonCount(r),0);
  assert.equal(JSON.stringify(r.packs[0]),initial);
  for(let k=95;k<100;k++){
    const pack=r.packs[k]=newPack(k);
    const t={k,id:pack.id,pack,road:true,answers:pack.seeds.map(()=>true)};
    roadSave(t,true);
    assert.equal(r.best.length,0);
    assert.equal(wonCount(r),k-94);
    r=state.road=roundTrip(r);
  }
  assert.equal(roadCurrent(),0);
  selectStop(r,0);assert.deepEqual(r.draft.answers,[true,false]);
  assert.equal(JSON.stringify(r.packs[0]),initial);
  r.draft=null;
  for(let k=94;k>=0;k--){
    recordStop(r,k,4);recordStop(r,k,3);
    r=state.road=roundTrip(r);
    assert.equal(wonCount(r),100-k);assert.equal(markAt(r,k),4);
  }
  assert.equal(r.best.length,100);assert.equal(Object.keys(r.extra).length,0);
  assert(giftReady(19));
  for(let i=0;i<20;i++){
    r=state.road=readRoad(null);selectStop(r,i*5);
    const pack=r.packs[i*5]=newPack(i*5);
    r.draft={k:i*5,answers:[false]};
    r=state.road=roundTrip(r);
    assert.equal(roadCurrent(),i*5);
    assert.deepEqual(r.packs[i*5],pack);
  }
  state.road=snapshot;
  console.log('0.8 · 20 saved positions, parked attempts, 100 reverse wins and rewards passed');
}
{
  // 0.10 · Meeting Chip: five games by five boards, no clock. The step grows or falls, the result is saved two steps lower.
  const prev=state.road,mentor=state.mentor,before=[state.week.shells,state.xp],was=view;
  const play=right=>{
    state.road=readRoad(null);state.mentor=readMentor(null);
    beginWelcome();welcomeAction('welcome-go');
    for(let game=0;game<5;game++){
      assert.equal(welcome.id,MEET_GAMES[game]);
      for(let i=0;i<MEET_STEPS.length;i++){
        const w=welcome,q=w.q,n=w.n;
        if(q.show)q.show=false;
        if(right)movesOf(w.id,q).forEach(a=>welcomePick(a));
        else if(w.id==='flash')welcomePick(String([...Array(q.n*q.n).keys()].find(x=>!q.order.includes(x))));
        else if(q.opts)welcomePick(String(q.opts.find(x=>String(x)!==String(q.answer))));
        else{const m=movesOf(w.id,q);m.push(String((Number(m.pop())+1)%10));m.forEach(a=>welcomePick(a))}
        assert.equal(q.done?.ok,right,w.id+' '+i+' '+JSON.stringify(q).slice(0,200));
        assert.equal(w.n,n+1);
        welcomePick('0');assert.equal(w.n,n+1,'double tap');
        meetNext();
      }
      if(game<4)meetGame();
    }
    assert.equal(welcome.phase,'ready');
    const levels=MEET_GAMES.map(id=>state.mentor.levels[id].level);
    renderWelcome();
    assert.equal(state.road.plan.L,0);assert(state.introduced);
    welcome=null;
    return levels;
  };
  assert.deepEqual(play(true),[13,13,13,13,13]);
  assert.deepEqual(play(false),[0,0,0,0,0]);
  assert.deepEqual([state.week.shells,state.xp],before);
  state.road=prev;state.mentor=mentor;view=was;
  console.log('0.10 · Meeting Chip: 50 boards, double taps, saved steps, first branch, no shells or XP passed');
}`,context);

vm.runInContext(`{
  // 0.8.8 · Сборка: 20 stages x 1000 seeds. The right pair always covers the shape, no wrong pair does.
  let boards=0,turned=0;
  for(let stage=0;stage<20;stage++)for(let i=0;i<1000;i++){
    const seed=Math.imul(2246822519,i*20+stage+7)>>>0,q=makeBoard(GAME.parts,stage,seed);
    assert(q,'parts '+stage+'/'+seed);
    assert.equal(q.choices.length,stage<4?3:4);
    assert.equal(new Set(q.choices.map(p=>keyOf(p[0])+'|'+keyOf(p[1]))).size,q.choices.length);
    assert(q.target.every(([x,y])=>x>=0&&y>=0&&x<q.gs&&y<q.gs));
    assert.equal(new Set(q.target.map(c=>c.join(','))).size,q.target.length);
    for(const [j,[a,b]] of q.choices.entries()){
      assert.equal(a.length+b.length,q.target.length,'same cell count in every pair');
      assert(partsLinked(a)&&partsLinked(b));
      assert.equal(!!partsFit(q.target,a,b,q.turns),j===q.answer,'parts '+stage+'/'+seed+' option '+j);
    }
    if(q.turns>1)turned++;
    boards++;
  }
  assert.equal(turned,10000);
  const q=makeBoard(GAME.parts,8,11);
  q.done={ok:false,a:String((q.answer+1)%q.choices.length)};
  assert(explainPick('parts',q).length>20);
  GAME.parts.render(q);assert.equal(q.split.length,q.choices[q.answer][0].length);
  assert(!dailyGames(new Date(2026,0,5),true).includes('parts'),'legacy calendar unchanged');
  console.log('0.8.8 · Сборка: '+boards+' boards, one fitting pair each, turns from stage 11 passed');
}`,context);

vm.runInContext(`{
  // 0.8.8 · Путь Чипа: the path has k distinct cells, early stages hop to a neighbour,
  // the playback chains one timer at a time and the tap order wins only in order.
  let boards=0;
  for(let stage=0;stage<20;stage++)for(let i=0;i<500;i++){
    const seed=Math.imul(2654435761,i*20+stage+3)>>>0,q=makeBoard(GAME.hops,stage,seed);
    assert.equal(q.path.length,q.k,'hops '+stage+'/'+seed);
    assert.equal(new Set(q.path).size,q.k);
    assert(q.path.every(c=>c>=0&&c<q.n*q.n));
    if(stage<10)for(let j=1;j<q.k;j++){
      const a=q.path[j-1],b=q.path[j];
      assert.equal(Math.max(Math.abs(a%q.n-b%q.n),Math.abs(Math.floor(a/q.n)-Math.floor(b/q.n))),1);
    }
    assert.deepEqual(q.cells,stage>=14?q.path.slice().reverse():q.path);
    boards++;
  }
  // Playback: one pending timer at a time, input closed until it ends.
  const q=makeBoard(GAME.hops,15,7),queue=[];let draws=0;
  GAME.hops.start(q,(ms,fn)=>{assert.equal(queue.length,0);queue.push(fn)},()=>draws++);
  assert.equal(q.step,0);assert(studying('hops',q));
  assert.equal(GAME.hops.pick(q,String(q.cells[0])),null,'no taps while Chip hops');
  while(queue.length)queue.shift()();
  assert.equal(q.show,false);assert(!studying('hops',q));assert.equal(draws,q.k);
  q.cells.forEach((c,j)=>assert.equal(GAME.hops.pick(q,String(c)),j<q.k-1?'part':'ok'));
  q.done={ok:true,a:String(q.cells.at(-1))};
  assert.equal((GAME.hops.render(q).match(/spot-btn good/g)||[]).length,q.k);
  // Practice never starts playback: the whole path shows and the first tap hides it.
  const p=makeBoard(GAME.hops,3,9);p.step=-1;
  assert.equal((GAME.hops.render(p).match(/spot-btn hint/g)||[]).length,p.k);
  assert.equal(GAME.hops.pick(p,String(p.cells[1])),'bad');
  p.done={ok:false,a:String(p.cells[1])};
  assert(/начал с кувшинки 1/.test(explainPick('hops',p)));
  assert(GAME.hops.render(p).includes('sunk bad'));
  assert(!dailyGames(new Date(2026,0,5),true).includes('hops'),'legacy calendar unchanged');
  console.log('0.8.8 · Путь Чипа: '+boards+' paths, chained playback, practice view passed');
}`,context);

vm.runInContext(`{
  // 0.8.8 · Без пары: every sign comes twice except exactly one, from stage 9 a look-alike sits next to it.
  let boards=0,near=0;
  for(let stage=0;stage<20;stage++)for(let i=0;i<500;i++){
    const seed=Math.imul(2246822519,i*20+stage+11)>>>0,q=makeBoard(GAME.lone,stage,seed);
    assert.equal(q.cells.length,q.cols*q.rows);
    const count=new Map();
    for(const c of q.cells){const k=c.shape+'/'+c.color;count.set(k,(count.get(k)||0)+1)}
    const once=[...count].filter(([,n])=>n===1);
    assert.equal(once.length,1,'lone '+stage+'/'+seed);
    assert([...count.values()].every(n=>n===1||n%2===0));
    const lone=q.cells[q.answer];
    assert.equal(once[0][0],lone.shape+'/'+lone.color);
    if(stage>=8){
      assert(q.cells.some((c,j)=>j!==q.answer&&(c.shape===lone.shape||c.color===lone.color)));
      near++;
    }
    boards++;
  }
  const q=makeBoard(GAME.lone,12,5),wrong=(q.answer+1)%q.cells.length;
  assert.equal(GAME.lone.pick(q,'99'),null);
  assert.equal(GAME.lone.pick(q,String(wrong)),'bad');
  q.done={ok:false,a:String(wrong)};
  const html=GAME.lone.render(q);
  assert.equal((html.match(/sock twin/g)||[]).length,1);
  assert(html.includes('sock good'));
  assert(/есть пара, она в чёрной рамке/.test(explainPick('lone',q)));
  assert(!dailyGames(new Date(2026,0,5),true).includes('lone'),'legacy calendar unchanged');
  console.log('0.8.8 · Без пары: '+boards+' boards, one lone sign each, '+near+' with a look-alike passed');
}`,context);

vm.runInContext(`{
  // 0.8.8 · New games on the map: six taught lessons change, packs saved with the 0.8.7 layout still play as saved.
  const changed=[];
  for(let k=0;k<100;k++)if(courses088.flat()[k]!==courses087.flat()[k])changed.push(k);
  assert.deepEqual(changed,[52,60,65,73,90,95]);
  for(const k of changed)assert.equal(GAME[courses088.flat()[k]].area,GAME[courses087.flat()[k]].area);
  for(const id of ['parts','hops','lone'])assert.equal(roadGames.filter(g=>g===id).length,2);
  for(const row of courses)assert.equal(new Set(row.map(id=>GAME[id].area)).size,5);
  for(const k of [52,54,99]){
    const old=courseGames(k,courses087,stageCount087),raw={v:71,ids:old,seeds:old.map((_,i)=>i+1),levels:old.map(()=>3)};
    assert.deepEqual(roadPack(raw,k).ids,old,'old pack '+k);
    const fresh=newPack(k);
    assert.deepEqual(roadPack(JSON.parse(JSON.stringify(fresh)),k),fresh);
    assert(!roadPack({...fresh,ids:fresh.ids.map(()=>'nope')},k)&&!roadPack({...fresh,seeds:[1]},k),'broken pack '+k);
    assert(!roadPack({...raw,ids:old.map(()=>'flash')},k),'foreign ids rejected '+k);
  }
  const saved=readRoad({schema:2,best:Array(52).fill(5),packs:{52:{v:71,ids:courseGames(52,courses087,stageCount087),seeds:[1,2,3,4,5,6,7].slice(0,stageCount087(52)),levels:Array(stageCount087(52)).fill(4)}},draft:{k:52,answers:[true,false]}});
  assert.equal(saved.packs[52].id,'blocks');assert.deepEqual(saved.draft.answers,[true,false]);
  console.log('0.8.8 · New games on the map: 6 lessons, same areas, old packs kept passed');
}`,context);

vm.runInContext(`{
  // 0.11 · Six new games on the map: two lessons each, same skill as before, nothing in the first three branches.
  const old=courses088.flat(),changed=[];
  for(let k=0;k<100;k++)if(roadGames[k]!==old[k]){changed.push(k);assert.equal(GAME[roadGames[k]].area,GAME[old[k]].area);assert(!isCheck(k))}
  assert.equal(changed.length,12);assert(changed[0]>=15);
  for(const id of ['hide','lamp','weigh','pop','rails','sides'])assert.equal(roadGames.filter(g=>g===id).length,2,id);
  for(const g of GAMES)assert(roadGames.filter(id=>id===g.id).length>=2,'still on the map '+g.id);
  for(const row of courses)assert.equal(new Set(row.map(id=>GAME[id].area)).size,5);
  // A lesson saved by 0.8.8 – 0.10 keeps its games and its length.
  for(const k of changed){
    const ids=courseGames(k,courses088,k=>countIn(courses088,k)),raw={v:71,ids,seeds:ids.map((_,i)=>i+1),levels:ids.map(()=>3)};
    assert.deepEqual(roadPack(raw,k).ids,ids,'old pack '+k);
    const fresh=newPack(k);assert.deepEqual(roadPack(JSON.parse(JSON.stringify(fresh)),k),fresh);
  }
  console.log('0.11 · New games on the map: 12 lessons, same areas, old packs kept passed');
}`,context);

vm.runInContext(`{
  // 0.11 · Every board of the new games has one answer, follows its table and explains a miss.
  const seeds=i=>Math.imul(i*7919+13,2654435761)>>>0,each=(id,fn)=>{for(let stage=0;stage<20;stage++)for(let i=0;i<150;i++)fn(makeBoard(GAME[id],stage,seeds(i*20+stage)),stage,i)};
  const why=(id,q,a)=>{q.done={ok:false,a:String(a)};const t=explainPick(id,q);assert(t&&!/undefined|NaN|[.]$/.test(t),id+' '+t);assert(!/undefined|NaN/.test(GAME[id].render(q)),id);return t};

  each('hide',(q,stage)=>{
    assert(q.n>=3&&q.n<=6&&q.show&&q.step===-1);
    let at=q.home,own=0;for(const m of q.swaps){assert(m.length%2===0&&new Set(m).size===m.length&&m.every(x=>x>=0&&x<q.n));const j=m.indexOf(at);if(j>=0){at=m[j^1];own++}}
    assert.equal(at,q.answer);assert(own*2>=q.swaps.length,'the beetle moves '+stage);if(stage>1)assert.notEqual(q.home,q.answer);
    for(let i=1;i<q.swaps.length;i++)assert.notDeepEqual(q.swaps[i],q.swaps[i-1]);
    assert.equal(GAME.hide.pick(q,String(q.answer)),null,'no answer while it moves');
    q.show=false;assert.equal(GAME.hide.pick(q,String(q.answer)),'ok');assert.equal(GAME.hide.pick(q,'9'),null);
    const wrong=(q.answer+1)%q.n;assert.equal(GAME.hide.pick(q,String(wrong)),'bad');why('hide',q,wrong);
  });
  each('lamp',(q,stage)=>{
    const all=Object.entries(q.who),same=(a,b)=>['kind','coat','mark','left'].every(k=>a[k]===b[k]);
    assert.equal(all.length,q.n);assert.equal(all.filter(([,a])=>same(a,q.target)).length,1);assert(same(q.who[q.answer],q.target));
    assert(!all.some(([c,a])=>+c!==q.answer&&['kind','coat','mark'].every(k=>a[k]===q.target[k])),'no mirrored twin');
    if(stage<4)assert(q.first&&+q.answer!==Math.floor(q.x*q.cols)+q.cols*Math.floor(q.y*q.rows)&&all.some(([c])=>+c===Math.floor(q.x*q.cols)+q.cols*Math.floor(q.y*q.rows)),'the first light falls on another animal');
    assert(all.every(([c])=>c<q.cols*q.rows)&&!(Math.round(q.x*q.cols-.5)+q.cols*Math.round(q.y*q.rows-.5)===q.answer),'the light starts elsewhere');
    const wrong=all.map(([c])=>+c).find(c=>c!==q.answer&&!lampLit(q,c));
    if(wrong!==undefined)assert.equal(GAME.lamp.pick(q,String(wrong)),'part');
    assert.equal(GAME.lamp.pick(q,'t'+q.answer),'ok','an answer is an answer wherever the light is');
    assert.equal(GAME.lamp.pick(q,'99'),null);
    for(const [c] of all)if(+c!==q.answer){assert.equal(GAME.lamp.pick(q,'t'+c),'bad');q.done=null}
    why('lamp',q,'t'+all.find(([c])=>+c!==q.answer)[0]);
  });
  each('weigh',(q,stage)=>{
    const rank=k=>q.order.indexOf(k);for(const [h,l] of q.scales)assert(rank(h)<rank(l));
    const lost=new Set(q.scales.map(([h,l])=>q.light?h:l));
    const top=q.light?q.order.at(-1):q.order[0];
    assert.deepEqual(q.opts.filter(k=>!lost.has(k)),[top],'one animal never loses');
    // «Кто второй по весу?»: without the heaviest one, again one animal never loses.
    if(q.second){const rest=new Set(q.scales.filter(([h])=>h!==top).map(([,l])=>l));assert.deepEqual(q.opts.filter(k=>k!==top&&!rest.has(k)),[q.answer],'one animal is second')}
    else assert.equal(q.answer,top);
    assert(!(q.second&&q.light));if(stage<8)assert(!q.second);if(stage<10)assert(!q.light);
    for(const k of q.opts)if(k!==q.answer){why('weigh',q,k);q.done=null}
  });
  each('pop',(q,stage)=>{
    const values=q.balls.map(b=>b.v);assert.equal(new Set(values).size,q.k);assert.deepEqual(values,values.slice().sort((a,b)=>a-b));
    assert.equal(new Set(q.balls.map(b=>b.slot)).size,q.k);for(const b of q.balls)if(b.sum)assert.equal(b.sum[0]+b.sum[1],b.v);
    assert.equal(q.balls.some(b=>b.sum),stage>=4);assert(values[0]>0,'no negative numbers');
    const late=q.taps[2];assert.equal(GAME.pop.pick(q,String(late)),'bad');why('pop',q,late);q.done=null;
    const got=q.taps.map(a=>GAME.pop.pick(q,String(a)));assert.equal(got.at(-1),'ok');assert(got.slice(0,-1).every(r=>r==='part'));
  });
  const ends={};
  each('rails',(q,stage)=>{
    let c=q.start,total=0;for(const level of q.levels){const used=new Set();for(const {j} of level){assert(j>=0&&j<q.n-1&&!used.has(j)&&!used.has(j+1));used.add(j);used.add(j+1);total++}
      const p=level.find(p=>p.j===c||p.j===c-1);if(p)c=p.j===c?c+1:c-1}
    assert.equal(c,q.answer);assert(q.levels.length<=4,'rails stay steep '+stage);
    if(q.n>3)for(let l=1;l<q.levels.length;l++)assert(!q.levels[l].some(p=>q.levels[l-1].some(o=>o.j===p.j)),'no braid '+stage);assert(total>=1);
    const t=ends[stage]??={n:q.n,mirror:0,same:0,all:0};t.all++;if(q.answer===q.n-1-q.start)t.mirror++;if(2*q.start!==q.n-1)t.away=(t.away||0)+1;if(q.answer===q.start)t.same++;
    const end=railRoute(q,q.start).match(/([\\d.]+) [\\d.]+$/)[1];assert.equal(+end,+railX(q,q.answer),'the drawn track ends at the station');
    why('rails',q,(q.answer+1)%q.n);
  });
  for(const [stage,t] of Object.entries(ends)){
    assert(Math.abs(t.mirror/t.away-1/(t.n-1))<.2,'the station is not a mirror of the start '+stage+' '+t.mirror+'/'+t.away);
    assert.equal(t.same,0,'the train never ends where it starts '+stage);
  }
  each('sides',(q,stage)=>{
    const n=q.items.length,key=v=>v.map(o=>o.k).join();
    assert.equal(new Set(q.views.map(key)).size,q.views.length,'photos differ');assert.equal(new Set(q.items.map(p=>p.coat)).size,n);
    const by={back:k=>-q.x[k],right:k=>q.z[k],left:k=>-q.z[k]}[q.side],want=[...Array(n).keys()].sort((a,b)=>by(a)-by(b));
    assert.equal(key(q.views[q.answer]),want.join());
    const near=q.views[q.answer].find(v=>v.d===0).k,close={back:k=>-q.z[k],right:k=>-q.x[k],left:k=>q.x[k]}[q.side];
    assert.equal(near,[...Array(n).keys()].sort((a,b)=>close(a)-close(b))[0]);
    if(stage<8)assert.equal(q.side,'back');assert(new Set(q.items.map(p=>p.shape)).size>=Math.min(4,n),'shapes differ');why('sides',q,(q.answer+1)%q.views.length);
  });
  for(const id of ['hide','lamp','weigh','pop','rails','sides'])assert(!dailyGames(new Date(2026,0,5),true).includes(id),'legacy calendar unchanged');
  console.log('0.11 · Six new games: 3000 boards each, one answer, tables and explanations passed');
}`,context);

vm.runInContext(`{
  // 0.8.8 · Balance: lesson length follows how long a board takes, 4–7 boards, checkpoints keep 5.
  const work=k=>courseGames(k).reduce((s,id)=>s+boardSeconds[id],0),old=k=>courseGames(k,courses087,stageCount087).reduce((s,id)=>s+boardSeconds[id],0);
  const now=[],before=[];
  for(let k=0;k<100;k++){
    const n=stageCount(k);assert(n>=4&&n<=7);if(isCheck(k))assert.equal(n,5);
    now.push(work(k));before.push(old(k));
  }
  const spread=a=>Math.max(...a)/Math.min(...a);
  assert(spread(now)<spread(before),'spread '+spread(before).toFixed(1)+' -> '+spread(now).toFixed(1));
  assert.equal(stageCount(20),5,'seven code boards become five');assert.equal(stageCount(93),4,'the price game is slower than the old one');assert.equal(countIn(courses088,93),6,'a lesson started before 0.12 keeps its six');
  // A 0.8.7 draft of seven code boards keeps its seven boards.
  const old7=courseGames(20,courses087,stageCount087);assert.equal(old7.length,7);
  const r=readRoad({schema:2,best:Array(20).fill(5),packs:{20:{v:71,ids:old7,seeds:old7.map((_,i)=>i+9),levels:old7.map(()=>2)}},draft:{k:20,answers:[true,true,true,true,false]}});
  assert.equal(r.packs[20].seeds.length,7);assert.equal(r.draft.answers.length,5);
  console.log('0.8.8 · Balance: lesson work spread '+spread(before).toFixed(1)+'x -> '+spread(now).toFixed(1)+'x, old drafts keep their length passed');
}`,context);
