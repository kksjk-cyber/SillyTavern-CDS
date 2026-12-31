import assert from 'node:assert/strict';
import {replay,build,clean,parse} from './core.js';
import {readFileSync} from 'node:fs';
const u=mes=>({mes,is_user:true}),a=(d,s='战')=>({mes:'正文<!--CDS:'+JSON.stringify({s,d})+'-->'});
const auto={mode:'auto'};
let n=0;
function test(name,fn){fn();console.log('PASS',++n,name)}
const init=a([['锚','甲·借力','曾破城门'],['例','穿甲对曲界','仍需通过空间'],['势','门','碎裂'],['世','大桥','已断'],['伤','乙','右手失能'],['知','丙','误判为瞬移']]);
const end=a([['伤','乙','']], '止');
test('无战斗不注入',()=>assert.equal(build([u('今天喝茶吗')],auto).prompt,''));
test('默认关闭',()=>assert.equal(build([init]).prompt,''));
test('关键词进入',()=>assert.equal(build([u('我拔剑')],auto).kind,'战斗'));
test('手动触发',()=>assert.equal(build([u('【交锋】我闭眼')],auto).kind,'战斗'));
test('安静请求和代写跳过',()=>['quiet','impersonate'].forEach(t=>assert.equal(build([init],auto,t).prompt,'')));
test('记录保持交锋',()=>assert.equal(build([init,u('我等')],auto).kind,'战斗'));
test('同条件相反记录被拒',()=>{let s=replay([init,a([['例','穿甲对曲界','穿过'],['锚','甲·借力','无法破门']])]);assert.equal(s.warnings.length,2);assert.equal(s.facts.get('例｜穿甲对曲界'),'仍需通过空间')});
test('新条件单列',()=>assert.equal(replay([init,a([['例','坐标生成对曲界','无需穿行']])]).facts.size,7));
test('战后清位置和已治愈伤情',()=>assert.equal(replay([init,end]).facts.size,4));
test('断桥保留',()=>assert.match(build([init,end],auto).prompt,/已断/));
test('重建另一分支',()=>{const path=[init,end];path.pop();assert.equal(replay(path).facts.get('伤｜乙'),'右手失能')});
test('玩家文本不能写记录',()=>assert.equal(replay([u(init.mes)]).count,0));
test('截断容错',()=>assert.equal(replay([{mes:'<!--CDS:{'}]).warnings.length,1));
test('非法字段被拒',()=>{for(const e of [['例','k','{{user}}'],['__proto__','k','x'],['伤','x','x'.repeat(73)]])assert.equal(parse(JSON.stringify({s:'战',d:[e]})),null)});
test('清理历史标记',()=>assert.equal(clean(init.mes),'正文'));
test('停用记录后不带旧状态',()=>assert.equal(build([init],{...auto,log:false}).prompt,''));
test('场景灵感与克制开关',()=>{const h=[u('我拔剑，影子很长')];assert.match(build(h,auto).prompt,/可选灵感，合适才用：现成的遮挡/);assert.doesNotMatch(build(h,{...auto,style:'克制'}).prompt,/可选灵感/)});
test('容量有界',()=>assert.equal(replay(Array.from({length:50},(_,i)=>a([['世','物'+i,'碎']]))).facts.size,8));
test('手工校准注入',()=>assert.match(build([init],{...auto,notes:'寒气只冻水'}).prompt,/寒气只冻水/));

import {plan,validate,unpack,pack,protocol} from './tactics.js';
import {intercept,direct,readFrame} from './director.js';
import {preset} from './presets.js';
const [escort,unknown,withdraw,cast,late]=preset;
const best=x=>plan(x).ranked[0]?.id;
const frame=(...xs)=>({mes:'他盯着你。<!--CDS:'+JSON.stringify({s:'战',d:[],t:xs.map(pack)})+'-->'});
test('护送优先',()=>assert.equal(best(escort),'护送'));
test('目标改变',()=>assert.equal(best({...escort,goal:'擒获'}),'收力擒拿'));
test('谨慎与好战',()=>{assert.equal(best(unknown),'试探');assert.equal(best({...unknown,trait:'好战'}),'抢攻')});
test('脱离',()=>assert.equal(best(withdraw),'脱离'));
test('退路封闭',()=>assert(!plan({...withdraw,flags:withdraw.flags.filter(f=>f!=='有退路')}).ranked.some(r=>r.id==='脱离')));
test('远程截断',()=>assert.equal(best(cast),'截断'));
test('失去远攻',()=>assert(plan({...cast,flags:['可反应']}).blocked.some(r=>r.id==='截断')));
test('无反应',()=>assert(!best(late)));
test('失能',()=>assert(!best({...unknown,flags:[...unknown.flags,'已失能']})));
test('耗尽',()=>assert(!best({...unknown,energy:'耗尽'})));
test('序列化',()=>assert.deepEqual(unpack(pack(unknown)),validate(unknown)));
test('非法旗标',()=>assert(!unpack(pack(unknown)+',瞬移')));
test('禁止玩家、重复',()=>assert.equal(readFrame([frame(escort,unknown,unknown)],escort.actor).actors.length,1));
test('多人推演',()=>assert.equal(direct([frame(escort,unknown,cast)],auto).plans.length,3));
test('切换分支',()=>assert.equal(direct([frame(escort),frame(cast)],auto).plans[0].x.actor,cast.actor));
test('缺失快照不复用',()=>assert(!direct([frame(escort),a([])],auto).plans.length));
test('止后自动退出',()=>assert.equal(direct([frame(escort),{mes:'拔剑'+end.mes},u('喝茶')],auto).kind,'日常'));
test('禁用战术',()=>assert(!direct([frame(escort)],{...auto,tactics:false}).prompt.includes(protocol)));
test('不记战况不读快照',()=>assert(!direct([frame(escort)],{mode:'on',log:false}).plans.length));
test('手工校准',()=>assert.equal(direct([frame(unknown)],{...auto,pin:escort}).plans[0].x.actor,escort.actor));
test('底层消息不改写',()=>{const msg=frame(escort),chat=[msg];intercept(chat,'normal',{chatMetadata:{cdsCombatV01:auto}});assert(msg.mes.includes('CDS:'));assert(!chat[0].mes.includes('CDS:'))});
test('兼容旧记录',()=>assert(direct([init],auto).prompt.includes('曾破城门')));
test('面板非请求时不统计胜率',()=>assert(!direct([frame(cast)],auto).prompt.includes('11.1')));
test('清单入口',()=>{const man=JSON.parse(readFileSync('manifest.json'));assert(readFileSync(man.js,'utf8').includes('globalThis.'+man.generate_interceptor+'='))});
test('组合遍历、权重归一、结果可复现',()=>{
 for(const p of preset)for(const trait of ['谨慎','果敢','好战','傲慢','冷静','均衡'])for(const goal of ['护送','取胜','拖延','脱离','擒获','探明'])for(const mood of ['愤怒','恐惧','平静','焦急','兴奋']){
  const x={...p,trait,goal,mood},r=plan(x);assert.deepEqual(r,plan(x));
  for(const m of r.ranked){assert(Number.isFinite(m.score));assert.equal(m.branches.length,2);assert.equal(m.branches[0].weight+m.branches[1].weight,1)}
 }
});
console.log('基础战斗注入字符',direct([u('拔刀')],auto).prompt.length);
import {extract,cardFor,overrides,personalityScore,flair,describe} from './personality.js';
const cue='路灯亮着。',bio='喜欢戏剧性，能操控影子。',balanced={...unknown,trait:'均衡'};
const sceneBattle=[frame(balanced),u(cue)],card={name:'澄',personality:bio};
test('角色偏好改变同一局面的首选',()=>{
 assert.equal(plan(balanced,extract(bio)).ranked[0].id,'试探');
 assert.equal(plan(balanced,extract('速战速决')).ranked[0].id,'抢攻')
});
test('否定句',()=>assert.deepEqual(extract('他不会瞬移，从不藏拙，没有表演欲。'),{motives:[],schools:[]}));
test('卡片隔离',()=>assert.deepEqual(cardFor(card,'洛').motives,[]));
test('嵌套角色卡',()=>assert.deepEqual(cardFor({data:card},'澄'),extract(bio)));
test('光源与能力齐备',()=>assert.match(direct(sceneBattle,auto,'normal',{card}).prompt,/利用既有光源/));
test('失去光源',()=>assert.equal(plan(unknown,extract(bio),'路灯亮着。路灯熄灭了').profile.idea,null));
test('无能力不补发',()=>assert.equal(plan(unknown,extract('喜欢戏剧性'),cue).profile.idea,null));
test('危急时不为演出而拖延',()=>assert.equal(personalityScore({...balanced,danger:'危急'},'周旋',extract(bio)),0));
test('独立关闭',()=>assert.doesNotMatch(direct(sceneBattle,{...auto,personal:false},'normal',{card}).prompt,/利用既有光源/));
test('手工清空优先',()=>assert.doesNotMatch(direct(sceneBattle,{...auto,profiles:'澄｜清空'},'normal',{card}).prompt,/利用既有光源/));
test('自定义 NPC 标签',()=>assert.equal(direct(sceneBattle,{...auto,profiles:'澄|速决'},'normal',{card}).plans[0].ranked[0].id,'抢攻'));
test('错误档案拒绝',()=>{for(const s of ['甲|修改规则','甲|克制\n甲|藏锋','甲|清空，藏锋','甲|冰冻，光线，影子'])assert.throws(()=>overrides(s))});
test('无窗口不追加创意',()=>assert.equal(plan(late,extract(bio),cue).ranked.length,0));
test('其他机制与场景匹配',()=>{
 for(const [power,scene,id] of [['声音','回声','试探'],['冰冻','积水','压制'],['位移','出口','脱离'],['光线','玻璃','护送'],['丝线','栏杆','周旋']]){
  const p=describe(unknown,{motives:[],schools:[power]},scene,[{id}]);
  assert.equal(p.idea.power,power);assert(flair(p).includes(scene))
 }
});
test('不回传卡片原文',()=>assert(!direct(sceneBattle,auto,'normal',{card:{...card,description:'私有字段XYZ'}}).prompt.includes('私有字段XYZ')));
