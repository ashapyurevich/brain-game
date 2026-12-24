// Upgrade from a real 0.8.3 save without a browser.
// Plays 0.8.3 (git fc8d92c) in a VM, keeps its localStorage and opens the
// current build on top of it. Run: node tests/upgrade-vm.cjs
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),asset='app/src/main/assets/index.html'
const scriptOf=html=>html.match(/<script>([\s\S]*?)<\/script>/)[1]

function boot(html,store){
  const classList={add(){},remove(){},toggle(){},contains(){return false}}
  const element={checked:false,textContent:'',innerHTML:'',classList,dataset:{},
    style:{setProperty(){}},setAttribute(){},removeAttribute(){},addEventListener(){},
    append(){},remove(){},focus(){},closest(){return this},querySelectorAll(){return []}}
  const elements=new Map()
  const document={body:element,addEventListener(){},querySelectorAll(){return []},createElement(){return {...element}},createElementNS(){return {...element}},
    querySelector(s){if(!elements.has(s))elements.set(s,{...element,querySelector:this.querySelector.bind(this)});return elements.get(s)}}
  const ctx=vm.createContext({console,document,assert,addEventListener(){},
    window:{addEventListener(){},scrollTo(){}},navigator:{language:'ru-RU'},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    requestAnimationFrame(){return 1},cancelAnimationFrame(){},setTimeout(){return 1},setInterval(){return 1},clearTimeout(){},clearInterval(){},performance:{now:()=>0}})
  new vm.Script(scriptOf(html)).runInContext(ctx)
  return code=>vm.runInContext(code,ctx)
}

const oldHtml=execFileSync('git',['show','fc8d92c:'+asset],{cwd:root,maxBuffer:16*1024*1024}).toString()
const newHtml=fs.readFileSync(path.join(root,asset),'utf8')

for(const [lessons,draftAnswers,label] of [[0,null,'fresh'],[23,[true,false],'mid-lesson'],[57,null,'between lessons'],[100,null,'map finished']]){
  const store=new Map()
  const old=boot(oldHtml,store)
  // Build progress the way 0.8.3 stores it: ratings 3–5, a draft, opened module chests, shells.
  old(`state.introduced=true;
    const r=state.road;
    for(let k=0;k<${lessons};k++)r.best.push(3+(k%3));
    r.chests=[...Array(Math.floor(${lessons}/10)).keys()];
    ${draftAnswers?`r.packs[${lessons}]=newPack(${lessons});r.draft={k:${lessons},answers:${JSON.stringify(draftAnswers)}};`:''}
    state.week.shells=137;
    persist();`)
  const before=JSON.parse(store.get('brain-game-debug-0.1'))
  const now=boot(newHtml,store)
  const got=JSON.parse(now(`JSON.stringify({best:state.road.best,chests:state.road.chests,draft:state.road.draft,
    cur:roadCurrent(),won:wonCount(state.road),extra:state.road.extra,cursor:state.road.cursor,parked:state.road.parked,
    shells:state.week.shells,intro:state.introduced,pack:state.road.packs[${Math.min(lessons,99)}]??null})`))
  assert.deepEqual(got.best,before.road.best,label+': ratings kept')
  assert.deepEqual(got.chests,before.road.chests,label+': opened chests kept')
  assert.deepEqual(got.draft,before.road.draft??null,label+': draft kept')
  assert.equal(got.cur,Math.min(99,lessons),label+': same current lesson')
  assert.equal(got.won,lessons,label+': no extra wins')
  assert.deepEqual(got.extra,{},label+': no skipped wins')
  assert.equal(got.cursor,null,label+': no cursor jump')
  assert.deepEqual(got.parked,{},label+': nothing parked')
  assert.equal(got.shells,137,label+': shells unchanged')
  assert.equal(got.intro,true,label+': no second tutorial')
  if(draftAnswers)assert.deepEqual(got.pack,before.road.packs[lessons],label+': same board seeds')
  // A second launch reads its own save and changes nothing.
  now('persist()')
  const once=store.get('brain-game-debug-0.1')
  boot(newHtml,store)('persist()')
  assert.equal(store.get('brain-game-debug-0.1'),once,label+': second launch is stable')
}
// A write failure on first launch leaves the 0.8.3 save readable.
{
  const store=new Map()
  boot(oldHtml,store)(`state.introduced=true;for(let k=0;k<12;k++)state.road.best.push(5);persist();`)
  const saved=store.get('brain-game-debug-0.1')
  const blocked=new Map(store);blocked.set=()=>{const e=new Error('full');e.name='QuotaExceededError';throw e}
  boot(newHtml,blocked)('persist()')
  assert.equal(blocked.get('brain-game-debug-0.1'),saved)
  assert.equal(JSON.parse(boot(newHtml,new Map(blocked))(`JSON.stringify(state.road.best.length)`)),12)
}
console.log('0.8.3 → current · fresh, mid-lesson, between lessons, finished map, stable relaunch, failed write passed')
