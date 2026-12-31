import {extract} from './personality.js';
import {enums,flags,labels,validate,plan} from './tactics.js';
import {preset} from './presets.js';
function node(tag,cls='',text=''){
 const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
}
export function showPlan(result){
 const {ranked,x,blocked,stop}=result;
 const panel=node('div','verdict');
 panel.append(node('small','',[x.actor,x.trait,x.goal,x.mood].join('  /  ')));
 if(stop){
  panel.append(node('div','headline','暂停行动建议'),node('div','',stop+'。缺少必要条件时，由正文核对当前局势。'));
  return panel;
 }
 const top=ranked[0];
 const p=result.profile;
 if(p&&(p.motives.length||p.schools.length))panel.append(node('small','cds-gap',[...p.motives,...p.schools].join(' · ')));
 if(p?.idea)panel.append(node('div','fork',p.idea.action+'时可考虑「'+p.idea.power+' × '+p.idea.cue+'」'+p.idea.method+'。'+p.idea.limit+'。'));
 panel.append(node('div','headline',top.id),node('div','',top.guide+'。'),node('small','cds-gap','两种可能的回应与下一步'));
 for(const b of top.branches){
  const row=node('div','fork',b.response+'  →  '+b.follow);
  row.append(node('em','','  · 权重 '+Math.round(b.weight*100)+'%'));panel.append(row);
 }
 panel.append(node('small','cds-gap','行动偏好 · 分数仅用于本次排序'));
 const lo=Math.min(0,...ranked.map(a=>a.score)),span=Math.max(1,top.score-lo);
 for(const r of ranked){
  const row=node('div','scoreline'),track=node('div','track'),bar=node('i');
  bar.style.width=(3+97*(r.score-lo)/span)+'%';bar.style.opacity=r===top?'1':'.55';track.append(bar);
  row.append(node('span','',r.id),track,node('b','',r.score.toFixed(2)));panel.append(row);
 }
 const more=node('details','cds-gap');
 more.append(node('summary','','查看分项与其他分支'));
 for(const r of ranked){
  more.append(node('div','',r.id),node('small','',Object.entries(r.parts).map(([k,v])=>k+' '+Number(v.toFixed(2))).join(' · ')),node('small','',r.branches.map(b=>b.response+' → '+b.follow).join(' / ')));
 }
 panel.append(more);
 if(blocked.length){
  const reasons=node('details');
  reasons.append(node('summary','','未满足条件的行动 · '+blocked.length));
  for(const r of blocked)reasons.append(node('small','',r.id+' · '+r.reason));panel.append(reasons);
 }
 return panel;
}
export function laboratory(root){
 const choices=node('div','row'),layout=node('div','lab'),left=node('div'),right=node('div');
 const fields=node('div','fields'),options=node('div','row'),controls={};
 for(const [key,values] of Object.entries(enums)){
  const label=node('label','',labels[key]),c=node(values?'select':'input');
  c.setAttribute('aria-label',labels[key]);
  if(values)for(const value of values)c.add(new Option(value,value));else c.maxLength=24;
  label.append(c);fields.append(label);controls[key]=c;
 }
 for(const f of flags){
  const l=node('label','tick'),input=node('input');input.type='checkbox';input.value=f;l.append(input,document.createTextNode(f));options.append(l);
 }
 const bio=node('textarea'),scene=node('textarea');
 bio.rows=2;scene.rows=2;bio.maxLength=500;scene.maxLength=500;
 bio.placeholder='例如：他喜欢戏剧性，能操控影子。';
 scene.placeholder='例如：桥头亮着路灯。';
 const bl=node('label','','试验用性格与能力'),sl=node('label','','试验用现场');
 bl.append(bio);sl.append(scene);
 left.append(fields,node('small','cds-gap','已确认的条件 · 缺失时不自动补全'),options,bl,sl,node('small','','两段文字只在试验台内生效，不随固定战况写入。'));
 layout.append(left,right);root.append(choices,layout);
 function read(){
  return validate({...Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.value])),flags:[...options.querySelectorAll('input:checked')].map(i=>i.value)});
 }
 function draw(){
  const x=read();right.replaceChildren(x?showPlan(plan(x,extract(bio.value),scene.value)):node('small','','请填写有效的 NPC 名称。'));
 }
 function load(x){
  bio.value=x.bio??'';scene.value=x.scene??'';
  for(const [k,c] of Object.entries(controls))c.value=x[k];
  for(const c of options.querySelectorAll('input'))c.checked=x.flags.includes(c.value);
  for(const b of choices.children)b.classList.toggle('active',b.textContent===x.title);
  draw();
 }
 for(const p of preset){
  const b=node('button','',p.title);b.type='button';b.onclick=()=>load(p);choices.append(b);
 }
 left.oninput=()=>{for(const b of choices.children)b.classList.remove('active');draw()};
 load(preset[1]);return {read,load};
}
