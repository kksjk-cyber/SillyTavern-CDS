// Minimal DOM for integration tests. Does not measure rendering.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {preset} from './presets.js';
import {pack} from './tactics.js';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.value='';this.classList={toggle(){},remove(){}}}
 setAttribute(k,v){this[k]=v}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 add(opt){if(!this.children.length)this.value=opt.value;this.append(opt)}
 set innerHTML(html){
  for(const [,tag,k] of html.matchAll(/<(\w+)[^>]*?data-id="(\w+)"/g)){
   const e=new Element(tag);e.k=k;this.append(e);
  }
 }
 set textContent(t){this.text=t;this.children=[]}
 get textContent(){return (this.text||'')+this.children.map(c=>c.textContent).join('')}
 all(){return this.children.flatMap(c=>[c,...c.all()])}
 querySelectorAll(k){return this.all().filter(e=>k==='input:checked'?e.tag==='input'&&e.checked:k===e.tag)}
 querySelector(k){return this.all().find(e=>k==='[data-id="'+e.k+'"]')}
 click(){return this.onclick()}
}
const root=new Element('div');
const document={getElementById:()=>null,querySelector:()=>root,createElement:tag=>new Element(tag),createTextNode:t=>{const e=new Element('text');e.text=t;return e}};
class Option extends Element{constructor(t,v){super('option');this.value=v}}
let listener,stored,count=0;
const c={chatId:'a',name1:'玩家A',chat:[{is_user:true,mes:'拔剑'}],chatMetadata:{},eventTypes:{CHAT_CHANGED:'switch'},eventSource:{on:(e,f)=>listener=f},saveMetadata:async()=>{count++},setExtensionPrompt:(...a)=>stored=a};
Object.assign(globalThis,{document,Option,SillyTavern:{getContext:()=>c},jQuery:f=>f()});
await import('./index.js');
const q=k=>root.querySelector('[data-id="'+k+'"]');
const fire=(type='normal')=>globalThis.cdsCombatV06(c.chat.slice(),4096,null,type);
assert.equal(q('mode').value,'off');q('mode').value='auto';q('engine').value='local';await q('save').click();assert.equal(count,1);
fire();assert.match(stored[1],/局势快照/);
c.chat.push({mes:'局势<!--CDS:'+JSON.stringify({s:'战',d:[],t:[pack(preset[1])]})+'-->'},{is_user:true,mes:'继续'});
fire();assert.match(stored[1],/倾向试探/);
q('last').click();assert.match(q('board').textContent,/试探/);
q('read').click();q('lab').querySelectorAll('select')[0].value='好战';q('pin').checked=true;
await q('save').click();q('check').click();assert.match(q('board').textContent,/好战/);
fire();assert.match(stored[1],/倾向抢攻/);
q('profiles').value='澄｜藏锋、影子';await q('save').click();fire();assert.match(stored[1],/考虑旁人/);
q('profiles').value='澄｜未知标签';await q('save').click();assert.match(q('status').textContent,/档案格式/);
fire('quiet');assert.equal(stored[1],'');
c.chatId='new';c.chatMetadata={};listener();assert.equal(q('mode').value,'off');assert.equal(q('profiles').value,'');assert.equal(q('pin').checked,false);
q('last').click();assert(!q('board').textContent);
c.saveMetadata=async()=>{throw Error()};await q('save').click();assert(!c.chatMetadata.cdsCombatV01);
console.log('PASS 模拟 DOM 宿主：加载、保存、注入、读取、预览、固定、静默、切档、保存失败回滚');
c.saveMetadata=async()=>{};
let sends=0;
c.extensionSettings={connectionManager:{profiles:[{id:'secondary',model:'fake',name:'模拟'}]}};
c.ConnectionManagerRequestService={sendRequest:async(id,body)=>{
 sends++;
 assert.equal(id,'secondary');
 assert.match(body,/局势/);
 return {content:JSON.stringify({plans:[{id:'N1',options:[{act:'顺着影子虚晃',needs:['可移动'],basis:['局势'],risk:'失位',reply:'对手退后',next:'观察'}]}]})}
}};
listener();
q('mode').value='auto';q('engine').value='advisor';q('profile').value='secondary';q('schedule').value='marked';
c.chat.at(-1).mes='【推演】继续';
await q('save').click();
q('packet').click();assert.match(q('packetView').textContent,/局势/);
await fire();assert.equal(sends,0);
q('arm').click();await fire();assert.equal(sends,1);
assert.match(stored[1],/顺着影子虚晃/);assert.doesNotMatch(stored[1],/倾向试探/);
await fire('swipe');assert.equal(sends,1);
q('last').click();assert.match(q('board').textContent,/顺着影子虚晃/);
q('halt').click();await fire();assert.equal(sends,1);
console.log('PASS 副模型面板模拟：预览、未启动、启动、提案注入、重抽复用、停止');
c.chatMetadata.variables={place:'苏堤'};
q('engine').value='open';q('cardOnly').checked=true;q('bindings').value='场景｜聊天｜place';q('scales').value='攻击=砖墙<城门';
await q('save').click();q('inspectVars').click();assert.match(q('varView').textContent,/苏堤/);
await fire();assert(!stored[1].includes('苏堤'));q('bind').click();await fire();assert(stored[1].includes('苏堤'));assert(!stored[1].includes('<!--CDS:'));
q('review').click();assert.match(q('evidenceView').textContent,/砖墙/);
q('query').value='力｜洛｜常态｜攻击｜徒手｜砖墙';q('lookup').click();assert.match(q('verdict').textContent,/尚无/);
listener();await fire();assert(!stored[1].includes('苏堤'));
console.log('PASS 只读映射预览、启用、无尾注、切档停用、查证');
const html=readFileSync(process.argv[2]||'CDS-Field-0.5.html','utf8');
const field=new Element('div'),bench=new Element('div'),trial=new Element('div');runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{document:{...document,getElementById:id=>id==="field"?field:id==="bench"?bench:trial},Option});
for(const [i,b] of trial.querySelectorAll('button').entries()){b.click();assert.match(trial.textContent,new RegExp(preset[i].actor+'  /  '))}
console.log('PASS 离线 HTML 独立脚本与五种情境切换（模拟 DOM）');

for(const [i,b] of bench.querySelectorAll('button').entries()){
 b.click();assert(bench.textContent.includes(['提案可供复核','改用备选','回到正文推演'][i]));
}
console.log('PASS 离线试验台：保留首选、切换备选、退回正文');

for(const [i,b] of field.querySelectorAll('button').entries()){
 b.click();assert(field.textContent.includes(['未知区间','解放 · 城门','没有同条件','冲突 ·','没有尚未解除'][i]));
}
console.log('PASS 校准试验台及五个分支');
const autoRow={形态:'星辉',目的:'拖延',条件:['可反应','可远攻','能牵制'],位置:'南门',阵营:'蓝',默契:'熟悉',联络:'喊话',对手:'敌'};
c.chatId='six';c.chatMetadata={};c.chat=[{mes:'洛与澄等在南门。<UpdateVariable>...</UpdateVariable>',variables:[{stat_data:{战斗中:true,角色:{洛:autoRow,澄:{...autoRow,目的:'取胜'}}}}]}, {is_user:true,mes:'继续'}];
listener();assert(q('detect').checked&&!q('autoVars').checked);
q('autoVars').checked=true;q('mode').value='auto';
await q('save').click();q('inspectVars').click();
assert.match(q('varView').textContent,/星辉/);await fire();assert.equal(stored[1],'');
q('bind').click();await fire();
assert.match(stored[1],/星辉/);assert(!stored[1].includes('<!--CDS:'));q('last').click();
assert.match(q('status').textContent,/无尾注/);assert.match(q('board').textContent,/洛@南门/);
q('check').click();assert.match(q('board').textContent,/澄@南门/);assert.equal(sends,1);
q('unbind').click();await fire();assert.equal(stored[1],'');
q('bind').click();await q('save').click();await fire();assert.equal(stored[1],'');
q('bind').click();listener();await fire();assert.equal(stored[1],'');
console.log('PASS 0.6 模拟面板：预览、授权、无尾注、位置、零额外调用、停用、重存与切档')

c.chatMetadata={};c.chatId='quick';c.chat=[{is_user:true,mes:'我拔剑。'}];listener();
assert.equal(q('lab').children.length,0);
assert.equal(q('engine').value,'open');assert.equal(q('banner').value,'full');
assert.equal(q('advisorBox').hidden,true);q('notes').value='还没保存的高级设定';
q('mode').value='auto';await q('mode').onchange();
assert.equal(c.chatMetadata.cdsCombatV01.mode,'auto');
await fire();assert.match(stored[1],/开放战术/);
assert.doesNotMatch(stored[1],/还没保存|局势快照/);
assert.equal(q('lab').children.length,0);
q('check').click();assert.match(q('board').textContent,/本轮启用/);
console.log('PASS 四项快捷保存隔离高级草稿，试验台延迟初始化');
q('engine').value='advisor';await q('engine').onchange();
assert.equal(q('advisorBox').hidden,false);assert(q('advisorBox').open);
q('profile').value='secondary';q('first').value='澄';await q('saveAdvisor').click();
c.chat[0].mes='【推演】我拔剑。';await fire();
assert.equal(sends,1);assert(!c.chatMetadata.cdsCombatV01.notes);
console.log('PASS 选择副模型只显示配置，保存不自动授权');
c.saveMetadata=async()=>{throw Error('offline')};
q('banner').value='off';await q('banner').onchange();
assert.equal(q('banner').value,'full');assert.equal(c.chatMetadata.cdsCombatV01.banner,'full');
assert(!q('mode').disabled);
console.log('PASS 快捷保存失败后回滚面板和聊天设置');
let finish;
c.saveMetadata=()=>new Promise(resolve=>finish=resolve);
q('style').value='华丽';const saving=q('style').onchange();
c.chatMetadata={};c.chatId='other';listener();finish();await saving;
assert.equal(q('mode').value,'off');assert.equal(q('style').value,'自然');assert(!q('status').textContent);
console.log('PASS 保存进行中切换聊天，不污染新聊天');
