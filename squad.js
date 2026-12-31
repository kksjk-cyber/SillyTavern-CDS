import {relation} from './field.js';

// Signals must work both ways. A prepared manoeuvre never conveys new observations.
export function link(field,a,b){
 if(!a||!b||a.team==='-'||a.team!==b.team||a.target==='-'||a.target!==b.target)return '';
 if(a.signal!==b.signal||a.trust==='-'||b.trust==='-')return '';
 if(a.signal==='预案')return a.trust==='默契'&&b.trust==='默契'?'既定预案':'';
 const ab=relation(field,a.zone,b.zone),ba=relation(field,b.zone,a.zone);
 if(!ab||!ba)return '';
 if(a.signal==='喊话'&&ab.sound&&ba.sound&&ab.sound.cost<=2&&ba.sound.cost<=2)return '短喊';
 if(a.signal==='手势'&&ab.see&&ba.see)return '手势';
 return '';
}
const jobs=['护送','截断','压制','收力擒拿','试探','抢攻','周旋'];
const allowed={
 护送:['护送','压制','截断','周旋'],拖延:['压制','截断','周旋'],
 探明:['试探'],擒获:['收力擒拿','压制','截断'],取胜:['抢攻','压制','截断','试探','周旋'],脱离:[]
};
function choices(p,limited){
 const top=p.ranked[0]?.score??0;
 const out=[];
 for(const m of p.ranked){
  if(!allowed[p.x.goal].includes(m.id))continue;
  if(limited&&['截断','收力擒拿'].includes(m.id))continue;
  if(m.id==='试探'&&!p.x.flags.some(f=>f==='可远攻'||f==='可接触'))continue;
  const loss=top-m.score;
  if(loss>(limited?2:5))continue;
  const weight=({护送:12,截断:9,压制:7,收力擒拿:9,周旋:4,试探:4,抢攻:5})[m.id];
  out.push({actor:p.x.actor,job:m.id,bit:1<<jobs.indexOf(m.id),score:weight-loss});
 }
 return out;
}
// Maximum-weight matching over unique tasks, with opting out allowed for every actor.
export function assign(plans,limited=false){
 let states=new Map([[0,{score:0,items:[]}]]);
 for(const p of plans){
  const next=new Map(states);
  for(const c of choices(p,limited))for(const [mask,prior] of states){
   if(mask&c.bit)continue;
   const k=mask|c.bit,score=prior.score+c.score;
   if(score>(next.get(k)?.score??0))next.set(k,{score,items:[...prior.items,{actor:c.actor,job:c.job}]});
  }
  states=next;
 }
 const best=[...states.values()].sort((a,b)=>b.score-a.score)[0];
 return best.items.length>=2?best.items:[];
}
export function coordinate(field,plans){
 const units=field.people,groups=[],notes=[],orders=new Map();
 const eligible=plans.filter(p=>!p.stop&&p.x.goal!=='脱离'&&units.has(p.x.actor));
 const unit=p=>units.get(p.x.actor);
 const seen=new Set();
 for(const p of eligible){
  if(seen.has(p))continue;
  const u=unit(p);
  if(u.team==='-'||u.target==='-'||u.target===u.name||units.get(u.target)?.team===u.team)continue;
  const members=[p];
  for(const q of eligible){
   if(q===p||seen.has(q)||unit(q).team!==u.team||unit(q).target!==u.target)continue;
   if(members.every(m=>link(field,unit(m),unit(q))))members.push(q);
   else notes.push(u.name+'与'+q.x.actor+'未确认相互联络，各自判断');
  }
  if(members.length<2)continue;
  const limited=members.some(m=>unit(m).trust==='临时');
  const items=assign(members,limited);
  if(!items.length)continue;
  for(const m of members)if(items.some(x=>x.actor===m.x.actor))seen.add(m);
  for(const i of items)orders.set(i.actor,i.job);
  const signal=link(field,u,unit(members[1]));
  const cover=items.find(i=>i.job==='压制'||i.job==='截断');
  const move=items.find(i=>['护送','抢攻','收力擒拿'].includes(i.job));
  const cue=cover&&move&&!limited&&signal!=='既定预案'?'，仅在'+move.actor+'察觉'+cover.actor+'确实争取到空隙后才可借机行动，失败则放弃衔接':'，不预设同时成功';
  groups.push(u.team+' 对 '+u.target+'（'+signal+(limited?'，仅简单配合':'')+'）'+items.map(i=>i.actor+'可'+i.job).join('、')+cue);
 }
 return {orders,groups,notes:[...new Set(notes)].slice(0,6)};
}
