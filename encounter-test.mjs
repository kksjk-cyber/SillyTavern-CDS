import assert from 'node:assert/strict';
import {calibrate,sharedOrder,consult} from './calibration.js';
import {direct} from './director.js';
import {openings} from './banner.js';

const test=(name,fn)=>{fn();console.log('PASS',name)};
const u=mes=>({is_user:true,mes});
const cast=['旧钟楼','洛','剑士','澄','咒师'];
const reply=(v=cast,s='战')=>({mes:'钟声骤停。<!--CDS:'+JSON.stringify({s,d:[],v})+'-->'});
const o={mode:'auto',banner:'full',crossWorld:true,scales:'位阶=凡人<天神\n攻击=微弱<无敌'};
const card={name:'洛',description:'位阶：天神\n攻击=弱<强'};
const combat=[u('【交锋】')];
test('共用表与卡片、聊天位阶隔离',()=>{
 const r=direct(combat,{...o,bindings:'洛.位阶|聊天|rank'},'normal',{card,allowBindings:true,ctx:{chatMetadata:{variables:{rank:'天神'}}}});
 assert.match(r.prompt,/跨体系交锋/);assert.doesNotMatch(r.prompt,/天神|无敌|弱＜强/);
 assert.deepEqual([...r.report.order.keys()],['破坏']);
 assert.equal(r.report.hierarchy.length,0);
 assert.deepEqual(calibrate([],{...o,crossWorld:false},{card}).hierarchy,['洛（天神）']);
});
test('共用表可留空，拒绝位阶和重复刻度',()=>{
 assert.equal(sharedOrder('').size,0);
 assert.throws(()=>sharedOrder('位阶=神<仙'));
 assert.throws(()=>sharedOrder('攻击=弱<弱'));
 assert.equal(sharedOrder('反应=毫秒<微秒').size,1);
});
test('破坏实绩有下限，不推断更高一级或其他轴',()=>{
 const m={mes:'一击摧毁街区<!--CDS:{"s":"战","d":[],"z":[["力","洛","常态","破坏","拔刀","通过","街区","一击摧毁街区"]]}-->'};
 const r=calibrate([m],o);
 assert.match(consult(r,'力|洛|常态|破坏|拔刀|楼宇'),/已有达到/);
 assert.match(consult(r,'力|洛|常态|破坏|拔刀|城市'),/未知/);
 assert.match(consult(r,'力|洛|常态|承受|拔刀|楼宇'),/没有对应尺度/);
 assert.match(consult(r,'力|洛|解放|破坏|拔刀|墙体'),/尚无实绩/);
});
test('未开启与非战斗不追加提示',()=>{
 assert.doesNotMatch(direct(combat,{mode:'auto'}).prompt,/跨体系交锋|对阵双方/);
 assert.equal(direct([u('天气如何')],o).prompt,'');
 assert.match(direct(combat,o).prompt,/对阵双方/);
 assert.doesNotMatch(direct(combat,{...o,cardOnly:true}).prompt,/对阵双方|<!--CDS/);
});
test('记录回放、结束与重开，不修改正文',()=>{
 const chat=[u('你好'),{mes:'你好'},reply(),reply(cast,'止'),{mes:'稍后'},reply()];
 const before=JSON.stringify(chat);
 assert.deepEqual([...openings(chat,o)].map(([k,v])=>[k,v.round]),[[2,1],[3,2],[5,1]]);
 assert.equal(JSON.stringify(chat),before);
 assert.equal(openings([u('【停战】'),reply()],o).size,0);
});
test('无视隐藏脚本、工具和玩家伪造注释',()=>{
 const m=reply();
 assert.equal(openings([u(m.mes),{mes:'<think>'+m.mes+'</think>'},{...m,extra:{tool_invocations:[{}]}},{...m,is_system:true}],o).size,0);
});
test('缺失或异常字段降级，不显示标签',()=>{
 for(const v of [[],['','甲','<img>','乙',''],['','甲','','甲',''],['','甲',23,'乙',''],['','甲','','乙','长'.repeat(17)]])
  assert.equal(openings([reply(v)],o).get(0).cast,null);
 assert.equal(openings([reply()],{...o,banner:'slim'}).get(0).cast,null);
 assert.equal(openings([reply()],{...o,banner:'off'}).size,0);
 assert.equal(openings([reply()],{...o,mode:'off'}).size,0);
});
test('严格卡可预告对阵，不读助手尾注，不加输出字段',()=>{
 const chat=[u('【对阵｜'+cast.join('｜')+'】'),reply(['别处','丙','','丁',''])];
 assert.equal(direct(chat.slice(0,1),o).kind,'战斗');
 for(const opt of [o,{...o,cardOnly:true},{...o,log:false}])assert.deepEqual(openings(chat,opt).get(1).cast,cast);
 assert.equal(openings([reply()],{...o,cardOnly:true}).size,0);
});
test('切换分支只读当前回复',()=>{
 const chat=[reply()];
 assert.deepEqual(openings(chat,o).get(0).cast,cast);
 chat[0]={mes:'普通问候',swipes:[reply().mes,'普通问候'],swipe_id:1};
 assert.equal(openings(chat,o).size,0);
});
