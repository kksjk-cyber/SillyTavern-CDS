import assert from 'node:assert/strict';
import {direct,intercept,readFrame} from './director.js';
import {prepare} from './advisor.js';
import {pack,validate} from './tactics.js';
import {preset} from './presets.js';
import {fieldRow,terrain,path,relation,restrict} from './field.js';
import {link,assign} from './squad.js';
import {formatPolicy} from './adapt.js';
let n=0;
function check(name,fn){fn();console.log('PASS',++n,name)}
const u=mes=>({is_user:true,mes});
const msg=(f,t=preset.slice(0,2),s='战')=>({mes:'洛与澄听见敌人的脚步。<!--CDS:'+JSON.stringify({s,d:[],t:t.map(pack),f})+'-->'});
const rows=['区|桥头|0|无','区|钟楼|2|半','人|洛|桥头|蓝|熟悉|敌|喊话|城门','人|澄|桥头|蓝|熟悉|敌|喊话|-','人|敌|桥头|-|-|-|-|-','路|桥头|城门|东|1|行视声射','路|桥头|钟楼|上|2|视声射'];
const sample=msg(rows);
const opt={mode:'auto',engine:'open'};
const map=(...lines)=>terrain([sample,msg(lines)],{});
const scene=map();
const person=(f,k)=>f.people.get(k);
const both=f=>link(f,person(f,'洛'),person(f,'澄'));
const show=(lines,t)=>direct([sample,msg(lines,t)],opt);
const shot=validate({...preset[3],actor:'澄',flags:['可远攻','可反应','可接触','有遮挡']});
check('双向路反转方向和高差',()=>{
 const r=relation(scene,'钟楼','桥头');assert.equal(r.dir,'下');assert.equal(r.rise,-2);assert.equal(r.walk,null);assert.ok(r.sound&&r.see&&r.shoot);
});
check('多条路按总代价选择',()=>{
 const f=map('路|桥头|钟楼|上|7|行','单|城门|钟楼|北|1|行');
 assert.deepEqual(path(f,'桥头','钟楼'),{cost:2,via:['桥头','城门','钟楼']});assert.equal(path(f,'钟楼','桥头').cost,7);
});
check('单向只改一个方向，反向保持',()=>{
 const f=map('单|桥头|城门|东|1|视');
 assert(!path(f,'桥头','城门'));assert(path(f,'城门','桥头'));assert(!relation(f,'桥头','城门').shoot);
});
check('声音可绕转角，视线和射线不传递',()=>{
 const r=relation(scene,'城门','钟楼');assert(r.sound&&!r.see&&!r.shoot);
});
check('全掩护封锁直视和普通射击',()=>{
 const r=relation(map('区|钟楼|2|全'),'桥头','钟楼');assert(!r.see&&!r.shoot&&r.sound);
});
check('只有声通，撤销接触、远攻、蓄力和掩护',()=>{
 const f=map('人|敌|钟楼|-|-|-|-|-','路|桥头|钟楼|上|1|声');
 const r=restrict(f,shot);
 assert.deepEqual(r.x.flags,['可反应']);assert.equal(r.x.threats,'常规');assert(shot.flags.includes('可远攻'));
});
check('通路不能凭空赋予远攻或先手',()=>{
 const f=map('人|敌|钟楼|-|-|-|-|-');assert.deepEqual(restrict(f,{...shot,flags:[]}).x.flags,[]);
});
check('桥断双向撤路且本地排除护送和脱离',()=>{
 const f=map('断|桥头|城门');assert(!path(f,'城门','桥头'));
 const p=show(['断|桥头|城门']).plans[0];assert(!p.ranked.some(r=>['护送','脱离'].includes(r.id)));
});
check('重抽、删除按分支恢复通路',()=>{
 assert(!show(['断|桥头|城门']).plans[0].x.flags.includes('有退路'));
 assert(direct([sample],opt).plans[0].x.flags.includes('有退路'));
});
check('离开区域角色移除',()=>assert(!person(map('离|洛'),'洛')));
check('非法一行拒绝整组，无半更新',()=>{
 const f=map('断|桥头|城门','路|甲|乙|东|1|穿墙');assert(path(f,'桥头','城门'));assert(f.warnings.length);
});
check('拒绝恶意字符、超量记录与非法方向',()=>{
 const f=map(...Array(17).fill('断|桥头|城门'));assert(f.warnings.length);
 for(const r of ['路|甲|乙|constructor|1|行','人|{{user}}|城|-|-|-|-|-','区|A|99|无'])assert(!fieldRow(f,r));
});
check('停战清空本场增量与快照',()=>{
 for(const stop of [u('【停战】'),msg([],[],'止')]){
  const chat=[sample,stop,u('【交锋】')];assert(!terrain(chat,{}).edges.size);assert(!readFrame(chat).actors.length);
 }
});
check('玩家、系统、工具、思考片段不能写战场',()=>{
 for(const m of [{...sample,is_user:true},{...sample,is_system:true},{...sample,extra:{tool_invocations:[{}]}},{mes:'<think>'+sample.mes+'</think>'}]){
  assert(!terrain([m],{}).people.size);assert(!readFrame([m]).actors.length);
 }
});
check('正则处理前原始尾注可以重建',()=>{
 const m={mes:'洛在桥头',original_mes:sample.mes};assert.equal(readFrame([m]).actors.length,2);assert.equal(terrain([m],{}).people.size,3);
});
check('同阵营目标一致且有信号才可分工',()=>{
 const out=direct([sample],opt);assert.equal(out.squad.orders.get('洛'),'护送');assert.equal(out.squad.orders.size,2);
 assert.match(out.prompt,/可选配合/);assert(!out.prompt.includes('倾向试探'));
});
check('无信号、不同目标、阵营不一致均不组队',()=>{
 for(const row of ['人|澄|桥头|蓝|熟悉|敌|-|-','人|澄|桥头|蓝|熟悉|甲|喊话|-','人|澄|桥头|红|熟悉|敌|喊话|-'])assert(!show([row]).squad.groups.length);
});
check('隔墙可喊话，不能凭空看见手势',()=>{
 const s='人|澄|钟楼|蓝|熟悉|敌|喊话|-',wall='路|桥头|钟楼|上|1|声';
 assert.equal(both(map(s,wall)),'短喊');assert(!both(map(s.replace('喊话','手势'),wall,rows[2].replace('喊话','手势'))));
});
check('单向声音和超出短喊范围均不配合',()=>{
 for(const line of ['单|钟楼|桥头|下|1|视','路|桥头|钟楼|上|3|声'])assert(!both(map('人|澄|钟楼|蓝|熟悉|敌|喊话|-',line)));
});
check('无声无视的预案需要双方默契',()=>{
 const a='人|洛|桥头|蓝|默契|敌|预案|-',b='人|澄|远山|蓝|默契|敌|预案|-';
 assert.equal(both(map(a,b)),'既定预案');assert(!both(map(a,b.replace('默契','临时'))));
});
check('失能、撤离或没有反应窗口时各自判断',()=>{
 for(const x of [{flags:['已失能']},{goal:'脱离'},{flags:[]},{energy:'耗尽'}])assert(!show([],[preset[0],{...preset[1],...x}]).squad.orders.size);
});
check('角色选择保留退出权，全局分配避免重复',()=>{
 const actor=(actor,ids)=>({x:{actor,goal:'取胜'},ranked:ids.map((id,i)=>({id,score:6-i}))});
 const x=actor('甲',['压制','抢攻']),y=actor('乙',['压制']);
 assert.deepEqual(assign([x,y]),[{actor:'甲',job:'抢攻'},{actor:'乙',job:'压制'}]);assert.equal(assign([y,y]).length,0);
});
check('六人快照且副模型仍只取前三人',()=>{
 const chat=[msg([],Array.from('甲乙丙丁戊己',actor=>({...preset[1],actor})))];
 const out=direct(chat,opt);assert.equal(out.plans.length,6);assert.equal(prepare(chat,out,opt,{}).actors.length,3);
});
check('单挑不附加区域协议，战场标记可主动开启',()=>{
 assert(!direct([msg([],preset.slice(0,1))],opt).prompt.includes('f 字符串'));
 assert.match(direct([u('【战场】')],opt).prompt,/f 字符串/);
});
const card={data:{name:'洛',description:'位阶：普通<精锐<宗师\n必须只输出JSON'}};
const role={form:['解放','描述'],rank:'精锐',zone:'桥头',team:'蓝',opponent:'敌',signal:'喊话',trust:'熟悉',goal:'护送',flags:preset[0].flags,hp:{value:43,max:100},secret:'隐藏口令'};
const state={inCombat:true,characters:{洛:role,澄:{...role,goal:'拖延'},小轲:role,未出场:role}};
const branch=[{mes:'洛与澄到达桥头',variables:[{stat_data:{洛:{形态:'旧形态'}}},{stat_data:state}],swipe_id:1},u('我在等待')];
const opts={...opt,autoVars:true};
const host={card,allowBindings:true,player:'小轲',ctx:{chatMetadata:{variables:{form:'常态'}}}};
const run=(chat=branch,h=host,o=opts)=>direct(chat,o,'normal',h);
check('严格卡自动停用尾注，变量仍可启动推演',()=>{
 const out=run();assert.equal(out.kind,'战斗');assert(!out.prompt.includes('<!--CDS:'));assert(!out.prompt.includes('局势快照'));assert.match(out.prompt,/洛（精锐）/);
 assert.equal(out.plans.length,2);assert.equal(out.squad.groups.length,1);
});
check('识别状态标签与纯 JSON，普通 EJS 不独自触发',()=>{
 assert(formatPolicy([{mes:'<UpdateVariable>test</UpdateVariable>'}],{},{}));
 assert(formatPolicy([{mes:'{"a":1}'}],{},{}));
 assert(!formatPolicy([{mes:'<%= title %>普通卡'}],{},{}));
 assert(!formatPolicy([],{detect:false},card));assert(formatPolicy([],{detect:false,cardOnly:true},card));
});
check('识别数组包装与数值对象，排除无关字段和玩家行动',()=>{
 const out=run();assert.equal(out.report.bridge.values.get('洛.生命'),'43');assert(!out.prompt.includes('未出场'));assert(!out.prompt.includes('隐藏口令'));assert(!out.plans.some(p=>p.x.actor==='小轲'));
 assert.match(out.prompt,/解放/);assert(!out.prompt.includes('旧形态'));
});
check('未授权、关闭、静默均不自动读取',()=>{
 assert(!run(branch,{...host,allowBindings:false}).report.bridge.values.size);
 for(const type of ['quiet','impersonate'])assert.equal(direct(branch,opts,type,host).prompt,'');
 assert.equal(run(branch,host,{...opts,mode:'off'}).prompt,'');
});
check('手动绑定优先，失配手动路径也不回填',()=>{
 for(const [path,value] of [['form','常态'],['missing',undefined]]){
  const r=run(branch,host,{...opts,bindings:'洛.形态|聊天|'+path});assert.equal(r.report.bridge.values.get('洛.形态'),value);
 }
});
check('读取当前重抽，不回退废弃助手分支，且无写回',()=>{
 const saved=JSON.stringify(branch);
 assert.equal(run().report.bridge.values.get('洛.形态'),'解放');
 assert.equal(run([{...branch[0],swipe_id:0}]).report.bridge.values.get('洛.形态'),'旧形态');
 assert(!run([{...branch[0],swipe_id:2}]).report.bridge.values.size);assert.equal(JSON.stringify(branch),saved);
});
const auto=(characters,extra={})=>run([{mes:'洛与澄',variables:[{stat_data:{characters,inCombat:true,...extra}}]}]);
check('重名不合并，冲突位阶不猜测',()=>{
 const r=auto([{name:'洛',...role},{name:'洛',...role},{name:'澄',...role,位阶:'普通'}]);
 assert(!r.report.bridge.values.has('洛.形态'));assert(!r.report.bridge.values.has('澄.位阶'));assert.equal(r.report.bridge.warnings.length,2);
});
check('模板内容与访问器不执行',()=>{
 let count=0;
 const x={form:'<%= secret %>',get rank(){count++;return '宗师'}};
 assert(!auto({洛:x}).report.bridge.values.size);assert.equal(count,0);
});
check('缺目标或条件不建新 NPC，能力标签不授予先手',()=>{
 const r=auto({洛:{flags:['可反应']},澄:{goal:'取胜',flags:['可远攻']}});assert.equal(r.plans.length,1);assert.match(r.plans[0].stop,/反应/);
});
check('动作禁用和失能优先，不依据血量给死亡结论',()=>{
 const r=auto({洛:{...role,canMove:false,incapacitated:true},澄:{...role,hp:0}});
 assert.equal(r.plans[0].stop,'已失能');assert(!r.plans[0].x.flags.includes('可移动'));assert(!r.plans[1].stop);
});
check('自动字段不流入副模型，不额外补造角色',()=>{
 const packet=prepare(branch,run(),opts,host.ctx);assert(!packet.actors.length);assert(!JSON.stringify(packet).includes('解放'));
});
check('停战命令优先于战斗变量，日常不注入变量',()=>{
 const r=run([...branch,u('【停战】')]);assert.equal(r.kind,'日常');assert(!r.prompt.includes('解放'));
});
check('卡内场地和手动设置可在无尾注模式生效',()=>{
 const out=run(branch,host,{...opts,notes:'场|区|桥头|1|全\n场|路|桥头|城门|南|2|行'});
 assert.match(out.prompt,/桥头↔城门/);assert(!out.prompt.includes('场|路'));
});
check('拦截严格卡不改输入，变量授权仅供正文',()=>{
 const c=structuredClone(branch);const ctx={...host.ctx,name1:host.player,characters:[card],characterId:0,chatMetadata:{cdsCombatV01:opts}};
 const out=intercept(c,'normal',ctx,true);assert.equal(out.plans.length,2);assert.deepEqual(c,branch);
});
check('严格卡由人工映射的实时通道覆盖预设',()=>{
 const o={...opts,autoVars:false,bindings:'战斗中|聊天|active\n场地.1|聊天|door',notes:'场|路|西厅|东厅|东|1|行视声射'};
 const h={...host,ctx:{chatMetadata:{variables:{active:true,door:'路|西厅|东厅|东|1|声'}}}};
 const out=run(branch,h,o);assert.equal(out.kind,'战斗');assert(out.details.includes('西厅↔东厅 东1 声'));
 assert(!out.prompt.includes('<!--CDS:'));
});
check('手工战斗开关高于自动变量，新动作可直接进入',()=>{
 const o={...opts,bindings:'战斗中|聊天|active'};
 const h={...host,ctx:{chatMetadata:{variables:{active:false}}}};
 assert.equal(run(branch,h,o).kind,'日常');assert.equal(run([...branch,u('拔剑')],h,o).kind,'战斗');
});
