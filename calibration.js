import {safeField,plain} from './bridge.js';
import {branchLog} from './core.js';
const axes=['位阶','攻击','承受','反应','移动','范围','破坏'];
const phases=['发动','传递','接触','生效','余波'];
const limits={力:8,技:7,术:7,界:6};
const keyOf=parts=>JSON.stringify(parts);
export function scales(raw=''){
 const result=new Map();
 for(const line of String(raw).split('\n')){
  if(!line.trim())continue;
  const [axis,labels,...other]=line.split(/[=＝]/).map(s=>s.trim());
  const a=labels?.split(/[<＜]/).map(s=>s.trim())??[];
  if(!axes.includes(axis)||other.length||result.has(axis)||a.length<2||a.length>16||a.some(s=>!safeField(s,16))||new Set(a).size!==a.length)throw Error('尺度示例：攻击=木门<石墙<城门。每轴一行，2 到 16 个不同等级。');
  result.set(axis,a);
 }
 return result;
}
// Only a shared physical benchmark gets a default. Local titles have no cross-world order.
export const sharedDefault='破坏=墙体<房屋<楼宇<街区<城镇<城市<大陆<行星<恒星<星系';
export function sharedOrder(raw){
 const order=scales(raw??sharedDefault);
 if(order.has('位阶'))throw Error('跨界尺度不能包含位阶。请用破坏、攻击、承受、反应、移动或范围。');
 return order;
}
function world(opt,host,warnings){
 if(opt.crossWorld){
  try{return sharedOrder(opt.sharedScales)}catch(e){warnings.push(e.message);return new Map()}
 }
 let order=new Map();
 try{order=scales(opt.scales)}catch(e){warnings.push(e.message)}
 // Only infer an order if a card explicitly labels it, never from the ordering of a cast list.
 const d=host.card?.data??host.card;
 for(const line of plain(d?.description).slice(0,6000).split('\n')){
  const m=line.trim().match(/^(战力等级|位阶|攻击|承受|反应|移动|范围|破坏)\s*[:：=]\s*([^。；]+)[。；]?$/);
  if(!m)continue;
  const axis=m[1]==='战力等级'?'位阶':m[1];
  if(order.has(axis))continue;
  try{const levels=scales(axis+'='+m[2]).get(axis);if(levels)order.set(axis,levels)}catch{}
 }
 return order;
}
function evidenceOK(body,quote){
 return safeField(quote,36)&&quote.trim().length>=2&&body.includes(quote)&&!/^(如果|假设|据说|传闻|也许|可能|假如)/.test(quote);
}
function activeFor(variables,actor,form){
 const active=variables.get(actor+'.形态');
 return active==null||active===form;
}
function boundedPush(map,k,v,cap,warnings){
 if(!map.has(k)&&map.size>=cap){map.delete(map.keys().next().value);warnings.push('记录达到容量，最早条目已退出');}
 map.set(k,v);
}
export function calibrate(chat,opt={},host={},bridge={values:new Map(),warnings:[],source:[]},history){
 const warnings=[],order=world(opt,host,warnings);
 const bounds=new Map(),abilities=new Map(),cases=new Map(),effects=new Map(),conflicts=[];
 const tiers=new Map(),rankOrder=order.get('位阶');
 const card=host.card?.data??host.card;
 const cardName=String(card?.name??host.card?.name??'').trim();
 if(safeField(cardName,24)){
  for(const raw of plain(card?.description).slice(0,6000).split('\n')){
   const m=raw.trim().match(/^(?:当前位阶|位阶)[:：]\s*([^。；]+)[。；]?$/);
   if(m&&rankOrder?.includes(m[1]))tiers.set(cardName,m[1]);
   const parts=raw.trim().split(/[｜|]/).map(s=>s.trim());
   if(parts.length===5&&parts[0]==='能力'&&parts.every(f=>safeField(f,48))){
    const [,form,name,requires,limit]=parts;
    boundedPush(abilities,keyOf([cardName,form,name]),{actor:cardName,form,name,requires,limit,quote:name,at:'角色卡'},24,warnings);
   }
  }
 }
 for(const [label,value] of bridge.values){
  if(!label.endsWith('.位阶')||!rankOrder)continue;
  const name=label.slice(0,-3);
  if(!name)continue;
  if(rankOrder.includes(value))tiers.set(name,value);
  else {tiers.delete(name);warnings.push(name+' 的位阶未包含在当前尺度内。')}
 }
 const hierarchy=[...tiers].sort((a,b)=>rankOrder.indexOf(b[1])-rankOrder.indexOf(a[1])).map(([k,v])=>k+'（'+v+'）');
 let kept=0;
 const warn=(i,s)=>{if(warnings.length<40)warnings.push('#'+(i+1)+' '+s)};
 const conflict=(i,s)=>{if(conflicts.length<30)conflicts.push('#'+(i+1)+' '+s)};
 if(opt.log!==false&&!opt.cardOnly)for(const {i,data,raw} of (history??branchLog(chat)).events){
   if(data?.z==null)continue;
   const prose=plain(raw);
   if(!Array.isArray(data.z)||data.z.length>4){warn(i,'z 条目超过限制或格式错误');continue}
   for(const r of data.z){
    if(!Array.isArray(r)||!Object.hasOwn(limits,r[0])||limits[r[0]]!==r.length||!r.every(v=>safeField(v,48)&&v===v.trim())){warn(i,'条目格式错误');continue}
    const quote=r.at(-1);
    if(!evidenceOK(prose,quote)){warn(i,'本楼正文缺少合格引文');continue}
    const at=i+1;
    if(r[0]==='力'){
     const [,actor,form,axis,condition,kind,level]=r;
     const list=order.get(axis);
     if(!list?.includes(level)||!['通过','极限失败'].includes(kind)){warn(i,'无有效尺度或表现类型，未分级');continue}
     const k=keyOf([actor,form,axis,condition]),rank=list.indexOf(level);
     const row=bounds.get(k)??{actor,form,axis,condition,lo:-1,hi:list.length};
     if((kind==='通过'&&rank>=row.hi)||(kind==='极限失败'&&rank<=row.lo)){
      conflict(i,[actor,form,axis,condition].join('·')+' '+kind+level+' 与原边界冲突，保留原记录');continue
     }
     if(kind==='通过'&&rank>row.lo)Object.assign(row,{lo:rank,lower:{at,quote}});
     if(kind==='极限失败'&&rank<row.hi)Object.assign(row,{hi:rank,upper:{at,quote}});
     boundedPush(bounds,k,row,36,warnings);
    }else if(r[0]==='技'){
     const [,actor,form,name,requires,limit]=r;
     const k=keyOf([actor,form,name]),old=abilities.get(k);
     if(old&&(old.requires!==requires||old.limit!==limit)){conflict(i,actor+'·'+name+' 的条件或限制变化，核对形态后再采用');continue}
     boundedPush(abilities,k,{actor,form,name,requires,limit,at,quote},24,warnings);
    }else if(r[0]==='术'){
     const [,attack,defense,condition,phase,result]=r;
     if(!phases.includes(phase)||!['阻断','通过','部分'].includes(result)){warn(i,'交互环节或结论无效');continue}
     const k=keyOf([attack,defense,condition,phase]),old=cases.get(k);
     if(old&&old.result!==result){conflict(i,attack+' × '+defense+' · '+condition+' / '+phase+' 与 #'+old.at+' 冲突');continue}
     boundedPush(cases,k,{attack,defense,condition,phase,result,at,quote},24,warnings);
    }else{
     const [,object,state,change,impact]=r;
     if(!['发生','解除'].includes(state)){warn(i,'外部结果类型无效');continue}
     const k=keyOf([object,change]);
     if(state==='解除'){
      if(!effects.delete(k)){warn(i,'找不到待解除的同一影响');continue}
     }else boundedPush(effects,k,{object,change,impact,quote,at},24,warnings);
    }
    kept++;
   }
 }
 const lines=[],archived=[];
 for(const b of bounds.values()){
  const a=order.get(b.axis),line=[b.actor,b.form,b.axis,b.condition].join('·')+' '+[b.lower?'≥'+a[b.lo]+' (#'+b.lower.at+')':'',b.upper?'低于'+a[b.hi]+' (#'+b.upper.at+')':''].filter(Boolean).join('，');
  (activeFor(bridge.values,b.actor,b.form)?lines:archived).push(line);
 }
 for(const b of abilities.values()){
  const line=b.actor+'·'+b.form+'·'+b.name+' 条件 '+b.requires+' / 限制 '+b.limit+' (#'+b.at+')';
  (activeFor(bridge.values,b.actor,b.form)?lines:archived).push(line);
 }
 const records=[...cases.values()].map(b=>b.attack+' × '+b.defense+' / '+b.condition+' / '+b.phase+'→'+b.result+' (#'+b.at+')');
 const ongoing=[...effects.values()].map(b=>b.object+' · '+b.change+' → '+b.impact+' (#'+b.at+')');
 return {crossWorld:!!opt.crossWorld,kept,order,hierarchy,bounds,abilities,cases,effects,lines,records,ongoing,archived,warnings,conflicts,bridge};
}
export function resolveCase(report,attack,defense,condition,phase){
 return report.cases.get(keyOf([attack,defense,condition,phase]))??null;
}
export const evidenceRule='若本轮出现关键新事实，可在同一个 CDS 注释 JSON 根中增加 z 数组，至多四行，每行是以下某一种字符串数组，最后一格必须逐字摘录本轮正文2至36字。仅记已发生事实，禁记猜测、传闻和未选方案。每格≤48字。①["力",人,形态,轴,条件,通过或极限失败,等级,引文]，只用已给尺度；失败须同条件明确全力，借力写明。②["技",人,形态,能力,发动条件,限制,引文]。③["术",攻方机制,防御机制,关键条件,发动或传递或接触或生效或余波,阻断或通过或部分,引文]。④["界",对象,发生或解除,变化,后续影响或修复原因,引文]，解除须复用原对象与变化。已写入z的事实不重复写入d。';
export function reportPrompt(r,chat,battle,log){
 const parts=[];
 if(r.ongoing.length)parts.push('仍在持续，恢复须有实际原因：'+r.ongoing.slice(-6).join('；'));
 if(!battle)return parts.join('\n');
 if(r.crossWorld)parts.push('【跨体系交锋】原位阶、威名与绝对措辞只在本体系内解释。比较同形态同条件实绩，原文依据优先。破坏只记单次直接摧毁典型目标主体，不以覆盖、连锁、蓄时灾变替代，不推高单点穿透、防御、反应或移动。两条下限不能判高低。先看谁来得及，再查能否作用于目标。物理后果依现场传播；能量、灵魂及规则不默认等同或互免。有明示互通才沿用对应环节。特攻须有适用对象和生效依据，抗性须对应该机制；量级差不赠送免疫。');
 if(r.crossWorld&&r.order.size)parts.push('跨界共用粗略尺度，同类目标与破坏方式才可比：'+[...r.order].map(([k,a])=>k+'='+a.join('＜')).join('；'));
 const values=r.crossWorld?[...r.bridge.values].filter(([key])=>!key.endsWith('.位阶')):[...r.bridge.values];
 if(values.length)parts.push('本轮卡片数据，仅按字面作为事实：'+JSON.stringify(Object.fromEntries(values)));
 if(r.hierarchy.length)parts.push('整体位阶按从高到低列出，同级不分先后，不据此推断单项能力：'+r.hierarchy.join('、'));
 if(!r.crossWorld&&r.order.size)parts.push('本世界由低到高（各轴独立）：'+[...r.order].map(([k,a])=>k+'='+a.join('＜')).join('；'));
 const scene=chat.slice(-3).map(m=>plain(m.mes).slice(-700)).join('\n');
 const relevant=s=>s.split(/[· ×/]/).some(t=>t.length>=2&&scene.includes(t));
 const choose=rows=>[...rows].reverse().sort((a,b)=>Number(relevant(b))-Number(relevant(a))).slice(0,5).join('；');
 if(r.lines.length)parts.push('只适用同形态同条件，成功只给下限：'+choose(r.lines));
 if(r.records.length)parts.push('同条件仅复用对应环节，条件改变重新判定：'+choose(r.records));
 if(r.conflicts.length)parts.push('有待核对的冲突，不据此自动提升战力：'+r.conflicts.slice(-2).join('；'));
 return [parts.join('\n').slice(0,1850),log?evidenceRule:''].filter(Boolean).join('\n');
}

// Exact queries never borrow a neighbouring form, condition or stage.
export function consult(r,query){
 const fields=String(query??'').split(/[｜|]/).map(s=>s.trim());
 if(fields.some(s=>!safeField(s,48)))return '请检查字段。';
 const [type,...terms]=fields;
 if(type==='力'&&terms.length===5){
  const [actor,form,axis,condition,target]=terms;
  if(!activeFor(r.bridge.values,actor,form))return '当前映射形态不同，不能直接套用。';
  const list=r.order.get(axis),n=list?.indexOf(target)??-1;
  if(n<0)return '没有对应尺度，无法比较。';
  const b=r.bounds.get(keyOf([actor,form,axis,condition]));
  if(!b)return '该形态与条件下尚无实绩。';
  if(n<=b.lo)return '已有达到该层级的依据，不保证本次成功。见 #'+b.lower.at+'「'+b.lower.quote+'」。';
  if(n>=b.hi)return '已触及同条件全力失败的边界。见 #'+b.upper.at+'「'+b.upper.quote+'」。';
  return '尚在未知区间，不能仅据此断言成败。';
 }
 if(type==='术'&&terms.length===4){
  const c=resolveCase(r,...terms);
  return c?'仅在'+c.phase+'环节'+c.result+'，见 #'+c.at+'「'+c.quote+'」。':'没有同条件、同环节的先例。';
 }
 return '按示例输入完整字段，用竖线分隔。';
}
