// A minimal DOM to exercise inserted siblings and the generated standalone preview.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {mountBanners,expectBanner} from './banner.js';
import {direct} from './director.js';
class Element{
 children=[];dataset={};className='';text='';
 classList={contains:k=>this.className.split(' ').includes(k)};
 setAttribute(k,v){this[k]=v}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 set textContent(t){this.text=t}
 get textContent(){return this.text+this.children.map(c=>c.textContent).join('')}
 replaceWith(n){assert.equal(body.previousElementSibling,this);body.before(n)}
 remove(){assert.equal(body.previousElementSibling,this);body.previousElementSibling=null}
 before(n){this.previousElementSibling=n}
}
const body=new Element();body.textContent='未改的正文';
const box={querySelectorAll:sel=>sel==='.cds-duel'?[body.previousElementSibling].filter(Boolean):[{getAttribute:()=>1,querySelector:()=>body}]};
const doc={createElement:()=>new Element(),getElementById:()=>box,querySelector:()=>body};
globalThis.document=doc;
const events=new Map(),emit=async name=>{events.get(name)();await Promise.resolve()};
const c={eventSource:{on:(k,f)=>events.set(k,f)},eventTypes:new Proxy({},{get:(_,k)=>k}),chatMetadata:{},chatId:'a',chat:[{is_user:true,mes:'【对阵｜钟楼｜久世朔｜居合｜白榆｜缚影】'}]};
let opt={mode:'auto',banner:'full',crossWorld:true};
const banners=mountBanners(()=>c,()=>opt);
expectBanner(c,opt,direct(c.chat,opt),'normal');
c.chat.push({mes:'...'});
await emit('STREAM_TOKEN_RECEIVED');
assert.match(body.previousElementSibling.textContent,/久世朔.*白榆/);
assert.equal(body.textContent,'未改的正文');
console.log('PASS 模拟流式首段按预告显示，原正文保留');
c.chat[0].mes='拔刀';
c.chat[1].mes='回复<!--CDS:{"s":"战","d":[],"v":["城门","东","","西",""]}-->';
await emit('CHARACTER_MESSAGE_RENDERED');
const full=body.previousElementSibling;
assert.match(full.textContent,/城门东VS西/);
await emit('GENERATION_ENDED');assert.equal(body.previousElementSibling,full);
console.log('PASS 模拟完成后更新，重复事件不堆叠');
c.chat[1].mes='日常';await emit('MESSAGE_SWIPED');
assert.equal(body.previousElementSibling,null);
c.chat[0].mes='【交锋】';await emit('MESSAGE_UPDATED');
assert.ok(body.previousElementSibling.classList.contains('cds-slim'));
opt={};c.chatId='b';banners.reset();await Promise.resolve();
assert.equal(body.previousElementSibling,null);
console.log('PASS 模拟重抽、编辑和切换聊天');
const preview=readFileSync(process.argv[2]||'CDS-0.8.0-preview.html','utf8');
const slot=new Element(),buttons=[new Element(),new Element(),new Element()];
runInNewContext(preview.match(/<script>([\s\S]+)<\/script>/)[1],{document:{...doc,getElementById:()=>slot,querySelectorAll:()=>buttons}});
assert.match(slot.textContent,/北境钟楼久世朔居合剑术VS白榆缚影术/);
buttons[1].onclick();assert.match(slot.textContent,/交锋/);assert.doesNotMatch(slot.textContent,/久世朔/);
buttons[2].onclick();assert.equal(slot.children.length,0);
buttons[0].onclick();assert.equal(slot.children.length,1);
console.log('PASS 预览独立脚本及三种显示模式');
