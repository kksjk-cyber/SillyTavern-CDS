// Small static packer for this project's named ES module imports. No runtime loader.
import {readFileSync,writeFileSync} from 'node:fs';
import {panel} from './panel.js';
const read=f=>readFileSync(f,'utf8');
const modules=new Map();
function inline(file){
 if(modules.has(file))return;
 const source=read(file);
 const deps=source.replace(/^import \{([^}]+)\} from '\.\/([\w-]+\.js)';$/gm,(_,keys,path)=>{
  inline(path);
  return 'const {'+keys+'}=lib["'+path+'"];';
 });
 const names=[...deps.matchAll(/^export (?:function|const) (\w+)/gm)].map(m=>m[1]);
 modules.set(file,'lib["'+file+'"]=(()=>{\n'+deps.replace(/^export /gm,'')+'\nreturn {'+names.join(',')+'};})();');
}
inline('director.js');
const body=[...modules.values()].join('\n').replace(/<\/script/gi,'<\\/script');
const fields=panel.slice(panel.indexOf('<div class="cds-basic'),panel.indexOf('<small data-id="summary"'));
const file=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CDS 0.8 · 交锋试用</title>
<style>
${read('style.css')}
*{box-sizing:border-box}body{color:#eff4fc;background:radial-gradient(ellipse at 8% 0,#20364a,transparent 55%),#101522;margin:0;min-height:100vh;font:16px/1.65 system-ui,"Noto Sans CJK SC",sans-serif;color-scheme:dark}
main{max-width:1060px;margin:auto;padding:clamp(16px,4vw,42px)}header{margin:0 0 24px}header b{color:#91dccc;font:600 13px monospace;letter-spacing:.14em}
h1{font:700 clamp(24px,4vw,34px)/1.3 "Noto Serif CJK SC",serif;margin:12px 0}p{margin:0}header p,footer,small{font-size:14px;color:#b4c3d5}
section{display:grid;gap:22px;grid-template-columns: minmax(0,1fr) minmax(0,1.24fr);align-items:start}
article{min-width:0;border-radius:18px;border:1px solid #93b5db35;background:#131e2def;padding:clamp(14px,2.5vw,24px)}
h2{font:600 16px/1.5 system-ui;margin:0 0 16px}#scenes{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px}
#scenes button{min-height:35px;font-size:13px;padding:6px 12px;border-radius:18px}
#scenes button[aria-pressed=true]{background:#96e4da;color:#122733}
textarea{resize:vertical}#result{font:700 17px/1.6 system-ui;color:#a1e2de}#summary{margin:0 0 21px;color:#bed0e9;font-size:14px}
#story{font:17px/1.95 "Noto Serif CJK SC",serif;white-space:pre-line}
#notice{display:block;margin:10px 0 18px}#prompt{padding:12px;background:#0e1422;border-radius:10px;overflow-wrap:anywhere}
footer{margin:18px 0 0}#summary,#story{overflow-wrap:anywhere}
@media(max-width:760px){section{grid-template-columns:1fr;gap:12px}header{margin-bottom:14px}}
</style>
<main><header><b>CDS　/　0.8.0</b><h1>这一轮需要哪些战斗规则？</h1><p>试着切换场景，或自己写一段动作。右侧会显示插件实际生成的提示和长度。</p></header>
<section><article class="cds-ui"><h2>当前聊天</h2>${fields}
<small id="notice">这里已选自动识别。实装后，新聊天默认关闭。</small>
<div id="scenes"><button>单挑</button><button>跨界</button><button>多人战场</button><button>日常</button><button>自定义</button></div>
<label>玩家输入<textarea id="input" rows="4" maxlength="1800"></textarea></label>
<small>可用【交锋】、【跨界】、【战场】、【停战】指定本轮。</small></article>
<article class="cds-ui"><div aria-live="polite"><div id="result"></div><div id="summary"></div></div>
<div id="opening"></div><p id="story"></p><small id="notice2"></small>
<details><summary>查看实际提示词</summary><pre id="prompt"></pre></details></article></section>
<footer>离线试用 · 不读取酒馆，不保存设置，不发送请求。场景判定与卡片使用插件代码，示例正文和人名预先编写。字符数不等于 token 数。</footer></main>
<script>
'use strict';
const lib={};
${body}
const {direct}=lib['director.js'],{makeBanner}=lib['banner.js'],{settings,quickKeys}=lib['settings.js'];
const el=id=>document.getElementById(id),setting=id=>document.querySelector('[data-id="'+id+'"]');
const buttons=[...document.querySelectorAll('#scenes button')];
const examples=[
 ['我拔剑斩向对手。',['北境钟楼','久世朔','居合剑术','白榆','短刀'],'钟声还没散，白榆就撤了半步。刀尖挑起他一缕袖线，剑锋擦着她的发梢过去。'],
 ['修仙者拔剑斩向咒术师。',['旧城南门','洛','修仙者','澄','咒术师'],'剑气穿过了帐。澄这才明白，隔绝咒力的那层薄膜，没能把剑下卷起的碎石挡在外面。'],
 ['【战场】我和同伴在桥头围攻追兵。',['断桥','旅人一行','桥头','追兵','桥面'],'桥板断裂的响声吞掉了那句暗号。洛等了半息，没听见回应，便把横在桥上的长枪又往下压了一寸。'],
 ['今天喝茶吗？',null,'白榆给你腾了个位置。“茶还烫，先吃块点心？”'],
 ['【对阵｜石桥｜甲｜长枪｜乙｜短剑】',null,'']
];
let choice=0;
function draw(){
 const o=settings({...settings(),...Object.fromEntries(quickKeys.map(k=>[k,setting(k).value]))});
 const input=el('input').value;
 const out=direct([{mes:input,is_user:true}],o);
 el('result').textContent=out.kind+'　·　'+out.prompt.length+' 字符';
 el('summary').textContent=out.modules?.join('　/　')||'本轮未加载战斗规则';
 el('prompt').textContent=out.prompt||'没有注入内容';
 const current=examples[choice],slot=el('opening');
 const rows=lib['banner.js'].openings([{is_user:true,mes:input},{mes:''}],o);
 slot.replaceChildren();
 if(o.banner!=='off'&&out.kind==='战斗'){
  const cast=rows.get(1)?.cast||current[1];
  if(cast||choice!==4||rows.size)slot.append(makeBanner({round:1,cast:o.banner==='full'?cast:null}));
 }
 el('story').textContent=current[2];
 el('notice2').textContent=(choice===4?'自定义只显示规则与手写对阵。':'上方为预写正文。')+(o.engine==='advisor'?'离线不连接副模型。':'');
 el('notice').textContent=o.engine==='advisor'?'正式使用需另行选择连接并启动。':'试用不影响你的酒馆设置。';
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===choice)));
}
quickKeys.forEach(k=>setting(k).onchange=draw);
setting('mode').value='auto';
buttons.forEach((b,i)=>b.onclick=()=>{choice=i;el('input').value=examples[i][0];draw()});
el('input').oninput=()=>{choice=4;draw()};
buttons[0].onclick();
</script></html>`;
writeFileSync(process.argv[2]||'CDS-0.8.0.html',file);
