import {panel} from './panel.js';
import {settings,storageKey as key,quickKeys,connectionDraft,advancedDraft} from './settings.js';
import {inert,readBindings} from './bridge.js';
import {mountBanners,expectBanner} from './banner.js';
import {scales,consult,sharedOrder,sharedDefault} from './calibration.js';
import {createAdvisor,connections,route,prepare,proposalText} from './advisor.js';
import {cardFor,overrides,motiveList,schoolList} from './personality.js';
import {direct,intercept} from './director.js';
import {replay} from './core.js';
import {validate} from './tactics.js';
import {laboratory,showPlan} from './ui.js';
const ctx=()=>globalThis.SillyTavern.getContext();
const inject=p=>ctx().setExtensionPrompt(key,inert(p),1,1,false);
let bound=null;
function permitted(c){return !!bound&&bound.meta===c.chatMetadata&&bound.id===c.chatId&&bound.text===options().bindings&&bound.auto===options().autoVars}
function forPreview(c){return {player:c.name1,card:c.characters?.[c.characterId],ctx:c,allowBindings:permitted(c)}}

const options=()=>settings(ctx().chatMetadata?.[key]);
let last=null,seq=0,updateMeter=()=>{};
const assistant=createAdvisor();
function resetSession(){seq++;assistant.reset();updateMeter();last=null;inject('')}
function latestContext(c,n){
 const live=ctx();
 return n===seq&&c.chatMetadata===live.chatMetadata&&c.chatId===live.chatId&&c.characterId===live.characterId;
}
globalThis.cdsCombatV06=async function(chat,limit,abort,type){
 try{
  const c=ctx();
  if(['quiet','impersonate'].includes(type)){seq++;inject('');return}
  const n=++seq,opt=options();
  inject('');
  const out=intercept(chat,type,c,permitted(c));
  if(out.kind==='停用')return;
  if(assistant.stats().budget&&route(out,chat,type,opt)){
   try{
    const packet=prepare(chat,out,opt,c);
    const decision=await assistant.run(packet,c,opt);
    if(!latestContext(c,n))return;
    out.status+=' · '+decision.status+(decision.cached?'（复用）':'');
    out.decision=decision;
    out.prompt+=proposalText(decision);
   }catch{out.status+=' · 仅使用正文模型'}
   updateMeter();
  }
  if(!latestContext(c,n))return;
  expectBanner(c,opt,out,type);
  inject(out.prompt);
  last={out,meta:c.chatMetadata,chatId:c.chatId};
 }catch(e){console.warn('[CDS] 本轮跳过',e)}
};
function mount(){
 if(document.getElementById('cds-v06'))return;
 const root=document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings');
 if(!root)return;
 const el=document.createElement('div');el.id='cds-v06';el.className='inline-drawer';
 el.innerHTML=panel;
 root.append(el);
 for(const b of el.querySelectorAll('button'))b.type='button';
 const q=id=>el.querySelector('[data-id="'+id+'"]');
 const banners=mountBanners(ctx,options);
 q('defaults').onclick=()=>{q('sharedScales').value=sharedDefault};
 let lab;
 function getLab(){
  if(!lab){
   lab=laboratory(q('lab'));
   const pin=validate(options().pin);
   if(pin)lab.load(pin);
  }
  return lab;
 }
 q('labDrawer').ontoggle=()=>{if(q('labDrawer').open)getLab()};
 function summary(){
  const o=options(),active=o.mode!=='off';
  const msg=!active?'当前聊天已关闭':o.engine==='advisor'?'副模型需单独启动':o.engine==='local'?'经典排序 · 不额外请求':'自动按场景加载 · 不额外请求';
  q('summary').textContent=msg+(active&&!o.tactics?' · 战术已关':'')+(active&&!o.log?' · 记录已关':'');
  q('advisorBox').hidden=o.engine!=='advisor';
 }
 const say=t=>q('status').textContent=t;
 q('dictionary').textContent='偏好：'+motiveList.join('、')+'。能力：'+schoolList.join('、')+'。';
 q('scan').onclick=()=>{
  const c=ctx(),card=c.characters?.[c.characterId],name=card?.data?.name||card?.name||'';
  const p=cardFor(card,name);
  q('detected').textContent=name+' · '+([...p.motives,...p.schools].join('、')||'没有匹配的标签');
 };
 function listProfiles(id){
  const select=q('profile');
  select.replaceChildren(new Option('请选择连接',''));
  for(const p of connections(ctx()))select.add(new Option(p.name+' · '+p.model,p.id));
  select.value=connections(ctx()).some(p=>p.id===id)?id:'';
 }
 updateMeter=()=>{
  const {spent,budget}=assistant.stats();
  q('meter').textContent=budget?'本次请求 '+spent+' / '+budget+(spent===budget?' · 已达上限，仅复用':''):'副模型未启动';
 };
 const readConfig=()=>connectionDraft(q);
 q('refreshProfiles').onclick=()=>listProfiles(q('profile').value);
 q('packet').onclick=()=>{
  const c=ctx(),opt=options();
  const out=direct(c.chat||[],opt,'normal',forPreview(c));
  const packet=prepare(c.chat||[],out,opt,c);
  q('packetView').textContent='仅预览已保存设置和当前聊天，不发请求。下一轮按实际输入更新。\n'+JSON.stringify(packet,null,2);
 };
 q('halt').onclick=()=>{resetSession();q('board').replaceChildren();say('已停止副模型并清空本次缓存')};
 q('arm').onclick=()=>{
  const o=options(),draft=readConfig();
  if(o.engine!=='advisor'||o.mode==='off'||!o.tactics||Object.keys(draft).some(k=>o[k]!==draft[k])){
   q('meter').textContent='请选择副模型模式和运行方式，开启战术推演并保存设置。';return
  }
  if(!assistant.arm(ctx(),o)){q('meter').textContent='连接不可用，请刷新连接并重新选择';return}
  seq++;updateMeter();
 };
 function vars(raw){
  const c=ctx();
  const info=direct(c.chat||[],{...options(),mode:'on',bindings:raw,autoVars:q('autoVars').checked},'normal',{...forPreview(c),allowBindings:true}).report.bridge;
  q('varView').textContent=['酒馆助手接口 '+(typeof globalThis.TavernHelper?.getVariables==='function'?'可用':'未检测到')+' · 模板接口 '+(globalThis.EjsTemplate?'可用':'未检测到')+' · 不执行 EJS',...info.source,...info.warnings].join('\n');
 }
 function unbind(){
  bound=null;q('query').value='';q('verdict').textContent='';q('varStatus').textContent='未启用映射';q('varView').textContent='';q('evidenceView').textContent='';
 }
 q('inspectVars').onclick=()=>vars(q('bindings').value);
 q('unbind').onclick=()=>{unbind();seq++;inject('');last=null;q('board').replaceChildren()};
 q('bind').onclick=()=>{
  const c=ctx(),text=options().bindings;
  if((!text?.trim()&&!options().autoVars)||text!==q('bindings').value||options().autoVars!==q('autoVars').checked){q('varStatus').textContent='请勾选自动识别或填写映射，再保存设置';return}
  bound={id:c.chatId,meta:c.chatMetadata,text,auto:options().autoVars};
  seq++;inject('');vars(text);q('varStatus').textContent='当前聊天已启用只读映射';
 };
 function reportView(r){
  if(!r)return;
  const citations=[];
  for(const x of r.bounds.values())for(const e of [x.lower,x.upper])if(e)citations.push('#'+e.at+' '+e.quote);
  for(const m of [r.abilities,r.cases,r.effects])for(const x of m.values())citations.push('#'+x.at+' '+x.quote);
  q('evidenceView').textContent=['已读 '+r.kept+' 条 · # 为本次输入序号',...[...r.order].map(([k,v])=>k+' · '+v.join(' ＜ ')),...r.hierarchy,...r.lines,...r.records,...r.ongoing,...r.archived.map(s=>'其他形态 · '+s),...r.conflicts.map(s=>'冲突 · '+s),...r.warnings,...r.bridge.warnings,...(citations.length?['证据摘录',...citations]:[])].join('\n');
 }
 q('lookup').onclick=()=>{
  const c=ctx(),o=options();
  const out=direct(c.chat||[],{...o,mode:'on'},'normal',forPreview(c));
  q('verdict').textContent=consult(out.report,q('query').value);
 };
 q('review').onclick=()=>{
  const c=ctx(),o=options();
  const out=direct(c.chat||[],{...o,mode:'on'},'normal',forPreview(c));
  reportView(out.report);
 };
 function facts(){
  const s=replay(ctx().chat||[]);
  q('facts').textContent=[s.count+' 条战况记录 · '+(s.active?'战斗中':'未交锋'),...s.warnings.slice(-6),...[...s.facts].map(([k,v])=>k+'　'+v)].join('\n');
 }
 function display(out,title){
  say(title+' · '+out.kind+' · '+out.status+' · '+out.prompt.length+' 字符');
  reportView(out.report);
  const details=[];
  if(out.modules?.length){
   const line=document.createElement('small');
   line.textContent='本轮启用　'+out.modules.join(' · ');
   details.push(line);
  }
  if(out.details?.length){
   const box=document.createElement('pre');box.textContent=out.details.join('\n');details.push(box);
  }
  if(out.open){
   const text=[...out.plans.map(p=>p.x.actor+' · '+(p.stop||p.x.goal+' / '+p.x.mood))];
   for(const row of out.decision?.accepted??[]){
    text.push(row.actor);
    for(const [i,o] of row.options.entries())text.push((i?'备选　':'首选　')+o.act,'依据　'+o.basis.join(' / '),'代价　'+o.risk,'假设　'+o.reply+' → '+o.next);
   }
   for(const r of out.decision?.rejected??[])text.push('跳过　'+r);
   const box=document.createElement('pre');box.textContent=text.join('\n');details.push(box);
   if(out.plans.some(p=>p.ranked.length)){
    const d=document.createElement('details'),s=document.createElement('summary');
    s.textContent='对照本地排序（未注入）';d.append(s,...out.plans.filter(p=>p.ranked.length).map(showPlan));details.push(d)
   }
  }else details.push(...out.plans.map(showPlan));
  q('board').replaceChildren(...details);facts();
 }
 function load(){
  resetSession();
  const o=options();
  unbind();q('bindings').value=o.bindings??'';q('scales').value=o.scales??'';
  q('banner').value=o.banner;
  q('crossWorld').value=o.crossMode;q('sharedScales').value=o.sharedScales??sharedDefault;
  banners.reset();
  q('autoVars').checked=!!o.autoVars;q('detect').checked=o.detect??true;
  q('evidence').value=o.evidenceMode;q('cardOnly').checked=!!o.cardOnly;q('shareReport').checked=!!o.shareReport;
  q('engine').value=o.engine;
  q('schedule').value=o.schedule??'marked';q('budget').value=String(o.budget??5);
  q('first').value=o.first??'';q('lore').value=o.lore??'';q('shareCard').checked=!!o.shareCard;
  q('packetView').textContent='';listProfiles(o.profile);
  q('mode').value=o.mode??'off';q('log').checked=o.log??true;
  q('tactics').checked=o.tactics??true;q('style').value=o.style??'自然';q('notes').value=o.notes??'';
  q('personal').checked=o.personal??true;q('profiles').value=o.profiles??'';q('detected').textContent='';
  const pinned=validate(o.pin);
  q('pin').checked=!!pinned;
  lab=null;q('lab').replaceChildren();
  for(const id of ['advanced','labDrawer','advisorBox','diagnostic'])q(id).open=false;
  summary();
  say(pinned?'已固定 '+pinned.actor+' 的战况':'');q('board').replaceChildren();q('facts').textContent='';
 }
 q('refresh').onclick=facts;
 q('read').onclick=()=>{
  const c=ctx();
  const out=direct(c.chat||[],{...options(),mode:'on'},'normal',forPreview(c));
  const frame={actors:out.plans.map(p=>p.x),status:out.status};
  if(frame.actors[0])getLab().load(frame.actors[0]);say(frame.status);
 };
 q('check').onclick=()=>{
  const c=ctx();
  display(direct(c.chat||[],options(),'normal',forPreview(c)),'预览已保存配置');
 };
 q('last').onclick=()=>{
  const c=ctx();
  if(last&&last.meta===c.chatMetadata&&last.chatId===c.chatId)display(last.out,'本聊天上一次请求');
  else {q('board').replaceChildren();say('本聊天尚无推演缓存')}
 };
 // Quick settings persist in isolation. Never commit an unfinished advanced draft.
 let saving=false;
 async function persist(quick){
  if(saving)return;
  const c=ctx(),meta=c.chatMetadata,old=meta?.[key];
  const revert=()=>{if(quickKeys.includes(quick))q(quick).value=settings(old)[quick]};
  if(!meta||!c.chat?.length){revert();return say('先打开有消息的聊天')}
  let data;
  if(quick==='connection'){
   data=settings({...settings(old),...connectionDraft(q)});
  }else if(quick){
   data=settings({...settings(old),[quick]:q(quick).value});
  }else{
   const pin=q('pin').checked?getLab().read():null;
   if(q('pin').checked&&(!pin||pin.actor.toLowerCase()===String(c.name1||'').trim().toLowerCase()||['玩家','我','你','主角','player','user','you'].includes(pin.actor.toLowerCase())))return say('请输入有效的 NPC 名称，不可填写玩家');
   try{
    if(q('personal').checked)overrides(q('profiles').value);
    sharedOrder(q('sharedScales').value);scales(q('scales').value);readBindings(q('bindings').value);
   }catch(e){return say(e.message)}
   data=settings({...old,...advancedDraft(q,pin)});
  }
  const lock=value=>{
   saving=value;
   for(const id of [...quickKeys,'save','saveAdvisor','arm','bind'])q(id).disabled=value;
  };
  const active=()=>ctx().chatMetadata===meta&&ctx().chatId===c.chatId;
  const revoked=!!bound||!!assistant.stats().budget;
  lock(true);
  meta[key]=data;
  unbind();resetSession();
  q('packetView').textContent='';q('board').replaceChildren();
  try{
   await c.saveMetadata();
   if(active()){
    summary();banners.reset();
    if(quick==='engine')q('advisorBox').open=data.engine==='advisor';
    say('已保存'+(revoked?' · 副模型和映射需重新启用':''));
    if(!quick)facts();
   }
  }catch{
   if(meta[key]===data){if(old===undefined)delete meta[key];else meta[key]=old}
   if(active()){revert();summary();banners.reset();say('保存失败，已恢复原设置')}
  }finally{lock(false)}
 }
 for(const id of quickKeys)q(id).onchange=()=>persist(id);
 q('save').onclick=()=>persist();
 q('saveAdvisor').onclick=()=>persist('connection');
 load();const c=ctx();c.eventSource.on(c.eventTypes.CHAT_CHANGED,load);
 if(c.eventTypes.GENERATION_STOPPED)c.eventSource.on(c.eventTypes.GENERATION_STOPPED,()=>{if(assistant.stats().budget)resetSession()});
}
jQuery(mount);
