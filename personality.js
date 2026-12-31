// Rules are read-only. No text from the source card is copied to the prompt.
const motifs={
 演出:[/戏剧性|表演欲|仪式感|华丽登场|爱出风头|戏剧效果|theatrical|showmanship/i,{周旋:2.6,试探:1.8,抢攻:-1.4},'若有余裕，利用现成节奏或视线安排一次亮相；不凭空延长时间'],
 藏锋:[/藏拙|隐藏实力|隐藏身份|隐瞒能力|不愿暴露|低调行事|conceal.{0,8}power/i,{借掩护:2.5,试探:2,抢攻:-1.3},'尽量用普通手段完成任务，考虑旁人能看出什么'],
 克制:[/不杀|不愿伤人|手下留情|非致命|不伤无辜|拒绝杀戮|pacifist|non.lethal/i,{收力擒拿:3,压制:2,抢攻:-2.4},'遵守原有伤害底线；没有收力条件时不可假设精准控制'],
 求知:[/好奇心|研究对手|看穿招式|分析癖|热衷分析|求知欲|inquisitive/i,{试探:3.4,察看:2,抢攻:-1.5},'只验证一个能改变决策的猜想，区分证据与误判'],
 守护:[/保护欲|守护同伴|保护同伴|护短|舍身相护|protective/i,{护送:3,压制:1.8,截断:1.2},'留意已在场且确实关心的人，允许牺牲追击机会'],
 速决:[/速战速决|速决|直取要害|绝不拖延|讨厌拖延|ends fights quickly/i,{抢攻:3.3,截断:2,周旋:-2,试探:-1},'条件成熟时直接结束交锋，别为展示招式额外送出机会'],
 惜命:[/惜命|生存至上|保命第一|胆小怕死|self.preservation/i,{脱离:3.4,借掩护:2,抢攻:-2},'给自己保留可达的退路，不把撤离自动写成成功'],
 争胜:[/好胜心|追求胜利|渴望强敌|追求强敌|堂堂正正|享受决斗|duelist/i,{抢攻:2.3,试探:1,脱离:-1},'若情境允许，优先以本人擅长的方式正面较量']
};
export const motiveList=Object.keys(motifs);
const schools={
 声音:/操[纵控]声音|转移声源|转移声音|复制声响|复制声音|传递声音|声音操控|声源转移|模仿声音|重放声音|声音转移|复制.{0,5}振动/,
 影子:/操[纵控]影子|影子互换|影子交换|操影|影遁|影子操控|控影/,
 冰冻:/冻结水|冻结液体|结冰术|控冰|操[纵控]冰|冰冻术|凝水成冰/,
 位移:/瞬间移动|瞬移|短距离传送|交换位置|位置交换|空间跳跃/,
 丝线:/操[纵控]丝线|操[纵控]金属丝|控线术|操丝|线偶术/,
 光线:/操[纵控]光线|折射光线|改变光路|光线折射|控光术/,
};
export const schoolList=Object.keys(schools);
function matchIn(text,re){
 for(const piece of text.split(/[。.!?！？；;，,\n]/)){
  const m=re.exec(piece);
  if(m&&!/(?:并不|无法|不能|从不|不会|没有|讨厌|厌恶|失去|拒绝|不擅长|不再|不喜欢|不具备|无|非|not |never |cannot ).{0,5}$/i.test(piece.slice(0,m.index)))return true;
 }
 return false;
}
export function extract(text){
 const raw=String(text??'').slice(0,5000);
 return {motives:motiveList.filter(m=>matchIn(raw,motifs[m][0])).slice(0,4),schools:schoolList.filter(k=>matchIn(raw,schools[k])).slice(0,2)};
}
export function cardFor(card,actor){
 const d=card?.data??card;
 const name=String(d?.name||card?.name||'').trim();
 if(!actor||!name||name!==actor.trim())return extract('');
 return extract([d?.personality,d?.description].join('\n'));
}
export function overrides(raw){
 const map=new Map();
 for(const line of String(raw??'').split('\n')){
  if(!line.trim())continue;
  const [who,values,...rest]=line.split(/[|｜]/).map(s=>s.trim());
  const words=[...new Set((values||'').split(/[、,，\s]+/).filter(Boolean))];
  if(!who||who.length>24||!words.length||rest.length||map.has(who)||map.size>=12||words.some(w=>![...motiveList,...schoolList,'清空'].includes(w)))throw Error('档案格式或标签无效，请核对角色名、重复行与标签。');
  const motives=words.filter(w=>motiveList.includes(w)),schools=words.filter(w=>schoolList.includes(w));
  if(motives.length>4||schools.length>2||(words.includes('清空')&&words.length!==1))throw Error('每人最多四种偏好、两类能力；清空请单独写。');
  map.set(who,{motives,schools});
 }
 return map;
}
export function personalityScore(x,id,profile){
 if(!profile?.motives?.length)return 0;
 let n=0;
 for(const m of profile.motives){
  if(!Object.hasOwn(motifs,m))continue;
  if((m==='演出'||m==='求知')&&(x.danger==='危急'||x.energy==='吃紧'))continue;
  if(m==='守护'&&x.goal!=='护送')continue;
  if(m==='求知'&&x.intel==='已知')continue;
  n+=motifs[m][1][id]??0;
 }
 return Math.max(-4,Math.min(4,n));
}
// Every proposal needs a known power AND a scene cue. An affordance never grants eligibility.
const affordances=[
 ['声音',/钟声|铃声|回声|报时声|脚步声|敲击声/,'试探 周旋 护送 脱离 借掩护','让已有声响的时机或方位产生歧义','若对方同时看清声源，误导可能失败'],
 ['声音',/哨声|暗号|信号声/,'试探 周旋 压制 截断 护送','考虑让既有信号出现一次偏差','须已知道信号含义且能力能作用于它'],
 ['影子',/路灯|灯光|斜阳|火把|月光/,'周旋 试探 脱离 借掩护 护送','改变站位，利用既有光源改变投影位置','先核对影子是否真的相接，不能凭空控光'],
 ['冰冻',/积水|水洼|水面|雨水/,'压制 周旋 护送 脱离 截断','若允许局部冻结，改变一处落脚条件','自身或同伴也可能受影响'],
 ['位移',/门口|走廊|桥头|出口|拐角/,'截断 抢攻 压制 周旋 护送 脱离','把已有通道的另一处位置当作候选落点','核对距离、视野及携带限制，不可默许带人'],
 ['丝线',/栏杆|柱子|门把手|桥墩/,'压制 试探 收力擒拿 周旋','检查已有固定点能否改变牵引方向','没有布线时间或固定强度不足就放弃'],
 ['光线',/镜面|镜子|玻璃|水面/,'试探 抢攻 护送 借掩护 周旋','尝试只改变一个观察角度的可见信息','反射角不合或对方不靠视觉则放弃']
];
export function describe(x,profile,scene,ranked){
 const motives=profile?.motives??[],schoolsFound=profile?.schools??[];
 const tips=motives.filter(m=>Object.hasOwn(motifs,m)&&!((m==='演出'||m==='求知')&&(x.danger==='危急'||x.energy==='吃紧'))&&(m!=='守护'||x.goal==='护送')).map(m=>motifs[m][2]).slice(0,2);
 const ideas=[];
 for(const r of ranked.slice(0,2))for(const [power,re,ids,method,limit] of affordances){
  if(!schoolsFound.includes(power)||!ids.split(' ').includes(r.id))continue;
  const pieces=String(scene??'').slice(-1200).split(/[。！？；，,\n]/).filter(p=>re.test(p));
  const piece=pieces.at(-1);
  if(!piece||/熄灭|消失|没有|不存在|断裂|不再|破碎|摧毁|想象|假如|如果|假设|碎了|熄了|干涸|失去|回忆|未见|消散|停止|停了|不见|关掉|无光|听不见|看不见/.test(piece))continue;
  const cue=piece.match(re)[0];
  ideas.push({action:r.id,power,cue,method,limit});
 }
 return {motives,schools:schoolsFound,tips,idea:ideas[0]??null};
}
export function flair(p){
 if(!p||!p.motives.length&&!p.idea)return '';
 const a=p.idea;
 return (p.tips.length?'倾向参考：'+p.tips.join('。')+'。':'')+(a?'仅当原能力、对象与代价均允许，且现场仍有'+a.cue+'，可在'+a.action+'时借'+a.power+'尝试：'+a.method+'。'+a.limit+'。不得扩展能力。':'');
}
