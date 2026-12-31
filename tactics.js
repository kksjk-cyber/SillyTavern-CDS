import {personalityScore,describe,flair} from './personality.js';
// A bounded utility search over perceived options. No physical results are committed here.
export const enums={
 actor:null,
 trait:['均衡','谨慎','果敢','好战','傲慢','冷静'],
 goal:['取胜','护送','拖延','脱离','擒获','探明'],
 mood:['平静','愤怒','恐惧','焦急','兴奋'],
 edge:['未知','劣势','相当','优势','悬殊领先'],
 range:['未知','贴身','可及','远隔'],
 intel:['未知','存疑','已知','误判'],
 energy:['正常','吃紧','耗尽'],
 danger:['一般','紧迫','危急'],
 threats:['常规','蓄力','逼近','防守','撤走','露隙']
};
export const flags=['可移动','可接触','有退路','有遮挡','可护送','可远攻','能牵制','可反应','已失能','可控力'];
export const labels={actor:'NPC 名称',trait:'性格',goal:'目的',mood:'情绪',edge:'对抗判断',range:'间距',intel:'情报',energy:'余力',danger:'压力',threats:'对方动作'};
export const defaults=()=>Object.fromEntries(Object.entries(enums).map(([k,v])=>[k,v?v[0]:'']));
export function validate(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.actor!=='string'||!x.actor.trim()||x.actor.length>24||/[<>{}\[\]\x00-\x1f|｜]/.test(x.actor))return null;
 const out={actor:x.actor.trim()};
 for(const [k,a] of Object.entries(enums))if(a){
  if(x[k]!=null&&!a.includes(x[k]))return null;
  out[k]=x[k]??a[0];
 }
 if(!Array.isArray(x.flags)||x.flags.some(f=>!flags.includes(f)))return null;
 out.flags=[...new Set(x.flags)];
 return out;
}
export function unpack(line){
 if(typeof line!=='string'||line.length>180)return null;
 const a=line.split('|'),keys=Object.keys(enums);
 if(a.length!==keys.length+1)return null;
 const f=a.pop();
 return validate({...Object.fromEntries(keys.map((k,i)=>[k,a[i]])),flags:f?f.split(','):[]});
}
export const pack=x=>[...Object.keys(enums).map(k=>x[k]),x.flags.join(',')].join('|');
export const protocol=`【局势快照】若能确认交战NPC，在同一条CDS注释的JSON根对象加 "t":["名字|均衡|取胜|平静|未知|未知|未知|正常|一般|常规|可反应"]。每轮按本轮结束时重填，最多6人，只写参战NPC，绝不包含玩家。按该NPC所知填写，不偷读暗招。字段用半角竖线依次隔开：名字、`+Object.entries(enums).slice(1).map(([k,v])=>labels[k]+'('+v.join('/')+')').join('、')+'、确认具备的条件('+flags.join('/')+'，半角逗号分隔，无则留空)。可接触指现在打得到。未明不要编造，止或无把握用空数组。';
const goals=['取胜','护送','拖延','脱离','擒获','探明'];
// Utility priors by objective, exposure, exertion and initiative. Dimensionless preferences.
const moves=[
 ['察看',[1,0,1,0,0,4],1,0,0,'保持观察，只使用可感知线索，不要求对方等待'],
 ['试探',[3,1,2,0,2,7],2,1,1,'用小动作验证一项疑点，保留中止余地'],
 ['抢攻',[7,1,1,0,1,0],5,3,3,'利用当前时机争先，别把先手当作命中'],
 ['压制',[5,3,5,0,6,1],3,2,2,'限制对方下一步的有效选择，不预设控制成功'],
 ['护送',[0,10,3,2,0,0],3,2,1,'先改变受护者与威胁的相对位置，允许放弃追击'],
 ['周旋',[1,3,7,3,1,2],1,1,1,'以空间换时间，注意可用路线会减少'],
 ['脱离',[0,0,2,10,0,0],2,2,1,'沿已确认的退路拉开距离，允许丢掉其他目标'],
 ['借掩护',[1,3,4,4,1,2],0,1,0,'利用已有遮挡缩小暴露面，考虑同时损失视野'],
 ['截断',[4,4,3,0,4,1],3,2,3,'争取在已察觉的准备动作完成前干扰它'],
 ['收力擒拿',[2,0,0,0,10,0],4,2,2,'在能控制力道时尝试限制行动，保留挣脱可能']
];
function allowed(x,id){
 const f=s=>x.flags.includes(s),mobile=f('可移动'),reach=f('可接触')&&['贴身','可及'].includes(x.range),hit=reach||f('可远攻');
 if(id==='察看')return '';
 if(!f('可反应'))return '没有反应窗口';
 if(x.energy==='耗尽')return '余力耗尽';
 if(id==='试探'&&!hit&&!mobile)return '缺乏试探手段';
 if(id==='抢攻'&&!hit)return '无法有效触及';
 if(id==='压制'&&(!hit||!f('能牵制')))return '缺乏牵制条件';
 if(id==='截断'&&(!hit||x.threats!=='蓄力'))return '没有可打断的准备动作';
 if(id==='收力擒拿'&&(!reach||!f('可控力')||!f('能牵制')))return '距离、控制或收力不足';
 if(id==='护送'&&(x.goal!=='护送'||!mobile||!f('可护送')))return '没有可实施的护送任务';
 if(['周旋','脱离','借掩护'].includes(id)&&!mobile)return '无法移动';
 if(id==='脱离'&&!f('有退路'))return '未确认退路';
 if(id==='借掩护'&&!f('有遮挡'))return '没有可用掩护';
 return '';
}
const favor={
 谨慎:{试探:3,借掩护:2,抢攻:-2},果敢:{截断:2,抢攻:2},好战:{抢攻:4,脱离:-4,周旋:-1},傲慢:{抢攻:2,试探:-2,脱离:-3},冷静:{压制:1,截断:1},
 恐惧:{脱离:4,借掩护:2,抢攻:-3},愤怒:{抢攻:3,试探:-2},焦急:{截断:2,周旋:-1},兴奋:{抢攻:2,脱离:-2}
};
function rate(x,m,last,profile){
 const [id,v,risk,cost,tempo]=m;
 const edge=({劣势:-1,未知:0,相当:0,优势:1,悬殊领先:2})[x.edge];
 const riskW=(x.trait==='谨慎'?1.05:x.trait==='傲慢'?0.12:0.52)+(x.mood==='恐惧'?0.42:0);
 const urgent=x.danger==='危急'?2:x.danger==='紧迫'?1:0;
 const blind=x.intel==='未知'||x.intel==='存疑';
 let opportunity=tempo*edge*.65;
 if(id==='试探')opportunity+=blind?3.2:-2.5;
 if(id==='察看')opportunity+=blind?1:-1;
 if(id==='截断')opportunity+=5+urgent;
 if(id==='抢攻')opportunity+=x.threats==='露隙'?3:x.threats==='防守'?-2:0;
 if(id==='护送')opportunity+=urgent*2;
 if(id==='脱离')opportunity+=(edge<0?3:0)+(x.energy==='吃紧'?2:0);
 if(id==='借掩护'&&x.threats==='逼近')opportunity+=1;
 if(id==='压制'&&x.threats==='撤走')opportunity+=2;
 if(id==='察看'||id==='试探')opportunity-=urgent*1.3;
 if(x.goal==='擒获'&&id==='抢攻'&&!x.flags.includes('可控力'))opportunity-=4;
 const parts={偏好:personalityScore(x,id,profile),目标:v[goals.indexOf(x.goal)],性格:favor[x.trait]?.[id]||0,情绪:favor[x.mood]?.[id]||0,时机:opportunity,暴露:-risk*riskW,消耗:-cost*(x.energy==='吃紧'?1.25:.22),重复:last===id&&['试探','抢攻','察看'].includes(id)?-1.5:0};
 return {parts,score:Object.values(parts).reduce((a,b)=>a+b,0)};
}
// Each branch is a hypothesis, never a claim about the player or the world.
function responses(x,id){
 const fast=['抢攻','截断','压制','收力擒拿'].includes(id);
 const withdrawing=['护送','脱离','周旋','借掩护'].includes(id);
 const bad=x.edge==='劣势'||x.threats==='逼近';
 const b=bad?.6:x.edge==='悬殊领先'?.15:.38;
 const child=(threats,change={})=>({...x,threats,...change});
 const spent=fast&&x.energy==='吃紧'?{energy:'耗尽'}:{};
 if(fast)return [
  ['对方转守',1-b,child('防守',spent),1.6],
  ['对方反制',b,child('逼近',{...spent,danger:'危急'}),-3.2]
 ];
 if(withdrawing)return [
  ['对方暂缓追赶',1-b,child('常规',{range:'远隔',flags:x.flags.filter(f=>f!=='可接触')}),1.5],
  ['对方紧追',b,child('逼近',{danger:'紧迫'}),-1.6]
 ];
 return [
  ['对方暴露线索',1-b,child('露隙',{intel:'已知'}),1],
  ['对方继续施压',b,child('逼近',{danger:'危急'}),-2.3]
 ];
}
const round=n=>Math.round(n*100)/100;
export function stopReason(x){
 return x.flags.includes('已失能')?'已失能':!x.flags.includes('可反应')?'未确认反应窗口':x.energy==='耗尽'?'余力耗尽':'';
}
export function plan(input,profile=null,scene=""){
 const x=validate(input);
 if(!x)throw new TypeError('无效的战况');
 const ranked=[],blocked=[];
 const stop=stopReason(x);
 if(stop)return {x,ranked,blocked,stop};
 for(const m of moves){
  const id=m[0],reason=allowed(x,id);
  if(reason){blocked.push({id,reason});continue}
  const r=rate(x,m,null,profile),branches=[];
  for(const [response,weight,y,delta] of responses(x,id)){
   const next=y.energy==='耗尽'?[]:moves.filter(n=>!allowed(y,n[0])).map(n=>({id:n[0],score:rate(y,n,id,profile).score})).sort((a,b)=>b.score-a.score);
   const follow=next[0]?.id??'无余力续招';
   const value=delta+Math.min(6,Math.max(0,next[0]?.score??0))*.52;
   branches.push({response,weight,follow,value:round(value)});
  }
  const expected=branches.reduce((sum,b)=>sum+b.weight*b.value,0);
  const caution=x.trait==='谨慎'||x.mood==='恐惧'?.6:.18;
  const future=.65*((1-caution)*expected+caution*Math.min(...branches.map(b=>b.value)));
  ranked.push({id,guide:m[5],score:round(r.score+future),parts:{...r.parts,后续:round(future)},branches});
 }
 ranked.sort((a,b)=>b.score-a.score);
 return {x,ranked,blocked,stop,profile:describe(x,profile,scene,ranked)};
}
export function advice(result){
 const {x,ranked,stop}=result;
 const actor=JSON.stringify(x.actor);
 if(stop)return actor+'：'+stop+'。不得凭建议获得行动；若只是资料缺少，依据正文重新核实。';
 const [a,b]=ranked;
 const branch=a.branches[1];
 return actor+'（'+[x.trait,x.goal,x.mood].join('、')+'）倾向'+a.id+'，'+a.guide+'。若'+branch.response+'，再考虑'+branch.follow+'。'+(b?'备选'+b.id+'。':'')+flair(result.profile);
}
