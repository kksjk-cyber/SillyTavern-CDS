import {readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const source=['bridge.js','rules.js','scene.js','core.js','calibration.js','field-demo.js','personality.js','tactics.js','presets.js','ui.js','advisor.js','bench.js'].map(f=>read(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
writeFileSync(process.argv[2]||'CDS-Field-0.5.html',`<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>CDS · 战力与交互试验台</title>
<style>
body{margin:0;background:radial-gradient(ellipse at 13% 1%,#193838,transparent 57%),#10191f;color:#edf1ef;font:16px/1.6 system-ui,sans-serif;color-scheme:dark}
main{max-width:1060px;margin:0 auto;padding:clamp(16px,4vw,48px)}
header{border-bottom:1px solid #40615c;padding-bottom:18px;margin-bottom:24px}header b{font:600 12px monospace;letter-spacing:.15em;color:#80dfcc}
h1{font-size:clamp(26px,4vw,38px);margin:7px 0}p{font-size:15px;margin:0;color:#bcd0cd}
footer{border-top:1px solid #314946;margin-top:20px;padding:18px 0;color:#9eb7b7;font-size:13px}
${read('style.css')}
</style><main><header><b>CDS  /  TACTICS &nbsp; 0.5.0</b><h1>战力与交互试验台</h1><p>切换形态、相对位置与历史分支，核对同一条规则什么时候仍然适用。</p></header>
<div class="cds-ui" id="field"></div><p>以上是模拟战况与分支变量，使用插件同一套校准代码。离线运行，无需模型。</p>
<details style="margin-top:30px"><summary style="cursor:pointer;font-size:19px">钟楼换岗 · 校验战术提案</summary>
<div class="cds-ui" id="bench"></div>
<p>示例提案预先编写，使用插件实际校验代码。检查引文与声明的前提，语义和最终成败交给正文模型。</p></details>
<details style="margin-top:28px"><summary style="cursor:pointer;font-size:19px">对照试验 · 经典本地排序</summary>
<div class="cds-ui" id="trial"></div>
</details><footer>本地模拟 · 无需登录或 API。试试把“陌生术式”的现场改成“路灯熄灭”，再将偏好改成“速战速决”。分支权重是设计参数，不能解释为真实胜率。此页与插件共用推演代码，不读取酒馆聊天。</footer>
</main><script>${source}
fieldDemo(document.getElementById('field'));
bench(document.getElementById('bench'));
laboratory(document.getElementById('trial'));</script></html>`);
