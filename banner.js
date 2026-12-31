import {parse,recordText} from './core.js';
import {plain,safeField} from './bridge.js';
import {formatPolicy} from './adapt.js';

export const bannerRule='战斗时可在同一条 CDS 注释根对象加 "v":[地点,甲名,甲特征,乙名,乙特征]。仅填开打前已公开的对阵双方和可见特征或体系，各≤16字，未知特征或地点填空串，双方不明省略v。禁止剧透、胜率和隐情。正文不加面板。';
const enabled=o=>['on','auto'].includes(o.mode)&&['full','slim'].includes(o.banner);
function lineup(v){
 if(!Array.isArray(v)||v.length!==5||!v.every(t=>t===''||safeField(t,16)))return null;
 const a=v.map(t=>t.trim());
 return a[1]&&a[3]&&a[1]!==a[3]?a:null;
}

// Optional user-authored opening. A strict-format card needs no output changes.
function declared(text){
 const match=text.match(/【对阵[｜|]([^【】\n]{1,84})】/);
 return match?lineup(match[1].split(/[｜|]/)):null;
}

// This projection never reads tactical flags, plans, mapped variables or private stats.
export function openings(chat,opt,card){
 const rows=new Map();
 if(!enabled(opt))return rows;
 const records=opt.log!==false&&!formatPolicy(chat,opt,card);
 let round=0,marked=false,stop=false,known=null;
 for(const [i,m] of chat.entries()){
  if(!m||m.is_system||m.extra?.tool_invocations)continue;
  if(m.is_user){
   const text=plain(m.mes);
   stop=text.includes('【停战】');
   if(stop)round=0;
   known=declared(text);
   marked=!stop&&(/【交锋】|【战场】|【跨界】/.test(text)||!!known);
   continue;
  }
  if(stop){stop=false;known=null;continue}
  let entry;
  if(records){
   const raw=recordText(m);
   if(raw)for(const match of raw.matchAll(/<!--CDS:([\s\S]{1,4096}?)-->/g))entry=parse(match[1]);
  }
  const cast=opt.banner==='full'?(known||lineup(entry?.v)):null;
  if(entry?.s==='战'||marked||cast||(round&&entry?.s==='止')){
   rows.set(i,{round:++round,cast});
  }
  if(entry?.s==='止'||!records)round=0;
  marked=false;known=null;
 }
 return rows;
}

function piece(tag,cls,txt){
 const node=document.createElement(tag);
 node.className='cds-'+cls;
 if(txt)node.textContent=txt;
 return node;
}
function side(name,hint,dir){
 const node=piece('div','side cds-'+dir);
 node.append(piece('strong','name',name));
 if(hint)node.append(piece('span','trait',hint));
 return node;
}
export function makeBanner({round,cast}){
 const root=piece('div','duel'+(cast?'':' cds-slim'));
 root.setAttribute('role','group');
 root.setAttribute('aria-label','交锋 '+round);
 const label=piece('div','folio');
 label.append(piece('span','count','交锋  '+String(round).padStart(2,'0')));
 if(cast?.[0])label.append(piece('span','venue',cast[0]));
 root.append(label);
 if(!cast)return root;
 const [,a,ta,b,tb]=cast;
 const body=piece('div','pair');
 const seal=piece('div','seal');
 // Static geometry only. Card data is assigned through textContent.
 seal.innerHTML='<svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor"><circle cx="50" cy="50" r="36" opacity=".42"/><circle cx="50" cy="50" r="40" stroke-dasharray="1 5.28"/><path d="M50 0 54 10 50 20 46 10ZM50 80 54 90 50 100 46 90ZM0 50 10 47 20 50 10 53ZM80 50 90 47 100 50 90 53Z" fill="currentColor" stroke="none"/><path d="M50 20 80 50 50 80 20 50Z" opacity=".55"/></svg>';
 seal.append(piece('span','vs','VS'));
 body.append(side(a,ta,'left'),seal,side(b,tb,'right'));
 root.append(body);
 return root;
}
function paint(text,row){
 const prev=text.previousElementSibling;
 const old=prev?.classList.contains('cds-duel')?prev:null;
 if(!row){old?.remove();return}
 const stamp=JSON.stringify(row);
 if(old?.dataset.cdsRow===stamp)return;
 const node=makeBanner(row);
 node.dataset.cdsRow=stamp;
 if(old)old.replaceWith(node);else text.before(node);
}

// A streaming reply can start before its metadata exists. Show only a divider
// or the player's own lineup until the selected swipe is finalized.
let pending=null;
export function expectBanner(c,opt,out,type){
 pending=null;
 if(!enabled(opt)||out.kind!=='战斗'||!out.triggered||type==='continue')return;
 const user=c.chat?.findLast(m=>!m.is_system&&!m.extra?.tool_invocations);
 if(!user?.is_user)return;
 const text=plain(user.mes),known=declared(text);
 if((out.policy||opt.log===false)&&!known&&!/【交锋】|【战场】|【跨界】/.test(text))return;
 pending={cast:opt.banner==='full'?known:null,id:c.chatId,meta:c.chatMetadata,index:c.chat.length,round:(out.state?.round||0)+1};
}
export function mountBanners(ctx,options){
 const c=ctx();
 const bind=(key,fn)=>{if(c.eventTypes[key])c.eventSource.on(c.eventTypes[key],fn)};
 let queued=false;
 function render(){
  queued=false;
  const box=document.getElementById('chat');
  if(!box)return;
  const live=ctx(),o=options();
  if(!enabled(o)){
   box.querySelectorAll('.cds-duel').forEach(n=>n.remove());
   return;
  }
  const rows=openings(live.chat??[],o,live.characters?.[live.characterId]);
  for(const el of box.querySelectorAll('.mes[mesid]')){
   const text=el.querySelector('.mes_text');
   if(text)paint(text,rows.get(Number(el.getAttribute('mesid'))));
  }
 }
 function reset(){
  pending=null;
  if(!queued){queued=true;(globalThis.requestAnimationFrame??queueMicrotask)(render)}
 }
 bind('STREAM_TOKEN_RECEIVED',()=>{
  if(!pending)return;
  const live=ctx(),p=pending;
  if(p.id!==live.chatId||p.meta!==live.chatMetadata||!enabled(options())){pending=null;return}
  const m=live.chat?.[p.index];
  if(!m||m.is_user||m.is_system||m.extra?.tool_invocations)return;
  const text=document.querySelector('#chat .mes[mesid="'+p.index+'"] .mes_text');
  if(text){paint(text,{round:p.round,cast:p.cast});pending=null}
 });
 for(const event of ['CHARACTER_MESSAGE_RENDERED','MESSAGE_EDITED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_DELETED','MORE_MESSAGES_LOADED','GENERATION_ENDED','GENERATION_STOPPED'])bind(event,reset);
 return {reset};
}
