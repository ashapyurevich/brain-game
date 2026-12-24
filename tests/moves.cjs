// Right answers of every game as the list of taps, shared by the suites. The text is run inside the page.
module.exports=`
const movesOf=(id,q)=>{
  const typed={arith:q=>String(q.answer),blocks:q=>String(q.answer),code:q=>q.want,vault:q=>q.key};
  const taps={
    flash:q=>q.order.map(String),order:q=>q.pos.map(String),hops:q=>(q.back?q.path.slice().reverse():q.path).map(String),
    shoal:q=>q.fish.map((f,i)=>fishFits(f,q)?String(i):null).filter(Boolean),seats:q=>q.asks.map(v=>String(q.row.indexOf(v))),
    missing:q=>q.shown.map(String),queue:q=>q.order.map(o=>String(o.kind)),fold:q=>q.prints.map(String),shade:q=>[String(q.odd)],switch:q=>[String(q.changed)],
    pair:q=>q.pair.map(v=>String(q.values.indexOf(v))),lamp:q=>['t'+q.answer],
    change:q=>{let n=q.answer;const c=[];for(const v of q.coins.slice().sort((a,b)=>b-a))while(n>=v&&c.length<15){c.push(String(v));n-=v}return [...c,'go']},
    pop:q=>q.taps.map(String)
  };
  if(typed[id])return [...typed[id](q)];
  return taps[id]?taps[id](q):[String(q.answer)];
};
// A sure miss: one other option, or the right code with its last digit changed.
const missOf=(id,q)=>{
  if(['arith','blocks','code','vault'].includes(id)){const m=movesOf(id,q),keys=q.keys?q.keys.map(String).filter(d=>!m.includes(d)):null;m.push(keys?keys[0]:String((Number(m.at(-1))+1)%10));m.splice(-2,1);return m}
  if(q.opts)return [String(q.opts.find(v=>v!==q.answer))];
  if(id==='flash')return [String([...Array(q.n*q.n).keys()].find(i=>!q.order.includes(i)))];
  if(id==='order')return [String(q.pos[0]),String(q.pos.at(-1))];
  if(id==='change')return [String(q.coins.find(v=>v!==q.answer)),'go'];
  const other=n=>[String(n?0:1)],place={shade:'odd',compare:'answer',path:'answer',match:'answer',switch:'changed',lone:'answer',hide:'answer'};
  if(place[id])return other(q[place[id]]);
  if(id==='rule')return [q.answer==='yes'?'no':'yes'];
  if(id==='queue')return movesOf(id,q).reverse();
  if(id==='fold')return [String([...Array(q.n*q.n).keys()].find(i=>!q.prints.includes(i)&&!q.blots.includes(i)))];
  if(id==='pair'){ // the first way to overfill the basket without stopping at the right sum
    const grow=(m,sum)=>{for(let i=0;i<q.values.length;i++){const n=sum+q.values[i];if(m.includes(i)||n===q.target)continue;const r=n>q.target?[...m,i]:grow([...m,i],n);if(r)return r}return null};
    return grow([],0).map(String);
  }
  if(id==='lamp')return ['t'+Object.keys(q.who).find(c=>+c!==q.answer)];
  if(id==='typo')return [String(q.top.findIndex((c,i)=>c!==' '&&i!==q.answer&&i!==q.twin))];
  if(id==='shoal')return [String(q.fish.findIndex(f=>!fishFits(f,q)))];
  if(id==='seats')return [String((q.row.indexOf(q.asks[0])+1)%q.row.length)];
  if(id==='missing')return [String(q.pool.find(v=>!q.shown.includes(v)))];
  return [movesOf(id,q).at(-1)];
};
`
