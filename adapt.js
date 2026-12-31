import {safeField,plain,readBindings} from './bridge.js';
import {flags,validate,enums} from './tactics.js';
import {fieldRow} from './field.js';

export function formatPolicy(chat,opt,card){
 if(opt.cardOnly)return '手动遵循卡片格式';
 if(opt.detect===false)return '';
 const d=card?.data??card;
 const last=chat.findLast(m=>!m.is_user&&!m.is_system&&!m.extra?.tool_invocations);
 const raw=[d?.description,d?.post_history_instructions,d?.system_prompt,d?.first_mes,last?.original_mes,last?.mes].map(s=>String(s??'').slice(-12000)).join('\n');
 if(/<(?:UpdateVariable(?:Block)?|JSONPatch|StatusPlaceHolder)\b/i.test(raw))return '检测到状态更新标签';
 if(/(?:仅|只|必须|严格).{0,20}(?:输出|返回|回复).{0,14}JSON|(?:output|return|respond in) (?:only |strict |valid )*JSON\b|JSON only|禁止.{0,6}(?:HTML)?注释/i.test(raw))return '检测到严格输出约定';
 const text=String(last?.original_mes??last?.mes??'').trim();
 if(text.length<24000&&/^[\[{]/.test(text))try{JSON.parse(text);return '上一轮为完整 JSON'}catch{}
 return '';
}
const names={
 形态:['形态','当前形态','form'],位阶:['位阶','境界','战力等级','rank','tier'],区域:['区域','位置','所在区域','zone','location'],
 队伍:['队伍','阵营','team','faction'],对手:['对手','交战对象','opponent'],默契:['默契','配合度','trust'],
 联络:['联络','通讯','signal'],出口:['撤离目的地','出口','exit'],目的:['战斗目标','目的','goal'],
 条件:['行动条件','条件','flags'],间距:['间距','距离','range'],余力:['余力','energy'],失能:['失能','incapacitated'],
 生命:['生命值','当前生命','hp'],反应:['可反应','canReact'],移动:['可移动','canMove']
};
const scalar=(root,k)=>{
 if(!root||typeof root!=='object'||['__proto__','prototype','constructor'].includes(k))return;
 return Object.getOwnPropertyDescriptor(root,k)?.value;
};
function unwrap(v){
 if(Array.isArray(v))v=scalar(v,'0');
 if(v&&typeof v==='object')v=scalar(v,'value')??scalar(v,'current')??scalar(v,'当前值');
 if(['string','number','boolean'].includes(typeof v)&&safeField(String(v),48))return String(v).trim();
}
const one=s=>typeof s==='string'&&/^[\p{L}\p{N} _·.\-]{1,24}$/u.test(s)&&!['-','constructor','prototype','__proto__'].includes(s);
const truth=s=>['true','1','是','可','战斗中','交战中'].includes(s);
const negative=s=>['false','0','否','不可','非战斗','日常'].includes(s);
const enumsFor={默契:['临时','熟悉','默契'],联络:['喊话','手势','预案'],目的:enums.goal,间距:enums.range,余力:enums.energy};
function normalized(k,v){
 if(k==='条件'){
  const list=Array.isArray(v)?Array.from({length:Math.min(v.length,11)},(_,i)=>scalar(v,String(i))):unwrap(v)?.split(/[,，、]/);
  if(list?.length&&list.every(f=>flags.includes(f)))return [...new Set(list)].join(',');
  return;
 }
 const s=unwrap(v);
 if(!s)return;
 if(enumsFor[k])return enumsFor[k].includes(s)?s:undefined;
 if(['反应','移动','失能'].includes(k))return truth(s)?'是':negative(s)?'否':undefined;
 if(k==='生命')return /^\d{1,8}(?:\.\d{1,3})?$/.test(s)?s:undefined;
 return one(s)?s:undefined;
}
function selected(m){
 const id=scalar(m,'swipe_id')??0;
 return Number.isSafeInteger(id)&&id>=0?scalar(scalar(m,'variables'),String(id)):undefined;
}
export function isPlayer(s,player){
 return [String(player??'').trim().toLowerCase(),'我','你','玩家','主角','player','user','you'].includes(s.trim().toLowerCase());
}
// Only explicit actor containers or a known name at the root. No generic recursive flattening.
export function discover(chat,host,known,bridge,bindings=''){
 const branch=chat.filter(m=>!m.is_system&&!m.extra?.tool_invocations);
 const latest=branch.at(-1),prev=branch.findLast(m=>!m.is_user);
 const active=selected(latest),fallback=latest?.is_user?selected(prev):undefined;
 const stat=scalar(active,'stat_data')??scalar(fallback,'stat_data');
 const roots=[['MVU',stat],['消息',active??fallback],['聊天',scalar(host.ctx?.chatMetadata,'variables')]];
 const scene=branch.slice(-4).map(m=>plain(m.mes).slice(-1800)).join('\n');
 const card=host.card?.data??host.card;
 const seenNames=new Set([...known,card?.name,host.player].filter(one));
 const reserved=new Set(bridge.values.keys());
 try{for(const {label} of readBindings(bindings))reserved.add(label)}catch{return}
 const found=new Set();
 let added=0;
 for(const [scope,root] of roots){
  if(!root||typeof root!=='object')continue;
  if(bridge.battle===undefined){
   const state=unwrap(scalar(root,'战斗中')??scalar(root,'inCombat')??scalar(root,'战斗状态'));
   if(truth(state)||negative(state))bridge.battle=truth(state);
  }
  const rows=new Map();
  function add(name,row){
   if(!one(name)||!row||typeof row!=='object'||(!seenNames.has(name)&&!scene.includes(name)))return;
   if(rows.has(name)&&rows.get(name)!==row)rows.set(name,null);
   else rows.set(name,row);
  }
  for(const name of seenNames)add(name,scalar(root,name));
  if(scope==='MVU'){
   let left=40;
   for(const name in root){
    if(--left<0)break;
    if(!one(name)||!scene.includes(name)||/^(?:世界|场景|秘密|隐藏|隐私|系统|配置|脚本|角色|人物|NPC|队友|secret|private|system|config|script|world|scene)$/i.test(name))continue;
    add(name,scalar(root,name));
   }
  }
  for(const key of ['角色','人物','角色列表','在场角色','队友','NPC','角色状态','characters','actors','npcs','party','combatants']){
   const group=scalar(root,key);
   if(!group||typeof group!=='object')continue;
   let remaining=40;
   for(const id in group){
    if(--remaining<0)break;
    const row=scalar(group,id);
    const name=unwrap(scalar(row,'姓名')??scalar(row,'名字')??scalar(row,'name'))??(!Array.isArray(group)?id:'');
    add(name,row);
   }
  }
  for(const [name,row] of rows){
   if(found.has(name)||found.size>=10)continue;
   found.add(name);
   if(!row){bridge.warnings.push(name+' 同名不唯一，跳过自动识别');continue}
   for(const [k,aliases] of Object.entries(names)){
    const label=name+'.'+k;
    if(added>=40||reserved.has(label))continue;
    const choices=new Set(aliases.map(a=>normalized(k,scalar(row,a))).filter(Boolean));
    if(choices.size>1){bridge.warnings.push(label+' 多值冲突，跳过');continue}
    if(!choices.size)continue;
    const value=[...choices][0];
    bridge.values.set(label,value);added++;
    bridge.source.push(label+' ← 自动/'+scope+' · '+value);
   }
  }
 }
 if(bridge.battle!==undefined)bridge.source.push('战斗中 ← 自动 · '+(bridge.battle?'是':'否'));
}
// No inferred initiative, implicit skills, rank conversions, or zero-HP death rules.
export function battleState(bridge){
 const explicit=bridge.values.get('战斗中');
 if(explicit===undefined)return bridge.battle;
 return truth(explicit)?true:negative(explicit)?false:undefined;
}
export function overlay(actors,field,bridge,host,pin){
 const roster=new Map(actors.map(x=>[x.actor,x])),updates=new Map();
 for(const [key,value] of bridge.values){
  if(/^场地\.(?:[1-9]|1[0-6])$/.test(key)){
   if(!fieldRow(field,value))field.warnings.push(key+' 场地映射格式无效');
   continue;
  }
  const i=key.lastIndexOf('.'),name=key.slice(0,i),k=key.slice(i+1);
  if(i<1||!one(name)||!Object.hasOwn(names,k))continue;
  const v=normalized(k,value);
  if(v===undefined)continue;
  if(!updates.has(name))updates.set(name,{});
  updates.get(name)[k]=v;
 }
 for(const [name,m] of updates){
  const u=field.people.get(name);
  if(m.区域||m.队伍||m.对手||m.出口||m.联络||m.默契)
   fieldRow(field,['人',name,m.区域??u?.zone??'-',m.队伍??u?.team??'-',m.默契??u?.trust??'-',m.对手??u?.target??'-',m.联络??u?.signal??'-',m.出口??u?.exit??'-'].join('|'));
  if(isPlayer(name,host.player)||name===pin)continue;
  const prior=roster.get(name);
  if(!prior&&[...roster.keys()].some(n=>n.toLowerCase()===name.toLowerCase()))continue;
  if(!prior&&(!m.目的||!(m.条件||m.反应||m.失能)||roster.size>=6))continue;
  const set=new Set(m.条件?.split(',')??prior?.flags??[]);
  for(const [k,f] of [['反应','可反应'],['移动','可移动'],['失能','已失能']]){
   if(m[k]==='否')set.delete(f);
   if(m[k]==='是')set.add(f);
  }
  const x=validate({...prior,actor:name,flags:[...set],goal:m.目的??prior?.goal,range:m.间距??prior?.range,energy:m.余力??prior?.energy});
  if(x)roster.set(name,x);
 }
 return [...roster.values()];
}
