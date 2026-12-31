// Static markup only. User and model content is rendered as text.
export const panel=`<div class="inline-drawer-toggle inline-drawer-header"><b>CDS · 因果战斗 0.8</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
 <div class="inline-drawer-content"><div class="cds-ui">
 <div class="cds-basic fields">
 <label>战斗系统<select data-id="mode"><option value="off">关闭</option><option value="auto">开启 · 自动识别</option><option value="on">常驻规则</option></select></label>
 <label>描写风格<select data-id="style"><option>自然</option><option>克制</option><option>华丽</option><option>战术写实</option></select></label>
 <label>正文前美化<select data-id="banner"><option value="full">对阵卡</option><option value="slim">简洁分隔线</option><option value="off">关闭</option></select></label>
 <label>推演方式<select data-id="engine"><option value="open">正文模型 · 自动</option><option value="advisor">独立副模型</option><option value="local">经典本地排序</option></select></label>
 </div>
 <small data-id="summary" class="cds-summary"></small>
 <small>上面四项自动保存到当前聊天。漏判时加【交锋】，结束用【停战】。</small>
 <small data-id="status" role="status"></small>
 <details data-id="advisorBox" hidden><summary>副模型 · 数据范围与次数</summary>
 <small>先在酒馆连接管理器建配置。最多发送最近四条消息片段、NPC 状态、部分战况和下面的补充设定。人物卡片段需另勾。材料可能包含隐私，请先检查预览和配置指向。</small>
 <label>连接配置<select data-id="profile"></select></label>
 <div class="row"><button data-id="refreshProfiles">刷新连接</button></div>
 <div class="fields">
 <label>调用条件<select data-id="schedule"><option value="marked">仅【推演】</option><option value="battle">识别到战斗时</option></select></label>
 <label>本次最多请求<select data-id="budget"><option>1</option><option>5</option><option>10</option><option>20</option></select></label></div>
 <label>首轮无快照时指定 NPC（可空）<input data-id="first" maxlength="24" placeholder="必须是 NPC 的准确名称"></label>
 <label class="tick"><input type="checkbox" data-id="shareCard">发送同名卡的性格与描述片段</label>
 <label class="tick"><input type="checkbox" data-id="shareReport">另发战力、先例和持续影响摘要（至多九项）</label>
 <label>供副模型参考的公开规则或能力（可空）<textarea rows="3" maxlength="700" data-id="lore"></textarea></label>
 <small>修改后先点下方保存，再启动。切聊天、刷新、重新保存或停止都会取消本次授权。未启动、超时或失败时仍由正文正常推演。次数按本插件发起的请求统计。</small>
 <div class="row"><button data-id="saveAdvisor">保存配置</button><button data-id="packet">预览材料</button><button class="primary" data-id="arm">启动已保存配置</button><button data-id="halt">停止</button></div>
 <small data-id="meter"></small><pre data-id="packetView"></pre>
 </details>

 <details data-id="advanced"><summary>高级设置</summary>
 <small>以下选项改完需保存。默认无需填写。保存设置会停止副模型和变量读取。</small>
 <div class="row"><label class="tick"><input type="checkbox" data-id="tactics">战术推演</label><label class="tick"><input type="checkbox" data-id="log">记录战况</label></div>
<details><summary>世界与量级</summary>
 <label>体系判断<select data-id="crossWorld"><option value="auto">自动判断</option><option value="local">沿用原世界</option><option value="shared">固定跨界</option></select></label>
 <small>自动模式只在本次交锋有跨界表述或不同体系的关键词时切换。也可用【跨界】指定本场。</small>
 <small>跨界时暂停按本地位阶排序，只采用下表。破坏指一次直接摧毁的典型目标，只作粗略参考。可删空或自定义攻击、承受、反应、移动和范围。互通例外请写入固定设定。</small>
 <textarea data-id="sharedScales" rows="3" maxlength="800"></textarea>
 <button data-id="defaults">填入破坏量级示例</button></details>
 <details><summary>战力校准 · 交互先例 · 世界影响</summary>
 <label>实绩与先例记录<select data-id="evidence"><option value="auto">按需引用</option><option value="always">每次交锋都提供格式</option><option value="never">不要求新引文</option></select></label>
 <small>分开设置位阶、攻击、承受、反应、移动、范围。每行按由低到高排序，留空只识别卡里明示的层级。切换世界请新开聊天。</small>
 <textarea data-id="scales" rows="3" maxlength="800" placeholder="攻击=木门&lt;石墙&lt;城门&#10;范围=单体&lt;房间&lt;街区"></textarea>
 <div class="row"><button data-id="review">重读当前分支</button></div>
 <pre data-id="evidenceView"></pre>
 <small>按保存的尺度与当前分支查证。示例「力｜洛｜常态｜攻击｜徒手｜石墙」或「术｜追踪箭｜拒飞幕｜幕外射入｜传递」。</small>
 <input data-id="query" maxlength="280" placeholder="术｜追踪箭｜拒飞幕｜幕外射入｜传递">
 <button data-id="lookup">查证当前条件</button><pre data-id="verdict"></pre></details>
 <details><summary>酒馆助手 / 提示词模板 · 只读变量</summary>
 <label class="tick"><input type="checkbox" data-id="detect">遇严格 JSON 或状态更新标签时自动停用尾注</label>
 <label class="tick"><input type="checkbox" data-id="autoVars">自动识别当前分支的角色战斗字段（需启用映射）</label>
 <small>自动识别从 MVU、消息、聊天变量提取同名或近期出现角色的位阶、位置、队伍和行动条件等。预览核实后再启用，之后会随剧情重新识别，手填映射优先。</small>
 <label class="tick"><input type="checkbox" data-id="cardOnly">遵循卡片格式，不读写 CDS 尾注</label>
 <small>严格 JSON、MVU 或自带状态栏的卡建议启用。无尾注模式靠卡片变量和手工设定，不保存 CDS 战况。映射每行「标签｜来源｜路径」。来源为聊天、消息、助手、模板（初始值）或 MVU（已进入 stat_data）。未勾选自动识别时只读取列出的标量。</small>
 <textarea data-id="bindings" rows="4" maxlength="1200" placeholder="澄.形态｜消息｜stat_data.澄.形态&#10;地点｜聊天｜scene.place"></textarea>
 <small>点预览只在本页显示草稿结果。保存后另点启用，才把这些值提供给正文模型。切换聊天、刷新或重新保存会停用。不要映射隐私或密钥。</small>
 <div class="row"><button data-id="inspectVars">预览映射</button><button data-id="bind">启用已保存映射</button><button data-id="unbind">停用映射</button></div>
 <small data-id="varStatus"></small><pre data-id="varView"></pre></details>
<label class="tick"><input type="checkbox" data-id="personal">角色偏好与能力运用</label>
 <details><summary>角色档案 · 自动识别与修订</summary>
 <small>同名卡读取描述与性格。每行一位 NPC，手填整行替换自动结果，写「名字｜清空」可禁用该角色的标签。每位最多四种偏好、两类能力。能力标签只作提示，需原卡已具备。</small>
 <small data-id="dictionary"></small>
 <textarea data-id="profiles" maxlength="1200" rows="4" placeholder="澄｜演出、藏锋、影子"></textarea>
 <button data-id="scan">查看当前卡识别结果</button><small data-id="detected"></small>
 </details>
 <details><summary>固定设定与纠错</summary><textarea data-id="notes" rows="3" maxlength="800" placeholder="例如：洛只能在能看清落点时瞬移。"></textarea></details>
 <details data-id="labDrawer"><summary>战术试验台 · 手动校准</summary>
 <small>下方默认是样例。可载入上轮一名 NPC。勾选固定后保存才会参与推演，直至取消。勿填玩家。</small>
 <div class="row"><button data-id="read">载入首名 NPC</button></div>
 <div data-id="lab"></div>
 <label class="tick"><input type="checkbox" data-id="pin">固定该 NPC 的全部条件（跨轮生效）</label></details>

 <button class="primary" data-id="save">保存高级设置</button>
 </details>
 <details data-id="diagnostic"><summary>预览与战况</summary>
 <small>预览只使用已保存设置，不调用模型。</small>
 <div class="row"><button data-id="check">预览下一轮</button><button data-id="last">上次推演</button><button data-id="refresh">刷新记录</button></div>
 <div data-id="board"></div>
 <pre data-id="facts"></pre></details>
 </div></div>`;
