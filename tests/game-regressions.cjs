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
  assert.equal(run.total, 25000);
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
`, context);
