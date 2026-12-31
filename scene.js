import {plain} from './bridge.js';

const attack=/动起手来|打了?起来|交手|展开攻势|一拳击向|刺出一剑|迎面劈来|袭向|挥剑|拔刀|拔剑|出剑|斩向|斩下|一剑|挥拳|挥刀|格挡|袭来|交锋|突袭|偷袭|伏击|刺向|扑向|冲向|射向|出手(?!相助|帮忙|(?:很|真|十分)?(?:大方|阔绰))|轰向|轰击|开枪|扣动扳机|瞄准|砍向|迎战|追击|追杀|战斗开始|决斗|厮杀|打向|踢向|攻向|开战|反击|闪避|攻来|还击|释放火球|发动攻击|展开领域|领域展开|attack\b|strikes?\b|draws? (?:my |his |her )?sword|fires? at|斬り|襲い/i;
const cross=/跨世界|跨体系|不同(?:的)?(?:世界|力量体系)|异界来客|来自异界|诸天混战|跨作品|两个世界的/;
const systems=[/咒力|咒术师|领域展开/,/灵力|修仙者|金丹期|元婴期/,/查克拉|忍术/,/魔力|魔法师|魔法阵/,/原力|光剑/,/灵压|斩魄刀/];
const group=/队友|同伴|协同|联手|配合|围攻|夹击|掩护|分头|援护|包抄|多人混战/;
const spatial=/站位|高处|隔墙|走廊|通道|掩体|封路|坍塌|断桥|桥头|退路|遮挡|视线受阻|楼上/;
const mechanisms=/术式|结界|穿透|吸收|时停|时间停止|空间|无效化|免疫|反射|即死|灵魂|神识|领域|瞬移|再生|复活/;
const forced=/【交锋】|【推演】|【战场】|【跨界】|【对阵[｜|]/;
const text=m=>plain(m?.mes).replace(/<(analysis|thinking)\b[^>]*>[\s\S]*?(?:<\/\1>|$)|```[\s\S]*?(?:```|$)/gi,' ');

export function hasAction(line){
 return line.split(/[，,。！？；\n]/).some(part=>{
  if(/(?:谈论|谈起|说起|回忆|复盘|讨论|假如|如果|假设|要是|梦见|昨天|上次|曾经|是否|怎么写|讲解|教程|模拟一下|比赛录像)/.test(part))return false;
  return attack.test(part.replace(/(?:没有|并未|未曾|不要|不再|并不|不会|没敢|禁止|别|不能|不想|放弃|并没有|没|不)(?:再|敢|想|准备|打算|向我|继续|立刻)?(?:拔刀|拔剑|出手|开枪|反击|开战|交锋|决斗|偷袭|挥拳|攻击|挥刀|出剑|交手|打了?起来|挥剑)/g,''));
 });
}
function crossCue(s){
 return cross.test(s)||systems.filter(pattern=>pattern.test(s)).length>=2;
}
// Only inspect public text for the current encounter. Discarded swipes are never consulted.
export function sceneSignals(chat,opt,history,state){
 const recent=[];
 for(let i=chat.length-1;i>=0&&recent.length<2;i--){
  const m=chat[i];
  if(m.is_system||m.extra?.tool_invocations)continue;
  if(i<=history.lastStop&&!m.is_user)break;
  recent.unshift(m);
  if(i<=history.lastStop)break;
 }
 const last=recent.at(-1),input=last?.is_user?text(last):'';
 const explicitStop=input.includes('【停战】');
 const lines=recent.map(m=>text(m).slice(-900)).join('\n');
 const ended=history.lastStop>=0&&history.lastStop>=history.latest;
 const fresh=forced.test(input);
 const triggered=!explicitStop&&(fresh||hasAction(input.slice(-900))||
  (opt.battle!==false&&(state.active||(!ended&&opt.battle===true)||hasAction(lines))));
 const field=lines.includes('【战场】')||history.field;
 const team=group.test(lines);
 const terrain=field||team||spatial.test(lines);
 const special=mechanisms.test(lines);
 let shared=opt.crossWorld===true,reason=shared?'手动跨界':'';
 const detect=opt.crossMode==='auto'||(opt.crossMode==null&&opt.crossWorld==null);
 if(!shared&&!explicitStop&&(triggered||opt.mode==='on')){
  const start=state.active?Math.max(history.lastStop+1,history.first-1):Math.max(history.lastStop+1,chat.length-2);
  // A marker lasts through the fight. With logging disabled only the recent exchange is available.
  for(let i=chat.length-1;i>=start;i--){
   const m=chat[i];
   if(m.is_system||m.extra?.tool_invocations)continue;
   const s=text(m);
   if(m.is_user&&s.includes('【跨界】')){shared=true;reason='跨界标记';break}
   if(detect&&crossCue(s.slice(-1800))){shared=true;reason='跨界线索';break}
  }
  if(detect&&!shared&&crossCue(lines)){shared=true;reason='体系线索'}
 }
 return {lines,explicitStop,triggered,shared,reason,team,terrain,field,special};
}
