import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {direct} from './director.js';
import {settings} from './settings.js';
class Node{
 children=[];textContent='';value='';
 setAttribute(k,v){this[k]=v}
 append(...xs){this.children.push(...xs)}
 replaceChildren(){this.children=[]}
}
const html=readFileSync('CDS-0.8.0.html','utf8');
const fields=Object.fromEntries([...html.matchAll(/<(?:textarea|small|div|p|pre) id="(\w+)"/g)].map(m=>[m[1],new Node()]));
const inputs=Object.fromEntries([...html.matchAll(/<select data-id="(\w+)"><option(?: value="(\w+)")?>([^<]+)/g)].map(m=>[m[1],Object.assign(new Node(),{value:m[2]??m[3]})]));
const buttons=[...html.matchAll(/<button>/g)].map(()=>new Node());
const document={createElement:()=>new Node(),getElementById:id=>fields[id],querySelectorAll:()=>buttons,querySelector:s=>inputs[s.split('"')[1]]};
assert.equal(buttons.length,5);assert.equal(Object.keys(inputs).length,4);
runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{document});
for(const [i,b] of buttons.entries()){
 b.onclick();
 const actual=direct([{is_user:true,mes:fields.input.value}],{...settings(),mode:'auto'});
 assert.equal(fields.prompt.textContent,actual.prompt||'没有注入内容');
 assert.equal(fields.opening.children.length,i===3?0:1);
}
console.log('PASS 离线预览五种场景与实际提示逐字一致');
inputs.mode.value='off';inputs.mode.onchange();
assert.equal(fields.opening.children.length,0);assert.match(fields.result.textContent,/停用/);
inputs.mode.value='auto';inputs.banner.value='slim';inputs.banner.onchange();
assert.match(fields.opening.children[0].className,/cds-slim/);
fields.input.value='请喝茶';fields.input.oninput();assert.match(fields.result.textContent,/日常/);
fields.input.value='【跨界】拔剑';fields.input.oninput();assert.match(fields.summary.textContent,/跨界标记/);
console.log('PASS 离线切换、简洁卡、自定义输入和即时重算');
