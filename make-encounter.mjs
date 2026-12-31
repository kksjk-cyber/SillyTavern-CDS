import {readFileSync,writeFileSync} from 'node:fs';
const css=readFileSync('style.css','utf8').split('/* Isolated')[1].split('*/')[1];
const render=readFileSync('banner.js','utf8').split('function piece(')[1].split('function paint(')[0].replace('export function','function');
writeFileSync(process.argv[2]||'CDS-0.8.0-preview.html',`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CDS · 交锋预览</title>
<style>
*{box-sizing:border-box}
body{margin:0;color:#e9effa;background:radial-gradient(ellipse at 30% 0%,#213350,transparent 60%),#0e1220;min-height:100vh;font:16px/1.7 "Noto Sans CJK SC",system-ui,sans-serif}
main{width:min(100%,770px);margin:auto;padding:clamp(21px,6vw,52px) clamp(12px,4vw,30px)}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;color:#bed3ef;font:12px/1.5 monospace;letter-spacing:.1em}
header span:first-child{font-weight:700;color:#a3e7ff}
h1{font:700 clamp(24px,5vw,32px)/1.3 "Noto Serif CJK SC",serif;margin:16px 0 20px}
nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px}
button{border:1px solid #8fa2cc40;background:#162238;border-radius:20px;padding:8px 15px;color:#cedaea;font:inherit;font-size:14px;cursor:pointer}
button[aria-pressed=true]{background:#b2e6fa;color:#14253b}
article{background:#121928;border:1px solid #8fa2cc44;border-radius:16px;padding:clamp(13px,4vw,28px);box-shadow:0 14px 60px #06091444}
h2{font:600 14px/1.5 system-ui;color:#c2cee1;display:flex;align-items:center;gap:9px;margin:0 0 16px}
h2:before{content:"";width:8px;height:8px;border-radius:50%;background:#a6e4fb;box-shadow:0 0 12px #8fe0fc}
#prose{font:17px/1.95 "Noto Serif CJK SC",serif;white-space:pre-line;color:#e3e8f3}
footer{padding:16px 3px;color:#a9bbd5;font-size:13px}
code{font:inherit;color:#c2eaff;display:block;margin-top:6px;overflow-wrap:anywhere}
${css}
</style>
<main><header><span>CDS　/　0.8.0</span><span>战斗卡预览</span></header>
<h1>钟楼上的交锋</h1>
<nav aria-label="选择卡片"><button>对阵卡</button><button>简洁分隔线</button><button>关闭</button></nav>
<article><h2>守钟人</h2><div id="slot"></div><div id="prose">长针还差一格就到午夜。\n\n朔拔剑时，白榆已经松开了钟绳。剑锋掠过她的肩头，身后的铜钟却连一声轻响也没发出来。\n\n他低头看了一眼。脚下的影子还停在拔剑前的姿势。</div></article>
<footer>示例正文已预写。切换卡片只改变显示。酒馆中可用下面这行提前指定对阵。<code>【对阵｜北境钟楼｜久世朔｜居合剑术｜白榆｜缚影术】</code></footer></main>
<script>function piece(${render}
const buttons=[...document.querySelectorAll('button')];
function show(i){
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 const slot=document.getElementById('slot');
 slot.replaceChildren();
 if(i!==2)slot.append(makeBanner({round:1,cast:i===0?['北境钟楼','久世朔','居合剑术','白榆','缚影术']:null}));
}
buttons.forEach((b,i)=>b.onclick=()=>show(i));show(0);
</script></html>`);
