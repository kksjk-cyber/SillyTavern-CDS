import assert from 'node:assert/strict';
import {direct,intercept} from './director.js';
import {settings,storageKey} from './settings.js';
import {panel} from './panel.js';
import {branchLog} from './core.js';
import {preset} from './presets.js';
import {pack} from './tactics.js';
const test=(name,fn)=>{fn();console.log('PASS',name)};
const u=mes=>({mes,is_user:true});
const msg=(x={},mes='停在原地。')=>({mes:mes+'<!--CDS:'+JSON.stringify({s:'战',d:[],...x})+'-->'});
const opt={...settings(),mode:'auto'};
const run=(chat,m={},host={})=>direct(chat,{...opt,...m},'normal',host);
const act=(mes,m)=>run([u(mes)],m);
test('顶层只有四个日常设置，副模型面板默认隐藏',()=>{
 assert.deepEqual([...panel.split('<details')[0].matchAll(/<select data-id="(\w+)"/g)].map(a=>a[1]),['mode','style','banner','engine']);
 assert.match(panel,/data-id="advisorBox" hidden/);
});
test('默认关闭，新聊天启用后使用自动策略',()=>{
 const o=settings();assert.equal(o.mode,'off');assert.equal(o.engine,'open');
 assert.equal(o.crossMode,'auto');assert.equal(o.banner,'full');assert.equal(o.evidenceMode,'auto');
 assert.deepEqual(settings(JSON.parse(JSON.stringify(o))),o);
});
test('旧存档的模式、停用选项和扩展字段不丢失',()=>{
 const old=Object.freeze({mode:'auto',engine:'local',evidence:false,log:false,tactics:false,crossWorld:true,banner:'slim',notes:'保留',future:9});
 const o=settings(old);
 for(const k in old)assert.equal(o[k],old[k]);
 assert.equal(o.crossMode,'shared');assert.equal(settings({crossWorld:false}).crossMode,'local');
 assert.equal(settings({mode:'auto'}).engine,'local');
});
test('否定、回忆和代码块不触发，真实后续动作仍能触发',()=>{
 for(const s of ['没有拔剑。','昨天那场决斗很有趣','如果我开枪会怎样？','<analysis>拔剑</analysis>聊天','```\n拔刀\n```','我们讨论一下如何反击'])assert.equal(act(s).prompt,'',s);
 assert.equal(act('我没有拔剑，却挥拳打向他。').kind,'战斗');
});
test('没有战斗不发战斗协议，停战优先于强制指令',()=>{
 assert.equal(act('修仙者和魔法师一起喝茶。').prompt,'');
 assert.equal(act('【跨界】【停战】拔刀',{mode:'on'}).kind,'日常');
});
test('单挑只发轻量记录，不跑本地排序',()=>{
 const out=act('我拔剑向前。');
 assert.deepEqual(out.modules,['正文推演','对阵卡']);assert(out.prompt.length<600);
 assert.doesNotMatch(out.prompt,/局势快照|实绩引文|增加 z|f 字符串/);
 assert.match(out.prompt,/<!--CDS:/);
});
test('读取旧快照不强制续填，不给无反应者建议',()=>{
 const out=run([msg({t:[pack({...preset[1],flags:[]})]}),u('继续')]);
 assert.match(out.plans[0].stop,/反应/);assert.equal(out.plans[0].ranked.length,0);
 assert.doesNotMatch(out.prompt,/局势快照/);
});
test('经典模式保留本地排序',()=>{
 const out=run([msg({t:[pack(preset[1])]})],{engine:'local'});
 assert(out.plans[0].ranked.length);assert.match(out.prompt,/局势快照/);
});
test('副模型和战场才请求相应快照',()=>{
 assert.match(act('我开枪。',{engine:'advisor'}).prompt,/局势快照/);
 assert.match(act('【战场】').prompt,/f 字符串/);
 assert.match(act('我和队友拔剑围攻。').prompt,/局势快照/);
 const spatial=act('我在走廊拔剑。');
 assert.match(spatial.prompt,/传声/);assert.doesNotMatch(spatial.prompt,/局势快照|f 字符串/);
});
test('自动跨界与本地位阶互斥',()=>{
 const shared=act('修仙者拔剑斩向咒术师。',{scales:'位阶=凡人<古神'});
 assert.match(shared.prompt,/跨体系交锋/);assert.doesNotMatch(shared.prompt,/古神/);
 assert.match(act('修仙者拔剑斩向咒术师。',{crossMode:'local',scales:'位阶=凡人<古神'}).prompt,/古神/);
});
test('跨界标记随当前分支持续，停战后不沿用',()=>{
 const history=[u('【跨界】'),msg(),u('后退'),msg(),u('继续')];
 assert.equal(run(history).report.crossWorld,true);
 assert.equal(run([...history,msg({s:'止'}),u('拔剑')]).report.crossWorld,false);
 assert.equal(run([...history,u('【停战】'),u('拔剑')]).report.crossWorld,false);
 assert.equal(run([u('【跨界】'),msg({s:'止'}),u('散步'),msg(),u('继续')]).report.crossWorld,false);
});
test('能力交互按需引用，记录开关和严格卡优先',()=>{
 assert.match(act('我展开领域。').prompt,/增加 z/);
 assert.doesNotMatch(act('我展开领域。',{evidence:false}).prompt,/增加 z/);
 const out=run([u('【战场】我展开领域。')],{},{card:{description:'必须输出JSON'}});
 assert.doesNotMatch(out.prompt,/<!--CDS:|增加 z|局势快照|f 字符串|对阵双方/);
 assert.match(out.prompt,/原角色卡/);
});
test('同一请求合并解析，切换楼层后立即重建',()=>{
 const m=msg({d:[['势','桥','坍塌']],f:['区|桥|0|半'],t:[pack(preset[0])]});
 const log=branchLog([m]);
 assert.equal(log.events.length,1);assert.strictEqual(log.frame,log.events[0].data);
 assert.match(run([m]).prompt,/坍塌/);
 m.mes='继续';assert.equal(run([m]).prompt,'');
});
test('旧战场已清除，长期伤势可留到日常',()=>{
 const out=run([msg({f:['区|桥|0|半'],d:[['势','门','关闭'],['伤','洛','折臂']]}),u('【停战】')]);
 assert.match(out.prompt,/折臂/);assert.doesNotMatch(out.prompt,/关闭|战斗|地形记录|CDS:/);
});
test('角色偏好只给本轮提及的人，未授权变量不读取',()=>{
 const o=run([u('澄拔剑')],{profiles:'澄|求知\n洛|速决',autoVars:true},{ctx:{get chatMetadata(){throw Error('不应读取')}}});
 assert.match(o.prompt,/求知/);assert.doesNotMatch(o.prompt,/速决/);
});
test('调用入口与设置一致，不修改聊天原始对象',()=>{
 const raw=msg(),chat=[raw,u('拔剑')];
 const out=intercept(chat,'normal',{chatMetadata:{[storageKey]:opt}});
 assert.doesNotMatch(chat[0].mes,/CDS:/);assert.match(raw.mes,/CDS:/);assert.deepEqual(out.modules,['正文推演','对阵卡']);
});

test('自然语言遭遇会开启跨界，礼貌性描述不触发',()=>{
 assert.match(act('修仙者和咒术师打了起来。').prompt,/跨体系交锋/);
 assert.equal(act('他平时出手大方，从不交手。').prompt,'');
});
