import {inert,readBindings} from './bridge.js';
import {scales,consult} from './calibration.js';
import {createAdvisor,connections,route,prepare,proposalText} from './advisor.js';
import {cardFor,overrides,motiveList,schoolList} from './personality.js';
import {direct,intercept} from './director.js';
import {replay} from './core.js';
import {validate} from './tactics.js';
import {laboratory,showPlan} from './ui.js';
const ctx=()=>globalThis.SillyTavern.getContext();
const key='cdsCombatV01'; // backwards compatible chat storage
const inject=p=>ctx().setExtensionPrompt(key,inert(p),1,1,false);
let bound=null;
function permitted(c){return !!bound&&bound.meta===c.chatMetadata&&bound.id===c.chatId&&bound.text===options().bindings&&bound.auto===options().autoVars}
function forPreview(c){return {player:c.name1,card:c.characters?.[c.characterId],ctx:c,allowBindings:permitted(c)}}

const options=()=>ctx().chatMetadata?.[key]??{};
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
  if(['quiet','impersonate'].includes(type)){inject('');return}
  const n=++seq,opt=options();
  inject('');
  const out=intercept(chat,type,c,permitted(c));
  if(out.kind==='停用')return;
  if(route(out,chat,type,opt)){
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
  inject(out.prompt);
  last={out,meta:c.chatMetadata,chatId:c.chatId};
 }catch(e){console.warn('[CDS] 本轮跳过',e)}
};
function mount(){
 if(document.getElementById('cds-v06'))return;
 const root=document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings');
 if(!root)return;
 const el=document.createElement('div');el.id='cds-v06';el.className='inline-drawer';
 el.innerHTML=`<div class="inline-drawer-toggle inline-drawer-header"><b>CDS · 因果战斗 0.6</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
 <div class="inline-drawer-content"><div class="cds-ui">
 <small>当前聊天 · 默认由正文模型推演 · 副模型需单独启动</small>
 <div class="fields cds-gap">
 <label>运行方式<select data-id="mode"><option value="off">关闭</option><option value="auto">自动识别</option><option value="on">常驻规则</option></select></label>
 <label>文风<select data-id="style"><option>自然</option><option>克制</option><option>华丽</option><option>战术写实</option></select></label></div>
 <div class="row"><label class="tick"><input type="checkbox" data-id="tactics">战术推演</label><label class="tick"><input type="checkbox" data-id="log">记录战况</label></div>
 <details><summary>战力校准 · 交互先例 · 世界影响</summary>
 <label class="tick"><input type="checkbox" data-id="evidence">让正文记录有引文的新事实</label>
 <small>分开设置位阶、攻击、承受、反应、移动、范围。每行按由低到高排序，留空只识别卡里明示的层级。切换世界请新开聊天。</small>
 <textarea data-id="scales" rows="3" maxlength="800" placeholder="攻击=木门&lt;石墙&lt;城门&#10;范围=单体&lt;房间&lt;街区"></textarea>
 <div class="row"><button data-id="review">重读当前分支</button></div>
 <pre data-id="evidenceView"></pre>
 <small>按保存的尺度与当前分支查证。示例「力｜洛｜常态｜攻击｜徒手｜石墙」或「术｜追踪箭｜拒飞幕｜幕外射入｜传递」。</small>
 <input data-id="query" maxlength="280" placeholder="术｜追踪箭｜拒飞幕｜幕外射入｜传递">
 <button data-id="lookup">查证当前条件</button><pre data-id="verdict"></pre></details>
 <details><summary>酒馆助手 / 提示词模板 · 只读变量</summary>
 <label class="tick"><input type="checkbox" data-id="detect">遇严格 JSON 或状态更新标签时自动停用尾注</label>
 <label class="tick"><input type="checkbox" data-id="autoVars">自动识别当前分支的角色战斗字段（需启用映射）</label>
 <small>自动识别从 MVU、消息、聊天变量提取同名或近期出现角色的位阶、位置、队伍和行动条件等。预览核实后再启用，之后会随剧情重新识别，手填映射优先。</small>
 <label class="tick"><input type="checkbox" data-id="cardOnly">遵循卡片格式，不读写 CDS 尾注</label>
 <small>严格 JSON、MVU 或自带状态栏的卡建议启用。无尾注模式靠卡片变量和手工设定，不保存 CDS 战况。映射每行「标签｜来源｜路径」。来源为聊天、消息、助手、模板（初始值）或 MVU（已进入 stat_data）。未勾选自动识别时只读取列出的标量。</small>
 <textarea data-id="bindings" rows="4" maxlength="1200" placeholder="澄.形态｜消息｜stat_data.澄.形态&#10;地点｜聊天｜scene.place"></textarea>
 <small>点预览只在本页显示草稿结果。保存后另点启用，才把这些值提供给正文模型。切换聊天、刷新或重新保存会停用。不要映射隐私或密钥。</small>
 <div class="row"><button data-id="inspectVars">预览映射</button><button data-id="bind">启用已保存映射</button><button data-id="unbind">停用映射</button></div>
 <small data-id="varStatus"></small><pre data-id="varView"></pre></details>
 <label>战术模式<select data-id="engine"><option value="open">正文开放推演 · 0 额外请求</option><option value="advisor">副模型提案 + 正文裁决</option><option value="local">经典本地排序 · v0.3</option></select></label>
 <small>【交锋】载入规则， 【战场】要求核对空间， 【推演】请求提案， 【停战】结束本场。场地可自动记录，或在固定设定中填「场|路|大厅|庭院|东|1|行视声射」。经典排序仅在经典模式下自动注入。</small>
 <details><summary>副模型 · 数据范围与次数</summary>
 <small>先在酒馆连接管理器建配置。最多发送最近四条消息片段、NPC 状态、部分战况和下面的补充设定。人物卡片段需另勾。材料可能包含隐私，请先检查预览和配置指向。</small>
 <label>连接配置<select data-id="profile"></select></label>
 <div class="row"><button data-id="refreshProfiles">刷新连接</button></div>
 <div class="fields">
 <label>调用条件<select data-id="schedule"><option value="marked">仅【推演】</option><option value="battle">识别到战斗时</option></select></label>
 <label>本次最多请求<select data-id="budget"><option>1</option><option>5</option><option>10</option><option>20</option></select></label></div>
 <label>首轮无快照时指定 NPC（可空）<input data-id="first" maxlength="24" placeholder="必须是 NPC 的准确名称"></label>
 <label class="tick"><input type="checkbox" data-id="shareCard">发送同名卡的性格与描述片段</label>
 <label class="tick"><input type="checkbox" data-id="shareReport">另发战力、先例和持续影响摘要（至多九项）</label>
 <label>供副模型参考的公开规则或能力（可空）<textarea rows="3" maxlength="700" data-id="lore"></textarea></label>
 <small>保存后再启动。切聊天、刷新、重新保存或停止都会取消本次授权。未启动、超时或失败时仍由正文正常推演。次数按本插件发起的请求统计。</small>
 <div class="row"><button data-id="packet">预览材料</button><button class="primary" data-id="arm">启动已保存配置</button><button data-id="halt">停止</button></div>
 <small data-id="meter"></small><pre data-id="packetView"></pre>
 </details>
 <label class="tick"><input type="checkbox" data-id="personal">角色偏好与能力运用</label>
 <details><summary>角色档案 · 自动识别与修订</summary>
 <small>同名卡读取描述与性格。每行一位 NPC，手填整行替换自动结果，写「名字｜清空」可禁用该角色的标签。每位最多四种偏好、两类能力。能力标签只作提示，需原卡已具备。</small>
 <small data-id="dictionary"></small>
 <textarea data-id="profiles" maxlength="1200" rows="4" placeholder="澄｜演出、藏锋、影子"></textarea>
 <button data-id="scan">查看当前卡识别结果</button><small data-id="detected"></small>
 </details>
 <details><summary>固定设定与纠错</summary><textarea data-id="notes" rows="3" maxlength="800" placeholder="例如：洛只能在能看清落点时瞬移。"></textarea></details>
 <details><summary>战术试验台 · 手动校准</summary>
 <small>下方默认是样例。可载入上轮一名 NPC。勾选固定后保存才会参与推演，直至取消。勿填玩家。</small>
 <div class="row"><button data-id="read">载入首名 NPC</button></div>
 <div data-id="lab"></div>
 <label class="tick"><input type="checkbox" data-id="pin">固定该 NPC 的全部条件（跨轮生效）</label></details>
 <div class="row"><button class="primary" data-id="save">保存到聊天</button><button data-id="check">预览下一轮</button><button data-id="last">上次推演</button></div>
 <small data-id="status" role="status"></small>
 <div data-id="board"></div>
 <details><summary>战况记录与警告</summary><pre data-id="facts"></pre><button data-id="refresh">刷新记录</button></details>
 </div></div>`;
 root.append(el);
 for(const b of el.querySelectorAll('button'))b.type='button';
 const q=id=>el.querySelector('[data-id="'+id+'"]');
 const lab=laboratory(q('lab'));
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
 const readConfig=()=>({engine:q('engine').value,profile:q('profile').value,schedule:q('schedule').value,budget:Number(q('budget').value),first:q('first').value.trim(),shareCard:q('shareCard').checked,shareReport:q('shareReport').checked,lore:q('lore').value});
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
   if(out.plans.length){
    const d=document.createElement('details'),s=document.createElement('summary');
    s.textContent='对照本地排序（未注入）';d.append(s,...out.plans.map(showPlan));details.push(d)
   }
  }else details.push(...out.plans.map(showPlan));
  q('board').replaceChildren(...details);facts();
 }
 function load(){
  resetSession();
  const o=options();
  unbind();q('bindings').value=o.bindings??'';q('scales').value=o.scales??'';
  q('autoVars').checked=!!o.autoVars;q('detect').checked=o.detect??true;
  q('evidence').checked=o.evidence??true;q('cardOnly').checked=!!o.cardOnly;q('shareReport').checked=!!o.shareReport;
  q('engine').value=o.engine??(o.mode?'local':'open');
  q('schedule').value=o.schedule??'marked';q('budget').value=String(o.budget??5);
  q('first').value=o.first??'';q('lore').value=o.lore??'';q('shareCard').checked=!!o.shareCard;
  q('packetView').textContent='';listProfiles(o.profile);
  q('mode').value=o.mode??'off';q('log').checked=o.log??true;
  q('tactics').checked=o.tactics??true;q('style').value=o.style??'自然';q('notes').value=o.notes??'';
  q('personal').checked=o.personal??true;q('profiles').value=o.profiles??'';q('detected').textContent='';
  const pinned=validate(o.pin);
  q('pin').checked=!!pinned;
  if(pinned)lab.load(pinned);else q('lab').querySelectorAll('button')[1].click();
  say(pinned?'已固定 '+pinned.actor+' 的战况':'');q('board').replaceChildren();q('facts').textContent='';
 }
 q('refresh').onclick=facts;
 q('read').onclick=()=>{
  const c=ctx();
  const out=direct(c.chat||[],{...options(),mode:'on'},'normal',forPreview(c));
  const frame={actors:out.plans.map(p=>p.x),status:out.status};
  if(frame.actors[0])lab.load(frame.actors[0]);say(frame.status);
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
 q('save').onclick=async()=>{
  const c=ctx();
  if(!c.chatMetadata||!c.chat?.length)return say('先打开有消息的聊天');
  const pin=q('pin').checked?lab.read():null;
  if(q('pin').checked&&(!pin||pin.actor.toLowerCase()===String(c.name1||'').trim().toLowerCase()||['玩家','我','你','主角','player','user','you'].includes(pin.actor.toLowerCase())))return say('请输入有效的 NPC 名称，不可填写玩家');
  const meta=c.chatMetadata,old=meta[key];
  const profiles=q('profiles').value;
  if(q('personal').checked)try{overrides(profiles)}catch(e){return say(e.message)}
  try{scales(q('scales').value);readBindings(q('bindings').value)}catch(e){return say(e.message)}
  const data={...readConfig(),detect:q('detect').checked,autoVars:q('autoVars').checked,scales:q('scales').value,bindings:q('bindings').value,evidence:q('evidence').checked,cardOnly:q('cardOnly').checked,profiles,personal:q('personal').checked,mode:q('mode').value,style:q('style').value,notes:q('notes').value,log:q('log').checked,tactics:q('tactics').checked,pin};
  meta[key]=data;unbind();resetSession();q('packetView').textContent='';q('save').disabled=true;
  try{await c.saveMetadata();if(ctx().chatMetadata===meta){say('已保存 · '+(pin?'固定 '+pin.actor:'未固定角色'));facts();q('board').replaceChildren()}}
  catch{if(meta[key]===data)meta[key]=old;if(ctx().chatMetadata===meta)say('保存失败，请重试')}
  finally{q('save').disabled=false}
 };
 load();const c=ctx();c.eventSource.on(c.eventTypes.CHAT_CHANGED,load);
 if(c.eventTypes.GENERATION_STOPPED)c.eventSource.on(c.eventTypes.GENERATION_STOPPED,()=>{if(assistant.stats().budget)resetSession()});
}
jQuery(mount);
