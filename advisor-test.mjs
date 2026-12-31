import assert from 'node:assert/strict';
import {createAdvisor,prepare,review,route,proposalText,connections} from './advisor.js';
import {direct} from './director.js';
import {pack} from './tactics.js';
import {preset} from './presets.js';
let count=0;
async function check(label,fn){await fn();console.log('PASS',++count,label)}
const opt={mode:'auto',engine:'advisor',profile:'p',schedule:'marked',budget:5};
const chat=[{is_system:true,mes:'不可见系统资料'},{mes:'桥边的钟响了。<!--CDS:'+JSON.stringify({s:'战',d:[['知','他人','未公开']],t:[pack(preset[1])]})+'-->'},{is_user:true,mes:'【推演】我走上石阶。<think>未公开</think>'}];
const ctx={chatId:'A',chatMetadata:{},characterId:0,name1:'玩家',characters:[{name:'澄',description:'可以保存一声钟响。',personality:'在意礼节'}],extensionSettings:{connectionManager:{profiles:[{id:'p',model:'model',name:'测试',secret:'不可读凭据'}]}},ConnectionManagerRequestService:{sendRequest:async()=>({})}};
const get=(messages=chat,o=opt)=>prepare(messages,direct(messages,o),o,ctx);
const packet=get();
const option={act:'等钟响结束，向石阶侧方虚晃',risk:'对方未必分神',needs:['可移动'],basis:['钟响','石阶'],reply:'对方停步',next:'保持距离'};
const output=(options=[option],id='N1')=>JSON.stringify({plans:[{id,options}]});
const response={content:output()};
const bad=(patch)=>review(output([{...option,...patch}]),packet);
await check('默认没有副模型调用',()=>assert.equal(route(direct(chat,{}),chat,'normal',{}),false));
await check('正文脱离十项动作排序',()=>{const out=direct(chat,{...opt,engine:'open'});assert(out.open);assert(!out.prompt.includes('倾向试探'));assert(out.prompt.includes('开放战术'))});
await check('常驻规则下日常对话不触发自动请求',()=>{const o={...opt,mode:'on',schedule:'battle'},c=[{mes:'吃饭吧',is_user:true}];assert(!route(direct(c,o),c,'normal',o))});
await check('标记触发',()=>assert(route(direct(chat,opt),chat,'normal',opt)));
await check('静默、续写和代写跳过',()=>{for(const type of ['quiet','continue','impersonate','extension'])assert(!route(direct(chat,opt),chat,type,opt))});
await check('手工停战移除战斗状态',()=>{const c=[...chat,{is_user:true,mes:'【停战】'}];const out=direct(c,opt);assert.equal(out.kind,'日常');assert(!out.state.active)});
await check('无系统内容、私有记录、隐藏标签和卡片全文',()=>assert.doesNotMatch(JSON.stringify(packet),/未公开|系统资料|保存一声|不可读凭据|CDS:/));
await check('卡片材料由用户另行启用',()=>assert.match(JSON.stringify(get(chat,{...opt,shareCard:true})),/可以保存一声钟响/));
await check('连接列表不读取凭据',()=>assert.deepEqual(connections(ctx),[{id:'p',name:'测试',model:'model'}]));
await check('首轮允许显式 NPC',()=>assert.equal(get([chat.at(-1)],{...opt,first:'旅人'}).actors[0].name,'旅人'));
await check('禁止首轮指定为玩家',()=>assert(!get([chat.at(-1)],{...opt,first:'玩家'}).actors.length));
await check('无反应者不能用首轮选项复活',()=>{const c=[{mes:'<!--CDS:'+JSON.stringify({s:'战',d:[],t:[pack(preset[4])]})+'-->'},chat.at(-1)];assert(!get(c,{...opt,first:'悠'}).actors.length)});
await check('接受自由动作',()=>assert.match(proposalText(review(output(),packet)),/向石阶侧方虚晃/));
await check('引文不存在',()=>assert(!bad({basis:['玻璃']}).accepted.length));
await check('未满足的必要条件',()=>assert(!bad({needs:['可远攻']}).accepted.length));
await check('宏和伪指令',()=>assert(!bad({next:'{{user}}'}).accepted.length));
await check('陌生对象',()=>assert(!review(output([option],'N2'),packet).accepted.length));
await check('首项无效保留次项',()=>assert.equal(review(output([{...option,basis:[]},option]),packet).accepted[0].options.length,1));
await check('非法 JSON 不影响正文',()=>assert(!review('invalid',packet).accepted.length));
await check('空方案不注入',()=>assert.equal(proposalText(review('{"plans":[]}',packet)),''));
await check('跨聊天隔离',async()=>{const a=createAdvisor();a.arm(ctx,opt);await a.run(packet,{...ctx,chatId:'B'},opt);assert.equal(a.stats().spent,0)});
await check('未启动不可发出',async()=>{const a=createAdvisor();await a.run(packet,ctx,opt);assert.equal(a.stats().spent,0)});
await check('并行重复请求合并与额度限制',async()=>{
 const a=createAdvisor(),o={...opt,budget:1};let n=0;
 ctx.ConnectionManagerRequestService.sendRequest=async(id,text,maxTokens,cfg)=>{n++;assert.equal(id,'p');assert(!cfg.stream);assert(!cfg.includePreset);return response};
 a.arm(ctx,o);
 const rs=await Promise.all([a.run(packet,ctx,o),a.run(packet,ctx,o)]);
 assert.equal(n,1);assert(rs[1].cached);assert.equal(rs[0].accepted.length,1);
 assert.match((await a.run({...packet,rules:'变化'},ctx,o)).status,/上限/);
});
await check('超时中止且不重试',async()=>{
 const a=createAdvisor(5);let aborted=false;
 ctx.ConnectionManagerRequestService.sendRequest=(_id,_t,_m,cfg)=>new Promise(()=>cfg.signal.addEventListener('abort',()=>aborted=true));
 a.arm(ctx,opt);assert.match((await a.run(packet,ctx,opt)).status,/超时/);assert(aborted);
 assert((await a.run(packet,ctx,opt)).cached);assert.equal(a.stats().spent,1);
});
await check('撤销后忽略迟到结果',async()=>{
 const a=createAdvisor();a.arm(ctx,opt);
 const pending=a.run(packet,ctx,opt);a.reset();assert.match((await pending).status,/取消/);
});
await check('服务异常不泄露原始错误',async()=>{
 const a=createAdvisor();ctx.ConnectionManagerRequestService.sendRequest=()=>{throw Error('secret')};a.arm(ctx,opt);
 const out=await a.run(packet,ctx,opt);assert.match(out.status,/失败/);assert(!JSON.stringify(out).includes('secret'));
});
await check('配置改变需重新启动',async()=>{
 const a=createAdvisor();a.arm(ctx,opt);ctx.extensionSettings.connectionManager.profiles[0].model='new';
 assert.match((await a.run(packet,ctx,opt)).status,/配置已变/);
});

await check('不能从否定语句截取肯定片段',()=>{
 const v=review(output([{...option,basis:['摸过铜钟']}]),{...packet,recent:[{text:'从未摸过铜钟'}]});
 assert(!v.accepted.length)
});
await check('远隔的快照禁止直接触及',()=>{
 const v=review(output([{...option,needs:['可接触']}]),{...packet,actors:packet.actors.map(a=>({...a,state:{...a.state,range:'远隔'}}))});
 assert(!v.accepted.length)
});
