import {parse,recordText} from './core.js';
import {safeField,plain} from './bridge.js';

const reverse={东:'西',西:'东',南:'北',北:'南',上:'下',下:'上',内:'外',外:'内',邻:'邻'};
const key=(a,b)=>JSON.stringify([a,b]);
const valid=s=>safeField(s,24)&&!/[|｜\[\]]/.test(s);
const named=s=>valid(s)&&s!=='-';
const blank=()=>({zones:new Map(),edges:new Map(),people:new Map()});
const put=(map,k,v,max)=>{if(!map.has(k)&&map.size>=max)return false;map.set(k,v);return true};
export function fieldRow(field,line){
 if(typeof line!=='string'||line.length>180)return false;
 const row=line.split(/[|｜]/).map(s=>s.trim());
 if(!row.every(valid))return false;
 const [op,a,b,c,d,e,f,g]=row,n=row.length;
 const {zones,edges,people}=field;
 if(!named(a))return false;
 if(op==='区'&&n===4&&/^-?[0-9]$/.test(b)&&['无','半','全','未知'].includes(c))
  return put(zones,a,{height:Number(b),cover:c},16);
 if(op==='离'&&n===2){people.delete(a);return true}
 if(op==='人'&&n===8&&['-','临时','熟悉','默契'].includes(d)&&['-','喊话','手势','预案'].includes(f))
  return put(people,a,{name:a,zone:b,team:c,trust:d,target:e,signal:f,exit:g},24);
 if(!named(b)||a===b)return false;
 if(op==='断'&&n===3){edges.delete(key(a,b));edges.delete(key(b,a));return true}
 if(['路','单'].includes(op)&&n===6&&Object.hasOwn(reverse,c)&&/^[1-9]$/.test(d)&&/^(?:[行视声射]{1,4}|-)$/.test(e)){
  const pair=op==='路'?[[a,b,c],[b,a,reverse[c]]]:[[a,b,c]];
  if(edges.size+pair.filter(([x,y])=>!edges.has(key(x,y))).length>64)return false;
  for(const [from,to,dir] of pair)edges.set(key(from,to),{from,to,dir,cost:Number(d),channels:e});
  return true;
 }
 return false;
}
export function terrain(chat,opt,card){
 const warnings=[];
 let map=blank();
 const seed=()=>{
  map=blank();
  for(const line of [plain(card?.description).slice(0,12000),String(opt.notes??'').slice(0,800)].join('\n').split('\n')){
   if(/^场[|｜]/.test(line)&&!fieldRow(map,line.slice(2))&&warnings.length<6)warnings.push('场地预设格式或容量有误');
  }
 };
 seed();
 if(opt.log!==false)for(const [i,m] of chat.entries()){
  if(m.is_system||m.extra?.tool_invocations||typeof m.mes!=='string')continue;
  if(m.is_user){if(m.mes.includes('【停战】'))seed();continue}
  for(const [,raw] of recordText(m).matchAll(/<!--CDS:([\s\S]{1,4096}?)-->/g)){
   const record=parse(raw);
   if(!record)continue;
   if(record.s==='止'){seed();continue}
   if(record.f===undefined)continue;
   const candidate={zones:new Map(map.zones),edges:new Map(map.edges),people:new Map(map.people)};
   if(Array.isArray(record.f)&&record.f.length<=16&&record.f.every(row=>fieldRow(candidate,row)))map=candidate;
   else if(warnings.length<6)warnings.push('#'+(i+1)+' 场地更新无效，整组忽略');
  }
 }
 return {...map,warnings};
}
// Cost is a relative traversal burden, never a count of turns or metres.
export function path(field,a,b,channel='行'){
 if(!named(a)||!named(b)||!['行','声'].includes(channel))return null;
 const todo=new Map([[a,{cost:0,via:[a]}]]),done=new Set();
 while(todo.size){
  const [at,item]=[...todo].sort((x,y)=>x[1].cost-y[1].cost)[0];
  if(at===b)return item;
  todo.delete(at);done.add(at);
  for(const {from,to,cost,channels} of field.edges.values()){
   if(from!==at||!channels.includes(channel)||done.has(to))continue;
   const total=item.cost+cost;
   if(total<(todo.get(to)?.cost??Infinity))todo.set(to,{cost:total,via:[...item.via,to]});
  }
 }
 return null;
}
export function relation(field,a,b){
 if(!named(a)||!named(b))return null;
 const same=a===b,edge=field.edges.get(key(a,b)),src=field.zones.get(a),dst=field.zones.get(b);
 const has=c=>same||!!edge?.channels.includes(c);
 return {same,dir:same?'同区':edge?.dir??'方向未知',rise:src&&dst?dst.height-src.height:null,
  cover:dst?.cover??'未知',walk:path(field,a,b),sound:path(field,a,b,'声'),
  see:has('视')&&(same||dst?.cover!=='全'),shoot:has('射')&&(same||dst?.cover!=='全')};
}
export function restrict(field,input){
 const unit=field.people.get(input.actor),enemy=field.people.get(unit?.target);
 const x={...input,flags:[...input.flags]},reasons=[];
 const drop=(flag,why)=>{if(x.flags.includes(flag)){x.flags=x.flags.filter(f=>f!==flag);reasons.push(flag+'撤销·'+why)}};
 if(!unit)return {x,reasons};
 const a=unit.zone,r=relation(field,a,enemy?.zone);
 if(field.zones.get(a)?.cover==='无')drop('有遮挡','本区无掩护');
 if(named(unit.exit)&&named(a)){
  const road=path(field,a,unit.exit);
  if(!road||!road.cost){drop('有退路','无已知可用路线');drop('可护送','无已知可用路线')}
  else reasons.push('往'+unit.exit+'经'+road.via.join('→')+'，路耗'+road.cost);
 }
 if(r&&!r.same){
  x.range='远隔';drop('可接触','异区');
  if(!r.see||!r.shoot)drop('可远攻','无已知直视射线');
  if(!r.see&&x.threats!=='常规'){x.threats='常规';reasons.push('未确认能察觉对方动作')}
  reasons.push('向'+enemy.name+'·'+r.dir+(r.rise===null?'':' 高差'+r.rise)+' 掩护'+r.cover+
    (r.walk?' 路耗'+r.walk.cost:' 无已知路线')+(r.see?' 可视':' 视线未通')+(r.shoot?' 射线通':' 射线未通')+(r.sound?' 声通':' 声未通'));
 }
 return {x,reasons};
}
export function fieldSummary(field){
 const rows=[];
 for(const [name,z] of field.zones)rows.push(name+' 高'+z.height+' 掩护'+z.cover);
 const shown=new Set();
 for(const [k,e] of field.edges){
  if(shown.has(k))continue;
  const back=key(e.to,e.from),r=field.edges.get(back);
  const both=r&&r.cost===e.cost&&r.dir===reverse[e.dir]&&r.channels===e.channels;
  if(both)shown.add(back);
  rows.push(e.from+(both?'↔':'→')+e.to+' '+e.dir+e.cost+' '+e.channels);
 }
 for(const u of field.people.values())rows.push(u.name+'@'+u.zone+(u.team==='-'?'':' '+u.team)+(u.target==='-'?'':' 对'+u.target));
 return rows;
}
export const fieldRule='多人配合或位置影响选择时，才在同一注释加 f 字符串数组，≤16行，只更新本轮已确认变化，坍塌堵路时同步改通道，整条注释控制在4096字符内。格式 区|区名|相对高度(-9至9)|掩护(无/半/全/未知)；路|起区|止区|方向(东西南北上下内外邻选一)|路耗1至9|通道(行视声射按实组合，路双向，单为单向，方向从起区看，断|甲区|乙区清双向)；人|姓名|所在区|队名|临时/熟悉/默契|当前对手名|喊话/手势/预案|撤离目的区。人可含玩家但不得替玩家行动，未知写-，离|姓名移除。仅记已建立的联络，不能凭阵营补通讯。';
