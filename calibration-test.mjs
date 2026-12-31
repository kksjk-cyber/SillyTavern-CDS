import assert from 'node:assert/strict';
import {calibrate,scales,consult,resolveCase} from './calibration.js';
import {readBridge,readBindings} from './bridge.js';
import {direct,intercept} from './director.js';
import {prepare} from './advisor.js';
let total=0;
function test(name,fn){fn();console.log('PASS',++total,name)}
const options={mode:'on',engine:'open',scales:'攻击=木门<砖墙<石墙<城门\n范围=单体<街区'};
const z=(body,...rows)=>({mes:body+'<!--CDS:'+JSON.stringify({s:'战',d:[],z:rows})+'-->'});
const p=(level='砖墙',kind='通过',form='常态',condition='徒手',axis='攻击')=>z('实绩为'+level,['力','洛',form,axis,condition,kind,level,'实绩为'+level]);
const act=(condition='幕外',result='阻断',stage='传递')=>z('箭与结界相遇',['术','追踪箭','拒飞幕',condition,stage,result,'结界相遇']);
const effect=state=>z(state==='发生'?'桥面塌陷了':'桥面修复了',['界','南桥',state,'桥面塌陷',state==='发生'?'马车无法通行':'已重建',state==='发生'?'桥面塌陷':'桥面修复']);
const r=calibrate([p(),p('城门','极限失败'),act(),act('幕内','通过'),effect('发生')],options);
const ask=t=>consult(r,'力|洛|常态|攻击|徒手|'+t);
test('由明确卡片字段提取世界等级',()=>assert.deepEqual(calibrate([],{}, {card:{description:'战力等级：普通＜精锐＜宗师'}}).order.get('位阶'),['普通','精锐','宗师']));
test('无序称号不得推导等级',()=>assert.equal(calibrate([],{}, {card:{description:'宗师与普通人'}}).order.size,0));
test('模板中伪等级不采信',()=>assert.equal(calibrate([],{}, {card:{description:'<%\n攻击=甲<乙\n%>'}}).order.size,0));
test('手工序列优先',()=>assert.equal(calibrate([],options,{card:{description:'攻击=弱<强'}}).order.get('攻击').length,4));
test('禁止重复等级',()=>assert.throws(()=>scales('攻击=甲<甲')));
test('同条件下限',()=>assert.match(ask('木门'),/已有达到/));
test('上下界间保持未知',()=>assert.match(ask('石墙'),/未知区间/));
test('极限失败给出边界',()=>assert.match(ask('城门'),/失败/));
test('禁止跨形态引用',()=>assert.match(consult(r,'力|洛|解放|攻击|徒手|木门'),/尚无实绩/));
test('禁止跨条件引用',()=>assert.match(consult(r,'力|洛|常态|攻击|借力|木门'),/尚无实绩/));
test('攻击不外推范围',()=>assert.match(consult(r,'力|洛|常态|范围|徒手|街区'),/尚无实绩/));
test('同一形态冲突报警',()=>assert.equal(calibrate([p(),p('木门','极限失败')],options).conflicts.length,1));
test('变身与借力可并列',()=>assert.equal(calibrate([p(),p('城门','通过','解放'),p('城门','通过','常态','借力')],options).bounds.size,3));
test('虚构引文丢弃',()=>assert.equal(calibrate([{mes:p().mes.replace('实绩为','没有')}],options).kept,0));
test('用户和系统不能写记录',()=>assert.equal(calibrate([{...p(),is_user:true},{...p(),is_system:true}],options).kept,0));
test('脚本与代码块内的示例不计入实绩',()=>assert.equal(calibrate([{mes:'<script>'+p().mes+'</script>'}],options).kept,0));
test('普通失败不能推导极限',()=>assert(!calibrate([p('砖墙','失败')],options).kept));
test('形态改变过滤提示',()=>{
 const out=direct([p()],{...options,bindings:'洛.形态|聊天|form'},'normal',{allowBindings:true,ctx:{chatMetadata:{variables:{form:'解放'}}}});
 assert.equal(out.report.archived.length,1);assert(!out.prompt.includes('≥砖墙'))
});
test('能力条件与限制保留',()=>assert.match(calibrate([z('只能在水面发动',['技','洛','常态','水斩','有水','不能穿墙','水面发动'])],options).lines[0],/不能穿墙/));
test('交互按方向和阶段分别匹配',()=>{assert.equal(resolveCase(r,'追踪箭','拒飞幕','幕内','传递').result,'通过');assert(!resolveCase(r,'追踪箭','拒飞幕','幕内','生效'));assert(!resolveCase(r,'拒飞幕','追踪箭','幕外','传递'))});
test('同条件先例不可反转',()=>assert.equal(calibrate([act(),act('幕外','通过')],options).conflicts.length,1));
test('持续影响进入日常',()=>assert.match(direct([effect('发生'),{mes:'<!--CDS:{"s":"止","d":[]}-->'}],{mode:'auto'}).prompt,/马车无法通行/));
test('解除与重抽',()=>{const a=[effect('发生'),effect('解除')];assert.equal(calibrate(a,options).effects.size,0);a.pop();assert.equal(calibrate(a,options).effects.size,1)});
const ctx={chatMetadata:{variables:{place:'雪原',secret:'私有信息',obj:'{"hp":0}',note:'<% example %>'}}};
const branch=[{mes:'拔剑',swipe_id:1,variables:[{stat_data:{洛:{状态:'旧'}}},{stat_data:{洛:{状态:'新'}}}]},{is_user:true,mes:'继续'}];
const map={bindings:'场地|聊天|place\n状态|消息|stat_data.洛.状态\n余量|聊天|obj.hp'};
test('当前重抽读取与零值保留',()=>assert.deepEqual([...readBridge(ctx,branch,map).values.values()],['雪原','新','0']));
test('不回读失效分支',()=>assert(!readBridge(ctx,[...branch,{mes:'新轮'}],map).values.has('状态')));
test('助手缺失可降级',()=>assert(!readBridge(ctx,branch,{bindings:'值|助手|foo'},{}).values.size));
test('助手仅读取聊天域',()=>assert.equal(readBridge(ctx,branch,{bindings:'值|助手|foo'},{getVariables:o=>({foo:o.type})}).values.get('值'),'chat'));
test('阻止动态模板值',()=>assert(!readBridge(ctx,branch,{bindings:'值|聊天|note'}).values.size));
test('禁止原型路径和全局域',()=>{for(const l of ['a|聊天|__proto__.x','a|聊天|constructor.name','a|全局|x'])assert.throws(()=>readBindings(l))});
test('只读不执行访问器',()=>{let n=0;Object.defineProperty(ctx.chatMetadata.variables,'trap',{get(){n++;return 1}});readBridge(ctx,branch,{bindings:'值|聊天|trap'});assert.equal(n,0)});
test('映射默认不开启',()=>assert(!direct(branch,{...options,...map},'normal',{ctx}).prompt.includes('雪原')));
test('严格格式保留原消息和模板',()=>{
 const data={...options,...map,cardOnly:true,notes:'<% ghost %> {{宏}}'};
 const c={chatMetadata:{...ctx.chatMetadata,cdsCombatV01:data}};
 const history=[p(),...branch],before=JSON.stringify(history);
 const out=intercept(history,'normal',c,true);
 assert.equal(JSON.stringify(history),before);assert.match(out.prompt,/雪原/);assert.doesNotMatch(out.prompt,/私有信息|局势快照|<!--CDS|<%|\{\{|≥砖墙/);
});
test('模板代码不触发战斗',()=>assert.equal(direct([{mes:'<% 拔剑 %><UpdateVariable>出手</UpdateVariable>'}],{mode:'auto'}).kind,'日常'));
test('副模型默认不转发新增战力摘要',()=>{
 const out=direct([p()],options);
 assert(!prepare([p()],out,options,ctx).facts.join('').includes('≥砖墙'));
 assert(prepare([p()],out,{...options,shareReport:true},ctx).facts.join('').includes('≥砖墙'));
});

test('模板只读初始变量，不求值不触发缓存更新',()=>{
 let calls=0;
 const fake={get initialVariables(){return {world:'霜原'}},allVariables(){calls++},evalTemplate(){calls++}};
 const b=readBridge(ctx,branch,{bindings:'地域|模板|world'},null,fake);
 assert.equal(b.values.get('地域'),'霜原');assert(!calls)
});
test('MVU 活动分支，不覆盖用户层当前值',()=>{
 const b=structuredClone(branch);
 b[1].variables=[{}];
 const o={bindings:'洛.形态|MVU|洛.状态'};
 assert.equal(readBridge(ctx,b,o).values.get('洛.形态'),'新');
 b[1].variables[0].stat_data={洛:{状态:'当前'}};
 assert.equal(readBridge(ctx,b,o).values.get('洛.形态'),'当前');
});
test('助手、模板、消息、聊天和 MVU 同时启用仍保持只读',()=>{
 const before=JSON.stringify(branch);
 const result=readBridge(ctx,branch,{bindings:map.bindings+'\n当前|MVU|洛.状态\n初始|模板|zone\n区域|助手|place'},{getVariables:()=>ctx.chatMetadata.variables},{initialVariables:{zone:'城外'}});
 assert.equal(result.values.size,6);assert.equal(JSON.stringify(branch),before)
});

test('位阶映射优先于卡片静态值，不自动提升攻击等级',()=>{
 const t=calibrate([],{}, {card:{name:'洛',description:'位阶：弱<强<最高\n当前位阶：弱'}},{values:new Map([['洛.位阶','强'],['澄.位阶','最高']])});
 assert.deepEqual(t.hierarchy,['澄（最高）','洛（强）']);assert.equal(t.bounds.size,0)
});
test('读取角色卡显式能力及限制',()=>{
 const t=calibrate([],{}, {card:{name:'洛',description:'能力｜常态｜换影｜影子相交｜不能带人'}});
 assert.match(t.lines[0],/不能带人/);
});
