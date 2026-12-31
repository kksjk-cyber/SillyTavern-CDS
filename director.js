import {terrain,fieldSummary,restrict,fieldRule} from './field.js';
import {coordinate} from './squad.js';
import {formatPolicy,discover,isPlayer,overlay,battleState} from './adapt.js';
import {plain,readBridge,inert} from './bridge.js';
import {calibrate,reportPrompt} from './calibration.js';
import {openRule} from './advisor.js';
import {overrides,cardFor} from './personality.js';
import {clean,build,parse,recordText} from './core.js';
import {validate,unpack,plan,protocol,advice} from './tactics.js';

export function readFrame(chat,player=''){
 const msg=chat.findLast(m=>!m.is_user&&!m.is_system&&!m.extra?.tool_invocations&&typeof m.mes==='string');
 if(chat.slice(chat.lastIndexOf(msg)+1).some(m=>m.is_user&&!m.is_system&&String(m.mes).includes('【停战】')))return {actors:[],status:'已停战'};
 const tags=[...recordText(msg).matchAll(/<!--CDS:([\s\S]{1,4096}?)-->/g)];
 if(!tags.length)return {actors:[],status:'尚无本轮快照'};
 try{
  const {s,t}=parse(tags.at(-1)[1]);
  if(s==='止')return {actors:[],status:'已停战'};
  if(s!=='战'||!Array.isArray(t)||t.length>6)throw Error();
  const actors=[],seen=new Set([player.trim().toLowerCase(),'玩家','player','user','你','我']);
  for(const line of t){
   const x=unpack(line);
   if(!x||isPlayer(x.actor,player)||seen.has(x.actor.toLowerCase()))continue;
   seen.add(x.actor.toLowerCase());actors.push(x);
  }
  return {actors,status:actors.length+' 名 NPC 可用'+(actors.length<t.length?'，已过滤无效或重复对象':'')};
 }catch{return {actors:[],status:'缺少或无法读取战术快照'}}
}
export function cardHint(card){
 const p=String(card?.data?.personality||card?.personality||'').slice(0,800);
 const words={谨慎:/谨慎|小心翼翼|cautious/i,果敢:/果敢|果断|decisive/i,好战:/好战|嗜战|battle.hungry/i,傲慢:/傲慢|自负|arrogant/i,冷静:/冷静|沉着|composed/i};
 const hits=Object.keys(words).filter(k=>words[k].test(p));
 return hits.length===1?hits[0]:'均衡';
}
function baseDirect(chat,opt={},type='normal',host={}){
 const out=build(chat,opt,type);
 if(out.kind!=='战斗'||opt.tactics===false)return {...out,plans:[],status:'本轮不推演'};
 const frame=opt.log===false?{actors:[],status:'记录关闭'}:readFrame(chat,host.player);
 let actors=frame.actors;
 const pinned=validate(opt.pin);
 let status=frame.status;
 if(pinned&&!isPlayer(pinned.actor,host.player)){
  actors=[pinned,...actors.filter(x=>x.actor.toLowerCase()!==pinned.actor.toLowerCase())].slice(0,6);
  status+=' · 固定 '+pinned.actor;
 }
 const field=terrain(chat,opt,host.card);
 const original=new Map(actors.map(x=>[x.actor,x]));
 actors=overlay(actors,field,host.bridge,host,pinned?.actor);
 const checks=actors.map(x=>restrict(field,x));
 actors=checks.map(r=>r.x);
 let profiles=new Map();
 if(opt.personal!==false)try{profiles=overrides(opt.profiles)}catch{status+=' · 档案无效，已跳过'}
 const scene=chat.filter(m=>!m.is_system).slice(-2).map(m=>plain(clean(String(m.mes||'')))).join('\n');
 const open=opt.engine==='open'||opt.engine==='advisor';
 const plans=actors.map(x=>{
  const p=opt.personal===false?null:profiles.get(x.actor)??cardFor(host.card,x.actor);
  return plan(x,p,scene);
 });
 const squad=coordinate(field,plans),rows=fieldSummary(field);
 const reasons=checks.filter(r=>r.reasons.length).map(r=>r.x.actor+'：'+r.reasons.join('，'));
 const details=[...rows,...reasons,...squad.groups,...squad.notes,...field.warnings];
 const complex=rows.length||actors.length>=2||/队友|两人|配合|围攻|掩护|站位|楼上|高处|隔墙|走廊|通道|掩体|封路|坍塌|【战场】/.test(scene);
 const lines=[
  rows.length?'本场位置资料（非角色共有情报，最新变化优先）：'+[...rows].sort((a,b)=>Number(b.includes('@'))-Number(a.includes('@'))).join('；').slice(0,620):'',
  ...reasons,
  ...squad.groups.map(s=>'可选配合：'+s),
  ...squad.notes,
  complex?'同队不共享情报。视听、行动和攻击分别判断，留出沟通和到位时间；预案不能传新消息。配合不叠加位阶或创造反应窗口。若角色认知或时机不符，各自按目标行动。未知路线先核实，特殊能力依原有条件单独判断。':'',
  complex&&opt.log!==false?fieldRule:''
 ];
 // Do not export auto-discovered actors or changed variable-derived states to the advisor.
 const publicPlans=host.bridge.values.size?plans.filter(p=>original.has(p.x.actor)&&JSON.stringify(original.get(p.x.actor))===JSON.stringify(p.x)):plans;
 Object.assign(out,{squad,details,publicPlans});
 if(host.bridge.values.size)status+=' · 当前 '+plans.length+' 名 NPC';
 if(details.length)status+=' · '+field.people.size+' 个位置 · '+squad.groups.length+' 组配合';
 if(lines.some(Boolean))out.prompt+='\n'+lines.filter(Boolean).join('\n');
 if(open){
  const roster=plans.map(p=>({npc:p.x.actor,目标:p.x.goal,性格:p.x.trait,情绪:p.x.mood,间距:p.x.range,余力:p.x.energy,判断:p.x.edge,情报:p.x.intel,压力:p.x.danger,条件:p.x.flags,限制:p.stop||undefined,偏好:p.profile?.motives,能力线索:p.profile?.schools}));
  const supplement=roster.length?'\n上轮已知状态，仅限同名 NPC，最新情节优先。不得编造缺少的反应窗口。'+JSON.stringify(roster):'';
  const prompt=[out.prompt,openRule,supplement,opt.log===false?'':protocol].filter(Boolean).join('\n');
  return {...out,prompt,plans,status:status+' · 正文开放推演',open:true};
 }
 const hint=cardHint(host.card);
 const lead=plans.length?plans.map(p=>{
  const job=squad.orders.get(p.x.actor);
  if(!job)return advice(p);
  return advice({...p,ranked:[...p.ranked].sort((a,b)=>Number(b.id===job)-Number(a.id===job))});
 }).join('\n'):'本轮缺少可信站位。请依角色卡考虑两种可行意图及对手回应后再选，先确认能否行动，不自动给予主动权。'+(hint==='均衡'?'':'卡片性格线索：'+hint+'，有冲突时弃用。');
 const creative=opt.personal===false?'':'仅在有充分事实时尝试能力新用法：从能力原有对象、作用和限制中只改变使用时机、角度或组合。去掉现场条件仍然成立的巧合应舍弃。原设代价与反制机会必须保留。';
 const prompt=out.prompt+creative+'\n【战术参考】仅用于仍在交锋的对应NPC。基于上次可见局势，当前正文、玩家新动作、世界规则和角色卡优先。若条件变化请放弃过期方案。情报不互通，不代替玩家反应，不播报方案或分数，不强制接战。\n'+lead+(opt.log===false?'':'\n'+protocol);
 return {...out,prompt,plans,status};
}
export function direct(chat,opt={},type='normal',host={}){
 if(!['on','auto'].includes(opt.mode)||['quiet','impersonate'].includes(type))return {...build(chat,opt,type),plans:[],status:'本轮不推演'};
 const policy=formatPolicy(chat,opt,host.card);
 const normalized=policy?{...opt,cardOnly:true,log:false}:{...opt};
 const d=host.card?.data??host.card;
 const card=d?{...d,description:plain(d.description),personality:plain(d.personality),name:d.name||host.card?.name}:undefined;
 const bindings=host.allowBindings?opt.bindings:'';
 const bridge=readBridge(host.ctx,chat,{bindings},host.helper,host.ejs);
 if(host.allowBindings&&opt.autoVars){
  const known=normalized.log===false?[]:readFrame(chat,host.player).actors.map(x=>x.actor);
  if(opt.pin?.actor)known.push(opt.pin.actor);
  try{discover(chat,host,known,bridge,bindings)}catch{bridge.warnings.push('自动识别中断，请预览映射')}
 }
 normalized.battle=battleState(bridge);
 const out=baseDirect(chat,normalized,type,{...host,card,bridge});
 out.policy=policy;
 if(policy)out.status+=' · '+policy+'，无尾注';
 if(bridge.source.length)out.status+=' · '+bridge.source.length+' 项变量';
 const report=calibrate(chat,normalized,host,bridge);
 const more=reportPrompt(report,chat,out.kind==='战斗',normalized.log!==false&&opt.evidence!==false);
 out.prompt=inert([out.prompt,more].filter(Boolean).join('\n'));
 out.report=report;
 return out;
}
export function intercept(chat,type,ctx,allowBindings=false){
 const opt=ctx.chatMetadata?.cdsCombatV01??{};
 const out=direct(chat,opt,type,{player:ctx.name1,card:ctx.characters?.[ctx.characterId],ctx,allowBindings});
 if(out.kind!=='停用'&&!out.policy)for(let i=0;i<chat.length;i++){
  const m=chat[i];
  if(!m.is_user&&!m.is_system&&m.mes?.includes('<!--CDS:'))chat[i]={...m,mes:clean(m.mes)};
 }
 return out;
}
