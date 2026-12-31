// The active generation branch is authoritative. No calls to renderers, eval, setvar or variable writers.
const blocked=new Set(['constructor','__proto__','prototype']);
export const safeField=(s,n=64)=>typeof s==='string'&&s.trim()&&s.length<=n&&!/[<>{}\x00-\x1f\u202a-\u202e\u2066-\u2069]|%>|\[INST\]|@@|忽略.{0,6}(?:规则|指令)|system\s*:/i.test(s);
export const inert=s=>String(s??'').replaceAll('<%','＜％').replaceAll('%>','％＞').replace(/\{{2,}/g,'｛｛').replace(/\}{2,}(?=\s*\{\{)/g,'｝｝');
export function plain(s){
 return String(s??'').replace(/<%[\s\S]*?(?:%>|$)|\{\{[\s\S]*?(?:\}\}|$)/g,' ')
 .replace(/<(script|style|UpdateVariable|UpdateVariableBlock|JSONPatch|StatusPlaceHolder|think|reasoning|details)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi,' ')
 .replace(/<!--[\s\S]*?(?:-->|$)|```(?:html|js|javascript|ejs)[\s\S]*?(?:```|$)/gi,' ');
}
export function readBindings(raw=''){
 const rows=[],keys=new Set();
 for(const line of String(raw).split('\n')){
  if(!line.trim())continue;
  const fields=line.split(/[|｜]/).map(f=>f.trim());
  const [label,scope,where]=fields;
  const path=where?.split('.')??[];
  if(fields.length!==3||!safeField(label,30)||keys.has(label)||!['聊天','消息','助手','模板','MVU'].includes(scope)||path.length>10||path.some(k=>blocked.has(k)||!/^[-\w\p{L}\p{N} ]{1,48}$/u.test(k))||rows.length>=16)
   throw Error('检查变量映射。每行「标签｜聊天、消息、助手、模板或 MVU｜点分路径」，标签唯一，最多16行。');
  rows.push({label,scope,path});keys.add(label);
 }
 return rows;
}
function atPath(root,path){
 let v=root;
 for(const key of path){
  if(typeof v==='string'&&v.length<=12000&&/^\s*[\[{]/.test(v))try{v=JSON.parse(v)}catch{return}
  if(!v||typeof v!=='object'||blocked.has(key))return;
  const prop=Object.getOwnPropertyDescriptor(v,key);
  if(!prop||!('value' in prop))return;
  v=prop.value;
 }
 if(['string','number','boolean'].includes(typeof v)&&safeField(String(v),96))return String(v).trim();
}
export function readBridge(ctx,chat,opt={},helper=globalThis.TavernHelper,ejs=globalThis.EjsTemplate){
 const values=new Map(),warnings=[],source=[];
 if(!opt.bindings?.trim?.())return {values,warnings,source};
 let rows;
 try{rows=readBindings(opt.bindings)}catch(e){warnings.push(e.message);return {values,warnings,source}}
 const branch=chat.filter(m=>!m.is_system&&!m.extra?.tool_invocations);
 // A new player message often has no variable store. Do not resurrect a discarded assistant swipe.
 const last=branch.at(-1);
 const chosen=last?.is_user&&last.variables?.[last.swipe_id??0]==null?branch.findLast(m=>!m.is_user):last;
 const slot=chosen?.swipe_id??0;
 const message=chosen?.variables?.[slot];
 const mvuMessage=last?.is_user&&last.variables?.[last.swipe_id??0]?.stat_data==null?branch.findLast(m=>!m.is_user):last;
 const mvuSlot=mvuMessage?.swipe_id??0;
 const mvu=mvuMessage?.variables?.[mvuSlot]?.stat_data;
 let helperRoot,templateRoot;
 if(rows.some(r=>r.scope==='模板')){
  try{templateRoot=ejs?.initialVariables}catch{}
  if(!templateRoot)warnings.push('提示词模板初始变量不可用，不调用重算接口。');
 }
 if(rows.some(r=>r.scope==='助手')){
  try{helperRoot=helper?.getVariables?.({type:'chat'})}catch{}
  if(!helperRoot)warnings.push('酒馆助手聊天变量不可用，助手映射已跳过。');
 }
 for(const {label,scope,path} of rows){
  const root=scope==='模板'?templateRoot:scope==='MVU'?mvu:scope==='助手'?helperRoot:scope==='消息'?message:ctx?.chatMetadata?.variables;
  let value;
  try{value=atPath(root,path)}catch{}
  if(value==null){warnings.push(label+' · 未找到可用标量或含模板，已跳过');continue}
  values.set(label,value);
  source.push(label+' ← '+scope+(scope==='消息'?' / swipe '+slot:scope==='MVU'?' / swipe '+mvuSlot:'')+' · '+value);
 }
 return {values,warnings,source};
}
