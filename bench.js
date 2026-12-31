import {review,proposalText} from './advisor.js';
export function bench(root){
 const packet={actors:[{id:'N1',name:'迟音',state:{flags:['可反应','可移动']},card:['能让摸过的金属重复上一声，不能改变音色。']}],facts:[],rules:'双响是换岗信号。',recent:[{text:'她已经摸过铜钟。钟刚响了一声。守卫正在楼梯下，楼门未关。'}]};
 const cases=[
  ['原有条件','她已经摸过铜钟。钟刚响了一声。守卫正在楼梯下，楼门未关。',true],
  ['没有碰钟','钟刚响了一声。守卫正在楼梯下，楼门未关。',true],
  ['无法移动','钟刚响了一声。守卫正在楼梯下，楼门未关。',false]
 ];
 const first={act:'让铜钟重复刚才的报时，试着让楼下守卫误以为该换岗。',needs:[],basis:['摸过铜钟','重复上一声','双响是换岗信号'],risk:'守卫可能辨出时间不对。',reply:'若守卫上楼确认',next:'先听脚步，放弃继续敲钟。'};
 const second={act:'从楼门侧边移到守卫视线之外，等待巡逻间隙。',needs:['可移动'],basis:['楼门未关'],risk:'楼梯会暴露脚步。',reply:'若守卫停下倾听',next:'停在门旁，不强行通过。'};
 const proposals={plans:[{id:'N1',options:[first,second]}]};
 const buttons=node('div','row'),layout=node('div','lab'),left=node('div','verdict'),result=node('div','verdict'),draft=node('textarea');
 draft.rows=16;draft.value=JSON.stringify(proposals,null,2);
 const info=node('div'),label=node('div','cds-top','钟楼换岗'),editor=node('details');
 editor.append(node('summary','','编辑模拟副模型返回值'),draft);
 left.append(label,info,editor);layout.append(left,result);root.append(buttons,layout);
 function render(){
  const x=review(draft.value,packet),opts=x.accepted[0]?.options||[];
  result.replaceChildren(node('small','','校验结果 · '+opts.length+' 条可用'),node('div','headline',opts.length?(opts[0].act===second.act?'改用备选':'提案可供复核'):'回到正文推演'));
  for(const [i,o] of opts.entries()){
   result.append(node('div','fork',(i?'备选　':'首选　')+o.act),node('small','','依据 · '+o.basis.join(' / ')),node('small','','代价 · '+o.risk));
  }
  for(const r of x.rejected)result.append(node('div','cds-gap','未通过 · '+r));
  if(opts.length){const d=node('details');d.append(node('summary','','查看交给正文的提示'),node('pre','',proposalText(x)));result.append(d)}
 }
 function set(i){
  const [,text,movement]=cases[i];packet.recent[0].text=text;
  packet.actors[0].state.flags=movement?['可反应','可移动']:['可反应'];
  info.replaceChildren(node('p','cds-gap',packet.actors[0].card[0]+packet.rules),node('div','fork',text),node('small','','已知条件 · '+packet.actors[0].state.flags.join('、')));
  for(const [j,b] of [...buttons.children].entries())b.classList.toggle('active',j===i);
  render();
 }
 for(const [i,c] of cases.entries()){
  const b=node('button','',c[0]);b.onclick=()=>set(i);buttons.append(b);
 }
 draft.oninput=render;set(0);
}
