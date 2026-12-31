import {calibrate,consult} from './calibration.js';
import {readBridge} from './bridge.js';
export function fieldDemo(root){
 const row=(body,...z)=>({mes:body+'<!--CDS:'+JSON.stringify({s:'战',d:[],z})+'-->'});
 const baseHistory=[
  row('洛一掌打穿了砖墙。',['力','洛','常态','攻击','徒手','通过','砖墙','打穿了砖墙']),
  row('洛全力再试，城门纹丝未动。',['力','洛','常态','攻击','徒手','极限失败','城门','城门纹丝未动']),
  row('解放后的洛仍以徒手，一击打穿了城门。',['力','洛','解放','攻击','徒手','通过','城门','打穿了城门']),
  row('从幕外射入的追踪箭停在幕壁，南桥的桥面塌陷，马车只得折返。',['术','追踪箭','拒飞幕','幕外射入','传递','阻断','停在幕壁'],['界','南桥','发生','桥面塌陷','马车无法过桥','马车只得折返'])
 ];
 const branches=[
  ['常态','石墙','幕外射入',0,'他能打穿石墙吗？','砖墙和城门之间还缺一次同条件实绩。'],
  ['切换形态','城门','幕外射入',1,'他能打穿城门吗？','重抽切到解放状态。常态的失败记录仍在，不能用来否定解放状态。'],
  ['转入幕内','砖墙','幕内射出',0,'从幕内出手呢？','条件改变，传递环节需重新核验。没有匹配先例也不表示自动穿透。'],
  ['战力漂移','城门','幕外射入',0,'常态突然打穿城门？','后一条记录与已知全力失败冲突。保留旧边界，等待核对。'],
  ['修复南桥','砖墙','幕外射入',0,'战后道路是否可用？','修复证据解除了南桥的通行影响。切回前一分支，塌陷仍然存在。']
 ];
 const choices=node('div','row'),grid=node('div','lab'),left=node('div','verdict'),right=node('div','verdict');
 grid.append(left,right);root.append(choices,grid);
 function select(i){
  const [,target,condition,slot,question,foot]=branches[i];
  const history=baseHistory.slice();
  if(i===3)history.push(row('洛回到常态，徒手打穿了城门。',['力','洛','常态','攻击','徒手','通过','城门','打穿了城门']));
  if(i===4)history.push(row('工匠修复南桥，马车恢复通行。',['界','南桥','解除','桥面塌陷','桥面重建','马车恢复通行']));
  const message={mes:'继续',swipe_id:slot,variables:['常态','解放'].map(形态=>({stat_data:{洛:{形态}}}))};
  const bridge=readBridge({},[message],{bindings:'洛.形态｜消息｜stat_data.洛.形态'});
  const form=bridge.values.get('洛.形态'),r=calibrate(history,{scales:'攻击=木门<砖墙<石墙<城门'}, {},bridge);
  left.replaceChildren(node('small','','模拟聊天 · '+history.length+' 条'),node('div','headline',question));
  for(const [j,m] of history.entries())left.append(node('div','cds-gap','#'+(j+1)+'　'+m.mes.split('<!--')[0]));
  left.append(node('small','fork',bridge.source[0]));
  right.replaceChildren(node('small','','攻击轴　木门 ＜ 砖墙 ＜ 石墙 ＜ 城门'),node('div','headline',form+' · '+target),
   node('div','fork',consult(r,'力|洛|'+form+'|攻击|徒手|'+target)),node('small','cds-gap','追踪箭 × 拒飞幕 · '+condition),
   node('div','fork',consult(r,'术|追踪箭|拒飞幕|'+condition+'|传递')),node('small','cds-gap','世界影响'),
   node('div','fork',r.ongoing[0]||'没有尚未解除的影响'));
  for(const warning of r.conflicts)right.append(node('div','cds-gap','冲突 · '+warning));
  right.append(node('small','cds-gap',foot));
  [...choices.children].forEach((b,j)=>b.classList.toggle('active',i===j));
 }
 branches.forEach((b,i)=>{const btn=node('button','',b[0]);btn.onclick=()=>select(i);choices.append(btn)});
 select(0);
}
