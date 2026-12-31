# Changelog

All notable changes to **dsh-notify-me** are documented here.

## [1.29.1] — 2026-12-31

### 修复

- 部分 Windows 10 设备收到通知时只有提示音，横幅没有出现。普通通知和审批通知投递后，PowerShell 会多停留 1 秒，页面可立即接收点击和撤回通知。Windows 11 不增加等待。感谢 [@xu-weili](https://github.com/xu-weili) 提供对照测试和修复（[#109](https://github.com/chromoany/dsh-notify-me/issues/109) / [#110](https://github.com/chromoany/dsh-notify-me/pull/110)）。

## [1.29.0] — 2026-12-31

### 新增

- 在「通知提醒 → 会话静音 → 工作区静音」中可按工作区关闭提醒。已有、新建和移入的会话都不再提醒，也不计入角标和「待处理」。解除工作区静音后，单独静音的会话仍保持静音（[#107](https://github.com/chromoany/dsh-notify-me/issues/107)）。

### 修复

- 排除 Mnemon 后台静默审阅会话，即使只剩读状态记录，也不会计入角标和「待处理」、标记标题或触发完成提醒。主动打开的会话仍按原规则处理（[#108](https://github.com/chromoany/dsh-notify-me/issues/108)）。

## [1.28.23] — 2026-12-31

### 修复

- 侧边对话（`origin: 'side'`）在侧栏里读完后，宿主仍可能保留完成未读标记。插件不再据此增加角标和「待处理」数量、标记标签页标题或补发完成提醒。实际检测到回复结束时仍按设置提醒，审批、提问和方案确认照常计数，处理后即清除（[#106](https://github.com/chromoany/dsh-notify-me/issues/106)）。

## [1.28.22] — 2026-12-30

### 修复

- Windows 原生 Toast 的激活信息不再在每次 DSH 启动后的首次通知时无条件重写：先只读校验 AppUserModelId 的 DisplayName / 可选 IconUri / CustomActivator、CLSID 的 LocalServer32 和旧协议键；全部一致且旧协议键不存在时零 reg add / reg delete。首次安装只写缺失项，旧协议键仅在确认存在时清理一次，删除失败进入原有重试；值缺失或不一致时只补对应项。只读查询失败回退到完整注册，reg 输出按 Windows 控制台代码页解码以支持非 ASCII 路径（[#105](https://github.com/chromoany/dsh-notify-me/pull/105)）。

### 测试

- smoke/win-toast-test.mjs 使用带内存注册表状态的伪 reg，覆盖首次注册、已注册只读复检、单项修复、旧协议键仅清一次与删除失败重试、无旧键不删除、缺图标、GBK 编码的非 ASCII 图标路径，以及查询失败回退和成功缓存。

### 文档

- 四份 README、三份 console-config 与三份 testing 文档同步“首次写入、后续只读校验、何时重新写入”的实际边界，并记录查询/写入失败的既有重试语义。

## [1.28.21] — 2026-12-29

### 修复

- macOS 通知助手等待授权弹窗的时间由 20 秒延长到 180 秒，宿主等待 185 秒，避免系统授权弹窗刚出现就被超时退出打断。遇到 `ERROR=not-authorized` 时，设置页诊断行与测试按钮会提示去「系统设置 → 通知 → DSH Notify」开启通知（[#96](https://github.com/chromoany/dsh-notify-me/issues/96)）。

### 测试

- 补充助手授权等待常量、宿主超时可注入的回归断言，以及 `not-authorized` 时设置页与测试按钮的提示检查。

### 文档

- 四语 README 更新 macOS 授权说明，并补充复现与建议的 [@ygttygtt](https://github.com/ygttygtt) 致谢。

## [1.28.20] — 2026-12-29

### 新增

- 插件声明了 DSH 插件管理器图标：透明底蓝铃橙点 `assets/plugin-icon.svg`，已加入 npm 包文件清单（[#102](https://github.com/chromoany/dsh-notify-me/issues/102)）。

### 修复

- 已归档会话不再出现在「待处理」清单、应用角标、完成提醒和标题标记中；点击旧的会话通知也不会跳转到已归档会话（[#103](https://github.com/chromoany/dsh-notify-me/issues/103)、[#104](https://github.com/chromoany/dsh-notify-me/pull/104)）。

### 测试

- 补充插件图标清单检查，以及归档/取消归档与角标、提醒、通知点击的回归断言。

## [1.28.19] — 2026-12-25

### 修复

- 主对话结束一轮时，如果仍有直属子代理在运行，页面和宿主兜底都会跳过本轮「回复完成」提醒。子代理全部结束后，主对话再完成一轮时照常提醒（[#101](https://github.com/chromoany/dsh-notify-me/issues/101)）。

## [1.28.18] — 2026-12-24

### 修复

- 修复 Windows 桌面端「测试审批按钮」的误报。原生通知带有「拒绝 / 同意」按钮时，设置页不再提示当前通道不支持快捷裁决。
- 启动时等待 Windows 原生通知通道检测完成，再显示测试结果。使用无按钮的通知通道时，设置页仍会提示回到对话里裁决。

## [1.28.17] — 2026-12-24

### 修复

- 外部推送的消息模板改为独占一行的多行编辑框；保存、重新加载和发送时保留换行（[#97](https://github.com/chromoany/dsh-notify-me/issues/97)）。

- 支持 DSH 0.4.0-alpha.1 的安装版本范围和新的 `uiSession:sessionStatus` 服务名，保留旧服务名回退（[#99](https://github.com/chromoany/dsh-notify-me/issues/99)、[#100](https://github.com/chromoany/dsh-notify-me/issues/100)）。已在 Web 端实测会话状态订阅、待处理页和提醒开关。桌面端原生通知尚未实测。

### 文档与测试

- 说明 macOS 原生通知助手可能被系统直接拒绝授权（[#96](https://github.com/chromoany/dsh-notify-me/issues/96)）；补充错误透传回归测试。尚未确认原生授权失败原因。

## [1.28.16] — 2026-12-22

多工作区下只看到角标上的等待数量，不知道具体是谁在等（[#93](https://github.com/chromoany/dsh-notify-me/issues/93)，报告 [JackyIsJacky](https://github.com/JackyIsJacky)）；自建 Bark 服务没有 CORS / OPTIONS 路由且只读表单，导致不透明回退送不出提醒（[#92](https://github.com/chromoany/dsh-notify-me/pull/92)，作者 [ttxs69](https://github.com/ttxs69)）；Windows 当前会话在窗口失焦或最小化后不计入任务栏角标（[#94](https://github.com/chromoany/dsh-notify-me/issues/94) / [#95](https://github.com/chromoany/dsh-notify-me/pull/95)，报告与补丁 [magirisyang](https://github.com/magirisyang)）。

### 新增

- **侧栏「待处理」页**：列出有待答请求（待审批 / 方案待确认 / 待回答）或回复完成但未读的对话，按时间排序并标明所属工作区；点一行打开对应对话，或点「打开下一个」打开第一条；静音会话不出现，页面支持简中、繁體中文、英文与俄语。

### 修复

- **自建 Bark 服务的不透明回退**：当 JSON 请求被预检拦下、`bark-server` 的 V1 处理器只接受 query / 表单 / multipart 时，不透明回退改发 `application/x-www-form-urlencoded` 表单（`title` / `body` / `group`），手机不再收到空提醒。
- **窗口离开时的任务栏角标**：当前会话只在窗口可见、获得焦点且用户未空闲时从角标中排除；失焦、隐藏 / 最小化或空闲时它照常计入，回到前台后自动退出。焦点、可见性与空闲状态切换都会重算角标。

### 测试

- `smoke/smoke-test.cjs` 新增 `pendingPanelUi()`：覆盖待处理列表的排序、标签、工作区、行点击与「打开下一个」、空状态和静音过滤。
- `smoke/smoke-test.cjs` 的 `externalWebhooks()` 新增 `bark-server` 表单回退用例，`dockBadgeWhileAway()` 覆盖失焦 / 隐藏 / 空闲下当前会话计数与回到页面清空。

### 文档

- 四份 README 补充「待处理」页说明，并致谢 #92、#93、#94 / #95 的贡献者。

## [1.28.15] — 2026-12-20

Windows 原生 Toast 与页面通知的「回复完成」提醒只有会话标题，看不到回复摘要（[#91](https://github.com/chromoany/dsh-notify-me/issues/91)，报告 [xuduanfeng](https://github.com/xuduanfeng)）。页面侧快照不再携带 assistant 文本，改由宿主补齐摘要。

### 修复

- **页面完成提醒向宿主补回复摘要**（[#91](https://github.com/chromoany/dsh-notify-me/issues/91)）：`lib/client.js` 的 `fireDone()` 在没有摘要、会话已知且不是 macOS 桌面助手通道时，`POST /__dsh-notify-me/reply-snippet` 读取该会话最后一条 assistant 消息开头（80 字符，压成一行），把摘要接在会话名下一行；请求失败、正文为空或服务缺失时保持原来只有会话名的正文。Windows 原生 Toast、页面通知与 Service Worker 退路都适用；快照已带摘要时继续优先用快照，macOS 桌面助手仍由宿主自己补。
- **宿主新增回复摘要路由**：`lib/index.js` 注册 `POST /__dsh-notify-me/reply-snippet`，走 `guardRequest` 本机闸门、只接受 POST、最多 16 KiB JSON，调用现有的 `replySnippet(ctx, sessionId)`（宿主自己的 `sessionQuery` 读会话日志）；没有该服务、读日志失败或没有文本时返回 `{ ok: true, text: "" }`，不抛错。中继与 macOS 助手的补摘要逻辑不变。

### 测试

- `smoke/smoke-test.cjs` 新增 `doneReplySnippetRoute()`：成功把宿主摘要拼成第二行、非 200 / 网络失败 / 空文本回退为只有会话名、快照带摘要时不请求路由、macOS 桌面不请求路由。
- `smoke/host-route-test.mjs` 新增摘要路由断言：只接受 POST、本机 Host 闸门、坏 JSON `400`、超限 `413`、摘要压成一行、缺 `sessionQuery` / 空会话 / 读取抛错返回 200 空文本、缺 `sessionId` 返回空文本。
- `smoke/page-bridge-test.mjs` 更新禁用与仅宿主兜底组合下的路由数量断言。

## [1.28.14] — 2026-12-18

说明默认「仅后台」什么时候会提醒（[#90](https://github.com/chromoany/dsh-notify-me/issues/90)，报告 [flyneth](https://github.com/flyneth)）。只改文案与文档，提醒判定没有变化。

### 文档

- 四语设置页的「仅后台」说明补全：窗口不在前台、页面隐藏或闲置超时才算后台；窗口在前台操作页面（包括打开右侧面板或插件页）仍算在场，不弹「回复完成」提醒。
- 四份 README 与三份 `docs/console-config*.md` 的「仅后台」定义同步写清「不分屏幕里是对话还是面板」，并说明需要前台提醒时改选「总是提醒」或「仅当前对话静默」。

## [1.28.13] — 2026-12-15

只想在需要自己操作时才被打扰，不想要每条「回复完成」通知（[#89](https://github.com/chromoany/dsh-notify-me/issues/89)，报告 [xdedss](https://github.com/xdedss)）。给「回复完成」提醒时机加一个「从不提醒」选项。

### 新增

- **「回复完成」新增「从不提醒」选项**（[#89](https://github.com/chromoany/dsh-notify-me/issues/89)）：设置页「『回复完成』什么时候提醒」下拉从三档变四档，选「从不提醒」后「回复完成」通知（含声音）永不发出；「需要你」的审批、提问提醒不受影响。`donePolicy` 取值新增 `"never"`，设置页「前台也提醒（一键）」仍按原逻辑派生（它只写 `"always"` 或 `"background"`）。
- **宿主侧兜底跟着「从不提醒」**：心跳与释放体新增 `donePolicy` 字段，宿主侧 `turn/end` 推「回复完成」前检查它，`never` 时不推；审批照常推送。旧宿主不认识该字段时照旧按原有规则推送。

### 测试

- `smoke/smoke-test.cjs`：心跳与释放体断言补 `donePolicy`；新增「改策略立即补一次心跳」的用例；`donePolicyScopes()` 覆盖 `never` 下既不弹也不记；设置页用例覆盖四档选项与落盘。
- `smoke/page-bridge-test.mjs`：`createPresence` 的 `donePolicy` 归一（`never` → `doneAlertsAllowed() === false`，未知/缺字段保留旧值，改回后恢复）。
- `smoke/host-fallback-test.mjs`：`donePolicy: never` 时 `turn/end` 不投递、`approval/asked` 照常；改回后 `turn/end` 恢复。

### 文档

- 四份 README（`README.md` 与 `docs/README.{en,zh-TW,ru}.md`）与三份 `docs/console-config*.md`：提醒时机补「从不提醒」，心跳契约补 `donePolicy`，并说明宿主兜底 `turn/end` 同样遵守。

## [1.28.12] — 2026-12-15

macOS 桌面端装完插件还要自己装 Xcode Command Line Tools、再跑一次 `bash macos/build.sh` 才能弹系统通知，每次 npm 更新又会把本地编好的助手删掉（[#88](https://github.com/chromoany/dsh-notify-me/issues/88)，报告 IronManCantFix）。这一版把编好的通用助手直接放进 npm 包，装完即用。

### 新增

- **macOS 通知助手随 npm 包分发**（[#88](https://github.com/chromoany/dsh-notify-me/issues/88)）：`macos/DSH Notify.app` 改由 GitHub Actions 在 `macos-latest` 上构建——`swiftc` 分别编译 arm64 与 x86_64 后用 `lipo` 合成为通用二进制，工作流用 `lipo -info` 与 `codesign --verify --deep --strict` 校验后上传，产物提交进仓库。`package.json` 的 `files` 纳入整个 app；`macos/build.sh` 同步改为 universal 构建，并新增 `macos/icon.icns` 作为 CI 上没有 `/Applications/DeepSeek Harness.app` 时的图标来源。
- 首次探测助手时若二进制存在但没有可执行位（Windows 上 `npm pack` 把文件存成 0644），宿主自动补上 0755，不再误报「助手缺失」。

### 变更

- 设置页的助手诊断与测试按钮文案（四语）改为「助手缺失」，并提示重装插件即可补回或跑 `bash macos/build.sh` 重建，不必重启宿主。

### 测试

- `smoke/smoke-test.cjs` 的 macOS 助手诊断用例跟随新文案更新断言。

### 文档

- 四份 README 同步：macOS 无需 Xcode Command Line Tools 与手动编译，npm 包自带预编译通用助手；删除或自建仍可运行 `bash macos/build.sh`。

## [1.28.11] — 2026-12-13

DSH 0.3.0 发布后，插件在 `0.3.0-alpha.1` 上装都装不进去，装上之后「回复完成」又静默失效（[#84](https://github.com/chromoany/dsh-notify-me/issues/84)，报告 [Enough1122](https://github.com/Enough1122)；[#86](https://github.com/chromoany/dsh-notify-me/issues/86) 在 `0.3.0-rc.1` 上复现同一现象）。前者是安装门控，后者是宿主把状态表挪进了新包；修完这两处，真实宿主又露出第三处——服务代理每次取都是新对象，按对象判等会反复重绑并重复播报（[#85](https://github.com/chromoany/dsh-notify-me/pull/85) 的定位）。三处都落在「接口还在，但路换了」的边界上。

### 变更

- **放行 DSH 0.3.0（`0.3.0-alpha.1` / `0.3.0-rc.1`）**（[#84](https://github.com/chromoany/dsh-notify-me/issues/84)）：宿主 `0.3.0` 起把 `peerDependencies` 当硬门控，按 `includePrerelease` 语义解释范围——`>=0.2.0-rc.1 <0.3.0-0` 不含 `0.3.0-alpha.1`，于是 `dsh plugin add` 直接被拒，报 `requires @deepseek-ai/dsh-client-locale …`。范围补上 `>=0.3.0-0 <0.4.0-0`，`dsh.compatibility.dshReleases` 同步补这两版。

### 修复

- **0.3.0 上「回复完成」提醒与 `✅` 标题标记静默失效**（[#84](https://github.com/chromoany/dsh-notify-me/issues/84)、[#86](https://github.com/chromoany/dsh-notify-me/issues/86)）：0.3.0 把 `sessionStatus` 这张表从 `ui-session` 挪进新包 `@deepseek-ai/dsh-client-ui-session-status`，服务名仍是 `uiSession.sessionStatus`，`ui-session` 里已没有同名属性；插件原来只读 `ctx.uiSession.sessionStatus`，属性不存在时抛错又被 catch 吞掉，`debug().uiSession` 照样报 `bound`、`uiSessionSource` 退回 `pendingInteractions`——看着一切正常，实际完成提醒和标题标记整条关掉。现在 `interactionStore()` 取不到实例属性时，再按服务名 `ctx.get("uiSession.sessionStatus")` 取一次，两条读路径共用同一个函数。
- **重绑检测把每次读取当成「服务被换掉」，同一条完成提醒反复播**：真实 cordis 4 的 `ctx.get()` 每次都返回新的 traceable proxy，`uiSession.sessionStatus` 也不例外，`interactionStore()` 拿到的对象因此永远不等于上次订阅的那个；1.5 秒一次的重绑检查每次都拆掉订阅，而 `detachUiSession()` 会连「已播报」台账一起清空，于是同一条完成提醒按重绑节奏反复播。现在同一来源（`sessionStatus` / `pendingInteractions`）视为同一张表，只有换来源才重绑。

### 测试

- `smoke/smoke-test.cjs` 新增 `splitStatusHost()`：假宿主不再把状态表挂上 `uiSession`，只以 `"uiSession.sessionStatus"` 服务名提供；断言等待提醒、「回复完成」提醒与 `debug().uiSessionSource === "sessionStatus"` 都照常。
- `smoke/smoke-test.cjs` 新增 `splitStatusProxyChurnHost()`：`ctx.get` 每次返回新的委托对象，断言 1.7 秒后的重绑检查不会把同一条完成提醒再播一次（未修前失败，日志里是同一条 `done` 出现两次）。
- `smoke/cordis-host-test.mjs` 收编真实 cordis 的 `nested` 宿主：父服务只留旧表、状态表以 `uiSession.sessionStatus` 单独注册、属性访问按真实宿主抛 `cannot get property … without inject`；并加一条「重试后不重复播报」的断言。

### 文档

- 四份 README 与 `docs/compatibility`（简中 / 英 / 俄）：安装前置条件、兼容性徽章、实测名单与形状表补上 0.3.0，并记录 `0.3.0-alpha.1` / `0.3.0-rc.1` 的隔离实测（94 个启动条目、插件在 index 80、bundle 200、`apply` 执行、四条宿主路由应答），以及第三个「换存储或字段名不会报错」的坑。
- README 复核后的三处口径修正（四语同步）：`peerDependencies` 写清是「推荐下限」而不是区间下界（完整范围从 `^0.1.1-rc.2` 起，见 `package.json`）；环境要求按宿主拆开——插件自身 Node ≥ 18，0.3.0 宿主的 CLI 另要求 `^24.22.3 || >=26.13.1`；0.3.0 实测小节删去无法复现的「1.28.10 的 `lib/client.js` 加宿主 70 B 注释」，只留两版字节数。`docs/README.md` 的坑数同步改为三个，繁体 README 的 `compatibility.md` 链接标注「簡體」。

## [1.28.10] — 2026-12-08

装成应用的窗口里审批通知一直没有按钮：`#80` 修完之后同一个现象又在 Computer Use 的应用同意上复现（[#82](https://github.com/chromoany/dsh-notify-me/issues/82)，报告 [glvaper](https://github.com/glvaper)）。这次没去问报告人要数据，直接沿注册路径查——Service Worker 注册在启动时失败一次就再也不重试，那个窗口整场都只能走没有按钮的通道。

### 修复

- **装成应用的窗口里注册失败一次，按钮就整场不来**（[#82](https://github.com/chromoany/dsh-notify-me/issues/82)）：`ensureActionBridge()` 只在页面启动时注册一次，失败后记成 `failed: …` 就再也不尝试。PWA 冷启动那一下失败，之后每条审批都落到构造器通道，而同一审批在标签页里有按钮。现在第一条需要按钮的审批会先重试一次注册（`retryActionBridge()`，一个窗口只试一次），成功则后续审批恢复按钮。
- **装成应用的窗口里，审批正文一律带上「（点开通知回到对话里裁决）」**：本地没法确认 Edge 在安装后的窗口里到底画不画 `actions`（这台机器的通知被系统静音，UI Automation 连一个 toast 都抓不到），所以宁可多说一句，也不让通知看起来是坏的。标签页里走按钮通道时正文不加。
- `debug()` 新增 `bridgeRetried`：这次窗口是否已经为失败的注册重试过。

### 测试

- `approvalBodyWhenButtonsImpossible()` 补两个用例：`display-mode: standalone` 时即使按钮通道可用，正文也带提示、`debug().displayMode === "standalone"`；启动注册失败后来了审批，注册被重试一次，下一条审批恢复 `showNotification` 的两个按钮。

### 文档

- 四份 README 的「提醒方式」改写「装成应用的窗口」那一段：注册失败重试一次、那里一律加提示。
- 致谢表 [@glvaper](https://github.com/glvaper) 那一行补上 #82。
- 「提醒时机」里那句自相矛盾的话改掉了（「有真按钮的通道不加这句」紧接「装成应用的窗口里一律加上」），现在明说装成应用的窗口是例外、即便按钮画得出来也加；「需要你操作」与「提醒方式」两段不再逐个罗列平台，渠道差异统一指向「提醒渠道」。
- 「安装」开头补上前置条件：DSH `0.2.0-rc.1` 至 `0.3.0` 之前、命令行装要 Node 18 及以上（此前只在「兼容性」里写）。
- 首屏简介由 8 条压到 6 条（Android Chrome 的 `Illegal constructor` 与五档语言已在「已知限制」讲清），两张下载角标合成一张，目录从 6 项补到 9 项。
- `debug()` 的注释拆成四行：通道 / 平台 / 眼前 / 通知去留。

## [1.28.9] — 2026-12-06

侧边栏里的插件页盖住对话时，提醒反而全被吞掉（[#79](https://github.com/chromoany/dsh-notify-me/issues/79)，报告 [dawn2766](https://github.com/dawn2766)），以及页面拿不到按钮时，审批通知不肯说清该怎么办（[#80](https://github.com/chromoany/dsh-notify-me/issues/80)，报告 [glvaper](https://github.com/glvaper)）。两个现象同源的一半在宿主那边，插件这边能改的是「谁算在屏幕上」与「说不说出下一步」。

### 修复

- **打开插件 / 技能 / 自动化任务页后，「当前对话不提醒」把整段提醒都吞掉**（[#79](https://github.com/chromoany/dsh-notify-me/issues/79)）：DSH 把主槽位从对话换成插件页、技能页或自动化任务页时，并不会释放对话的 `retainedBy.mainView` 持有量——`navigation.ts` 只在面板回到对话、或另一个会话顶进来时才 `clearMain`——于是宿主和我们自己都还认为那个对话「在屏幕上」。插件现在的「在屏幕上」直接问 layout 服务的 `panelInfo.activePanelId`：主槽位被任何页占着，就当作对话不在眼前，`currentHiddenOnly` 不再静音，`donePolicy: smart` 也照常提醒。对话本身仍是宿主的「主会话」（`currentSessionId()` 不动），子代理静音、对话标题、完成正文的取文都按原来的主会话走；切回对话后同一套规则立刻恢复安静。
- **那种状态下列表也不会出现绿点**：这是宿主 `ui-session` 自己的判定（`isMain` 同样只看 `retainedBy.mainView`），插件写不了那个状态。现在 `debug().onScreenSession` 与 `debug().mainPanel` 分别给出「用户眼前是哪个对话」与「是谁盖住了它」，报告问题时一眼能看清是哪一层，已在上游单独说明。

### 变更

- **按钮画不出来时，审批正文自己说明白**（[#80](https://github.com/chromoany/dsh-notify-me/issues/80)）：页面的 `new Notification()` 按规范带不了 `actions`，只有 Service Worker 的 `showNotification` 能画按钮；审批走到构造器或普通 worker 通道时，正文末尾补一句「（点开通知回到对话里裁决）」，点开仍是抬窗 + 切会话，等待不会过期。按通知语言给简中 / 繁中 / 英 / 俄四份文案，带按钮的那条通道不加这句。
- `debug()` 新增 `lastToastChannel`（最近一条通知走的哪条通道：`win-native` / `mac-native` / `sw-actions` / `constructor` / `worker` / `refused`）与 `displayMode`（`standalone` = 安装成应用后打开的窗口 / `browser`），设置页「运行环境与诊断」同步。

### 测试

- `smoke/smoke-test.cjs` 新增 `panelCoversConversation()`：假 layout 服务把主槽位切到插件页后，被盖住的审批与完成都要发提醒（`currentHiddenOnly` 与 `donePolicy: smart` 都开着），切回对话后重新安静；断言 `debug().onScreenSession` / `mainPanel` / `currentSession` 三个口径互不串味。
- 新增 `approvalBodyWhenButtonsImpossible()`：没有 Service Worker 时审批走构造器，正文带提示、`actions` 未定义、`lastToastChannel.channel === "constructor"`、`displayMode === "browser"`，切英文后提示跟着变；桥接可用时审批走 `showNotification` 带两个按钮、正文不带提示、通道记 `sw-actions`；桥接可用但 worker 拒收时，兜底到构造器的那条正文同样带提示。

### 文档

- 四份 README（`README.md` 与 `docs/README.{en,zh-TW,ru}.md`）：提醒时机补上「侧栏切到插件页后按不在眼前处理」与「按钮画不出来时正文补一句」，`debug()` 字段表补 `onScreenSession` / `mainPanel` / `lastToastChannel` / `displayMode`。
- 致谢区加入 [@glvaper](https://github.com/glvaper)（#80，头像 `docs/contributors/glvaper.png` 48×48），[dawn2766](https://github.com/dawn2766) 那一行补上 #79；#76–#78 的「未发布」改为 1.28.8。

## [1.28.8] — 2026-12-04

Windows 上点通知会弹出命令行窗口，跳转也慢（[#76](https://github.com/chromoany/dsh-notify-me/issues/76)、[#77](https://github.com/chromoany/dsh-notify-me/issues/77)，报告 [msTemp001](https://github.com/msTemp001)、[dawn2766](https://github.com/dawn2766)）：1.28.6 起点击一律由 DCOM 拉起 COM 激活器，而 PowerShell 是控制台程序，那条路径总会分配一个控制台；默认终端是 Windows Terminal 时这个控制台成为一个可见的 Terminal 标签，还要等约 1.2 秒的 PowerShell 冷启动。两个现象同源。

### 修复

- **点击通知弹出 PowerShell 窗口**（[#76](https://github.com/chromoany/dsh-notify-me/issues/76)）：注册表里的 `LocalServer32` 改成 `conhost.exe --headless powershell.exe …`，由 headless 的 conhost 承载控制台，不再向桌面要窗口。实测冷启动 841–941 ms（原来 1199 ms），激活期间/之后没有新增可见窗口，点击链路（含系统兜底冷启动）不再出现任何 Terminal 标签。发 Toast 之前宿主仍会先用同样命令把激活器起好，系统激活时直接复用（十几毫秒）；预热进程随通知而起，空闲 10 分钟自退，宿主停止、插件卸载或宿主进程意外退出时自行结束（卸载时用 `taskkill /T` 连控制台树一起收，异常退出由 `-WatchPid` 看门狗兜住）——不是开机常驻。
- **注册时闪 `reg.exe` 黑框**：`lib/win-toast.js` 里两处 `execFile("reg", …)` 补 `windowsHide`（Node 默认 `false`），第一次发通知不再闪窗。

### 变更

- **点击到抬窗的等待**（[#77](https://github.com/chromoany/dsh-notify-me/issues/77)）：抬窗改用按需编译的原生 helper（`lib/win-focus-host.cs`，GUI 子系统，不分配控制台）：实测窗口已在前台时进程 71 ms、图标化窗口从调用到 `FOCUSED=1` 66 ms，原来那条 PowerShell 要 440–1000 ms；首次使用当场编译约 250 ms，插件激活时已在后台编译，机器上没有 .NET Framework 编译器则退回原脚本。页面动作探针从 1.5 秒收到 0.3 秒，探针是 loopback 上只读内存的 GET，代价可以忽略；页面发现点击的延迟从最多 1.5 秒降到最多 0.3 秒。

### 测试

- `smoke/win-toast-test.mjs`：断言先起 `conhost --headless` 包住的激活器、再起 helper；第二条通知复用同一进程；注册命令含 `--headless` 且不再含 `-WindowStyle Hidden`；所有 `reg.exe` 调用都带 `windowsHide`；动作探针为 300 ms；新增 dispose 用例，卸载时预热进程被 kill。
- `smoke/host-route-test.mjs`：在临时 profile 里真编译一次 focus helper 并走一遍抬窗路由，断言 200/202 与 `DETAIL:` 行；没有编译器时断言安静地跳过。

### 文档

- 四份 README：抬窗一节写明原生 helper 与 PowerShell 兜底、实测 66–71 ms；`LocalServer32` 一节改写为 `conhost --headless` 及零窗口实测；动作探针 1.5 秒 → 0.3 秒并说明原因；删掉「冷启动几十毫秒」的错误说法；「已知限制」改写为「兜底冷启动慢约 0.85–0.95 秒但不再露窗」与 10 分钟驻留。

## [1.28.7] — 2026-12-01

macOS 桌面端两个「看起来像插件坏了」的坑（[#75](https://github.com/chromoany/dsh-notify-me/issues/75)，报告 [lhy1111](https://github.com/lhy1111)）：助手晚于 DSH 编译时永远认不出来，以及系统在「镜像或共享屏幕」时把通知整体静音、插件侧完全看不见。后者是系统行为，不是插件缺陷，只能写进文档。

### 修复

- **助手在 DSH 启动之后才编译好，就再也认不出来**（[#75](https://github.com/chromoany/dsh-notify-me/issues/75)）：`lib/mac-notify.js` 把「助手是否可用」算成挂载时的一次性常量（`existsSync(binaryOf(appPath))`），之后 `GET` 恒回 `enabled: false`、`POST` 恒 `501`，助手后来编译好了也不会恢复，只能重启宿主。现在改成惰性复查的 `helperState()`，每次请求都重新看盘；第一次发现助手时还会补一次 `lsregister -f`——宿主直接 spawn 助手、不经 LaunchServices，缺这条注册时 `requestAuthorization` 直接回 `ERROR=not-authorized`，系统连授权窗都不弹。探测结果同时带上 `reason`（`helper-missing` / `disabled`），页面据此区分「没编译」与「主动关掉」。
- **助手缺席时「试一试」仍报「已发送」**：`canToast()` 在 `macNative.enabled` 为假时会回落到 `Notification.permission`，而 macOS 桌面壳里它恒为 `granted`，于是页面的 `new Notification()` 交出去就没了、设置页却显示发送成功。现在 `runTest()` 遇到 `reason === "helper-missing"` 直接说「没找到 macOS 助手」；点测试前还会重新探测一次，助手在这期间编译好就能立刻用上。

### 变更

- 设置页「运行环境与诊断」新增一行「macOS 通知助手」：已就绪时带上助手最近一次的返回（`OK` / `ERROR=…`，此前只藏在 `debug().macNativeLast` 里），未编译、已关闭、探测失败各有对应文案。

### 测试

- `smoke/mac-notify-test.mjs`：新增「挂载后才编译」用例——先报 `helper-missing`，写入二进制后下一次 `GET` 转 `enabled: true`，且 `lsregister -f` 恰好补一次、之后不再重复；新增 `macNotify.enabled: false` 用例，`GET` 报 `disabled`、`POST` 501。
- `smoke/smoke-test.cjs`：新增 `macHelperDiagnostics()`，在 macOS 桌面环境下渲染设置页，断言诊断行写「未编译」、点「试一试」会说没找到助手而不是「已发送」；助手出现后同一个按钮能正常发出，诊断行转为「已就绪」。

### 文档

- 四份 README 的 macOS 章节补上「当镜像或共享屏幕时」这条系统设置（DisplayLink / Sidecar / KVM / 虚拟显示器 / 录屏 / 会议共享屏幕都会触发，`donotdisturbd` 判 `display shared`，插件侧无感），以及首次授权弹窗只出现一次、编译晚于启动不必重启宿主、新的诊断行。

## [1.28.6] — 2026-12-01

Windows 上不再按 build 号分流激活路线：按钮与正文点击一律进 AUMID 挂的 COM 激活器（[#74](https://github.com/chromoany/dsh-notify-me/issues/74)，报告 [baolang00](https://github.com/baolang00)）。Windows 11 23H2（22631）的实测证实 `activationType="protocol"` 的点击根本不会被派发——与 19045 上的 [#41](https://github.com/chromoany/dsh-notify-me/issues/41) 是同一种失败，而 COM 激活器在 19045、22631、26200 上都收到了点击。

### 修复

- **22631 上审批 Toast 的按钮点了没反应**（[#74](https://github.com/chromoany/dsh-notify-me/issues/74)，报告 [baolang00](https://github.com/baolang00)）：自 1.25.0 起按 `osBuild < 22000` 分流——Windows 10 装真实 COM 激活器，Windows 11 只在 `CustomActivator` 里留一个空 CLSID 存根，指望系统照 XML 派发 `activationType="protocol"`。那条「Windows 11 会派发」的行为只实测于 26200；22631 上 TWinUI 事件日志没有任何激活记录，点击只把通知收掉，动作目录一个文件都没多出来。现在协议路线整体删除：`WIN_ACTIVATION_BUILD`、`comActivation` 与生成 `notify-handler.vbs` 的那套代码一并去掉，`activationType` 恒为 `background`，`LocalServer32` 在任何 build 上都指向 `lib/win-toast-activator.ps1`。不再猜 build——这个猜测已经错了两次（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)、[#74](https://github.com/chromoany/dsh-notify-me/issues/74)）。
- **升级后不留悬空注册**：升级的 profile 里还留着旧版写的 `HKCU\Software\Classes\dsh-notify-me` 协议键与它指向的 `notify-handler.vbs`。现在注册时先 `reg delete HKCU\Software\Classes\dsh-notify-me /f`，删键成功才删那份 VBS，注册表里不会出现指向已删文件的入口，旧 Toast 上的残留点击也就不会弹 WSH「找不到脚本」。两步都是尽力而为，失败不影响注册本身。

### 测试

- `smoke/win-toast-test.mjs`：注册断言从「Windows 11 七条 / Windows 10 八条」改成「先 `reg delete` 旧协议键，再写 `DisplayName` / `CustomActivator` / `IconUri` / `LocalServer32`」；先预置一份 `notify-handler.vbs`，断言删键成功后被删掉；payload 断言 `comActivation` 已不存在；`osBuild: 19045` 的分支用例整段删除；`lib/win-toast.ps1` 的断言改为恒有 `$activationAttribute = ' activationType="background"'`、不含 `comActivation`；失败重试用例的第一条失败命令变成被忽略的 `reg delete`。

### 文档

- 四份 README（zh / en / zh-TW / ru）把「Windows 11 走协议派发、Windows 10 走 COM 激活器」整段换成单一 COM 路线：`activationType="background"`、`LocalServer32`、旧协议键的清理，以及为什么不再按 build 分流（microsoft-ui-xaml#1939 的修复只进了 18967 之后的预览分支，没进 19041 / 19045 的服务分支）。
- `docs/console-config*.md` 的 `winToast` 说明、`docs/testing*.md` 的测试描述同步；设置页「快速裁决」的提示不再说 Windows 11 派发协议点击。

## [1.28.5] — 2026-11-30

页面桥接路由改为始终注册：`hostFallback` 与 `relay` 都关闭时，`GET` / `HEAD` 回无正文的 `204`，`POST` 回 `404`，默认安装里每 60 秒一次的探测不再往 DevTools 里刷一条失败的 404（[#73](https://github.com/chromoany/dsh-notify-me/issues/73)，报告 [abworks-dev](https://github.com/abworks-dev)）。客户端早已把 204 归入 `unavailable`，页面侧无需改动。

### 变更

- **页面桥接路由改为常驻**：此前 `BRIDGE_ROUTE` 只在 `hostFallback.enabled` 或 `relay.enabled` 为真时注册，默认安装下页面的 60 秒探测每次都拿 404——客户端把它当「宿主没有兜底」正确处理，但 DevTools 里堆积的失败请求会盖住真正的网络错误。现在 `createBridgeHandler` 先看两个模块是否启用：都关时 `GET` / `HEAD` 回无正文的 `204`（新增 `respondEmpty()`，`respond()` 总会写 JSON 体），`POST` 回 `404 {reason:'bridge-disabled'}`（没有租约可续），其它方法仍回 `405`；任一启用时行为与之前完全一致（照过闸门、照回状态体与租约）。
- **无桥的 204 不过闸门**：它不含状态、版本、`relay.path` 与任何租约，没有可保护的内容；若照走 `guardRequest`，隧道/反代下未配 `allowedOrigins` 的默认安装会从安静的 204 变成 `403 bad-host`，而页面把闸门拒绝读成需要运维处理的故障——可这条路用户根本没有可修的配置。启用状态的闸门不变。

### 测试

- `smoke/host-route-test.mjs`：默认组合的路由数 2 → 3，新增关闭状态下 `GET` → `204` 无正文、`POST` → `404` 的断言。
- `smoke/page-bridge-test.mjs`：默认组合的期待从「只注册 focus / icon」改为「多一条 bridge 探测」，并逐项钉住 204 无正文与 `cache-control: no-store`、HEAD 同样 204、POST 404 `bridge-disabled`、PUT 405，以及外来 `Host` 仍拿到 204（关闭分支不过闸门的证据）。

### 文档

- 四份 README 的「两个路由的契约」改为「始终注册；关闭时 GET/HEAD 204、POST 404；无桥探测不过闸门」。
- `docs/console-config.md` 与 `docs/console-config.en.md` 的 `hostBridge.state` 说明补上「新版回 204、老宿主是未注册的 404，都算 `unavailable`」。

## [1.28.4] — 2026-11-30

Windows 原生通道两处收口：Windows 10 的 COM 激活器到点后真的退出（[#71](https://github.com/chromoany/dsh-notify-me/issues/71)，报告 [fgql](https://github.com/fgql)）；同一审批在手机端被裁决后，电脑端的原生 Toast 立即收起（[#72](https://github.com/chromoany/dsh-notify-me/issues/72)，报告 [No0-machine](https://github.com/No0-machine)）。

### 修复

- **Windows 10 的激活器到点不退出**（[#71](https://github.com/chromoany/dsh-notify-me/issues/71)）：`Quit` 由 `System.Threading.Timer` 在线程池线程上调用，`PostQuitMessage` 只把 `WM_QUIT` 投给调用它的那个线程，主线程的 `GetMessage` 因此永远等不到，`Idle.Dispose()`、`CoRevokeClassObject()` 与 `exit 0` 全成了死代码——托盘退出后留下一个隐藏的 `powershell.exe`，整个会话都在。现在启动时用 `GetCurrentThreadId()` 记下消息循环线程、先用 `PeekMessage(..., PM_NOREMOVE)` 把它的队列建出来，计时器回调改成 `PostThreadMessage(MainThreadId, WM_QUIT, ...)`，投递失败则 `Environment.Exit(0)`；`Touch()` 与收尾共用一把锁加 `Stopping` 标志，点击撞上正在释放的计时器不会出错。
- **手机端裁决审批后，电脑端的原生审批 Toast 不收起**（[#72](https://github.com/chromoany/dsh-notify-me/issues/72)）：带按钮的原生 Toast 用 `scenario="reminder"` 发出去，Windows 不会自己折叠，原本只有 `decidePending()`（页面或通知按钮上的点击）与回到页面时的 `withdrawToasts()` 会撤回它。同一个审批在手机上（DSH Go 走 Remote / Relay）被答掉时这两条都不跑，页面上只剩 `unmarkAttention()` 的 teardown，而它只关 Service Worker 的 Web Notification，原生 Toast 就停在屏幕上直到别的东西把它关掉。现在 `unmarkAttention()` 同时关闭 `trackToast()` 登记过的句柄（新增 `closeTrackedToast()`），Windows 原生 Toast、macOS 助手通知与页面通知三种通道都随等待一起收回，重复快照不会重复撤回。

### 测试

- `smoke/win-toast-test.mjs` 钉住激活器不再声明 `PostQuitMessage`、`GetCurrentThreadId()` 与 `PostThreadMessage(MainThreadId, WM_QUIT` 成对出现、`PeekMessage(out warmup` 在 `new Timer(` 之前、`Environment.Exit(0)` 兜底、尾部按毫秒传 `$ACTIVE_MINUTES`。
- `smoke/smoke-test.cjs` 新增 `winNativeSettledElsewhere()`：stub 顶掉 `/__dsh-notify-me/win-toast`，先让一条审批发出原生 Toast，等它的 POST 链落定后把这条等待标成已结束，断言收到一条带该 tag 的 `remove`，再推一次快照断言不重复撤回；把 `closeTrackedToast()` 那行注释掉，这条用例会以「只有发 Toast 的记录、没有 remove」失败。

### 文档

- 四份 README 的「自动消失与收起」「离开时保留」两处补上「同一审批在手机端被裁决时随等待一起收回」。
- 致谢表把 #71 记到 [fgql](https://github.com/fgql) 行，新增 [No0-machine](https://github.com/No0-machine) 的 #72 报障记录与 `docs/contributors/No0-machine.png`。

## [1.28.3] — 2026-11-28

Windows 原生审批 Toast 的按钮顺序与 dsh 页内审批卡对齐，并给两个按钮上色（[#70](https://github.com/chromoany/dsh-notify-me/issues/70)）；俄语文档跟进 1.28.x 的 relay 措辞（[#69](https://github.com/chromoany/dsh-notify-me/pull/69)，作者 aleXela17）。

### 修复

- **原生审批 Toast 的「同意 / 拒绝」与 dsh 卡片左右相反**（[#70](https://github.com/chromoany/dsh-notify-me/issues/70)）：页内审批卡把「拒绝」放在左边，Windows 原生 Toast 却按 approve 在前声明 actions，Windows 又从左往右画，最左边那个按钮成了「同意」——习惯卡片位置的人一点就放行。现在原生 XML 与 Web 通知的 actions 都改成 reject 在前，和卡片一致。Windows 10 build 19041 以上再给两个按钮上色：拒绝 `hint-buttonStyle="Critical"`（红）、同意 `"Success"`（绿），并加 `useButtonStyle="true"`；更老的系统不认这些属性，保持无样式，不因为一个渲染属性把 Toast 发丢。

### 测试

- `smoke/win-toast-test.mjs` 钉住 actions 块里 reject 在 approve 之前、两种 `hint-buttonStyle` 与 `-ge 19041` 门槛、`$toastStyle` 进了 `<toast>`；`smoke/smoke-test.cjs` 的 Web 通道断言从 approve/reject 改为 reject/approve。

### 文档

- 俄语 README 与 testing 文档同步 1.28.x 的 relay 措辞（`соберёт` / `собирается` / `страница` / `предупреждение`），保留原文的 `« »` 引号风格，只取措辞（[#69](https://github.com/chromoany/dsh-notify-me/pull/69)，作者 aleXela17）。
- 致谢表把 #69 记到 aleXela17 行；README 致谢区去掉上方的引导句，补上 blue-bottle 的 #57 报障记录（[#57](https://github.com/chromoany/dsh-notify-me/issues/57)）。

## [1.28.2] — 2026-11-27

一次代码复查的七处收口（清单由 chromoany 提供；其中「DSH 0.2.x 桌面壳上整条通知链静默」一处由 [Yan-Jack-jie](https://github.com/Yan-Jack-jie) 在 [#68](https://github.com/chromoany/dsh-notify-me/pull/68) 中定位并修复）：宿主侧两个可选模块各一处健壮性缺口、一条启动即熔断的绑定路径、Windows 原生通道一处静默失效、模板与包页各一处文档缺口。

### 修复

- **DSH 0.2.x 桌面壳上「需要你」与「回复完成」从不触发**（[#68](https://github.com/chromoany/dsh-notify-me/pull/68)，作者 [Yan-Jack-jie](https://github.com/Yan-Jack-jie)）：`apply()` 启动时 `bindUiSession()` 读取 `uiSession.sessionStatus`，而在把 `uiSession` 解析为 scoped 代理的宿主上，这个嵌套服务的读取被 cordis 守卫抛出 `cannot get property "uiSession.sessionStatus" without inject`；异常冒泡到 watcher 外层 `catch`，`init failed` 直接把整个提醒 watcher 关掉，`debug().uiSession` 恒为 `unbound`。现在 `interactionStore()` 对 `sessionStatus` 与 `pendingInteractions` 各读各的 guard，读不到前者就回退后者；`apply()` 与 1.5 秒重试两处的 `bindUiSession()` 也加了 guard，一次绑定失败不再拖垮控制器路径。不改 `inject`：0.1.0/0.1.1 宿主没有 `uiSession`，硬加会把它们全部 gate 掉。
- **Windows Toast 激活注册失败一次就永久失效**：`registerToastApp()` 把 `false` 缓存进 `appReady`，调用处又丢掉返回值，所以杀软拦 `reg.exe`、注册表被锁这类瞬时失败之后，本次宿主生命周期内所有原生 Toast 的按钮与正文点击静默失灵，日志里一个字都没有，`debug().winNative.last` 也看不出原因。现在失败不缓存、记一行 warning（含失败的 `reg` 子命令与 stderr 首行）、5 分钟后随下一次 Toast 整轮重试，只有成功才缓存；页面侧会看到 `ok:activation-unavailable`。顺手补掉两处会让整个 POST 挂掉的同步抛错（`execFile` 抛而非回调、幂等的 `reg add` 之外没有任何兜底）。
- **同源中继没有速率限制**：本机同源页面可以无限 POST，每一次都真实转发到网关。闸门已经把来源锁死在本机，正常页面不会这样；但页面一旦被注入或脚本跑成循环，网关就会被刷。现在同一来源地址每分钟最多 60 次转发，超出回 `429 {reason:'rate-limited'}`，这一次既不读 body 也不碰网关，日志留一行 warning。限流排在闸门与意图头之后，被拒的跨站请求不消耗配额。
- **`attentionKeysFired` 只增不删**：见过一个 pending key 就留一条布尔，桌面端常驻整天会攒到几千条，严格说是无界的。现在按 FIFO 淘汰、上限 4000 条；key 全局单调递增（`approval:N`），被淘汰的老 key 不可能还在待处理列表里，所以不会重复提醒。
- **重启后首次 `turn/end` 会全量倒扫日志**：会话有 10 万事件时从 `seq-1` 一路走到 0。现在扫描窗口封顶 5 万条，超出按「这一刻没有 Goal」处理——fail-open，宁可多提醒一次也不吞掉提醒；每个会话仍然只扫一次。

### 文档

- **npm 包页显示的一直是繁体 README**：`files` 白名单把四份 README 都打进包，而 npm 在发布目录里 glob `{README,README.*}`、取第一个匹配 `.md` 的文件，实测顺序是逆字典序，`README.zh-TW.md` 因此长期胜出（1.23.0 加入繁中之后就存在，只是没人注意）。三份译文移进 `docs/`（`docs/README.{en,zh-TW,ru}.md`），根目录只剩 `README.md`；语言切换、`docs/` 内部的相对链接与回跳、`CONTRIBUTING` 与 PR 模板里的引用一并改，`files` 白名单与 `docs/README.md` 补上「别把译文放回根目录」的原因。
- `cordis.patch.yml` 的 relay 段补上 `snippetLimit`：README 与 `DEFAULTS` 一直有这个键（默认 3000，`0` = 不补正文），模板漏了，照模板配置的运维看不到这个隐私开关。
- 四份 README 的 relay 回包口径补 `429` 并说明节流边界；Windows 节补上注册失败的重试与 `ok:activation-unavailable`。
- 四份 README 的致谢区改成「外排头像 + 折叠明细」：正文外只留一排 40×40 头像（悬停显示用户名），四十多行具体贡献折进 `<details>`，默认不占屏；`docs/README.md` 里的加人流程同步成「图片 + 头像排 + 折叠表格行」三处。

### 测试

- `smoke/win-toast-test.mjs` 新增注册失败段：失败仍回 200 且带 `detail: "activation-unavailable"`、warning 里有 stderr 原文、冷却窗口内不再 spawn `reg`、窗口过后整轮重试成功并缓存。
- `smoke/relay-route-test.mjs` 新增节流段：连发 61 次转发，第 61 次回 429 且网关只收到 60 次。
- `smoke/host-fallback-test.mjs` 新增超长日志段：Goal 落在扫描窗口之外时，重启后的 `turn/end` 照常提醒。
- `smoke/cordis-host-test.mjs` 新增「嵌套读受守卫」宿主：`uiSession.sessionStatus` 一读就抛 `without inject`，断言 watcher 仍绑上 `pendingInteractions`、`debug().uiSessionSource` 为 `pendingInteractions`、审批照常提醒。

## [1.28.1] — 2026-11-26

文档修正，无行为变化：1.28.0 的致谢表在四份 README 里多了两个空行，新加的两行（[#64](https://github.com/chromoany/dsh-notify-me/pull/64)、[#66](https://github.com/chromoany/dsh-notify-me/issues/66)）因此脱离表格、按普通段落渲染，`|` 分隔符露在正文里。现在两行接回表格，GitHub 与 npm 包页都正常显示。

## [1.28.0] — 2026-11-26

Windows 桌面端的原生通道补齐三处（[#64](https://github.com/chromoany/dsh-notify-me/pull/64) 由 Yan-Jack-jie 提出，[#66](https://github.com/chromoany/dsh-notify-me/issues/66)、[#67](https://github.com/chromoany/dsh-notify-me/issues/67)）：不带按钮的提醒也走宿主、通知图标换成插件自己的、合成音不再被迟到唤醒截断。

### 修复

- **「需要你」与「回复完成」在 Windows 桌面端发不出来**：打包的 DSH 桌面壳没有注册自己的 AppUserModelID，页面 `new Notification()` 交出去的通知在 Windows 上要么被折叠、要么连通知中心都不进——审批之所以正常，是因为它早就改由宿主发原生 Toast。现在这两类无按钮提醒也走同一条宿主路由，正文点击走 `dsh-notify-me://open`，页面每 1.5 秒取回一次动作、抬窗并切会话（最多 60 秒，点过就停）。宿主拒发（`powershell.exe` 缺失、激活器脚本缺失、路由 5xx）时退回页面通道，不再静默丢一条。
- **通知图标是 DSH 的黑底鲸鱼**：三处通知构造都拿 `location.origin + "/favicon.svg"` 当图标，深色通知上看不清，而插件包内本来就没有图片。现在随包发一张透明底的铃铛（`assets/toast-icon.png`，由宿主以 `/__dsh-notify-me/icon.png` 提供），页面通道用它；原生 Toast 的图标改由 AUMID 注册项的 `IconUri` 指向同一文件——通知平台不读页面的 `icon` 字段。
- **「回复完成」的第二声被截断**：合成音按墙钟在最后一声后 0.25 秒挂起音频上下文，但页面在后台时 `resume()` 要等设备唤醒才生效；唤醒慢于 0.25 秒、又快于挂起时刻时，`suspend()` 正好切在第二声中间（实测 260 ms 的尾音只剩 113 ms，间隔越久、设备越冷越容易）。现在挂起改按音频时钟，等 `currentTime` 越过末声结束再 `suspend()`；唤醒迟迟不落地时由计时器兜底（约 12 秒后照常挂起，不占着设备）。
- **「从不关闭」在原生通道不成立**：无按钮提醒按 `persist` 标记随 `scenario="reminder"` 发，跟页面通道一样常驻到点掉或回到页面。
- **没弹出来却报「已发送」**：页面通道在 `canToast()` 不通过时直接返回，`debug().lastToastReject` 停在 null，`api.test()` 照样回 `sent …`。现在这一步记下拒绝原因（`notifications are not permitted (permission=default)`），控制台接口与 `debug()` 都如实报 `refused=…`；声音与标题标记照旧触发，不受影响。

### 文档

- 四份 README 的渠道表与 Windows 节同步：原生通道覆盖三类提醒、图标来源、`IconUri` 注册、无按钮提醒的轮询时长。
- `docs/console-config` 三份改准 `winToast: { enabled: false }` 的影响面与注册项。
- `docs/testing` 三份同步注册命令条数与新增用例。

### 测试

- 新增：无按钮原生 Toast 的 POST 形状、轮询取回 `open` 后停、`persist` 标记、宿主 5xx 回退；通知图标走宿主路由；迟到唤醒下最后一声完整；权限没给时 `api.test()` 报 `refused=` 而不是干说 `sent`。
- `smoke/win-toast-test.mjs` 补 `IconUri`、`persist`、缺图标与 Windows 10 第八条注册；`smoke/host-route-test.mjs` 补图标路由。

### 致谢

- Yan-Jack-jie（[#64](https://github.com/chromoany/dsh-notify-me/pull/64)）：定位到打包壳没有注册 AUMID，并在真实 Windows 桌面上做了改前 / 改后对照。
- SummerRay160（[#66](https://github.com/chromoany/dsh-notify-me/issues/66)）：图标与「只有声音、没弹窗」的现场记录。
- ceh-ylhy（[#67](https://github.com/chromoany/dsh-notify-me/issues/67)）：给出截断的量化复现，以及按音频时钟等待的补丁方向。

## [1.27.3] — 2026-11-26

俄语文档与一处标签命名（[#63](https://github.com/chromoany/dsh-notify-me/pull/63)，作者 aleXela17）：俄语 README 重写为可读版本，并把「回复完成」的智能策略标签改成能读懂的说法。

### 文档

- **俄语 README 重写**：2399 字符的长段拆开，一处断在半句的句子补全，`« »` 里引用的界面名逐个对照 `UI_ru` 修正（例如 `«Нужен ты»` → `«Нужен ответ»`、`«Готово»` → `«Ответ готов»`）。18 个二级 / 9 个三级 / 3 个四级标题的骨架、55 处 issue / PR 引用、版本号与代码块里的命令都没变，24 个页内锚点随标题同步改名，没有断链。

### 变更

- **俄语里「回复完成」的智能策略改名**：`dpSmart` 由 `«Тихо для открытого»` 改为 `«Всё, кроме открытого»`，`donePolicyHint` 同步。该策略本来就是「跳过你正看着的那个对话」，旧标签承诺「安静」又缺名词，夹在 `«Только в фоне»` / `«Всегда»` 之间读着像半句。键集合与 zh / zh-TW / en 三份词典未动。

### 致谢

- 四份 README 的 aleXela17 行补上 #63；AgMahone 行沿用今天早些时候改准的措辞（#7 由 immofon 开、AgMahone 做独立复测）。

## [1.27.2] — 2026-11-26

角标（[#62](https://github.com/chromoany/dsh-notify-me/issues/62)）：宿主会话状态读不到时，测试角标不再停在测试值上，设置页开关也照常刷新。

### 修复

- **测试角标不会停在测试数字上**：四秒后的恢复路径在计数读不到时直接清角标，不再把 3 留在任务栏上。
- **角标刷新不再拖垮设置页**：`syncDockBadge()` 把宿主异常收在自己内部（记进 `debug().dockBadgeError`，只 warn 一次），`setConfigLocal()` 的调用点再加一层保护，点角标开关或插件总开关后界面照常重绘。
- **只暴露一半 Badging API 的宿主**（Electron 有 `setAppBadge`、没有 `clearAppBadge`）改走 `setAppBadge(0)`，关掉角标开关后任务栏数字一定会消失。

### 测试

- 新增 `dockBadgeHostFailures()`：`getSnapshot` 抛异常的宿主仍能改开关、错误进 `debug()`、恢复后自动清掉；只有 `setAppBadge` 的宿主用 `0` 清除角标。

## [1.27.1] — 2026-11-26

界面语言是插件没有语言包的语种时，通知与设置页不再回落中文，改为英文。

### 修复

- **未知界面语言回落英文**（[#61](https://github.com/chromoany/dsh-notify-me/issues/61)，作者 aleXela17）：`currentUILang()` 以前只认 `zh*` / `en*` / `ru*`，其它标签一律返回 `null`，`effectiveLang()` 于是给 `zh`——日语、西班牙语、德语、葡萄牙语界面的用户收到中文通知与中文设置页，而插件本来就带英文。现在把「未知标签」与「完全没有信号」分开：未知标签按英文处理（宿主 locale 与 `document.documentElement.lang` 两条来源同一条规则），页面上根本没有语言标签时仍返回 `null`，保持原来的中文默认，老壳子的行为不变。钉死的 `language` 仍然压过识别结果，`zh` / `zh-TW` / `en` / `ru` 四档行为都不变。

### 测试

- `smoke/smoke-test.cjs` 的 `languageModes()`：`ja` 界面在 `auto` 下出英文通知与英文设置页、`documentElement.lang = "de"` 同样按英文、页面上没有任何语言标签时仍是中文默认、钉死的语言仍压过识别结果。
- 设置页测试的「高级设置」定位改成跟随同一套语言回落，否则未知语言的用例找不到开关。

## [1.27.0] — 2026-11-26

插件现在认识俄语：界面、设置页、通知正文与按钮、页面侧（主世界）的标题、以及三份 README 与两份控制台文档全部接入第五档语言。

### 新增

- **俄语界面与通知文案**（[#59](https://github.com/chromoany/dsh-notify-me/issues/59) / [#60](https://github.com/chromoany/dsh-notify-me/pull/60)，作者 aleXela17）：新增 `UI_ru`（191 个键，与 `UI_zh` / `UI_zhTW` / `UI_en` 一一对应）与 `TXT.ru`（23 个叶子，与另外三份同构），接进 `UI_DICTS`、`ctx.locale.register()`、`currentUILang()` / `effectiveLang()` 的多来源判定与 `langLabel()`；页面侧的 `LANGUAGES` 与 `copyFor()` 跟着扩到五档，审批 Toast 的标题与按钮文案也是俄语。设置页语言下拉框从四档变五档（自动 / 简体中文 / 繁體中文 / English / Русский），`language: "ru"` 在 `normalizeConfig()` 放行，`cordis.patch.yml` 与 `docs/console-config.md` / `.en.md` 的取值枚举同步。
- **默认行为不变**：`auto` 仍按界面语言、再按文档语言挑选，两边都没有信号时回落简体中文；新增语言档不影响既有的语言记忆与实时切换。

### 文档

- 三份 README（简体 / 英文 / 繁体）的语言档位从四档改成五档，配置注释、`language` 说明、语言选择器与插件自带字典的注记同步；`docs/console-config.md` 与 `.en.md` 的 `language` 枚举补 `ru`。
- 致谢表新增 aleXela17（[#59](https://github.com/chromoany/dsh-notify-me/issues/59) / [#60](https://github.com/chromoany/dsh-notify-me/pull/60)），头像存 `docs/contributors/aleXela17.png`；按仓库惯例以维护者提交落地，不挂 Co-authored-by。

### 测试

- `smoke/smoke-test.cjs`：新增 ru 用例——auto 下俄语界面选俄语、固定 `ru` 压过英文界面、只靠 `UI_ru` 也能画出俄语设置页；断言四份界面字典键集一致（191 键）与四份通知文案叶子一致（23）。
- `smoke/page-bridge-test.mjs`：页面侧五档语言与 `ru` 心跳的断言。
- `npm test` 九套全绿；`npm run pack` 清单仍为 22 个文件。

## [1.26.0] — 2026-11-25

Windows 10 桌面端的审批按钮重新能点了：不再指望系统「没挂 COM 激活器就照 XML 派发协议点击」，改为装一个真实的 COM 激活器接住点击。1.21.3 起那边干脆不发带按钮的 Toast，这条回退在这次收掉。

### 新增

- **Windows 10 桌面端恢复原生审批按钮**（[#58](https://github.com/chromoany/dsh-notify-me/issues/58)，作者 ceh-ylhy）：Windows 10（build < 22000）缺 Windows 11 那条「AUMID 不挂 COM 激活器也照 XML 派发协议激活」的实现（[microsoft-ui-xaml#1939](https://github.com/microsoft/microsoft-ui-xaml/issues/1939) 只落在 18967 之后的预览分支），1.21.3 起插件在那边的路由直接答 `enabled: false` / `reason: "windows-10"`，审批留在页面与浮层里。现在改成装一个真的 COM 激活器：AUMID 的 `CustomActivator` 指向 `{F0C6A9D2-4B7E-4D1A-9C53-8E2B6F7A0D41}`，该 CLSID 的 `LocalServer32` 写 `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File lib/win-toast-activator.ps1 -ActionDir <动作目录>`，按钮改用 `activationType="background"`。点下去时系统按需拉起脚本（冷启动几十毫秒，不需要开机常驻，10 分钟没有新点击就自己退出），脚本用 `CoRegisterClassObject(REGCLS_MULTIPLEUSE)` 注册 `INotificationActivationCallback`，把 `dsh-notify-me://<参数>` 写进同一个动作目录；后面的认领、token 校验与 `decidePending()` 跟 Windows 11 共用一套，不需要第二份裁决逻辑。不用预编译二进制、不用 midl、不用自建 proxy/stub：系统自带的封送就够。路由的去留也从「build < 22000 一律拒发」改成「两条激活路线」，`reason` 只剩 `disabled` / `helper-missing` 两种。

### 修复

- **#58 正文里那条接口 IID 是错的**：`INotificationActivationCallback` 的正确 IID 是 `53E31837-6600-4A81-9395-75CFFE746F94`，issue 里写的 `53E31837-6600-4A81-9395-75CFF7E24005` 在注册表里根本不存在，照它注册必然跨进程 QI 失败、`Activate()` 永不到达——reporter 那条「必须自建 proxy/stub、必须常驻、会 120 秒超时」的结论就建立在这个错 IID 上。按正确 IID 实测：删掉自建 proxy/stub 注册后点击照样进回调，冷启动 20 毫秒内注册完成。
- **回调用 .NET 实现时两个字符串要按 `LPWStr` 封送**：不标 `[MarshalAs(UnmanagedType.LPWStr)]` 时 .NET 默认按 BSTR 解释，`appUserModelId` 与 `invokedArgs` 都读成空串——点击明明到了服务器，审批参数却是空的。这是整条链路里最容易卡住的一步，激活器脚本与 smoke 断言都锁住了它。

### 测试

- `smoke/win-toast-test.mjs`：Windows 10 分支从「断言拒绝发送」改成「断言照发」——`enabled: true`、POST 200、payload 带 `comActivation`、七条注册命令（多出指向 `lib/win-toast-activator.ps1` 的 `LocalServer32`）；新增两条断言读激活器脚本，锁住 `LPWStr` 封送注解。
- 本机 Windows 11 26200 实测全链路：点 Toast 按钮 → 系统冷启动激活器 → `ACTIVATE aumid=… args=…` → 动作目录出现 `dsh-notify-me://approve?token=…`；真实路由（伪造 `osBuild: 19045`）连跑三次，每次都认领到动作并走完 `decidePending()`。

## [1.25.0] — 2026-11-24

审批等不到回答时通知不再自己消失，点通知按钮不再可能弹「在 Microsoft Store 中查找应用」，任务栏 / Dock 图标开始显示还有几个对话在等你。

### 修复

- **Windows 上「等待审批」的 toast 几秒就被收起，`autoDismiss` 设成「从不」也不管用**（[#53](https://github.com/chromoany/dsh-notify-me/issues/53)，作者 HowardXue7790）：审批走原生 toast 时也挂了 `scheduleNativeClose(..., quick)`，12 秒后连通知中心里那条一起 `History.Remove`；而同一份代码的 Service Worker 分支写着「审批故意不自动关闭，等请求结算再收」——两条路行为相反。设置里的「从不」也只压住了插件自己的计时器：XML 里既没有 `scenario` 也没有 `duration`，Windows 仍按普通通知的短时限把它收进操作中心。现在原生审批 toast 不再挂计时器，收尾交给 `decidePending()` 与回前台时的 `withdrawToasts()`；`lib/win-toast.ps1` 对审批加 `scenario="reminder"`——这是 Windows 唯一不会几秒后折进操作中心的形状。reminder 默认循环响铃，所以出声时补 `<audio loop="false"/>`，静音时仍是 `<audio silent="true"/>`。另外三处 `new Notification` / `showNotification` 补上 `requireInteraction: policy === "never"`：Chromium 里没有它，「从不」只是不调 `close()`，系统照样按默认时限收起。
- **点通知按钮弹出「在 Microsoft Store 中查找应用」**（[#54](https://github.com/chromoany/dsh-notify-me/issues/54)，作者 HowardXue7790）：注册的协议处理器 `notify-handler.vbs` 末尾有一行 `sh.Run "dsh://open", 0, False`，可 `dsh://` 是桌面壳自己的注册，插件不拥有它；壳没注册（别的构建、挪过安装位置、注册表被清）时每次点击都变成商店搜索。这条 launch 在 Windows 上也从来抬不起最小化 / 托盘里的窗口（[#40](https://github.com/chromoany/dsh-notify-me/issues/40) 实测），抬窗早已改走宿主的 focus 路由。现在处理器只把点到的 URL 写进 actions 目录、什么都不启动，页面下一次 GET（审批待决时是 1.5 秒轮询）取走动作并由 `applyWinAction()` 抬窗——不再依赖一个不属于自己的注册。

### 新增

- **任务栏 / Dock 角标显示等待中的对话数**（[#55](https://github.com/chromoany/dsh-notify-me/issues/55)，收编 [#56](https://github.com/chromoany/dsh-notify-me/pull/56)，作者 dsadw）：`navigator.setAppBadge` / `clearAppBadge`，数字是「有 `pendingInteraction` 或 `completionUnread` 的会话数」，读宿主 `sessionStatus` 的同一条快照，与侧栏「等你」标记同一个来源——同一条等待被撤下再重发三次仍是一个对话，按发出去的通知数会给出与列表对不上的数字。正在看的会话不计（它已经在眼前），静音与后台子代理不计（提醒本来就不响），打开会话、答掉等待、静音都会在下一次快照里让数字自己降下去；关掉这一项或插件总开关则清零。平台没有 Badging API 时整条链路静默（`debug().dockBadgeSupported` 写明），设置页的「测试角标」按钮也只在支持时才亮。默认开启，计数只在页面内存里，刷新后由新的快照重新算。

### 测试

- `smoke/smoke-test.cjs` 新增 `dockBadgeChannel()`：boot 先清掉旧角标、两个等待会话画 2、数字没变不重画、屏幕上的会话不算、静音立刻降、关开关清零、总开关关掉也清零、重新打开恢复、`testBadge(4)` 画 4，以及没有 Badging API 的宿主不抛错、`testBadge()` 回 `unsupported`。
- `smoke/win-toast-test.mjs` 新增断言：只有审批带 `scenario="reminder"`、出声时 `<audio loop="false"/>`、`scenario` 拼进 `<toast>`；生成的 VBS 里不再有 `sh.Run` / `dsh://open`，但仍把点到的 URL 写给页面。
- `npm test` 除 `smoke/host-route-test.mjs` 外全绿（该套件在本机沙箱里 spawn 被拒，干净 HEAD 上同样失败，与本次改动无关）。

## [1.24.0] — 2026-11-24

同源中继补齐「回复完成」的正文：`0.1.6`+ 宿主上完成提醒只剩会话名，手机收到的推送只有标题。

### 修复

- **同源中继推出去的「回复完成」只有会话名，手机上就是「只有标题」**（收编 [#52](https://github.com/chromoany/dsh-notify-me/pull/52)，作者 sakurakugu）：`0.1.6` 起的宿主把会话文本从 `SessionSnapshot` 里移走了（只剩生命周期与控制状态），页面上的完成提醒于是只剩会话名，`text` 是「标题 + 换行 + 会话名」，推到 WxPusher 这类服务上正文只有会话名（macOS 通道已在 1.23.0 修过，Windows toast 与外部推送没有）。现在中继在渲染模板前用宿主的 `sessionQuery` 倒扫最后一条 `assistant/message`，取其 text block 补成正文，`body` 与 `text` 一起改写。补上来的文本**保留换行**——markdown 的 `##` 标题与 `- ` 列表只有行首还在才看得出结构，所以只压掉三行以上空行与行尾空白，不再像 `lastReplySnippet()` 那样整段压成一行。页面已给出多行正文（旧宿主带摘要）时不覆盖；只有 `event: 'done'` 这样补，「需要你」的正文是页面写的；读不到日志或宿主没有该服务时原样转发，提醒本身照发。收编时补了两处：`relay.snippetLimit: 0` 可以关掉这项补正文；从公网名字进来的请求（隧道或反向代理，`Host` 不是回环也不是监听地址）只转发页面载荷、不读会话日志——载荷里的 `sessionId` 能指向任意会话，路径本身又是能力，补正文等于把会话内容交给能打到这条路的人。

### 新增

- **`relay.snippetLimit`**：补正文时的字符上限，默认 `3000`；`0` 表示不补，非 `0` 时夹在 `100`–`10000` 之间。本地通知栏那条路仍是 80 字（一行正文的展示限制），不受这个键影响。

### 测试

- `smoke/relay-route-test.mjs` 新增两组：完成提醒缺正文时补成会话日志里的最后一条回复并保留换行、`relay.snippetLimit` 的下限与截断、页面已带第二行时不覆盖、`attention` 不动；`relay.snippetLimit: 0` 只转发会话名，以及从公网 `Host` 进来的请求放行但仍不读日志。

## [1.23.0] — 2026-11-23

macOS 的通知不再只有对话名一行字；设置页与通知文案多一档繁體中文；手机上的 Android Chrome 终于也能收到提示。

### 修复

- **macOS 的「回复完成」通知只写了一个对话名**（[#49](https://github.com/chromoany/dsh-notify-me/issues/49)，收编 [#50](https://github.com/chromoany/dsh-notify-me/pull/50)，作者 CheungPuiKwan）：`fireDone()` 在没有片段时把正文写成会话标题（页面 toast 的契约，见 [#20](https://github.com/chromoany/dsh-notify-me/issues/20)），通知中心就把这个标题画成任务标题底下的细字，正文永远是空的。现在对话名走 `content.subtitle`（helper 新增 `--subtitle`），正文留空时由宿主补：`ctx.get("sessionQuery").readSession()` 倒扫最后一条 `assistant/message`，取其中的 text block、压成一行、截 80 字。拆分逻辑放在 `lib/mac-notify.js` 的 `splitNotificationBody()` 而不是 Swift 里，任何平台可测；页面自己抬了 subtitle 就优先用页面的。只在 `kind === "done"` 且正文为空时读日志，读失败或无此服务时正文留空、通知照发——不因为想补一句话把提醒本身搞丢。
- **Android Chrome 上除审批外的通知一条也发不出来**（[#51](https://github.com/chromoany/dsh-notify-me/issues/51)，作者 wx233Github）：移动端 Chrome 已不允许页面构造 `new Notification()`，抛 `Illegal constructor. Use ServiceWorkerRegistration.showNotification() instead.`；而插件只有「快捷裁决」那条分支走 Service Worker，关掉它连 worker 都不注册，等于毫无退路。现在 `notificationCtorUsable()` 先判断构造器能不能用（UA 带 Android 直接判不能，其余看 `Notification` 是否存在且是函数），不能就改由页面的 Service Worker 发，`isCtorRefusal()` 兜住构造时才抛的同类错误（记住 `ctorBroken`，后续不再试），两条路都失败仍进 `debug().lastToastReject`，不吞错。等待激活不能用 `navigator.serviceWorker.ready`——registration 的 scope 是 bundle 目录（`/plugins/…`），并不控制 `/` 页面，`ready` 永不 resolve；改成等 `installing` / `waiting` 的 `statechange` 到 `activated`，8 秒超时。worker 通知带 `tag` / `renotify` / `data.sessionId`，点一下回对应对话，自动消失照旧按设置走。审批通知仍先走带按钮的桥，构造器回退只接普通提醒，所以手机上「同意 / 拒绝」按钮没丢；关掉快捷裁决也不影响这条退路。注意 Service Worker 只认安全上下文：`https` 或 `http://localhost`，从局域网 IP 打开时只能收到提示音与标题标记，`debug().swState` 与 `debug().lastToastReject` 会写明原因。

### 新增

- **繁體中文**：通知文字、🔔 / ✅ 标题标记与整张设置页都多一档（`language` 取 `zh-TW`）。宿主自己只有简中与英文的语言包，插件不往宿主的语言目录里塞条目（那会让「繁體中文」出现在 DSH 全局语言选择器里、而核心界面并没有对应文案），只在插件内部自带一份 `UI_zhTW` 与 `TXT["zh-TW"]`，由同一个开关决定用哪份。`auto` 跟着界面语言走，`zh-TW` / `zh-HK` / `zh-MO` / `zh-Hant` 都按繁體处理，`zh-CN` 仍是简体；认不出来时回落简体。宿主侧的兜底推送与心跳契约也认 `zh-TW`（`lib/page-bridge.js` 的 `LANGUAGES` 与 `copyFor()`、`pickLanguage()`），页面报了什么就照什么发，不再把繁体用户的兜底提示压回简体。
- **`README.zh-TW.md`**：简体与英文两份 README 顶部都加了三语切换，繁體版由简体版逐行生成后按台湾用词校过（設定 / 網路 / 檔案 / 核准 / 訊息 / 權杖 / 閘道 / 系統匣…），代码块里的命令与键名保持原样。

### 测试

- 收编 PR 的 `smoke/mac-notify-content-test.mjs`：`splitNotificationBody()` 的各种形状、`lastReplySnippet()` 的跳 tool / 压空白 / 截断、以及路由层的 argv 断言（subtitle 只在有值时传、`--body` 不等于标题、正文截 1000 副标题截 200、`kind !== "done"` 不读日志、读失败仍发）。
- `smoke/smoke-test.cjs` 新增 `languageModes()`：两条识别来源（宿主 locale 与 `<html lang>`）、四种繁體标签、`zh-CN` 仍简体、没有信息时回落简体、钉死某一档后通知与设置页一起变、三份字典键集完全一致；设置页断言语言下拉是 `auto` / `zh` / `zh-TW` / `en` 四项，选繁體后页面出现「恢復預設設定」。
- `smoke/smoke-test.cjs` 新增 `androidWorkerFallback()`：Android UA 下 boot 只注册一个 worker、`ctor` 一次都没被调用、worker 收到的参数正确（`tag` 前缀、`renotify`、`silent`、`data.sessionId`、没有 `actions`）；桌面 UA 上构造器抛 `Illegal constructor` 时先试构造、再回落，第二条直接不再试；worker 也拒收时错误进 `debug().lastToastReject`。
- `smoke/page-bridge-test.mjs` 新增一组：心跳报 `zh-TW` 被接受、未知语言被忽略、`copyFor('zh-TW')` 的核准 / 完成 / 分隔符、`pickLanguage()` 的优先级。
- `npm test` 九套件通过（新增 `smoke/mac-notify-content-test.mjs`）。

## [1.22.0] — 2026-11-21

Goal 续跑的中间轮次不再冒充「回复完成」；外部推送多一个 Telegram 目标。

### 修复

- **连续 Goal 跑到一半就开始刷「回复完成」**（[#45](https://github.com/chromoany/dsh-notify-me/pull/45)）：Goal 的每一轮在宿主看来都是一个普通 turn——轮次骨架在 `dsh-goal-round-driver` 里，靠 `agent.followup()` 排队，`agent/status` 变 idle（也就是 `turn/end` 之后）立刻排下一轮，中间轮通常连 `goal/change` 都不写（提示词让模型「还有活就留着 active」）。插件的两条投递路径都只看 `turn/end`，于是 6 轮的 Goal 换来 6 条「回复完成」，其中 5 条是假的，夜里连手机一起响。现在判据是「这一刻 Goal 还在跑吗」：宿主侧订阅 `goal/change` 维护每个会话的 phase（静音也记；重启或晚挂载时用 `session.eventAt` 倒扫历史播种），`turn/end` 时 phase 还是 `active` 就直接不发；页面侧读会话列表里的 goal 投影（`projectionsBySession`，宿主推送，没打开的会话也有），`active` 就静默。取不到投影或事件（更老的宿主、没同步到）照旧提醒——宁可多响一声，不能把真提醒吞了；`complete`、`pause`、`block` 之后的那一轮照常提醒。
- **宿主侧兜底同样受影响**：`lib/host-fallback.js` 的 `turn/end` 原先无条件投递（只有 `reason === "completed"` 有 15 秒节流，对分钟级的轮次没有意义），现在与页面侧同一个判据。

### 新增

- **Telegram 外部推送**（[#46](https://github.com/chromoany/dsh-notify-me/pull/46)）：新增 `telegram` 目标类型，填 `@BotFather` 给的机器人令牌与聊天 ID（数字，或公开频道的 `@用户名`）。令牌本身就是端点（`https://api.telegram.org/bot<token>/sendMessage`），所以格式不对的目标会被直接剪掉，不会替用户把 token 送到别处；令牌输入框是 `password` 型，失败文案固定成「网络错误」，不带 URL。请求用表单编码（CORS-safelisted，页面拿不到回执时降级成 no-cors 也能原样送出），单条按码点截到 4096 字符再补省略号（不会切坏代理对）；回执按 `ok` 判：`true` 成功，`false` 按 `error_code` 记失败（`429` 与 `5xx` 可重试），`ok` 缺失或不是布尔值记「已送出但不可确认」。实测 `api.telegram.org` 回 `Access-Control-Allow-Origin: *`，页面能直接读到回执。

### 测试

- `smoke/smoke-test.cjs` 新增 `goalRoundsSilent()`：goal 投影 `active` 时两轮 `turn/end` 一条不报，`complete` 后恰好报一条，没有投影的老宿主仍然报（fail-open）。
- `smoke/host-fallback-test.mjs` 新增第 18 组：`goal/change` 建出 active 后两轮 `turn/end` 不投递、`complete` 后投递、`pause` 后投递；再起一次宿主，只靠 `session.eventAt` 回扫出的种子也要静默，随后的 `block` 能覆盖掉种子。
- `smoke/smoke-test.cjs` 外部推送部分补 Telegram：URL 恰为 `…/bot<token>/sendMessage`、`Content-Type` 是 `application/x-www-form-urlencoded`、`chat_id` / `text` 落位；`ok:false` + `error_code:400` 记失败且状态与失败记录里都不出现 token；`429` / `502` 按退避重试到三次；HTML 正文与 `ok:"yes"` 记不可确认；抛出的 `TypeError` 里虽然带完整 URL，落盘文案仍是 `failed (network error)`；`chatId: 42` 被接受并字符串化，半配置目标被剪掉，5000 字符模板发出时恰好 4096 字符且末位是省略号。设置页断言 Telegram 的令牌输入框是 `password` 型、聊天 ID 回填正确、每个目标各一个开关。
- `npm test` 八套件通过（`smoke-test.cjs` / `host-route-test.mjs` / `page-bridge-test.mjs` / `host-fallback-test.mjs` / `relay-route-test.mjs` / `cordis-host-test.mjs` / `mac-notify-test.mjs` / `win-toast-test.mjs`）。

## [1.21.6] — 2026-11-19

修掉「装好了、开关开着、什么都不发生」的静默失效：客户端条目不再把别的插件包当硬依赖；兼容性记录顺带补到 DSH `0.2.2-rc.5`。

### 修复

- **客户端条目可能永远不 apply，而且一声不响**（[#44](https://github.com/chromoany/dsh-notify-me/issues/44)）：`package.json` 的 `dsh.client.inject` 列着 `dsh-client-ui-session` / `dsh-client-locale` / `dsh-client-ui-conversation`。加载器把这个列表读成「先让这些整包到达，再跑我这一条」，任一目标在该宿主上到不了，条目就停在 pending——页面不报错、控制台里没有 `window.__dshNotifyMe`、设置里也没有「通知提醒」。报障环境是 DSH Desktop `0.2.2-rc.3` + 1.21.4：插件页可见、开关为开、宿主路由 `/__dsh-notify-me/focus-window` 回 401 而不是 404（宿主半身确实挂上了），把 inject 减到只剩 locale 立刻恢复，改回三个又立刻失效。现在该字段是空数组：本包真正需要的只有运行时那句 `inject = ["sessions", "locale", "slots"]`，`uiSession` / `uiWorkspace` 本来就是 `ctx.get()` 惰性取的，少一个服务只降级，不连累整个条目。

### 兼容性

- **`0.2.2-rc.4` / `0.2.2-rc.5` 实测通过**：两版启动载荷都是 76 个条目（与 `0.2.2-rc.3` 同一形状），`dsh-notify-me` 都在 index 65、三个注入目标（`client-ui-session` 18 / `client-locale` 13 / `client-ui-conversation` 30）排在它之前；`/plugins/??dsh-notify-me/client.js&rev=…` 用条目自己的 `rev` 取回 200 / 282,966 B，即 1.21.5 的 `lib/client.js` 加宿主 70 B 的 sourceMappingURL 注释。无头 Edge 经 CDP 载入带 `?token=` 的真实页面后 `apply` 正常执行：`window.__dshNotifyMe` 是对象，`debug()` 报 `version: 1.21.5`、`uiSession: bound`，控制台零报错。
- **宿主 API 面没有变化**：把两版的 76 个客户端 bundle 全下载后按字符串核对，`sessionStatus`、`retainedBy`、`completionUnread`、`pendingInteraction`、`settings.section`、三个会话行槽位（`sidebar.workspaces.session.row.action`、`sidebar.session.row.leading`、`sidebar.workspaces.session.menu.item`）、`uiWorkspace.openSession` 与审批契约 `allowed-once` 十项全在。上游 release notes 里 rc.4 是两项 bugfix（异常模型响应处理、桌面端 LiveShare 分享）、rc.5 是 DeepSeek 模型改走服务端搜索，都没有动客户端插件 API。
- `dsh.compatibility.dshReleases` 补两版；README 中英的徽章与实测范围句、`docs/compatibility.md` / `.en.md` 的版本清单、代际表与逐版验证段同步。

### 测试

- `smoke/smoke-test.cjs` 新增清单断言：`package.json` 的 `dsh.client.inject` 必须保持空数组，运行时的 `var inject = ["sessions", "locale", "slots"];` 必须原样保留——#44 的复盘就是这个字段一旦被当成「依赖三个 ui 包」，整个条目会静默不加载。
- 改空注入后在 rc.5 隔离宿主上复测：启动载荷仍是 76 个条目、`dsh-notify-me` 仍在 index 65（`inject: []`），无头 Edge 载入真实页面后 `window.__dshNotifyMe.debug()` 报 `version: 1.21.6`、`uiSession: bound`、`hostEnv: web`，即 `apply` 照常执行。
- `npm test` 八套件在 rc.5 自带的 cordis 4.1.0 上通过（`DSH_CORDIS_PATH` 指到 `@deepseek-ai/cordis/lib/index.js`，给目录会报 `ERR_UNSUPPORTED_DIR_IMPORT`）；日志含 `watcher bound OK to sessionStatus`、`current-session derivation OK (retainedBy.mainView)`、`toast click navigated via uiWorkspace.openSession OK`、`quick decision via decide() OK: ["allowed-once"]`。
- 隔离验证环境：隔离 `DSH_HOME` 里装 launcher、profile 用 junction 挂本仓库，`dsh web --profile compat --no-open` 起宿主；rc.4 与 rc.5 各跑一轮。

## [1.21.5] — 2026-11-19

页面不再长期占着音频输出设备：提醒音关着时根本不建 AudioContext，开着时也是用前唤醒、响完睡回。

### 修复

- **关掉「提醒音」后页面仍然占着一个输出设备**（[#43](https://github.com/chromoany/dsh-notify-me/pull/43)）：AudioContext 在页面第一次点击 / 按键时就被创建，之后一直是 `running`。Firefox 对每个 running 的 AudioContext 都持有一个输出设备——哪怕一声都没出过——于是蓝牙耳机这类 sink 永远到不了 idle：`pw-cli i <sink>` 一直报 `running`，`wpctl status` 里那路来自 Firefox 的 playback stream 标着 `[active]`，把流销毁掉几秒内就转 idle。现在 `unlockAudio()` 第一句就是 `if (!config.sound) return;`，静音时连 context 都不建，设置页把开关打开时再补一次解锁。
- **上下文只在出声前后醒着**：新增 `suspendAfterCue()`，`tone()` 排完这一声（末个振荡器 `osc.stop()` 之后再留 0.25 秒尾巴）、`playCustomSound()` 起播 250 ms 后各挂一次 `suspend()`；`cueEndTimer` 只留一个待执行的定时器，后到的提醒把它往后推而不是叠一堆定时器。「点过一次就有 context」不再等于「设备一直被占着」。
- **解锁后没有声可出时立刻睡回去**：「提醒音」默认是开的，第一次点击就会把 context 唤醒成 `running`；以前它会一直亮到第一条提醒，后台挂一天的页面就占一天的设备。现在 `unlockAudio()` 末尾在没有待执行定时器时挂 `suspendAfterCue(0)`，同一 tick 里真有提醒则被 `tone()` 重新计时，不会把这一声截断。
- **还没拿到激活就来的提醒不再堆积**：`resume()` 要等用户手势，之前会在暂停的 context 上照排振荡器，攒到第一次点击时一起爆出来。现在一条提醒整体交给 `withAudio(build)`：已确认能播就同步排；否则等唤醒落地再排，被拒就整条丢掉。`wakeAudio()` 让同一 tick 里的 `unlockAudio()` 与提醒共用同一次 `resume()`，避免第二个调用方看到 `state` 已被乐观改成 `running` 就抢先排单。

### 测试

- `smoke/smoke-test.cjs`：新增一段静态断言——静音门必须在 `new AC()` 之前、`tone()` 里的 `suspendAfterCue()` 必须在 `osc.stop()` 之后、设置行必须还是「先 `patch` 再解锁」；另加 `audioSleepWake()` 三个用例：被拒绝的唤醒丢掉整条提醒、答应的唤醒在 promise 落地后排出那一对、已经醒过又被睡下的 context 直接同步排。`FakeAudioContext` 补上 `suspend()` 与 `suspends` 计数。
- `npm test` 八套件通过（`smoke-test.cjs` / `host-route-test.mjs` / `page-bridge-test.mjs` / `host-fallback-test.mjs` / `relay-route-test.mjs` / `cordis-host-test.mjs` / `mac-notify-test.mjs` / `win-toast-test.mjs`）。

## [1.21.4] — 2026-11-17

桌面端抬窗失败时，窗口不再越抬越沉：兜底从「最小化 + 还原」换成一次不抢焦点的置顶脉冲。

### 修复

- **点通知后窗口恢复但没在前台，还被越推越低**（[#42](https://github.com/chromoany/dsh-notify-me/issues/42)）：1.14.0 起的抬窗顺序里，`SW_RESTORE` 与 ALT 抖动 + `SetForegroundWindow` 都过不了前台锁时，最后退到 `SW_MINIMIZE` + `SW_RESTORE`。这一对在「激活被允许」时确实把窗口带到最前，可恰恰在它被当作兜底的那种情况下——激活被拒——`SW_RESTORE` 只负责把窗口「显示」出来，Windows 随后按窗口记住的 z-order 位置放回：被压在底下时就还是底下。报告人在 Win10 19045 上采到的 z-order 从 2 掉到 11 / 13 / 15，其中 10.656 → 11.436 那一下（约 0.78 秒）正好对得上这一步（step 3 的 170 ms 等待 + step 4 的 70 + 60 ms 睡眠 + 280 ms 轮询）；再往后的下沉是别的窗口在前台活动时浮上来，不是脚本在重试——每次调用只顺序走一遍，宿主对 400 ms 内的重复请求还会合并，不存在「重试循环」。现在 step 4 改成**置顶脉冲**：`SetWindowPos(HWND_TOPMOST)` 亮 120 ms，再 `HWND_NOTOPMOST` 落回普通层；两个调用都带 `SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW`，键鼠焦点留在原处，窗口停在普通层最上面。同时删掉 `SW_MINIMIZE`，脚本里不再有任何最小化路径。
- **跨进程的普通层抬窗本来就是个空操作**：`HWND_TOP` 那版在 Win11 26200 上实测——跨进程 `SetWindowPos(HWND_TOP, SWP_NOACTIVATE)` 返回 `True`、全局 z-order 一位没动，`BringWindowToTop` 同样无效；换成 `HWND_TOPMOST` 立刻到第 0 位，120 ms 后 `HWND_NOTOPMOST` 仍留在第 0 位、前台窗口没变。旧注释里「前台锁只拒激活、不拒 z-order 改变」这句对普通层并不成立，只有置顶层能穿过去，所以兜底必须走脉冲而不是一句 `HWND_TOP`。

### 测试

- `smoke/smoke-test.cjs`：新增一段静态断言——`lib/focus-window.ps1` 必须保持纯 ASCII（Windows PowerShell 5.1 安全）、不得再出现 `SW_MINIMIZE`、且 `SetWindowPos(..., HWND_TOPMOST, ...)` 必须排在 `SetWindowPos(..., HWND_NOTOPMOST, ...)` 之前，防止这条兜底被改回去。
- 真机（Windows 11 26200，`powershell.exe` 5.1）：`focus-window.ps1` 端到端在普通窗口上仍是 `FOCUSED=1`、退出码 0；同一轮里对「属于另一个进程、被最大化窗口完全盖住」的目标窗口做 120 ms 置顶脉冲，全局 z-order 从第 2 位到第 0 位、前台窗口保持不变、窗口保持可见。

## [1.21.3] — 2026-11-16

Windows 10 上不再发带按钮的原生审批 Toast：那里的系统通知派发不了协议激活，按钮只会把通知收掉。

### 修复

- **Windows 10 的审批 Toast 按钮按了没反应**（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)）：1.21.2 把 Toast 挪到插件自己的 AUMID 下，解决了「借用 DSH 的 AUMID、点击被它的 COM 激活器截走」；但报告人在 Windows 10 Pro 22H2（19045.6466）上复测，通知抬头已经是「DSH Notify Me」、按钮依旧只 dismiss、动作目录 40 ms 轮询 15 分钟一个文件都没有。四组对照实验把这层钉死：① 协议处理器换成先写日志再转发的 VBS，点按钮日志一行都没有；② `Start-Process 'dsh-notify-me://approve?token=TEST'` 立刻写日志、动作文件落盘（协议、注册表、wscript、处理器全都正常）；③ 补一个带 `System.AppUserModel.ID = dsh-notify-me` 的开始菜单快捷方式（IPropertyStore 回读确认），仍 0 派发；④ 再删掉 `CustomActivator` 与空 CLSID 存根、只留 `DisplayName` + 快捷方式，仍 0 派发。根因是 Windows 10 没有 Windows 11 那条「未打包应用不实现 COM 激活器时，按 XML 把 `activationType="protocol"` 的点击派发出去」的实现：同一份官方文档承诺的这条替代路线，实际修复只落在 build 18967 之后的预览分支，没进 19041 / 19045 的服务分支（[microsoft-ui-xaml#1939](https://github.com/microsoft/microsoft-ui-xaml/issues/1939)，帖中原文：修复在 build 18967，赶不上 18363 的更新）。正文点击走的也是同一条协议激活，同样不会派发——这也解释了 1.21.0 之前「点正文不抬窗」在 Win10 上一并失灵。现在按系统 build 分流：`< 22000` 时路由直接报 `enabled: false`、`reason: "windows-10"`，不发原生 Toast、不写注册表、也不取动作，页面回到自己那条不带按钮的通知，审批仍在页面或浮层里裁决；`debug().winNative.last` 会显示 `off:windows-10`。构造不出 build 号的非常规环境保持原行为（照发）。
- **设置页的说明文案跟着分流**：中英两条 `quickActionsHint` 改成「Windows 11 由宿主发带按钮的原生通知；Windows 10 的系统通知无法派发按钮点击」。

### 测试

- `smoke/win-toast-test.mjs`：新增 Windows 10 用例（`osBuild: 19045`）——路由仍只注册一条、`GET` 回 `ok: true` / `enabled: false` / `reason: "windows-10"` 且 `actions` 为空、`POST` 回 `501` 同一个 reason，并断言这一路既不写注册表也不 spawn PowerShell；`mount()` 默认注入 `osBuild: 26200`，Windows 11 的既有用例不受影响。

## [1.21.2] — 2026-11-16

Windows 原生审批通知的「同意 / 拒绝」按钮现在真会把决定送回页面，而不是只把通知收掉。

### 修复

- **Windows 审批 Toast 的按钮点了只 dismiss、没有决定**（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)）：Toast 原来借用 DSH 桌面壳的 AUMID（`electron.app.DeepSeek Harness`），而这个 AUMID 在注册表里挂着一个 COM Toast 激活器（`HKCU\Software\Classes\CLSID\{…}\LocalServer32` 指向 DSH 主程序）。Windows 对这种 AUMID 一律把激活交给那个 COM 服务——正文点击和按钮都一样——Toast XML 里的 `activationType="protocol"` 根本不参与派发；DSH 那一侧没有对应的 Notification 对象，按 Electron 自己的处理（[electron/electron#51330](https://github.com/electron/electron/pull/51330)）把动作参数丢掉。于是协议处理器一次都没跑过：通知被 dismiss，动作目录里没有文件，`approval/decided` 也不会出现。现在 Toast 改发到插件自己的 AUMID `dsh-notify-me`：首次发送前写 `HKCU\Software\Classes\AppUserModelId\dsh-notify-me`（`DisplayName` 是通知抬头，`CustomActivator` 指一个 CLSID），CLSID 只建一个空的存根、不注册 `LocalServer32`——微软文档里「不实现 COM 激活器」的替代路线，代价是 Toast 上的输入框与 in-process 激活不可用，这两样本插件都没用。当前用户级注册，不需要管理员权限；旧版借 DSH AUMID 发出去的 Toast 留在操作中心没有影响，token 本来就是单次且 3 分钟过期。真机验证（Windows 11 26200 / DSH 0.2.2-rc.3）：按本改动注册自有 AUMID 与空存根后，用真实的 `lib/win-toast.ps1` 发一条审批通知，点「同意」，协议处理器收到的就是 `dsh-notify-me://approve/?token=<那条通知的 approveToken>`（Windows 会在无路径的 URI 里补一个 `/`，解析已按这个形式处理）；正文点击同样会派发。
- **在页面里答复后原生 Toast 仍留在操作中心**：`decidePending()` 原来只关 Service Worker 那条通知，不管原生 Toast，于是操作中心里会留一条按钮已失效（token 已被消费）的通知。现在不是从 Toast 上点下来的答复，会按 tag 把原生 Toast 一起撤回。

### 测试

- `smoke/win-toast-test.mjs`：HKCU 注册命令从 3 条扩到 6 条（协议 3 条 + AUMID 的 `DisplayName` / `CustomActivator` + 空 CLSID 存根），断言默认 AUMID 是插件自己的、不是 DSH 的，且不带按钮的 Toast 也会先注册身份；另加一条归一化用例——Windows 会把无路径的 URI 改写成 `dsh-notify-me://approve/?token=…` 再交给处理器，这个形式同样要解析成决定。

## [1.21.1] — 2026-11-16

宿主 HTTP 路由补齐 DSH 的访问准入：浏览器里打开的网页不能再借着对本机回环的访问直接调用插件的路由。

### 修复

- **宿主 HTTP 路由缺少 DSH 的 Host / Origin 准入**：focus、macOS 通知、Windows Toast、页面桥接、host-fallback 健康探针、同源中继这六条 `webServer.register` 路由原来只由插件自己的 `gateRequest` 把守；DSH 对这张路由表之外的路由不做围栏，所以浏览器里打开的网页可以按地址调用它们。现在每条 handler 都先调宿主的 `connection.requestRejection(req)`（DSH 自己的路由同款：Host / Origin 围栏 + 浏览器登录态），401 / 403 原样回（`reason` 为 `unauthenticated` / `untrusted`），放行后再过原有 `gateRequest`；宿主不提供 `connection` 服务（旧版 DSH、纯 Node、离线测试）时退回原逻辑，行为不变。这一层收在 `lib/page-bridge.js` 新增的 `guardRequest()` 里，六条路由共用。

### 测试

- `smoke/host-route-test.mjs`：新增 admission 用例——假 `connection` 返回 403 → `untrusted`、返回 401 → `unauthenticated`、放行后仍被插件自己的 `Host` 闸门拒绝，并断言每个请求都先问 `requestRejection`。
- `smoke/win-toast-test.mjs`：新增 3g 用例——带 deny 头 → 401 `unauthenticated`、正常 `GET` 仍 200、非回环 peer 仍 403 `bad-remote`（admission 之后插件闸门继续生效）。

## [1.21.0] — 2026-11-16

点桌面通知的正文现在真能把 DSH 从最小化和托盘里拉回来；macOS 在 DSH 已经处于前台时点原生通知也会立即切到对应会话。

### 修复

- **Windows 原生审批 Toast 点正文不提窗**（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）：正文点击原来回的是 `dsh://open` 深链——Windows 上这条深链既拉不起最小化窗口，更拉不起 `SW_HIDE` 到托盘的窗口（1.14.0 就因此把整条深链删掉，1.19.0 的原生 Toast 又把它请回来）。现在正文点击统一回 `dsh-notify-me://open`（有会话时带 `?session=`），协议处理器写动作文件后照旧尝试激活；页面侧 `applyWinAction()` 收到 `open` 先 POST 宿主 focus 路由抬窗、再切会话，无会话的正文点击也保留为一次纯抬窗（`lib/win-toast.js` 不再把无 session 的 open 丢掉）。`lib/focus-window.ps1` 同时不再过滤 `IsWindowVisible=false` 的 DSH 主窗：托盘隐藏的 `Chrome_WidgetWin_1` 先 `ShowWindow(SW_SHOW)` 再走原有的 Alt / foreground 步骤，优先隐藏主窗而不是同进程的可见辅助窗口，DETAIL 记 `step 0` 与 `tray-hidden`。
- **macOS 原生通知在 DSH 已在前台时点击不切会话**（[#38](https://github.com/chromoany/dsh-notify-me/pull/38)，TianqiCai）：助手的点击文件只在页面重新获得焦点时被读取，而 DSH 本来就处于前台时 `dsh://open` 不会产生新的激活，页面收不到 `focus`，文件就留在临时目录里，直到你下次切走再回来才补跳一次。macOS 通道现在会在通知挂出后、页面处于前台时每秒探测一次宿主（最多 120 秒），点击后 1 秒内完成切换，读到点击即停；窗口不在前台时不轮询，仍由 `focus` 事件处理。Windows 端的 `startWinPoll` 一直有同样的处理，这次补齐 macOS 的缺口。
- **Windows 审批轮询不随插件销毁停止**：`startWinPoll` 的 1.5 秒 interval 原来只在待审批动作消失后自行结束，插件卸载时仍会跑满 180 秒。现在补了 `stopWinPoll()`，并和 macOS 轮询一起挂到插件卸载清理里。

### 测试

- `smoke/win-toast-test.mjs` 新增静态断言：`win-toast.ps1` 正文不得再出现 `launch="dsh://open"`，必须出现 `launch="dsh-notify-me://open"`；新增 `dsh-notify-me://open`（无 session）解析为 `{ action: 'open', sessionId: '' }` 的用例，钉住「无会话正文点击仍是一次抬窗请求」。
- `smoke/smoke-test.cjs` 新增两条用例：`winNativeToastClick()` 在 Windows 桌面壳里发一条原生审批 Toast，塞回 `open` 动作后断言页面只 POST 一次 focus 路由才切到被提醒的会话（`raiseLast === 'focused'`），无 session 的 `open` 只抬窗不切；`macNativeClickPoll()`（来自 [#38](https://github.com/chromoany/dsh-notify-me/pull/38)）模拟 macOS 前台点击，只靠 1 秒轮询切到目标会话并断言点击后轮询停止。

### 文档

- README 中英同步：抬窗候选不再要求窗口可见，托盘隐藏窗口先 `SW_SHOW`；Windows 原生 Toast 的正文点击改为自家协议 + 页面轮询抬窗；「已知限制」里移除托盘隐藏（`SW_HIDE`）这一条，并按实测更新 Windows 仍可能抬不起的场合。
- `docs/listing.md` 版本号升到 1.21.0。

## [1.20.1] — 2026-11-13

Windows 中文用户名下点审批通知的「同意 / 拒绝」不再弹脚本错误：协议处理器改成纯 ASCII + UTF-16LE BOM 落盘。

### 修复

- **非 ASCII 用户名下点通知按钮必弹 800A004C**（[#36](https://github.com/chromoany/dsh-notify-me/issues/36)）：`notify-handler.vbs` 原来按 UTF-8 无 BOM 写入，且把 `C:\Users\<用户名>\AppData\Local\dsh-notify-me\actions` 整个绝对路径烘进脚本。WSH 用系统 ANSI 代码页（中文是 CP936）解码这种文件，中文用户名被按双字节拆开、路径里的反斜杠被吃掉，第 8 行 `FolderExists` 找不到目录，于是每次点按钮都弹 Windows Script Host 错误框，动作写不进 actions 目录，DSH 也不会被唤回。现在脚本里只写 `sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\dsh-notify-me\actions"`，点击时才解析路径，脚本正文保持纯 ASCII；文件本身同时改成 UTF-16LE + BOM 写入，将来真有非 ASCII 进脚本也不会被按 ANSI 解码。

### 测试

- `smoke/win-toast-test.mjs` 原来用 UTF-8 回读脚本并断言包含临时目录路径，恰好把编码问题盖住；现在断言脚本带 UTF-16LE BOM、正文纯 ASCII、含 `ExpandEnvironmentStrings` 表达式、不烘入任何 profile 路径。测试把 `LOCALAPPDATA` 指向临时目录，走的是生产分支。

## [1.20.0] — 2026-11-12

同源中继可以按网关自己的字段形状发请求体了：`relay.bodyTemplate` 写一段 JSON 模板，宿主渲染后转发；模板配错在宿主启动时就拦下，不会让每条提醒都回 500。

### 新增

- **同源中继支持自定义 JSON 请求体模板**（配置键 `relay.bodyTemplate`，[#34](https://github.com/chromoany/dsh-notify-me/pull/34)，原提案 sakurakugu）：网关不接受 Apprise 的 `{title, body, type}` 形状时（自有推送服务、MagicPush 风格的 REST API 等），写一段 JSON 模板，宿主用事件字段渲染后转发。占位符为 `{{title}}` `{{body}}` `{{text}}` `{{event}}` `{{time}}` `{{session}}` `{{source}}` `{{version}}`，其中 `{{session}}` 取载荷的 `sessionId`，占位符要写在 JSON 字符串里；代入值先按 JSON 字符串转义，所以标题里的引号、换行不会把模板弄坏。不配置这个键时行为与 1.19.0 完全一致。
- **模板在宿主启动时校验**：渲染结果不是 JSON 对象、或模板超过 16 KiB（UTF-8 字节），中继整条不挂载，日志留一行 warning 写明原因，状态回包与设置页也显示中继未启用——配错一次就能发现，而不是每条提醒都回 500。
- **渲染后的请求体另有 256 KiB 上限**：模板可以重复占位符把 64 KiB 的载荷放大，所以渲染结果超过上限时回 `500 {reason:'rendered-body-too-large'}` 且不发送；运行期的 `invalid-body-template` / `template-too-large` 作为配置漂移的兜底保留。

### 测试

- `smoke/relay-route-test.mjs` 新增：模板字段渲染、标题引号与换行的 JSON 转义、凭据仍由宿主提供、模板请求体不添加 Apprise 的 `type`、坏模板启动即不注册（warning 写明原因）、超大模板同样拦下、重复占位符放大超过上限时回 500 且不发送。

### 文档

- README 中英补 `relay.bodyTemplate` 的配置示例、占位符与转义规则、启动校验与两级体积上限；POST 契约与回包口径同步。
- `cordis.patch.yml` 的 relay 段补 `bodyTemplate` 行；致谢补 [#34](https://github.com/chromoany/dsh-notify-me/pull/34)（sakurakugu）；版本升到 1.20.0。

## [1.19.0] — 2026-11-09

「回到页面也保留提醒」把 1.17.0 的收起动作交还给你；Windows 桌面端的审批通知终于带上真的「同意 / 拒绝」按钮，macOS 桌面端的系统通知改由宿主助手发出。同时收编 [#27](https://github.com/chromoany/dsh-notify-me/issues/27) / [#28](https://github.com/chromoany/dsh-notify-me/pull/28) / [#29](https://github.com/chromoany/dsh-notify-me/issues/29) / [#30](https://github.com/chromoany/dsh-notify-me/pull/30) / [#31](https://github.com/chromoany/dsh-notify-me/issues/31) / [#32](https://github.com/chromoany/dsh-notify-me/pull/32) / [#33](https://github.com/chromoany/dsh-notify-me/issues/33)：把「转发外部通知」总开关接到宿主兜底上，并修掉 macOS 原生通道的几个边界。

### 新增

- **回到页面也保留提醒**（配置键 `keepOnReturn`，默认关；[#27](https://github.com/chromoany/dsh-notify-me/issues/27) / [#28](https://github.com/chromoany/dsh-notify-me/pull/28)）：1.17.0 起只要回到 DSH 页面，残留通知一律收起。系统通知样式设成「持续」时，这正好把你要留着的提醒收走——现在打开这个开关，离开时收到的通知在你回到页面后不再被收起，留到你点掉或点「关闭」。它只管「回到页面收起残留通知」这一条；三种「自动消失」仍只管定时关闭。
- **一键「前台也提醒」**（[#27](https://github.com/chromoany/dsh-notify-me/issues/27) 第 2 点）：设置页「什么时候提醒」卡片顶部新增这一行，一次把「窗口在前台时也提醒『需要你』」打开、「当前对话不弹通知」关掉、「回复完成」设为「总是提醒」——等价于下面三项都调成前台可见。关掉它恢复默认的「只在后台提醒」。它不新增存储键，只是那三项的派生视图，三者任一被单独改动，这一行会跟着变。
- **Windows 桌面端审批通知带「同意 / 拒绝」按钮**（[#33](https://github.com/chromoany/dsh-notify-me/issues/33)）：Electron 的渲染进程把 `Notification` 的 `actions` 数组整个丢掉（`platform_notification_service.cc` 只抄 title/body/tag/icon/silent/has_reply/timeout_type），桌面端 `dsh-app://` 又注册不了 Service Worker——按钮因此从来没在 Windows 桌面出现过。现在审批提醒改由宿主发原生 Toast：`lib/index.js` 起 `lib/win-toast.ps1`（WinRT `ToastNotificationManager`，AUMID `electron.app.DeepSeek Harness`），按钮用 `activationType="protocol"` 指向 `dsh-notify-me://approve?token=…` / reject，点击后宿主把动作交回页面，仍走页面里同一个 `decidePending()`——「同意」就是「允许一次」，不多放行任何东西。首次使用时在 `HKCU\Software\Classes\dsh-notify-me` 注册协议处理器（一个把动作写入文件再打开 `dsh://open` 的 VBS）；token 单次、3 分钟有效，动作文件取走即删。不需要编译、不需要管理员权限；关掉它：profile patch 层 `winToast: { enabled: false }`。
- **macOS 桌面端系统通知**（[#31](https://github.com/chromoany/dsh-notify-me/issues/31) / [#32](https://github.com/chromoany/dsh-notify-me/pull/32)，原提案 xty13114150041）：页面里的 `new Notification()` 在 `dsh-app://app` 上进不了通知中心。新增 `lib/mac-notify.js` + `macos/DSHNotify.swift`（`macos/build.sh` 编译），宿主用 `UNUserNotificationCenter` 发通知；点通知把会话 id 写回临时文件并打开 `dsh://open`，页面重新获得焦点时取走并切到对应对话，`autoFocus` 关掉时只抬窗。`macNotify: { enabled, appPath }`，路由与助手都就绪时才生效；提示音仍由页面合成，「系统通知音」模式交给 macOS。

### 修复

- **总开关现在也管页面关闭后的宿主兜底**：宿主侧兜底（`hostFallback`）推送时只问了「有没有页面持有租约」，从不知道页面里那个总开关，心跳也刻意没带它。于是把「转发外部通知」关掉、再关掉标签页，宿主照样把「回复完成 / 审批请求」推到你的网关——正是刚被关掉的那条外部通知。现在心跳与 pagehide 释放都会带上 `external: {enabled, attention, done}`，宿主侧兜底照它决定推不推：总开关关了就两条都不推，「转发「需要你」」关了只留回复完成，「转发「回复完成」」关了只留审批。被开关压下的审批不占去重 id，开关再打开时同一审批仍会补上；被压下的 `turn/end` 也不吃掉那 15 秒节流窗口。
- **开关一改就立刻告诉宿主**：与静音列表同一条路径——改完马上补一次心跳，而不是等下一次间隔（最长 20 秒）。关掉开关、紧接着关标签页，不会再有那一段「宿主还按旧答案推送」的窗口。
- **半截的开关汇报按「没说过」处理**：`external` 只有三个字段全是布尔才被采纳；缺字段、写错类型都保留上一次的答案，绝不会因为读到 `enabled` 缺失就当成关闭，把运维明确打开的兜底悄悄静音。页面从没报过开关时（宿主刚起来、页面还没打开）兜底照旧按 `hostFallback.enabled` 推，不会被静音。
- **macOS 原生通道不再漏掉启动时的等待**：探测是异步的，而宿主起来时积压的等待可能在探测回包前就被绑定并计为「已提醒」——那一条用页面通知发不出去（macOS 桌面端本来就收不到），此后再也不会补发。现在探测完成前到达的提醒先排队，探测回包后统一重放；期间已被答掉的审批直接丢弃，不再补一条幽灵通知。探测同时加了「页面必须真的在桌面壳里」这一道门（`isDesktopShell()`），浏览器经隧道连到 macOS 宿主时不会再把提醒送进宿主机器。
- **原生通知也参与收起与自动消失**：macOS 通知中心里的那条原来不归 `trackToast()` 记账，回到页面收不掉，「总是关闭 / 从不关闭」也管不到它。助手新增 `--id` / `--remove` 两个参数（按请求 identifier 撤回），页面侧把原生通知按 tag 记账并交给同一套定时器与 `withdrawToasts()`——回到页面（或打开 `keepOnReturn` 时保留）、到点关闭，与构造器通知一致。Windows 原生 Toast 走同一条记账路径，`remove` 用 `ToastNotificationManager.History.Remove(tag, group, aumid)`。
- **助手可以按 id 撤回**：`lib/mac-notify.js` 的 `POST /__dsh-notify-me/mac-notify` 新增 `{remove: id}` 分支；`macos/DSHNotify.swift` 收到 `--remove <id>` 时调用 `removeDeliveredNotifications(withIdentifiers:)` 后退出。`--id` 为空时仍回落 UUID，旧助手没有这两个参数也不会被打坏（撤回失败只是留在通知中心，不影响提醒）。
- **macOS 路由测试不再依赖 POSIX shell**：原测试用 `#!/bin/sh` 桩当助手可执行文件，Windows CI 上 `spawn` 不认 shebang，恰是 Codex 在 #32 上标出的 P1。`mountMacNotify` 现在接受可注入的 `deps`（`spawn` / `execFile` / `clickFile`），测试用假 `spawn` + 普通空文件当助手，任何平台都跑；`smoke/win-toast-test.mjs` 同样用假 `spawn` 驱动 `reg.exe` / `powershell.exe`。

### 变更

- **设置页总开关的说明补上兜底**：中文「关闭后不向任何外部端点发送，页面关闭后的宿主兜底也一样。」、英文同样加一句，原先那句只描述页面自己。
- **健康探针新增 `pageExternal`**：报出页面最近一次汇报的开关（没报过是 `null`）。「兜底怎么不推了」这类问题，答案就在这里。
- **macOS 桌面端不再依赖页面通知权限**：路由可用时提示音仍由页面合成，只有「系统通知音」模式交给 macOS。
- **未注册原生路由的平台行为不变**：Linux、Web、助手未编译、`winToast` 关掉时都退回原来的页面通知；macOS 审批通知仍不带快捷裁决按钮，Windows 桌面端改由宿主 Toast 提供按钮。
- **设置页文案按通道分流**：「审批通知上直接裁决」的说明、「试一试」的反馈、「回到页面就收起」的边界都写明 Web 有按钮、Windows 桌面端有按钮、macOS 桌面端没有；`bridgeOffDesktop` 同样按通道说清。
- **原生通知与页面通知共用同一套开关**：`keepOnReturn` / 三种「自动消失」对宿主发出的通知同样生效；`debug()` 新增 `winNative` / `winNativeLast`。

### 测试

- `smoke/host-fallback-test.mjs` 新增两节：总开关关闭后两种提醒都不推出、打开后恢复、「需要你 / 回复完成」各自只静音自己那一类、被压下的审批不烧 id、页面从没报过开关时仍然推送。
- `smoke/page-bridge-test.mjs` 新增：`createPresence` 的 `externalAllowed()` 语义（未报告 → 放行、总开关 → 全静音、分项 → 只静音自己、半截报告 → 保留上一次、释放后仍记得），以及心跳里 `external` 字段的容错。
- `smoke/smoke-test.cjs`：心跳体改为 `{alive, external, language, muted}`，释放体为 `{alive, external, language}`；新增「改开关立即补一次心跳」；webhook 计数视图改为屏蔽整条 host-bridge 路由（探测、心跳、释放都算宿主协调，不算投递）；`keepOnReturn` 打开后回到页面不再收起残留通知。
- `smoke/mac-notify-test.mjs` 重写：`mountMacNotify` 注入假 `spawn` / `execFile` 与临时 `clickFile`，助手只是普通文件、无需可执行位；覆盖未在 macOS 桌面宿主时不注册、缺助手时 `enabled:false` 与 `501`、探针、`405` / `403` / `400`、传入参数含 `--id` / `--sound`、`{remove:id}` 走撤回、点击回传只被取走一次。
- 新增 `smoke/win-toast-test.mjs`：Windows 桌面门控、探针与 `enabled`、`405` / `403` / `501` / `400`、审批 payload（AUMID / tag / 标题 / 按钮 token / 文案）与 base64 传递、`HKCU\Software\Classes\dsh-notify-me` 的三条注册命令、协议动作单次绑定审批 key、`open` 动作带会话、token 过期、`{remove}` 走 `-RemoveTag`。用假 `spawn` 驱动 `reg.exe` / `powershell.exe`，不需要真宿主。
- `npm test` 现在跑八套：上面这些加上原有的 host-route / page-bridge / host-fallback / relay / cordis-host，`smoke/smoke-test.cjs` 末尾断言 `api.version` 与 `package.json` 一致（1.19.0）。

### 文档

- README 中英的心跳契约更新为 `{alive, language, muted, external}`，并重写「心跳不带页面的推送开关」那段立场：可见性 / 闲置那类启发式仍然不带（宿主看不见，只照做一半会得到谁也说不清的规则），但用户亲手写进配置的开关与静音列表一样，宿主照它执行就是页面自己的意思。
- README 中英新增「Windows 桌面端怎么发带按钮的通知」一节；「macOS 桌面端怎么发系统通知」补上原生通知参与收起 / 自动消失、启动时排队的等待会重放、助手 `--id` / `--remove`；顶部导读、提醒渠道表、已知限制与开发自检的测试清单同步。
- `docs/console-config.md` / `.en.md` 补 `winToast`（profile patch 层配置，`{enabled:false}` 关掉宿主原生审批 Toast）与 `debug().winNative` / `winNativeLast`。
- `cordis.patch.yml` 补 `winToast` 配置行与注释；`docs/listing.md` 的 `latest` 更新到 1.19.0。
- 设置页截图按 1.19.0 重拍：中文 592×1170、英文 592×1188（比 1.18.0 多「前台也提醒（一键）」与「回到页面也保留提醒」两行，页脚版本号已是 `dsh-notify-me v1.19.0`），`docs/README.md` 的尺寸表与版本标注同步更新。

## [1.18.0] — 2026-11-08

回应 [#26](https://github.com/chromoany/dsh-notify-me/issues/26)：会话行悬停时那两个图标已经挤到标题了——铃铛可以关掉，右键菜单里也放一个同样能用的。

### 新增

- **会话右键菜单也能静音**：右键点侧边栏的会话，菜单里多一行「静音此会话的提醒」/「取消静音，恢复此会话的提醒」，图标与按下状态跟悬停铃铛一致，点完菜单自动收起。它注在宿主旧的 `sidebar.workspaces.session.menu.item` 槽位（渲染在「归档」一行之前），优先用宿主自带的 `MenuItemButton`，看起来跟内置菜单行一样；宿主没有这个平台模块时回落成插件自己的 `role="menuitem"` 按钮。触摸设备本来就不显示悬停条，这一行是它们唯一的静音入口。
- **悬停铃铛可以关掉**：设置页「会话静音」卡片顶部新增开关「悬停时显示静音按钮」（配置键 `muteRowButton`，默认开）。关掉后未静音的会话悬停时不再出铃铛，改用右键菜单；已静音的会话仍然保留这枚铃铛——它在那里既是状态提示，也是一键取消静音的入口；标题前那个划掉的铃铛不受影响。手改的配置值不是布尔时回落默认，而不是悄悄变成关闭。

### 修复

- **刷新后静音列表不再被清空**：`cleanMutedSessions` 的两个上限（`MUTED_MAX` / `MUTED_ID_MAX`）原本声明在 `readConfig()` 之后，而 `readConfig()` 在工厂初始化时就执行——那时两个上限还是 `undefined`，`out.length < undefined` 恒假，存过的静音 id 在启动时被整列表剪空。于是刷新页面后静音看上去还在（设置页读存储能数出来），实际提醒照发，直到下一次改设置重新读一遍存储才「想起来」。现在两个上限移到 `readConfig()` 之前，静音真正跨刷新保留；这是 1.16.0 起就存在的缺陷，与 [#26](https://github.com/chromoany/dsh-notify-me/issues/26) 同一片代码，一并修掉。

### 测试

- `smoke/smoke-test.cjs` 的 `mutedSessionsUi` 扩写：两种语言的新文案、菜单槽位注入与注册、回退按钮的 `role="menuitem"` 与点击后经 `useMenuOpenState` 收起菜单、静音/取消静音往返、开关默认开、关掉后未静音行不渲染而静音行保留铃铛、标题前标记仍在、开关点击写回、非布尔值回落默认；卡片计数与一键恢复照旧。启动时从存储读静音列表这条路径也由这个用例覆盖（关掉悬停铃铛的页面直接按存储里的静音 id 渲染行尾铃铛）。

### 文档

- README 中英「静音某些对话」补上右键菜单入口与「悬停时显示静音按钮」开关，边界条件说明菜单行依赖宿主旧菜单槽位、悬停铃铛关掉后的表现；`docs/listing.md` 的 `latest` 更新到 1.18.0。

## [1.17.0] — 2026-10-29

回到页面，还挂着的通知立刻收起；三种「自动消失」设置从此只约束定时关闭。

### 修复

- **离开时收到的那条通知不再一直挡着**：以前按默认设置（「离开时保留」）收到的那条会一直留着——回到页面了它还在，挡在对话上或留在通知中心里，直到它自己的定时器到点、或被点掉。现在只要回到 DSH 页面，**不管用什么方式**——点任务栏、Alt+Tab、点通知本身、把最小化的窗口还原——插件都会立刻收起仍然挂着的通知。三条路径在实现上汇到同一处：窗口 `focus` 事件（`lib/client.js:2230`）、页面 `visibilitychange` 回到可见（`lib/client.js:4781`）、以及窗口一直没失去焦点但人走开了（`idleMinutes` 判定为空闲）之后的第一下键鼠输入（`lib/client.js:2254`）。
- **两条通知通道都覆盖**：桌面端那种不带按钮的普通通知由构造器产生，插件自己记着句柄（`lib/client.js:1364`）；Web 端带「同意 / 拒绝」的常驻通知，插件向自己的 Service Worker 注册查列表再关（`lib/client.js:1379`）。所以连刷新页面前留下的那些也会被收掉——它们是上一个页面实例弹的，本页本来就没有它们的句柄。
- **收起只是把通知撤掉，不改动任何待办**：审批请求仍然在对话里等你裁决，标题标记、去重、外部推送、提示音都不受影响；之后请求被回答时原本的收尾逻辑照旧（关同 tag 的通知是幂等的）。记待办的 `pendingActions` 不被清掉。

### 变更

- **三种「通知自动消失」设置只剩「时间到点」这一层含义**：离开时保留 / 总是关闭 / 从不关闭，管的都只是定时器那一次关闭；回到页面收起残留通知这一条，三种设置下都生效。「从不关闭」现在的准确含义是：不因为时间到点而关，但你回到页面时仍会收起。设置页那行提示文案一起改了（`autoDismissHint`，`lib/client.js:3300` 中文、`lib/client.js:3475` 英文）：先说「离开电脑时收到的那条会留到你回来」，再点明三种设置只管那次到点关闭，切回页面（点任务栏、Alt+Tab、点通知都算）后残留的通知一律收起。

### 新增

- `debug()` 新增三个字段：`toastsLive`（本页仍记着的、构造器通道的 toast 句柄数）、`toastsWithdrawn`（累计收起条数）、`lastToastWithdrawAt`（最后一次收起时间，ISO 字符串或 `null`）（`lib/client.js:3160`）。

### 测试

- `smoke/smoke-test.cjs` 新增一节：回到页面即收起残留通知的离线用例（三条回来路径、两条通知通道、待办记录不被清掉；页面在前台时输入不会误收；「从不关闭」档照样收起）。

### 文档

- README 中英同步：顶部特性里的「人走开但窗口没走」补一句回到页面就收起残留通知；「通知自动消失」与「离开时保留」两处改写边界（三种设置只约束定时关闭、回到页面一律收起、不看通知中心也不会被遗留通知挡着）；提醒渠道一节补同样的边界；开发自检的测试清单补上这一节；控制台 `debug()` 一行补上新增的三个字段（`README.md:85` / `README.en.md:85`）。
- `docs/console-config.md` / `docs/console-config.en.md` 的 `autoDismiss` 注释补一句「只管定时关闭」。

## [1.16.1] — 2026-10-28

文案修正，无行为变化。

### 文档

- 设置页「会话静音」卡的说明原写「被静音的会话在标题前显示划掉的铃铛」，但那个槽位在会话有运行状态时被状态点占用——正在跑的后台任务看不到标记。说明里补上这一点，并指出此时看行尾铃铛的按下状态（中英同步）。`README.md` / `README.en.md` 的正文本来就写了这个限制，只有设置页漏了。
- 同一段里「列表上限 500 条」改成 200 条：上一版把 `MUTED_MAX` 降到 200（心跳 body 的 16 KiB 上限），README 两处漏改（`README.md:158`、`README.en.md:158`）。
- README 中英：兼容性写清实测范围——徽章与「已逐版实测真正激活」名单从 `0.2.1-rc.2` 更新到 `0.2.2-alpha.2`，补上 `0.2.1-rc.3` / `0.2.1-rc.4` / `0.2.2-alpha.2` 三版隔离实测（启动条目 71 / 71 / 72、`client.js` 返回 1.16.1 构建 248,023 B、`apply` 执行且 `debug()` 报 `bound`、设置页渲染出整块「通知提醒」）与「四个会话行槽位一个没少」的结论；`dsh.compatibility.dshReleases` 同步补 rc.3 / rc.4。
- 设置页截图重拍：旧图是 1.14.1 时代拍的（页脚版本号与「会话静音」卡片都不对），改在 `0.2.2-alpha.2` 的隔离实例里过 CDP 截取，两张 alt 文本补「会话静音 / muted sessions」。

## [1.16.0] — 2026-10-28

回应 [#23](https://github.com/chromoany/dsh-notify-me/issues/23)：可以按对话静音，只影响那一行。

### 新增

- **按对话静音**：会话行悬停时右侧多一个铃铛——点一下静音这条对话，再点恢复（`静音此会话` / `取消静音`）。闸门在 `fire()` 与列表判定同一处短路：本地通知、提示音、标签页标记、外部推送全部不发，别的对话不受影响；测试按钮不受影响（它直接走 `deliver()`，本来就是「我现在就要看一条」）。列表存在本地配置 `mutedSessions` 里，重载与重启后仍在，`readConfig` 会把手工改坏的内容（非字符串、空白、超长、重复）过滤掉而不是整页挂掉。
- **静音标记**：被静音的对话在标题前带一个划掉的铃铛（`role="img"` + `aria-label`，读屏能读出来）。它注在 `sidebar.session.row.leading` 槽位，而宿主在这一槽位被「会话有运行状态」的状态点占用时**不渲染**——正在跑的后台任务看不到标记，停下后回来。这是宿主槽位的既有语义，不是本插件能改的。
- **设置页「会话静音」卡片**：列出现有静音对话的数量，一键全部恢复（`恢复全部`）；空列表时说明「没有静音的对话」。中英文案与读屏标签同时补齐。
- **宿主兜底跟着静音**（`lib/host-fallback.js`）：心跳 body 从 `{alive, language}` 扩成 `{alive, language, muted}`，宿主记住这份列表并按会话 id 跳过——否则关掉标签页后，页面明明关掉了提醒，宿主兜底却照发一遍。心跳里只认数组，非数组、超长、重复项在 `createPresence` 侧归一（上限 200 条、单 id 200 字符），页面在发之前再按 8 KiB 字节预算截一段——心跳 body 的宿主上限是 16 KiB，压过线会回 `413`、租约断掉，兜底于是误以为页面关了；被截掉的会话仍在本页静音，只是不由兜底接管。标题仍然照记忆，取消静音后不会变成无名的会话。

### 测试

- `smoke/smoke-test.cjs` 新增两组：`mutedSessionsHonoured`（未静音基线照发并外发一次 → 静音后既不弹也不外发 → 邻居对话不受影响 → 取消静音后恢复 → 存过的静音重载后仍生效 → 手改的垃圾列表被剪成 `["a","b"]`）、`mutedSessionsUi`（两槽位各自注册、未静音时铃铛为 `静音此会话` 且标记为 `null`、点击静音后状态翻转且阻止冒泡、设置卡片计数与一键恢复、空状态文案）；心跳 body 的形状断言同步改成三个字段，并加「静音变化立刻补一次心跳」的用例。
- `smoke/page-bridge-test.mjs`：心跳带 `muted` 时仍 `200` 且租约正常；非数组被忽略、900 条的列表归一后仍 `200`，都不让心跳失败。
- `smoke/smoke-test.cjs` 另断言心跳本身不会超线：塞满 200 条 200 字符的静音列表后，仍按 8 KiB 预算截成前缀子集发出（防止「配了静音却因为 `413` 收到兜底提醒」）。
- `smoke/host-fallback-test.mjs`：页面报告静音后，`turn/end` 与 `approval/asked` 都不投递；未静音的邻居照发；心跳取消静音后下一条正常送达。

## [1.15.0] — 2026-10-28

收编 [#25](https://github.com/chromoany/dsh-notify-me/pull/25)（回应 [#24](https://github.com/chromoany/dsh-notify-me/issues/24)）；两项宿主侧能力默认关，未配置时行为与上一版一致。

### 修复

- **指向网关的直连目标自动改走同源中继**（本轮报障的直接原因）：页面的「自定义」目标如果填的正是宿主中继的上游网关地址，浏览器永远拿不到可读回执——Basic 认证让请求变成预检，而网关回预检时没有 `Access-Control-Allow-*`；转 opaque `no-cors` 兜底又成了**跨站** POST，Apprise 直接回 `403 Cross-site request rejected`。旧版把这种结局记成 `unverified`，设置页于是显示「上次已送出（不可确认）」、测试按钮报「已送出不可确认 1 · 失败 0」，**而消息根本没投出去**。现在这类目标在发送时折叠到同源中继路由（相对路径 → 同源、无预检、无跨站拒绝；凭据由宿主补上，回执是网关真实状态），状态变成「上次成功」。折叠要同时满足 `type: custom`、URL 的主机名与路径都等于中继上游那条地址、目标没有配签名密钥、且目标不是本页同源，差一项就原样直发：别的网关（Discord / Bark / 别的自建中转）本来就不是这条中继能送到的，而同一个网关上不同的 notify key 靠路径区分，只比主机名会把 A key 的提醒发到 B key，配了签名密钥的目标折叠过去则丢了签名。
- **「未确认」不再读起来像成功**：`unverified` 的文案改为「上次已发出（未确认送达）」（英文 `last delivery unconfirmable`），并把原因一并写进健康记录（`opaque` → 跨域端点读不到回执，是否送达无法确认；`via-relay` → 经同源中继）。旧版只给失败写原因，所以页面在真正失败时也只说「已送出」，用户没有任何线索可查。测试按钮的计数同步改成「未确认送达」。

### 安全加固

- **折叠必须命中同一条网关地址**：主机名与路径都要等于中继上游，且目标没有配签名密钥、目标也不是本页同源（详见上面「修复」第一条）。旧写法只比主机名，等于把一个网关上 A key 的提醒悄悄发到 B key。
- **中继 `POST` 要求 `x-dsh-notify-me-relay: relay` 意图头**：没有它，任何能猜到路径的页面（含跨站 `no-cors` 表单、不带预检的简单请求）都能把宿主当免费推送器；带自定义头必然触发预检，而这条部署的预检必然失败。探针与 `POST` 仍各自过同一道闸门。
- **上游回执限量读取**：`upstreamBody` 只取前 500 字符（对外口径不变），但底层读取改成 64 KiB 上限的受控读取——旧写法用 `res.text()` 整段读进内存，一个异常或恶意的网关可以让宿主无限读下去。
- **读客户端 body 时客户端中途挂断也能落定**：以前只等 `end` / `error`，直接断连的请求会让 Promise 永不结算、句柄挂着不还；现在 `close` 同样落定。
- **凭据读取失败只记路径与错误码**，不打完整错误对象（里面常带绝对路径与系统调用细节）。
- **页面桥接的生命周期补齐**：探测定时器与三个监听器都进了 `unsubs`，禁用插件或热重载后租约立刻释放、心跳停掉；旧写法在页面已卸载后仍每 60 秒拿回租约，宿主兜底被静默关掉而设置页显示「已启用」。
- **能力状态如实回报**：`host-bridge` 回的 `hostFallback.enabled` / `relay.enabled` 现在是「能不能真跑」而不是「配置里写没写」——缺网关、缺绝对路径时为 `false`，`features` 同步。旧写法会让页面握着永远等不到的租约，或者往根本没挂载的中继路由发提醒、把网关的沉默记成一次「拒绝」。

### 新增

- **`host-bridge` 公布中继的上游端点**（`relay.upstreamHost` / `relay.upstreamPath`，只发布主机名与路径，不含凭据与路径 token）：页面靠它们判断某个直连目标是不是「中继自己的那个网关端点」——只比主机名会在一个网关挂着多个 notify key 时发错。`debug().hostBridge` 同步暴露 `relayUpstreamHost` / `relayUpstreamPath`；设置页会在会被折叠的目标下显示一行说明，免得用户以为那个地址在浏览器里本来就能用。

- **页面关闭后的宿主侧兜底**（`lib/host-fallback.js`，默认关）：订阅宿主的 `session/event`，页面不在时继续把「审批请求」「回复完成」发往配置的网关——**文案与页面通知逐字一致**（标题 `<前缀> · 审批请求` / `<前缀> · 回复完成`；正文「回复完成」只有会话名、审批是 `会话名：工具名 · 原因`），不含任何用户消息正文，因此不会把注入的 `<system-reminder>` / 记忆上下文 / 时间戳带进通知。审批按 id 去重（每会话缓存上限 500）、`turn/end` 每会话按 `turnEndThrottleMs`（默认 15000 ms）节流（只管 `completed`，`aborted` / `error` / `max-tokens` 这些收尾不节流：它们本来就少，而且往往是最该看到的那一条）、子代理会话默认跳过、`language: 'auto'` 时跟随页面心跳报告的语言；`turn/end` 的 `reason` 按对象 `{kind}` 读取，`completed` 之外的收尾会把 kind 附在正文；`session/disposed` 用独立事件清缓存（它不是会话日志项）。
- **同源中继**（`lib/relay.js`，默认关）：`<relay.path>` 上 `GET` / `HEAD` 是只读探针，`POST` 把页面载荷映射为网关的 `{title, body, type:'info'}`（不透传 `tag`——Apprise 把未匹配的 tag 当 424）、由宿主补上凭据与 `gateway.headers` 转发，回 `200 {ok, upstreamStatus, upstreamBody}`（`upstreamBody` 上限 500 字符）；上游非 2xx 回 `502`，凭据文件配了但读不出来回 `503`，上游异常或网关回 3xx 回 `502 {reason:'upstream-error'}`（跳转不跟：跟过去会把 body 和 `Authorization` 重放到别处）；`POST` 必须带 `x-dsh-notify-me-relay: relay` 意图头，缺了回 `403 {reason:'missing-intent'}`（跨站表单发不出自定义头，要发就得多一次预检，而预检在网关这里必然失败）。启用需要绝对路径与可达的 `relay.target`，否则不注册路由，只在日志里留一行 warning，状态回包也如实报「未启用」。
- **页面在线租约**（`lib/page-bridge.js` 的 `createPresence`）：页面 `GET` 探测 `/__dsh-notify-me/host-bridge`，只在 `hostFallback.enabled` 为真时心跳（间隔 `leaseMs/3`，夹在 5–20 秒），`pagehide` 发 `{alive:false}` 立刻释放；租约默认 60000 ms，`pageLeaseMs: 0` 关闭协调（页面开着也会重复，仅调试用）。心跳 body 只承载 `{alive, language}`：语言让宿主文案跟着页面走，页面自己的推送开关与可见性判定不进宿主（规则是「没有页面持有租约时宿主接手」，只照做一半会得到谁也算不清的规则）。
- **共享请求闸门泛化**（`lib/page-bridge.js` 的 `gateRequest`）：从抬窗路由迁出并新增「由 `allowedOrigins` 派生的公网 `Host`」一档，供隧道 / 反代下的页面入口使用；不传 `allowedOrigins` 的抬窗路由行为与旧版一致。同源判定按连接的实际协议与端口补齐默认值（`Host` 里不写端口时，`https` 按 443、`http` 按 80 与 `Origin` 比较，反代下的 `Host: example.com` 配 `Origin: https://example.com` 不再被误判 `cross-origin`）。宿主兜底与中继的宿主入口不再各自实现一份闸门。
- **凭据读取器**（宿主内）：0600 JSON 支持 `{user, password}`（HTTP Basic）与 `{authorization}`（原样发送；裸 token 补 `Bearer `）；未配置凭据文件时请求不带认证头（多数 webhook 端点本就不需要认证），只有「配了路径但读不出来」才算凭据不可用；缓存只在宿主进程内，网关回 401 / 403 时丢缓存重读文件、只重试一次，所以轮换密码不需要重启宿主；读失败时日志只写「哪个路径读不出来」与错误码，不打错误对象（里面常带完整路径与系统调用细节）。
- 设置页「高级设置 → 外部推送」新增两行只读状态：「宿主侧兜底」（已启用 · 页面关闭后仍会推送 / 未启用 / 宿主未响应）与「同源中继」（已启用 + 可复制的 `location.origin` + `relay.path`）。`debug()` 新增 `hostBridge: {state, leaseMs, relayEnabled, relayPath, relayUpstreamHost, relayUpstreamPath, lastReason, lastProbeAt, lastBeaconAt}`（`lastReason` 只在上一次探测失败时带值，如 `bad-host` / `cross-origin` / `http-403`）。中英文案同时补齐（`TXT.zh` / `TXT.en` 与 `UI_zh` / `UI_en`）。

### 测试

- 新增 `smoke/page-bridge-test.mjs`（状态回包形状、心跳与释放、缺意图头 `403`、跨源 `403`、坏 JSON `400`、超长 `413`、`allowedOrigins` 派生 `Host` 放行、路径冲突、同源判定的端口默认值（`https` / `http` 隐式端口、`Host` 不带端口）、缺失网关时兜底与中继都不报「已启用」）、`smoke/host-fallback-test.mjs`（审批去重、`turn/end` 节流且只节流 `completed`、子代理跳过、租约新鲜时不发、租约过期后发、`alive:false` 后立刻发、语言跟随心跳、401 重读凭据、健康探针）、`smoke/relay-route-test.mjs`（`GET` 探针、`405`、跨源 `403`、缺意图头 `403` 且不碰上游、`413`、`400`、`503`、`200` / `502` 映射、401 只重试一次）。
- `smoke/smoke-test.cjs` 补页面侧用例：探测回「已启用」时发出心跳且语言正确、404 时不心跳、`pagehide` 发 `alive:false` 并停心跳、`debug().hostBridge` 字段形状（含 `relayUpstreamHost` / `relayUpstreamPath`）。
- `smoke/smoke-test.cjs` 补中继折叠用例：指向中继上游网关的 `custom` 目标被改写到中继路径、请求带 `x-dsh-notify-me-relay: relay` 意图头、状态为 `sent`、载荷仍带标题与正文且不是 opaque 请求；路径相同但主机不同、主机相同但路径不同（同一网关的另一个 key）、以及配了签名密钥的目标都不被改写；中继关闭时目标直发并落到 `unverified` + `reason:'opaque'`（变异测试确认这些断言会失败）。
- `npm test` 串上三个新套件（顺序：smoke-test → host-route → page-bridge → host-fallback → relay-route → cordis-host）；三个新套件自带假 `ctx`，不依赖本机 DSH、不联网。`package.json` 的 `files` 增加三个新模块。

### 文档

- README 中英：顶部特性与运行前提改成准确口径（本地通知仍要页面在；开启宿主兜底后外部推送由宿主接着发）；「高级设置」新增「页面关闭后：宿主侧兜底与同源中继」小节（可粘贴的 profile 覆盖示例、逐键默认值、0600 凭据文件、租约去重语义、健康探针、中继的三条 CORS 事实与 `200` / `502` / `503` / `400` / `405` / `413` 口径、`allowedOrigins` 与隧道 / 反代的 `Host` 闸门）；中继 `POST` 补意图头与 3xx 不跟随的说明，折叠条件补「主机名 + 路径都要一致、带签名密钥不折叠、同源不折叠」，节流口径补「只管 `completed`」，`host-bridge` 回包补 `upstreamHost` / `upstreamPath`，`debug()` 补 `relayUpstreamHost` / `relayUpstreamPath`；提醒渠道表补两行；已知限制补运行前提与仍然成立的边界（宿主进程需在运行、代理环境要配 `no_proxy`）；开发自检补三个 smoke 套件。
- SECURITY 中英：数据处理范围补宿主兜底与同源中继（同样的会话名 / 审批文本由宿主发往你自己的网关、凭据只在宿主 0600 文件、中继路径等同口令、闸门新增 `allowedOrigins` 派生 `Host` 一档）；把「路径只对能过闸门的调用方可见、随机性挡猜路径而闸门挡不速之客」与折叠的同源性判据写进威胁模型，受理范围补中继能力路径被绕过与租约协调缺陷。

## [1.14.7] — 2026-10-27

### 修复

- **「恢复默认设置」写不进去时也会说了**：`resetConfig()` 以前把 `localStorage.removeItem` 的失败吞掉，设置页照样提示「已恢复默认设置」，刷新之后旧配置又回来。现在它和保存走同一条 `configWriteFailed`，`debug().configStored` 为假、页面上写明「设置没能保存」。

### 文档

- README 中英：提醒渠道补上 Linux；外部推送写明关掉转发会取消已排队的重试、服务码非成功值记失败、2xx 但不是该服务的 JSON 记「已送出不可确认」；控制台示例补 `hostEnv` 与 `debug()` 的 `raiseChannel` / `raiseLast` / `configStored`。
- README 致谢表补 [#21](https://github.com/chromoany/dsh-notify-me/issues/21) / [#22](https://github.com/chromoany/dsh-notify-me/pull/22)：Linux 上 `dsh://open` 抬窗失效的报障与补丁。11 张贡献者头像统一成同一套 48×48 圆形遮罩（此前有的方形、有的自带 alpha）。
- `docs/listing.md` 版本口径同步到 1.14.7。

### 测试

- `storageFailureFeedback()` 现在也覆盖写失败后的 `resetConfig()`：`configStored` 仍为假，提示行还在。

## [1.14.6] — 2026-10-27

### 修复

- **监听器只绑一个具体局域网 IP 时，桌面端点通知不再抬不起窗**：抬窗路由的闸门只认 loopback 对端与 `Host`，而 `webServer` 可以被配置成只绑一块网卡；那种情况下壳按绑定地址拨号，请求的对端和 `Host` 都是那个 IP，被 `403 bad-remote` / `bad-host` 挡掉。现在闸门额外接受「恰好是监听器自己绑定的那个 IP」（`webServer.host`）作对端与 `Host`；局域网里别的机器连过来源地址不是这个 IP，照旧拒绝。
- **会话基线不再随子代理会话一直涨**：`prevById` 在会话首次出现时新增，消失后永远保留。长开的页面上子代理会话来来去去，`debug().sessionBaselines` 只增不减。现在连续 40 次列表更新都缺席的行会丢掉基线（顺带清掉 `doneFiredAt`）；短暂消失仍保留，不影响「消失再出现不补报」的语义。

### 测试

- `host-route-test.mjs` 用 `webServer.host = 192.168.1.5` 的假宿主补了四条：本机自拨的绑定地址放行、局域网别处的客户端 `bad-remote`、自拨但 `Host` 是别的域名 `bad-host`、跨源 `Origin` 照旧拒绝。
- 冒烟新增 `vanishedBaselinesPruned()`：短暂缺席保留基线，连续 40+ 次更新后清零。

### 文档

- README / SECURITY 中英的闸门说明补上「或监听器自己绑定的那个 IP」。
- `docs/listing.md` 版本口径同步到 1.14.6。

## [1.14.5] — 2026-10-27

### 修复

- **外部推送关掉后重试还会继续**：重试链挂在定时器上，旧代码不再复查总开关、也不复查目标还在不在，关掉转发后浏览器仍会往那个地址继续 POST，还把取消掉的投递记成失败。现在每次尝试前复查开关与目标列表，取消的投递不计失败、不写死信；测试按钮仍然照发。
- **服务码终于在页面侧生效**：`postOnce()` 读的是 `spec.type`，可 `spec` 只是请求体、目标类型在它外面，于是 `externalVerdict()` 的服务码分支（飞书 / Server酱 / WxPusher）从来没跑过，2xx 一律记「已发送」——飞书 token 错了也一样。现在类型正确传入：服务返回 `code != 0`（WxPusher 是 `1000`）记失败并带服务端文案；2xx 但 body 不是该服务的 JSON（空白、代理或 WAF 的网页）记「已送出不可确认」，不再冒充成功。
- **配置写不进去时页面会说了**：`localStorage.setItem` 抛错（配额、无痕模式、存储被禁）以前被空 `catch` 吞掉，开关看着已保存、刷新就还原。现在记 `configWriteFailed`，`debug().configStored` 给出真假，设置页底部写明「设置没能保存」；写入失败期间后续改动基于内存里的最新配置，不再从旧存储重建。
- **审批测试通知的按钮 6 秒后失效**：标题标记到点释放时把 `pendingActions` 记录一起删了，可测试通知还留在通知中心，此刻点「同意 / 拒绝」什么都不发生。现在标记照常释放、记录留到 12 秒后与通知一起收。
- **「从不关闭」对审批通知也作数**：没有按钮的那条路径原来 12 秒必收，选了「从不关闭」照样消失。
- **通知权限弹窗被关掉后还能再问**：`permAsked` 一旦置真就不再复位，测试按钮从此唤不起授权。现在显式点测试会重新请求一次。
- **输入监听从模块作用域移进 watchers effect**：客户端插件热重载时不再叠一套指针 / 键盘监听，dispose 能摘干净。

### 测试

- 新增 `smoke/host-route-test.mjs` 并接进 `npm test`：不依赖本机 DSH，`lib/index.js` 的 exact 路由、GET 探针、403/405/501 闸门与脚本失败路径在任何平台都会跑。`cordis-host-test.mjs` 里原来那份挪走了，不再躲在「本机没装 DSH 就跳过」后面。
- 冒烟新增：关掉转发后不再重试且不计失败、2xx 非服务 JSON 记不可确认、服务码错误记失败、写配置失败提示与内存兜底、测试通知按钮活过标题标记、权限被拒后可再次请求。

### 文档

- README 中英：审批通知到底什么时候收，按实际行为重写（带按钮的不设自动撤回，桌面端无按钮的按 12 秒收，「从不关闭」时都不收）。
- README / CONTRIBUTING 的开发自检改成跨平台写法（正斜杠、`sh` 围栏），PowerShell 那条单独标 Windows；硬刷新补上 macOS 的按键。
- SECURITY 中英：抬窗入口的鉴权口径改成实际的三条（回环对端、回环 `Host`、带 `Origin` 时须同源），并写明 PowerShell 只在 Windows。
- `docs/listing.md` 版本口径同步到 1.14.5。

## [1.14.4] — 2026-10-27

### 修复

- **非 Windows 桌面端点通知又能把窗口抬回前台了**：1.14.0 把抬窗整条换成宿主路由 + `lib/focus-window.ps1`，可这条路由只对 Windows 放行——宿主在非 `win32` 平台直接回 `501`，于是 Linux / macOS 上点通知只剩切会话，窗口留在后台（issue #21）。现在按平台分流：Windows 继续走宿主路由（深链在 `0.2.1-rc.2` 上复测 3/3 无效），其他桌面端恢复 1.5.2 到 1.13.0 的 `dsh://open` 隐藏 iframe——子框架导航绕过壳的顶层 `will-navigate`，交给系统协议注册，由壳的第二次启动处理 restore + show + focus。已在 Arch Linux + Electron 44.7（Plasma 6.8 / Wayland）上实测最小化与后台窗口都能抬回来；macOS 走同一条深链，未实测。
- **`debug().raiseChannel` 不再依赖第一次点击**：字段改成按平台直接算（Windows `host-route`、其他桌面端 `dsh-deeplink`、浏览器 `window-focus`），装完打开设置页就能看到这台机器会走哪条通道；`raiseLast` 照旧记录最近一次尝试（深链记 `deeplink`，抬没抬起来要肉眼确认，它说不了）。
- **「测试提醒」不再谎报已发送**：通知权限没给时，`showToast()` 在尝试之前就返回，设置页却照旧写「已发送测试提醒」；现在按钮直接报「通知权限还没给」。Service Worker 那条路径也一样——`showNotification()` 的拒收是异步的，旧代码同步读 `lastToastReject`，异步拒绝落地时页面早写过「已发送」了（issue #18 在唯一能带按钮的那条路径上的残余）。现在测试按钮等这个 promise 落定再报结果。
- **存储里的配置不是对象时不再让插件整个起不来**：`JSON.parse` 对 `null`、`"x"`、`7` 都照收，随后填默认值的 `in` 判断在非对象上抛错，整个客户端模块挂掉、页面一条提醒都没有。现在只认普通对象，其余一律回落默认值（`lib/client.js` 的 `readConfig()`）。

### 测试

- 冒烟在 `desktopRaiseChannel()` 里补上点击前的通道断言（Windows / macOS / Linux 三个 UA），以及 macOS 点通知只插一个 `dsh://open` 帧、不 POST 宿主路由的用例；Windows 的 `iframe` 断言文案改成「Windows 不发深链」。`npm test` 全绿（`cordis-host-test` 在本机无宿主，照旧跳过）。
- 新增 `corruptStoredConfig()`（`null` / 字符串 / 数字 / 数组四种坏配置都能启动到默认值）、`deniedPermissionFeedback()`（权限被拒时测试按钮报没权限，不再写「已发送」）、`swRefusalFeedback()`（Worker 异步拒收后反馈行是「系统拒收了这条通知」）。两处修复都做过「改回去就挂」的反向验证。

### 文档

- README 的抬窗章节改成按平台叙述，`501` 闸门的说明改成「非 Windows 宿主」，已知限制里补上非 Windows 深链的前提（系统注册 `x-scheme-handler/dsh`、壳处理第二次启动）。
- `lib/index.js` 顶部注释改成按平台表述：这条路由是 Windows 专用的，其他桌面端页面根本不发请求。
- `docs/listing.md` 版本口径同步到 1.14.4。

## [1.14.3] — 2026-10-26

### 修复

- **当前会话的通知正文改用真实会话标题**：以前关于「已经在屏幕上的那个会话」的通知，「回复完成」的正文、以及「需要你」的会话行，对当前会话第一行写死占位符「当前对话 / Current conversation」，而其他会话都带侧栏标题。现在当前会话也从同一条列表行取标题（新增 `sessionTitleOf()`，与侧栏同一个 `displayTitle`/`title`，宿主改名后下一条通知即生效）；只有列表还没给出标题的新会话（或列表里暂时没有这一行）才回落到占位符。宿主 0.1.x 与 0.2.x 共用这条 adapter，两代都修复（issue #20）。

### 测试

- 冒烟新增 `currentSessionTitle()`：当前会话的「需要你」正文以会话标题开头、不含「当前对话」；「回复完成」正文等于标题；没有标题的会话仍回落「当前对话」。`modernHost()` 里当前会话「回复完成」的断言从占位符改为列表标题。`npm test` 全绿（冒烟 + cordis 真宿主两套）。

### 文档

- `docs/listing.md` 版本口径同步到 1.14.3。

## [1.14.2] — 2026-10-24

### 修复

- **桌面端「测试「审批按钮」」不再无声失败**：Windows 拒收 tag 超过 64 字符的通知，而 Chromium 交给平台的最终 tag 是 `n#<origin>#<tag>`——`dsh-app://app` 先占 16 字符。旧测试 key 是 `test:approval:<13 位毫秒>`，tag 51 字符、整条 67，`new Notification()` 构造时直接抛 `The size of the notification tag is too large`，异常被 `showToast()` 的空 catch 吞掉，设置页却已经写了「已发送」（issue #18）。现在所有 tag 统一走 `toastTag()`：按 `location.origin` 算出平台前缀的占位，超长时保留可读前缀、尾部换 FNV-1a base36 哈希收口；审批 tag 仍由 `closeNotificationTag()` 用记录里的同一个字符串关闭。
- **测试 key 缩短**：`"t" + Date.now().toString(36)`（10 字符），tag 33 字符，离桌面端 48 的天花板有余量。
- **拒收不再静默**：`showToast()` 的 catch 与 Service Worker `showNotification()` 的异步 reject 都记一条 `lastToastReject`（tag 长度 + 平台原文），写进 `debug()`；设置页测试按钮命中拒收时改报「系统拒收了这条通知：<原因>」，`window.__dshNotifyMe.test()` 的返回串带上 `refused=`。

### 测试

- 冒烟新增 `toastTagLimits()`：桌面 origin（`dsh-app://app`）下 budget 为 48、审批测试 tag ≤ 48 且不再含 51 字符的旧 key；100 字符的交互 key 被哈希收口、仍以 `dsh-notify-me-attention-` 开头、两个不同长 key 收口后不撞；28 字符的 Web origin 把 budget 压到 33 并让同一条审批 tag 跟着缩短；`Notification` 构造抛错时 `debug().lastToastReject` 记下平台原文与 tag 长度，`api.test()` 报 `refused=`。`npm test` 全绿。

### 文档

- `docs/listing.md` 版本口径同步到 1.14.2。

## [1.14.1] — 2026-10-23

### 修复

- **抬窗路由的 CSRF 闸门换成本地性校验**：1.14.0 把 `x-dsh-notify-me-focus: focus` 头当成防线，理由写的是「跨源页面带这个头要先过预检」。这条对 DNS rebinding 不成立——rebinding 出来的页面和目标地址同源，能带任意自定义头、不会触发预检。现在改成三层：对端地址必须 loopback；`Host` 必须是 loopback 名（`127.0.0.1` / `localhost` / `[::1]`，可带端口）；带了 `Origin` 就必须与 `Host` 同源。任一条不满足回 `403`，`reason` 写 `bad-remote` / `bad-host` / `cross-origin`。
- **`Host` 这一层是真正的分界**：壳转发 `dsh-app://app` 时会把 `host` 一起删掉，由 fetch 按 loopback URL 重填，所以桌面页面永远带 loopback 的 `Host`；rebinding 的页面 Host 仍是攻击者域名。自定义头保留，但只当「这是页面发的」标记，不再承担安全职责。
- **`OPTIONS` 一律 `405` 且从不回 CORS 头**：预检不会被应答，跨源页面拿不到放行。

### 测试

- cordis 冒烟的路由段补五组断言：外边 `Host` → `403 bad-host`；非 loopback 对端 → `403 bad-remote`；跨源 `Origin` → `403 cross-origin`；同源 `Origin` 通过闸门后走到 `501`；换端口的 `Origin` 也算跨源；预检 `OPTIONS` → `405`。假请求补齐 `socket.remoteAddress` 与默认 `Host`。
- 另用真 socket 复现过 1.14.0 的行为：`POST` 带 `Host: evil.example` + 跨源 `Origin` 仍返回 `200 focused:true`（打进 OS 激活路径），硬化后同样请求回 `403 bad-host`。`npm test` 全绿。

### 文档

- 中英 README 与 `docs/listing.md` 的安全段改口径：不再说「自定义头挡跨源」，改成本地性三层闸门与各自的 `reason`。

## [1.14.0] — 2026-10-23

### 新增

- **桌面端点通知真的能抬窗了**：插件在宿主侧注册一条 exact 路由 `POST /__dsh-notify-me/focus-window`，页面点通知时 POST 过去，宿主 spawn 一次 `powershell.exe` 跑 `lib/focus-window.ps1`，按 pid 找到 Electron 主窗口后做原生激活，把 `FOCUSED=1|0` 回成 `200` / `202`。此前那条 `dsh://open` 深链在 0.2.1-rc.2 上隔离复测 3/3 无效，1.14.0 起整条删掉。
- **`debug()` 多一个 `raiseLast`**：`focused` / `not-focused:<原因>` / `http-<状态码>` / `error` / `browser` / `no-fetch`，报障时能分清是「路由没到」「脚本没抬起来」还是「浏览器里本来就只有 `window.focus()`」。`raiseChannel` 现在桌面端是 `host-route`，浏览器端仍是 `window-focus`。
- **路由自带三条自证**：`GET` 返回 `{ok, route, enabled, desktop, platform}`，装机后可以先用浏览器打开确认路由在不在；非桌面宿主（Web 版、macOS / Linux 桌面、纯 Node）一律 `501 unsupported-host`，不会去 spawn 一个注定失败的进程。

### 移除

- **`dsh://open` 隐藏 iframe 通道**：子框架导航绕过 `will-navigate` 那条路依旧在，但应用的单实例让位每次都先于聚焦发生（带参第二实例约 130 ms 后退出码 1，`IsIconic` 不变），留着只是白起一个进程。

### 说明

- **为什么走 PowerShell 而不是原生模块**：插件宿主是普通 Node 进程（壳以 `ELECTRON_RUN_AS_NODE=1` 拉起），拿不到 Electron API；带原生依赖还得跟宿主 ABI 对齐。`powershell.exe` 在 Windows 10/11 上必在，脚本用 `Add-Type` 现编译 P/Invoke，零安装。
- **抬窗顺序是实的，不是拍脑袋**：已在前台就什么都不做；最小化了先 `SW_RESTORE`；然后合成 ALT 抖动给本线程前台权限再 `SetForegroundWindow`；都不行才走 `SW_MINIMIZE` + `SW_RESTORE` 兜底。单独调 `SetForegroundWindow` 被前台锁拒，退到 ALT 抖动那一步就过，这也解释了此前「时灵时不灵」的观感。
- **等待上限 8 秒、400 毫秒内合并**：脚本自身最坏 0.4 秒，超时按 `FOCUSED=0` 收口并 kill 掉；连点两条通知只跑一次。
- **只 Windows**：`process.platform === "win32"` 且宿主跑在 Electron 里（`process.versions.electron`）才启用，其余平台一律 `501`，页面的抬窗行为跟以前一样。

### 测试

- 冒烟新增 6 个场景：桌面页面断言 POST 到路由、带 `x-dsh-notify-me-focus` 头、点击后切会话、`raiseLast` 为 `focused`、不再插 iframe；浏览器断点零 `fetch`、`raiseLast` 为 `browser`；`hostEnv` 两个方向都能覆盖；`501` 与 `fetch` 抛错时都只记状态、不挡切会话。
- cordis 冒烟新增路由段：真 `Context` + 假 `webServer`，断言只注册一条 exact 路由、`GET` 探测形状、非桌面 `501`、`DELETE` 405、缺 header 403，以及 `FOCUSED=1` / `FOCUSED=0` 两个桩脚本分别回 `200` / `202`。
- 真实窗口实测（`powershell.exe` 5.1，同一轮）：窗口在前台 ×3、最小化 + 记事本在前台 ×3、可见被盖住 ×3 全部 `FOCUSED=1` 且前台比对一致；记事本最大化遮挡、最小化 + 最大化遮挡、`-ProcessId 0` 自动探测同样成功；脚本内部耗时最坏 434 ms。`pwsh` 7.6 对照一轮行为一致，仅 `Add-Type` 编译慢约 100 ms。不存在的 pid 与存在但无窗口的 pid 都稳定 `FOCUSED=0` 且退出码 0。

### 文档

- README 中英重写[桌面端怎么抬窗的](README.md#桌面端怎么抬窗的)：删掉 1.5.2 深链那套叙述，换成宿主路由 + 原生激活的链路、实测数据与失败时的回退行为；已知限制里「桌面端不一定上前台」换成「提权窗口 / 虚拟桌面 / 前台被连续抢占时仍可能抬不起来，此时返回 `202` 但对话照常切」。

## [1.13.0] — 2026-10-23

### 新增

- **外部推送新增三种国内常用目标**（来自 [#17](https://github.com/chromoany/dsh-notify-me/issues/17) 的安卓端诉求）：`feishu`（飞书群机器人）、`serverchan`（Server酱 Turbo 与 Server酱³ 同一套 `…/send/<SendKey>.send` 地址 + `title`/`desp` 表单）、`wxpusher`（`appToken` + 接收者 UID，端点固定，没有可填错的 URL）。三种都走官方接口，浏览器页面能直连确认送达——飞书返回 `Access-Control-Allow-Origin: *`，Server酱与 WxPusher 回显页面 Origin。
- **失败自动重试与失败记录**：明显临时的失败（网络中断、HTTP 5xx、429）按 `externalRetryDelays`（默认 2 秒 / 6 秒，带 ±25% 抖动）退避重试；其它错误立即停。重试仍失败的投递写进「失败记录」（最多 10 条，只留标题与正文摘要、事件类型与主机名，不留完整端点），设置页可查看与清空。
- **每个目标可单独启停、并显示最近一次投递状态**：目标行右侧显示「上次成功 / 上次已送出（不可确认）/ 上次失败 + 原因 + 时间」，旁边一个独立开关（`enabled: false`）——某个端点临时不可用就单独关掉它，不必关掉整类事件。
- **出站签名**：自定义目标填了签名密钥时，请求带 `X-DSH-Notify-Signature`（对请求体做 HMAC-SHA256，`sha256=<hex>`）与 `X-DSH-Notify-Timestamp`；飞书目标填了密钥时按官方算法在请求体里带 `timestamp`（秒）/ `sign`（`base64(HMAC(key = timestamp + "\n" + secret, data = ""))`）。
- **消息模板**：飞书 / Server酱 / WxPusher / 自定义目标可填模板，占位符 `{{title}}` `{{body}}` `{{event}}` `{{time}}` `{{session}}`；留空是「标题 + 换行 + 正文」。
- 服务端返回的失败原因如实写进状态：飞书/Server酱/WxPusher 的 `code` 判成功（WxPusher 为 `1000`），失败带上 `error` / `message` / `info` / `msg`。

### 说明

- **钉钉群机器人没有做成目标类型**：实测其接口不返回任何 CORS 头，且只接受 `application/json`——浏览器页面既读不到响应，也无法在 no-cors 下发出合规请求。文档与设置页提示：自建一个中转，用「自定义 Webhook」指向它。
- **PushDeer / ntfy 同样没有做**：PushDeer 官方安卓客户端已停止维护、接口无 CORS 头；ntfy 自建在安卓上依赖常连保活、默认 `priority` 低于 4 不弹横幅。需要时仍可用自定义目标接自建 ntfy。

### 测试

- 冒烟新增：4 种目标各发一次并逐个校验报文形状（飞书 text + 签名、Server酱 form 编码、WxPusher token/uids、自定义模板与 HMAC 头）；网络错误/5xx 重试到耗尽进失败记录、4xx 不重试、第二次成功只记 `sent`；目标级 `enabled:false` 被裁剪；设置页的类型专属字段、目标启停开关、状态文案、失败记录展示与清空。

### 文档

- README 中英：外部推送整节重写（目标类型、可靠性、状态、签名、模板、钉钉为何不支持），控制台示例补 `externalRetryDelays` 与目标字段形状，已知限制口径同步；致谢表补 #17。

## [1.12.0] — 2026-10-21

### 新增

- **人走开但窗口没走也算离开**（来自 [#16](https://github.com/chromoany/dsh-notify-me/pull/16)）：`idleMinutes`（默认 3 分钟，`0` 关掉）内没有任何键鼠输入，就把「窗口在前台」按离开处理——「需要你」照常提醒、「回复完成」按离开规则提醒、`autoDismiss: "present"` 也不再撤掉那条通知。此前只认窗口失焦 / 页面隐藏，人坐在桌前离开座位时一切都还是「你在看」。
- **闲置到期会补发被压下的审批**（维护者补的）：`currentHiddenOnly` 把当前对话的等待只留标题标记时，原先只有失焦 / 页面隐藏事件才会补发；现在闲置定时器到期即补发，人离开但窗口没动也能收到。一次性触发，队列清空后不重复。
- **「回复完成」提醒时机三选一**（#16）：`donePolicy` —— `"background"`（默认，旧行为）/ `"smart"`（屏幕上那条静默，别的对话完成照常提醒）/ `"always"`（从不静默），设置页「什么时候提醒」里换成下拉。
- **通知自动消失三选一**（#16）：`autoDismiss` —— `"present"`（默认，只有你在页面时才计时关闭，离开时收到的留在通知中心）/ `"always"`（旧行为）/ `"never"`（普通通知等你点掉）。带「同意 / 拒绝」的审批通知仍按 12 秒走。

### 移除

- **页内审批卡片整条删掉**：1.11.0 删掉「浮层通道」后，桌面端还留着一张兜底卡片（`dsh-app://` 注册不了 Service Worker，审批按钮画在窗口角落）。结果是审批提醒**同时**弹系统通知和页内卡片——与「只留通知」的目标冲突，而且卡片只在窗口前台时看得见，需要提醒的时刻恰恰不在。现在 `drawOverlayCard` / `showFallbackApprovalCard` / `.dnm-ov-*` 样式 / 「审批卡片位置」设置子行 / `overlayCorner` 配置键 / `debug().card` 全部删除。桌面端的审批提醒就是普通系统通知，点通知回到对话里裁决。
- 老配置里的 `overlayCorner` 在下次读配置时删掉，其余设置不受影响。
- `window.__dshNotifyMe.debug()` 去掉 `card`；`doneHiddenOnly` 换成 `donePolicy` / `idleMinutes` / `autoDismiss` / `away`（`doneHiddenOnly` 作为读写别名保留，旧脚本仍能写）。

### 迁移

- 旧配置 `doneHiddenOnly: false` → `donePolicy: "always"`，其余 → `"background"`；写回时两者仍互相同步。
- `idleMinutes` 默认 3；写 `0` 退回只看窗口失焦 / 页面隐藏。

### 测试

- 冒烟删掉 `cardLayer` / `desktopFallbackCard`，新增 `awayWhileFocusedAndIdle`、`idleFlushesQuieted`、`donePolicyScopes`、`autoDismissPolicy`；设置页用例改为断言「审批卡片位置」子行与旧通道选项都已消失、三档下拉落盘正确、旧配置仍能加载。

### 文档

- README 中英：设置清单换成三档下拉、补闲置判定与通知自收、删「副屏与审批卡片」整节、控制台示例同步、致谢表补 #16。

## [1.11.0] — 2026-10-21

### 移除

- **「提醒方式」二选一整段删掉**：系统通知成了唯一通道，设置页不再有「通知类型」分段选择器。页面浮层当独立通道的用途是「窗口在哪块屏，卡片就在哪块屏」，可它只在 DSH 窗口处于前台时看得见——需要提醒的时刻恰恰是窗口在后台。选了浮层、切走之后，后台只剩提示音和标题标记，等于没提醒；1.10.6 想在后台补发系统通知，又违背了你选的通道。两个方向都不成立，所以直接去掉这个选项。
- `channel` / `overlay` / `toast` 三个配置键失效。旧配置里的值在下次读配置时删掉，其余设置不受影响（`overlayCorner` 保留）。
- `window.__dshNotifyMe.debug()` 里的 `channel`、`toast` 被去掉，`overlay` 改名为 `card`，只报告桌面端审批卡片（`enabled` / `corner` / `cards`）。

### 保留

- **桌面端审批卡片**：`dsh-app://` 注册不了 Service Worker，系统通知带不了「同意 / 拒绝」，所以审批类提醒仍在窗口角落画一张可点击的卡片（12 秒回收，同一条审批不叠第二张）。位置改由「提醒方式 → 审批通知上直接裁决」下面的「审批卡片位置」决定，与已删除的通道无关。
- 1.10.5 的「窗口失焦也算后台」与 1.10.7 的行为原样保留。

### 测试

- 冒烟删掉浮层通道用例（`overlayChannel`、`settingsOverlayRow`），换成 `cardLayer`（卡片只给审批、四角位置、卡片上的审批按钮能裁决）与 `settingsAlertSetup`（设置页没有通道分段选择器、审批卡片位置子行在、旧配置的 `channel` 被清掉）。

## [1.10.7] — 2026-10-21

### 撤销

- **1.10.6 的「浮层通道在后台补发系统通知」整条撤销**。它把「选浮层」变成了「浮层 + 后台时又弹系统通知」，等于绕过了用户明确选定的通道——用户的反馈是「我选的不是浮层提醒吗，为什么弹系统通知」。现在恢复 1.10.5 的行为：选了浮层就只画页面卡片，窗口被挡住时后台只有提示音和标题标记，系统通知一条都不发。想要后台可见的提醒，请把「通知类型」切到「系统通知」。

### 说明

- 1.10.5 的「窗口失焦也算后台」保留不动：它决定的是「要不要提醒」，与「用哪个通道提醒」无关。

## [1.10.5] — 2026-10-21

### 修复

- **桌面端窗口被遮住时「回复完成」不提醒**：本插件判断「你离开了」只看 `document.hidden` / `visibilityState`，而桌面壳里把 DSH 窗口切到别的应用后面、或被别的窗口盖住时，页面依然是 `visible` —— 只有最小化或整窗被遮挡才会变成 `hidden`。于是「只在后台提醒」的回复完成提醒在窗口只是被盖住时被静默丢弃（1.10.5 之前只在真正最小化时才响）。现在把窗口焦点也算进「离开」：页面失焦即视为后台，失焦瞬间同样补发此前因为「就在你眼前」而被压下的审批提醒；窗口回到前台后照常安静。设置页三个相关开关的文案同步改为「窗口在前台时也提醒」，说明里点明「切走 / 被遮挡 / 最小化」都算后台。

### 测试

- 冒烟新增 `awayWithoutHiding` 用例：焦点在时回复完成静默、失焦后同一页发出提醒、回焦再次静默、`visibilityState` 全程保持 `visible`、失焦时补发被压下的审批提醒。

## [1.10.4] — 2026-10-21

### 新增

- **桌面端审批按钮落到页内卡片**：桌面壳在 `dsh-app:` 协议下拿不到 Service Worker（注册被拒），带按钮的审批通知因此只剩标题、点不出「同意 / 拒绝」。现在这种拿不到 SW 的情形会在窗口角落画一张卡片：审批标题与正文、`同意` / `拒绝` 两个按钮、正文过长时可就地展开「详情」，12 秒自动收起，同一条审批不叠第二张卡。按钮走的是和系统通知完全同一条裁决路径（`allowed-once` / `rejected`），裁完即撤卡。Web 端（SW 可用）行为不变，仍是带按钮的系统通知。

### 修复

- 页面里写的 `api.version` 与 `package.json` 对齐（1.10.3 的发版提交只改了 `package.json`，页内版本号停在 1.10.2，冒烟断言因此一开始就是红的）。

### 测试

- 冒烟新增 12 组断言覆盖桌面降级卡片：出现时机、两个按钮、详情展开/收起、点卡片本体不撤卡、同意、拒绝、审批从状态里消失时撤卡、同一条审批不叠卡、开关关闭时不画卡、12 秒回收、Web 路径不回归。

## [1.10.3] — 2026-10-21

### 修复

- **桌面端同类系统通知只弹第一条**（#15）：普通通知的 `tag` 原本按类别固定（`dsh-notify-me-<kind>`），靠 `renotify: true` 让同 tag 的新通知替换并重新提示；Electron 不认这个标志，同 tag 的第二条被静默替换，横幅不再出现。现改为每条普通通知独立 tag（`dsh-notify-me-<kind>-<seq>-<ts>`，计数器防同毫秒碰撞）。审批通知的 tag 保持稳定，`closeNotificationTag()` 撤回逻辑不变。

### 测试

- 冒烟新增 `uniqueToastTags()` 回归用例：连发三次「回复完成」断言三条 tag 互不相同、审批 tag 前缀不变；`npm test` 两套件通过。

## [1.10.2] — 2026-10-21

### 变更

- 设置页「提醒方式」重做成一行分段选择器：左边「系统通知」、右边「浮层提醒」，选中的那半填色。原来的两个单选圆点会出现「一个在左一个在右、像在打勾」的错位感，也读不出互斥关系。
- 「浮层位置」只在选了浮层提醒时出现，作为可点开的子项（默认显示当前值，点标题展开）；「音量」同样改为可点开。
- 设置行说明的悬浮提示改为只在标题文字上触发（之前的触发区是整行，空白处划过也会弹）。

### 测试

- 冒烟测试改断言「两个 role=radio 的分段按钮、选中半区带 on」；`npm test` 两套件通过。
## [1.10.1] — 2026-10-21

### 变更

- **悬浮提示的触发区收窄到标题文字本身**：行标题是 flex 列里的子项，会被 blockify 撑满整列，之前鼠标停在标题右侧的空白处也会弹说明。改用 width:fit-content，实测标题宽 52px、文本列 437px，只有压在字上才弹。
- **「浮层位置」「音量」改成点标题展开**：这两项以前跟着上开关立刻出现，页面会突然长出一段缩进区。现在标题后面带 ▸ / ▾，点一下才展开，标题上同时显示当前值（如「右下」「50%」）。
- **提醒停留时间缩到 5 秒档**：普通提醒 5 秒自动收起（浮层「需要你」「回复完成」同档），带「同意 / 拒绝」的审批卡片 12 秒；原来最长的那张一直占屏。

### 测试

- 冒烟：角落下拉折叠后才出现、展开后默认值正确、改值落盘；带按钮卡片 12 秒自收的定时器断言同步更新。
- npm test 两套件通过（ALL SMOKE TESTS PASSED / cordis-host-test passed）。

## [1.10.0] — 2026-10-21

### 新增

- **提醒方式改成二选一**：「系统通知」和「页面浮层」从两个独立开关变成一组单选。两个都开时同一条提醒会弹两遍、浮层还会被系统横幅压住，现在选一个另一个自动关掉。老配置里开着浮层的，升级后自动落到浮层（`readConfig` 迁移，`overlay`/`toast` 两个旧字段继续作为镜像同步，控制台 `setConfig({ overlay: true })` 照旧生效）。
- 设置页里这两个选项改成行首带单选的列表，读起来是一组互斥选项，而不是两个可以同时开的开关。

### 变更

- **停留时间收紧**：普通系统通知 10 秒自动收（带按钮的 20 秒），原来统一 15 秒；浮层卡片「需要你」12 秒、「回复完成」6 秒、带按钮的审批卡片 18 秒——原来带按钮的卡永不自动消失，留着占屏。
- 说明文案同步：系统通知那行直说「桌面端这类通知没有按钮」，浮层那行直说「与上面二选一」；`bridgeOffDesktop` 改成指路——桌面端要按钮就切到浮层，并点明宿主缺 `allowServiceWorkers`。
- `api.debug()` 新增 `channel` 字段。

### 兼容性

- 适配 `0.2.1-rc.2`（当前 npm latest）：隔离 `DSH_HOME` 起 `dsh web`，启动页 70 个条目里插件排第 59、`application` 批，三个注入目标都在它前面且解析正常；`/plugins/??dsh-notify-me/client.js&rev=…` 返回 1.7.0 构建（140,153 B）；无头 Chromium 载入页面后 `apply` 执行，`window.__dshNotifyMe.debug()` 报 `uiSession: bound`、来源 `sessionStatus`。宿主侧公共 store 与 `0.2.0-rc.2` 同形（`sessionStatus`、`retainedBy.mainView`、`uiWorkspace.openSession()`），**不需要改代码**。
- `package.json` 的 `dsh.compatibility.dshReleases` 补 `0.2.1-rc.2`。`0.2.1-rc.2` 的宿主已不再读取该字段（安装门控只看 `peerDependencies` 与 `engines`），它现在只是给人看的记录。
- README（中英）同步：徽章、实测版本句、代际表、两坑段落与已知限制都补上 `0.2.1-rc.2`。

### 测试

- 冒烟：两个单选互斥的持久化、老配置迁移、切频道时图层清理、两种渠道各自只发一条、带按钮卡片 18 秒自收（用可控 `setTimeout` 捕获定时器）。
- `npm test` 两套件（`smoke-test.cjs` / `cordis-host-test.mjs`）全过；另在 `0.2.1-rc.2` 的 cordis 4.0.5 上复核同一批用例。

## [1.9.5] — 2026-10-20

### 说明

- **修正 1.9.4 的口径过重**：实测补充了「有时能上前台」的反馈后重测——1.9.4 说的「0.2.1-rc.2 上失效」不准确，实际是**不稳定**：有时窗口会上前，有时只切对话。
- 复测方法：把 `dsh://open` 深链单独拿出来，三种走法（直接带参启动 exe、走系统协议激活、`WM_SYSCOMMAND` 真实最小化后再发）各 3 次，**全部失败**——带参第二实例每次约 130 ms 后退出码 1（不带参数约 260 ms 退出码 0，正常单实例让位），最小化窗口的 `IsIconic` 每次保持 `true`。⇒ 能抬起来的那些次大概率是系统/Chromium 在通知点击时自己激活了窗口，不是深链。
- README（中英）与设置页提示改为「不稳定」，并写明隔离复测结论。

### 测试

- `npm test` 两套件通过（`ALL SMOKE TESTS PASSED ✔` / `cordis-host-test passed`）。

## [1.9.4] — 2026-10-20

### 说明

- **改口径：桌面端「点通知抬窗」不再当成必然**。DSH Desktop 0.2.1-rc.2（Windows）实测这条链路失效——通知点击回调照常执行（`navigator.userActivation.isActive === true`），但窗口不上前台；带 `dsh://open` 参数的第二实例 133 ms 后以退出码 1 结束，不带参数则 258 ms 退出码 0；用 `WM_SYSCOMMAND` 真实最小化后发深链，`IsIconic` 仍为 `true`，`focusPrimaryWindow()` 的 `restore()` 没生效；壳的 preload 也没有 focus/raise 类 IPC。
- README（中英）：设置清单、「运行环境」说明、「桌面端怎么抬窗的」、已知限制四处按实测结果改写——插件照发深链，原生窗口能否上前台由壳决定；0.2.0-rc.2 上验证通过的结论与「深链必须在用户手势里发」的口径保留。

### 变更

- `lib/client.js`：`hostEnvHint` 中英两版去掉「把窗口带到前台」的确定性表述。

### 测试

- `npm test` 两套件通过（`ALL SMOKE TESTS PASSED ✔` / `cordis-host-test passed`）。

## [1.9.3] — 2026-10-20

### 变更

- **悬浮提示只在行标题上触发**：之前整行（右侧开关、滑块、下拉都算）都是触发区，鼠标扫过控件也会弹方框；现在指针停在标题文字上才出现，开关和滑块保持干净。
- 渐显 320 ms、跟随指针、靠边翻转、滚动收起这些行为不变；读屏隐藏副本不受影响。

### 测试

- 冒烟测试新增四条结构断言：带说明的行必须把提示挂在 `.dnm-rowLabel` 上，该节点持有 `data-dnm-tip` 与三个 hover 处理函数，任何整行节点都不再是提示目标。`npm test` 两套件通过。

## [1.9.2] — 2026-10-20

### 变更

- **设置页的说明文字改成悬浮提示**：每行只留标题，鼠标移上去约 0.3 秒后在指针旁边弹出小方框显示原来的说明；靠近视口右侧/底部自动翻到另一边，滚动即收起。页面因此短了很多，一屏能扫完所有开关。
- 读屏仍能读到完整说明（每行保留视觉隐藏的 `.dnm-srOnly` 文本）；音量百分比、权限提示、外部推送说明这类状态信息仍常显。
- README（中英）与设置页预览截图同步更新；徽章 bundle 尺寸更新为 ~164 KiB。

### 测试

- `npm test` 两套件通过；另在无头 Chromium 里用真 bundle + 假设置外壳验证悬浮出现/跟随/右缘翻转的坐标（`box=544,827 270x50 vw=900` 未越界）与中英两版截图。

## [1.9.1] — 2026-10-20

### 新增

- **设置左侧导航行换成品牌铃铛**：DSH 的设置外壳按分区 id 硬编码导航图标，`settings.section` 没有图标字段，所以插件改为面板渲染后打补丁——按本地化标签找到自己那一行的导航按钮，把宿主生成的 `<svg>` 换成品牌线稿（形状与 `docs/brand/icon-outline.svg` 一致），沿用宿主给的 icon class，并用 MutationObserver 跟随面板重渲染与重开。
- 宿主改结构时补丁静默放弃，显示回默认齿轮，其他功能不受影响。

### 变更

- README（中英）与 `docs/brand/README.md` 的旧口径「导航行图标换不了」改成实际做法与失效条件；`screenshots.json` 补上 1.8.0 / 1.9.0 的截图并修正已删除的 `.jpg` 路径；徽章 bundle 尺寸更新为 ~161 KiB。

### 测试

- `npm test` 两套件通过；另用真 bundle + 合成宿主面板（`data-shortcut-modal="settings"`、`button.navCell > svg + span.navLabel`）在无头 Chromium 里验证：三行导航里只有「通知提醒」变成铃铛（`data-dnm-nav="1"`、三条 shape），另外两行保持齿轮，图标 class 未丢。

## [1.9.0] — 2026-10-20

### 新增

- **品牌标志**：`docs/brand/` 收录 24px 线稿、512→32px 应用图标、favicon 与总览图。母题是「铃铛 + 未读圆点」，设置页页眉直接用线稿版内联渲染（不依赖静态资源）。

### 变更

- **设置页重新排版**：页眉（标志 + 一句话说明）之后按「提醒方式 → 什么时候提醒 → 试一试」三段排开，音效来源、外部推送、运行环境与诊断收进折叠的「高级设置」，高级设置右侧列出内含项。原来六张卡片平铺、每行 hint 三四行的样子不再有。
- 每一行的说明压到一到两行，只讲一件事；「音量」作为「提示音」的附属行缩进显示，「位置」作为「页面浮层提醒」的附属行缩进显示。
- README 中英双语同步重排，设置章节与截图换成 1.9.0 的实拍整页图（`docs/screenshots/settings-zh.png` / `settings-en.png`）。

### 说明

- 插件对 DSH 侧仍然只用 `__ModuleLoader__.load`、`settings.section`、`locale` 三个既有面，1.9.0 没有引入任何新的宿主 API：**0.1.1-rc.2 → 0.2.1-rc.2 的插件条目照旧兼容**，退回旧宿主不需要改配置。
- 设置左侧导航行的图标由宿主按分区 id 硬编码（只认 account / models / agent-presets / plugins / archived-sessions），`settings.section` 没有图标字段，插件换不了，已在「已知限制」写明。

### 测试

- smoke 增补：重排后的控件仍能按 `aria-label` 定位；「高级设置」折叠态默认收起、`settingsBoot({ advanced: true })` 展开后能继续走到音效与外部推送；浮层位置下拉仍在默认可见区。

## [1.8.0] — 2026-10-20

### 新增
- **页面浮层提醒**（用户建议：分屏时系统通知只出现在主屏，而主屏基本不看）：Windows 的横幅固定画在主屏，系统没有设置项、Chromium 也没有 API 能把它指到别的显示器，所以新增一条不经过通知中心的通道。配置项 `overlay`（默认关）：在 DSH 页面角落直接画提醒卡片，窗口在哪块屏就出现在哪块屏。
  - 位置 `overlayCorner`：`top-right` / `bottom-right` / `top-left` / `bottom-left`，默认右下，改完立即生效；
  - 不需要通知权限，也不依赖 Service Worker；
  - 审批卡片带「同意 / 拒绝」，走审批卡片自己的 `answer('allowed-once' | 'rejected')`——桌面端（`dsh-app://`，注册不了 Service Worker）因此也能裁决，这是系统通知给不了的；
  - 停留时间：「需要你」20 秒、「回复完成」8 秒，带按钮的审批卡片不自动收；最多叠 4 张；点正文切回对应对话，右上角 × 关闭；
  - 与「系统通知」互不替代，可同时开（主屏 toast + 副屏浮层），也可以只留浮层。
- 设置页「系统通知」下方新增「页面浮层提醒」开关与「浮层位置」下拉（开关打开时才出现位置选项）。
- `window.__dshNotifyMe.debug()` 新增 `overlay` 块（`enabled` / `corner` / `cards`）。

### 变更
- `quickFor()` 的门控从「`quickActions` 且 `toast`」放宽为「`quickActions` 且（`toast` 或 `overlay`）」：浮层是独立的按钮通道，关掉系统通知后仍可裁决。
- 设置页底部按钮提示按渠道如实分流：浮层开着时不再报「快捷裁决按钮暂不可用」，改为「浮层上的「同意」同样等价于「允许一次」」。
- 浮层的清理：HMR 重新注册时先撤掉上一份图层；关掉开关立即撤下所有卡片；审批在别处被裁决（页面审批卡片、通知按钮、会话切换）时对应浮层随之消失，不留可点的陈旧卡片。
- 版本号 1.7.0 → 1.8.0；`window.__dshNotifyMe.version` 与 `package.json` 同步；README 中英同步（简介、基础设置、新增「副屏与浮层提醒」一节、提醒方式、控制台配置块、已知限制），client 体积徽章 137 → 152 KiB。

### 测试
- `smoke/smoke-test.cjs` 新增两段。① 浮层通道：默认不动 DOM、固定图层挂在 `<body>` 下、卡片类名/角色/文案、位置切换与非法值回落、4 张上限、点卡片与 × 撤下、关开关撤层、没有 `Notification` 的环境里审批按钮走完 `decidePending()` 并给出「已模拟同意」反馈、`debug().overlay` 上报。② 设置页浮层两行：开关与位置下拉的出现与持久化、文案、按钮提示分流。
- `npm test` 两套件通过。

## [1.7.0] — 2026-10-16

### 新增
- **外部通知转发**（issue #12）：把「需要你」「回复完成」提醒同时转发到你自己的推送端点，临时离开电脑时手机上的推送渠道照样收到。支持 **Discord Webhook** / **Bark** / **Gotify** / **自定义 Webhook** 四类目标，可配多个、各选类型填地址；负载形状：Discord 走 `{"username":"DSH","content":…}`（正文超长截 1900 字符），Bark 走 `{title, body, group}`，Gotify 走 `{title, message, priority}`（「需要你」priority 8、「回复完成」5），自定义端点收一条 POST JSON `{source, event, title, body, sessionId, time}`。
- 新配置项（默认保守，不填端点就什么都不发）：`externalEnabled`（转发主开关，默认 `false`）、`externalAttention` / `externalDone`（两类提醒各自可关，默认开）、`externalTargets`（推送目标列表）。
- 设置页新增「外部通知」卡片：主开关、「转发「需要你」」「转发「回复完成」」、目标列表（类型下拉 + 地址 + 删除）、添加目标、隐私提示（提醒正文会原样外发，只填自己信任的端点）、「发送测试通知」。
- `window.__dshNotifyMe.testExternal()`：向所有目标发一条测试消息（不受两类提醒开关限制，也不会冒充真提醒），返回 `{sent, unverified, failed, statuses}`；`window.__dshNotifyMe.debug()` 新增 `external` 块（开关状态、目标数/有效目标数、成功/不可确认/失败计数与最后状态）。

### 变更
- 转发挂在 `fire()` 里、本地提醒决定要发之后触发：**跟本地提醒完全同一套触发规则**（「当前对话不弹通知」「页面打开时也提醒」等开关同样管它）；设置页的「测试提醒」按钮与快捷裁决反馈走 `deliver()`，不会误发 webhook。
- 跨域（CORS）口径：先走能读回响应的 CORS POST JSON；被拒（CORS/网络错误）时降级 no-cors + `text/plain` 送出，如实标为「已送出不可确认」（响应对页面不可见是浏览器规则，读不回就没法确认）；Bark 另有经典 GET（`<地址>/<标题>/<正文>`）兜底；HTTP 错误如实记失败、不盲重试。
- 版本号 1.6.1 → 1.7.0；`window.__dshNotifyMe.version` 与 `package.json` 同步；npm 关键词新增 external-notification / webhook / discord / bark / gotify / push-notification / 外部通知 / 推送提醒。
- README（中英）同步：搜索词、设置清单、提醒方式、控制台配置块（四个新键 + `testExternal()`）、已知限制的 CORS 说明；致谢表补 #12（功能建议）。

### 测试
- `smoke/smoke-test.cjs` 新增两段：① 转发链路（默认零外发、toast 测试不触发转发、四类负载形状、真实提醒镜像与两类开关、主开关、no-cors 降级、HTTP 500 单次不重试、Bark GET 兜底、非法 URL 剔除与未知类型归为 custom）；② 设置页「外部通知」卡片（渲染与空状态、目标增删改落配置、测试按钮反馈文案、两种静默原因的提示语）。
- 修掉测试脚手架一处坑：假 React 里 onChange 事件之间不重渲染的话，下一个处理器闭包里的 `cfg` 还是旧的、会把前一次编辑悄悄覆盖（真 React 每个事件之间都会重渲染，产品代码不受影响）。为此把 `settingsBoot` 提升到模块级并补 `renderNow()` / `find` / `findAll` / `configNow()`；`rowSwitch` 开关按钮补 `aria-label`——可及性修正，同时让测试能按名按到。
- `npm test` 两套件均通过（含 `smoke/cordis-host-test.mjs` 真 cordis 腿）。

## [1.6.1] — 2026-10-16

### 修复
- **列表变化里「当前会话」只推导一次，消掉 O(行数 × 会话数)**（性能，issue #13）：`isSubagentSession()` 现在接收调用方已经推导好的当前会话 id。此前它对**每一行**都要重新调 `currentSessionId()`，而 `0.1.6+`（含 `0.2.0-rc.2`）的列表快照已无 `current`，只能 `for (var id in byId)` 扫完整份会话表——一次列表变化因此是「行数 × 会话数」。实测（DSH `0.2.0-rc.2`、**482 个会话**、页面空闲时用 CDP 采 25s 与 38s 两轮 CPU profile）：`currentSessionId()` 自身耗时占 **5.9%~6.5%**，是该页面最热的 JS 函数；修复后同轮 profile 里它退到噪声水平。第二窗口/后台窗口下所有行 `mainView` 为 0 时，旧实现每次都要扫满全表再返回 `null`，这一档同样消失。
- `evalUiStatus()` / `syncDoneFromStatus()` 两个「每个会话一条」的循环同样改为每次 pass 只推导一次。

### 测试
- `smoke/smoke-test.cjs` 新增断言「一次列表变化的 `byId` 枚举次数不随行数增长」（40 行与 4 行必须相等，不写死魔数）。本版基线上改动前该断言报 `9 vs 45`（PR 在 1.5.3 基线测得 `7 vs 43`），修复后为 `5 vs 5`（先写失败断言、先红后绿）。

### 变更
- 版本号 1.6.0 → 1.6.1；`window.__dshNotifyMe.version` 同步。
- README（中英）致谢表补 #13 / #14（性能报告与修复、回归断言）。

## [1.6.0] — 2026-10-15

### 新增
- **设置页可选音效来源**（`soundDone` / `soundAttention`，「需要你」与「回复完成」各自独立）：
  - `'synth'`（默认）——原有 WebAudio 合成音，行为不变；
  - `'custom'`——自选一个本地音频文件（上限 1 MiB，可试听、可移除），提醒时播放该文件；
  - `'system'`——完全不播插件音效，改为把通知以 `silent: false` 发出，交由操作系统播放它自己的通知音（Windows 通知中心／macOS 通知中心），音色跟着系统通知设置走。
- 设置页新增「音效来源」卡片：两类提醒各一行来源下拉 + 「试听」，选「自定义音频文件」时展开文件选择、已选文件名与体积、「试听」「移除」。
- `window.__dshNotifyMe.debug()` 新增 `soundDone` / `soundAttention`（当前生效来源）与 `customSoundDone` / `customSoundAttention`（该类别是否已存自选文件）。

### 变更
- **通知的 `silent` 不再硬编码为 `true`**：改为 `!systemCue(kind)`。默认两种模式仍是 `silent: true`（插件自己出声，避免与平台提示音叠成两声），只有 `'system'` 模式主动让平台出声。主开关 `sound: false` 仍会连系统通知音一起静音——关掉声音就该是安静的。
- 自选音频存在**独立的 localStorage 键**（`dshNotifyMe.sound.done` / `dshNotifyMe.sound.attention`，值为 `{name, size, data}`），不塞进 `dshNotifyMe.config`：data URL 会膨胀约 1.37 倍，进配置会拖慢每次 `readConfig()`（每次提醒都会调用）。
- `resetConfig()` 与设置页「恢复默认设置」现在**一并清掉**这两个音频键，不再只清配置——否则文件会残留占用 origin 配额，而 UI 上已经没有入口能删它。
- **任何来源取不到声音都回落到内置合成音**（文件缺失、解码/自动播放被拒、超出配额），提醒不会因为音效配置坏掉而变成哑的。
- 版本号 1.5.3 → 1.6.0；`window.__dshNotifyMe.version` 与 `package.json` 同步。
- README（中英）同步：设置清单加「音效来源」，控制台配置块补 `soundDone` / `soundAttention` 与两个存储键的说明。

### 修复
- **「系统通知音」模式下点「试听」不再静默无反应**：该模式本就没有插件可播的音（声音是随通知由系统播放的），而初版实现让试听照样走插件音效通道、在 `'system'` 分支直接返回，按钮看起来就是坏的。现在改为按该类别**发一条测试通知**——你听到的就是它，并在按钮下方写明原因；`sound` 总开关关闭时同样给一句说明而不是静默。

### 测试
- `smoke/smoke-test.cjs` 新增音效来源用例段（**此前音效路径零覆盖**——harness 的 `AudioContext` 是 `undefined`，所有既有用例都静默走了「无音频」分支）：注入可捕获的 `AudioContext` 后，覆盖内置合成音的两种音型（done `659,988`、attention `880,1174,1568`）、`'system'` 不产生振荡器且通知 `silent === false`、`sound: false` 在 `'system'` 模式下重新静音、`'custom'` 播放所存 data URL 且音量跟随滑块、两类来源互不影响、文件缺失或浏览器拒绝播放（`play()` 异步拒绝）时回落内置音、`resetConfig()` 清空两个音频键。
- 同一文件新增设置页渲染用例：`bootBundle` 支持注入 `require`（此前固定返回 `{}`，设置页永不注册、无法被测试），用例断言 `settings.section` 注册成功、「音效来源」两张卡片渲染、`custom` 时才出现文件选择行并显示文件名与体积，以及**按下 `'system'` 行的「试听」确实发出一条 `silent === false` 的测试通知**（为此假 React 改为按索引跨渲染保持 hook 状态，能读到点击后的反馈文案）；默认路径（不注入 react）行为不变。
- `npm test` 两套件均通过；`smoke/cordis-host-test.mjs` 用 `DSH_NODE_MODULES` 指向本机 DSH 安装后**真跑**（此前在多数机器上静默 SKIP），真 cordis 下的 `inject` 语义守卫一并复核通过。

## [1.5.3] — 2026-10-04

### 新增
- **设置页底部常显插件版本号**（`dsh-notify-me v…`，中英跟随界面语言）：报障、核对是否装上新版本时直接照抄这一行，不必再开控制台查 `window.__dshNotifyMe.version`（该字段保留）。

### 变更
- 版本号 1.5.2 → 1.5.3；`window.__dshNotifyMe.version` 同步。
- README（中英）：「桌面端怎么抬窗的 / How the Desktop window gets raised」补真实壳复测结论与触发时机口径——深链必须在带用户手势的处理器里发（通知 `onclick` 自带手势，产品路径通）；无手势的脚本化注入会被 Chromium 静默丢弃、外部协议不回流，复现时看似「通道被拦死」。致谢表补 [#9](https://github.com/chromoany/dsh-notify-me/issues/9)（逐层排查与三轮真实壳复测）。

### 核实
- issue #9 真实壳三轮复测（DSH Desktop 0.2.0-rc.2 / Windows 11）：点通知 = 抬窗 + 切会话一步到位，同会话、跨会话、窗口在后台均稳定 ✅，1.5.2 的抬窗修复确认生效。
- 修正 1.5.2 发布当天「CDP 注入 iframe 导航 0 新进程 ⇒ 沙箱 renderer 拦截外部协议」的判断：从发行包 `lib/main.js` 逐处核对，壳对主窗口既没有 `will-frame-navigate` 拦截、页面无 CSP，非 media 权限（含 `openExternal`）一律放行；真实差异在**用户手势上下文**，与渲染进程的 OS 沙箱无关（OS 沙箱 ≠ iframe 的 `sandbox` 属性，GHSA-p2rr-rvmm-c5fp 只影响后者）。

## [1.5.2] — 2026-10-04

### 新增
- **设置页新增「运行环境」**（默认自动识别）：按页面协议（`dsh-app://` = 桌面端 DSH Desktop）识别 Web 端 / 桌面端，识别不准时可手动指定「桌面端」或「Web 端」。手动覆盖同时决定两件事：点通知的抬窗通道（桌面端 `dsh://` 深链 / Web 端 `window.focus()`）与快捷裁决按钮的可用性标注；覆盖与自动识别不一致时设置页明示检测结果，强选「桌面端」但页面并非 `dsh-app://` 时另提示可能弹「打开应用」确认框。

### 修复
- **桌面端「点击通知回到对应对话」真正把窗口带到前台**（issue #9）：DSH Desktop 的页面跑在 `dsh-app://app`（Electron），DOM `window.focus()` 碰不到原生窗口，此前点通知只在后台切好对话、窗口不上前台。现在点通知正文时页面发一条隐藏 iframe 导航到 `dsh://open` —— 子框架导航不经过壳的 `will-navigate` / window-open 拦截，URL 交给系统协议注册，应用单实例锁的 `second-instance` 处理走壳自己的 `focusPrimaryWindow()`（restore + show + focus）。窗口隐藏在托盘、被别的窗口压住、最小化都能抬回来；切对话行为不变，浏览器端不受影响。

### 变更
- **设置页在桌面端明示快捷裁决按钮不可用**：`dsh-app://` 页面无法注册 Service Worker（实测），审批通知的「同意 / 拒绝」按钮渲染不了、自动退回无按钮样式；此前开关本身毫无标注（只有测试按钮的反馈里带一行原始 `bridge` 状态），容易被当成开关坏了。现在设置页在桌面端直接说明这是宿主限制；「测试『审批按钮』」在无桥环境发普通测试通知时也明说按钮渲染不了。
- **测试按钮的反馈文字移到按钮正下方**：此前落在页面最底部（常在视口外），点了测试看不到任何反馈，像「没反应」；无桥 / 开关关闭时的提示也一并放在同一位置。
- `window.__dshNotifyMe.debug()` 新增 `desktop`（生效环境是否桌面端）、`raiseChannel`（`dsh-deeplink` / `window-focus`）、`hostEnv`（设置值）与 `hostEnvDetected`（自动识别结果）。
- 版本号 1.5.1 → 1.5.2；`window.__dshNotifyMe.version` 同步。
- README（中英）同步：设置清单加「运行环境」，新增「桌面端怎么抬窗的 / How the Desktop window gets raised」一节，「点击通知回到对应对话」「审批通知上直接裁决」两条口径与已知限制（桌面端按钮不可用由「未实测」改为实测结论）。

### 测试
- 抬窗通道实测：最小 Electron 44 复刻（`setWindowOpenHandler` / `will-navigate` 与桌面壳同款拦截、不装 `setPermissionRequestHandler`）上，非沙箱 iframe 导航 `dsh://open` 抬起真实 DSH Desktop 窗口（restore + 前台约 0.8s），沙箱 iframe 被拒（Electron GHSA-p2rr-rvmm-c5fp 修复生效），`window.focus()` 不抬（与 issue #9 结论一致）；`dsh://open` 经系统协议回流四轮实测均可靠抬窗。
- `smoke/smoke-test.cjs` 新增桌面抬窗通道用例段：桌面端点通知正文发 `dsh://open` 深链且仍切对话、浏览器端绝不发深链、`hostEnv` 手动覆盖双向生效（强 Web 桌面页不发链、强桌面 Web 页发链）。

## [1.5.1] — 2026-10-04

### 修复
- **「点击通知回到对应对话」在带按钮的审批通知上补齐窗口调度**：这类通知由 Service Worker 弹出，此前 worker 只把点击转告页面，窗口能不能到前台全押在页面消息回调里的 `window.focus()` 上——那段代码不在用户点击的手势上下文里，Windows 前台抢占规则下窗口可能根本抬不起来。现在 worker 在 `notificationclick` 里按规范用 `client.focus()` 调起窗口。
- **多标签页不再互相抢焦点、一起乱切对话**：worker 的点击转信此前广播给所有同源 DSH 标签页，每个开着的标签页都会聚焦自己并各自切对话。现在一次点击只挑一个窗口（优先当前可见的）调起并切对话，其余窗口只收「不导航」的副本、留在原地；「同意 / 拒绝」按钮照旧只裁决、不调窗口。
- 「点击通知回到对应对话」关掉后的承诺在持久通知上也成立：show 时把该设置记进通知 `data`，worker 据此不调任何窗口；旧版本弹出的遗留通知没有该字段，维持此前行为。

### 变更
- 版本号 1.5.0 → 1.5.1；`window.__dshNotifyMe.version` 同步。
- README（中英）同步：「点击通知回到对应对话」补多窗口口径，「工作原理」补 worker 侧的窗口调度说明。

### 测试
- `smoke/smoke-test.cjs` 快捷裁决桥用例补两个 window client 的点击路由断言：点正文只调起可见窗口并只让它切对话（其余客户端收 `navigate: false` 不动）、点正文不裁决；点按钮不调任何窗口也不切对话；`autoFocus` 关掉时通知 `data.focus` 记 `false`、点击既不调窗口也不切对话。

## [1.5.0] — 2026-10-03

### 新增
- **「完成未读」标题标记**：后台会话的回复跑完、你还没打开看的期间，标签页标题前出现 `✅ 回复完成 · …` / `✅ Reply finished · …`，打开该会话（宿主此时清掉未读）或它再次开跑即消失——离开屏幕再回来，一眼看到哪些跑完了。与「需要你」标记可同时出现（「需要你」在前），宿主改写标题后标记基于新标题重建。未读事实取自宿主：`≥ 0.1.6` 用 `sessionStatus` 行的 `completionUnread`（后台会话完成即点亮，打开 / 再次开跑 / 会话消失即清零），旧宿主用列表行的 `completed` 提醒位（选中会话即清零）。静音中的后台子代理会话照旧不标记；「页面打开时也提醒『回复完成』」开关只管通知，不影响标记。
- **「回复完成」通道接上宿主的完成未读标志**：此前只靠 `running` 快照边沿，页面没看见的完成（插件热重载中途、快照把 true→false 合并成一跳、完成发生在绑定之前）就永远漏掉。现在 `sessionStatus` 的 `completionUnread` 级别标志（0.1.6+）负责补漏——每条未读实例只报一次，绑定时已存在的未读也补报一声；边沿与级别标志是同一次完成的两个视角、同刻到达时按短时间窗合并成一声。边沿路径保持不变：当前会话的正文仍带回复摘要，旧宿主照旧。
- 「等你操作」不算完成：一轮带着 plan-review / 提问结束时只走「需要你」提醒，答完也不补「回复完成」马后炮；宿主仍标未读时，标题标记照常挂到你打开会话为止。后台子代理会话的未读照旧静音，解除静音后补报一次。
- `window.__dshNotifyMe.debug()` 新增 `doneUnreadMarked`（当前挂着「完成未读」标记的会话列表）。

### 变更
- 版本号 1.4.0 → 1.5.0；`window.__dshNotifyMe.version` 同步。
- README（中英）同步：「提醒时机」表、「提醒方式」的标题标记说明、「工作原理」的完成未读级别标志两代取源与合并口径。

### 测试
- `smoke/smoke-test.cjs` 新增 completionUnread 用例段：漏报补发、同刻双视角只响一声、绑定前已有的未读只报一次、等输入的停顿不算完成（答完不补马后炮、标记照旧）、当前会话不走未读通道、后台子代理静音与解除静音、页面可见时只留标记不弹通知、双标记叠加与宿主改标题后的重建；legacy 用例补 `completed` 提醒位的标记出现与「选中会话即撤」。
- `smoke/cordis-host-test.mjs` 在真 cordis `sessionStatus` 宿主上补一条走真 store 的完成未读用例：报告一次、标记、不重复、打开即撤。

## [1.4.0] — 2026-10-03

### 新增
- **子代理会话不提醒**（设置页新开关「子代理会话不提醒」，默认开启）：DSH 把每个子代理（subagent）子会话列成独立会话行（`origin: 'subagent'` 加 `parentId`），于是这些子会话的「需要你」与「回复完成」都会照常弹通知——可它们是所属主对话那一轮里的步骤，提醒只是噪音。现在默认静音**后台**子代理会话：列表行评估与 `sessionStatus` 等待通道都跳过「带 `origin: 'subagent'` 且不是当前会话」的行；你正打开着的那个子代理会话不算静音对象，照常提醒（走当前对话的常规规则：页面可见时默认只留标题标记、转后台补发）。主对话自己的提醒不受影响。
- 判定认 `origin` 加「不是当前会话」两条：只有 `parentId`、没有 `origin` 的分支（fork）会话仍是你自己的对话，照常提醒；静音随你打开的会话实时变化——切进某个后台子代理会话，它积压的等待按当前对话的规则补上，切走后重新回到静音范围（标题标记与排队中的通知一并撤下）。静音开关读的是实时配置，切换后下一条事件即生效，不需要重载页面。
- `window.__dshNotifyMe` 配置新增 `ignoreSubagent`（默认 `true`，可用 `setConfig` / `resetConfig` 调整），`debug()` 新增同名字段便于核对。

### 变更
- 版本号 1.3.1 → 1.4.0；`window.__dshNotifyMe.version` 同步。
- README（中英）补上设置页新开关、提醒时机说明、控制台配置示例与工作原理里的子代理口径。
- README（中英）新增「致谢与贡献须知 / Credits & how contributions land」：外部 PR 的署名口径与贡献者名单；「只静音后台子代理、当前打开的照常提醒」这一口径来自 [#8](https://github.com/chromoany/dsh-notify-me/pull/8) 讨论里的建议（收编进 main 的原版是整条静音），本次按该口径改准并由维护者落地。

### 测试
- `smoke/smoke-test.cjs` 新增子代理用例：`ignoreSubagent` 默认值与 `debug()` 字段、后台子代理完成不提醒而普通后台会话照常、后台子代理等待不提醒也不打标题标记、分支（fork）会话仍提醒、关掉开关后子代理的等待与完成重新提醒，以及「当前打开的子代理会话照常提醒」——等待与完成都提醒；后台积压的等待在切进去时按当前对话的规则排队补发，切走则连标题标记与排队通知一起撤下。

## [1.3.1] — 2026-10-03

### 文档
- README 中英补齐 1.1.7 / 1.1.8 起就有、但一直没写进文档的两个设置项：「当前对话不弹通知」（`currentHiddenOnly`）与「点击通知回到对应对话」（`autoFocus`），控制台配置示例同步补 `currentHiddenOnly`；「提醒时机」表的默认口径改为「页面可见也提醒（当前对话除外：默认只留标题标记）」——原表述把当前对话的静默规则漏掉了。
- 措辞去掉 Windows 专属口径：系统通知按「经浏览器弹出，进 Windows 通知中心或 macOS 通知中心」描述，权限提示补 macOS 的 系统设置 → 通知；已知限制新增 macOS 一条——浏览器路径无平台假设，但 DSH Desktop（Electron）的系统通知要求应用已签名（官方 macOS 版是否满足未实测），审批按钮在 macOS 与桌面宿主上的渲染同样未实测，不渲染时自动退回无按钮通知。
- 已知限制补「当前对话不弹通知」按 `document.hidden` 判定的边界（窗口被别的应用完全盖住仍算可见）；开发自检一节补 `cordis-host-test.mjs` 的 cordis 探测路径（含 `~/.dsh/profiles/node_modules` 平铺回退目录）。

### 变更
- 版本号 1.3.0 → 1.3.1；`window.__dshNotifyMe.version` 同步。功能零改动。

## [1.3.0] — 2026-10-03

### 新增
- **审批通知上直接裁决**（设置页新开关「审批通知上直接裁决」，默认开启）：权限审批的系统通知带上「同意 / 拒绝」按钮，点一下就完成裁决，不用切回页面。按钮调的是审批卡片自己的 `PendingApproval.answer('allowed-once' | 'rejected')`——「同意」即「允许一次」，只放行这一次，与卡片上的按钮完全同义；点通知正文仍是 1.1.8 的「回到对应对话」。
- 绕开的是一条浏览器硬限制：`actions` 只属于 Service Worker 弹的持久通知，往 `new Notification()` 里传 `actions` 直接抛 `TypeError`。所以 bundle 一份文件两用：页面里照常注册提醒工厂，同一份字节再注册成 Service Worker，只负责把「点了哪个按钮」（同意 / 拒绝 / 点正文）转告页面（BroadcastChannel 与客户端 postMessage 双通道），裁决本身仍发生在页面里。注册只用本插件自己的单条目 combo URL（`/plugins/??dsh-notify-me/client.js&rev=…`，取自 `__DSH_BOOT__.entries`）——多插件 combo 会在 worker 里执行别家的 factory，注册必挂。
- 按钮通知按交互 key 记账：一条等待一次只认领一张通知；页面里先答掉、或被新请求顶替之后，残留通知上的按钮再点不裁决任何东西，只把通知关掉。请求消失时残留通知一并关闭；带按钮的通知不设 15 秒自动消失，未裁决的审批留在通知中心等你。
- `window.__dshNotifyMe` 新增 `decide(key, outcome)`（按钮的程序化同款，`outcome` 取 `"allowed-once"` / `"rejected"`）与 `test("approval")`（设置页新增「测试『审批按钮』」按钮，一条通知端到端验证按钮链路）；`debug()` 新增 `quickActions` / `bridge`（`active` = 按钮可用，否则给出不可用原因）/ `actionKeys`；`onEvent` 新增 `decision` 事件（`{key, outcome, sessionId}`，测试点击另带 `test: true`）。

### 变更
- 带按钮的审批通知改用 `dsh-notify-me-attention-<key>` 独立标签，多条待审批互不顶掉；提问 / 方案确认沿用原来的 `dsh-notify-me-attention` 标签行为。
- 不支持 Service Worker 的环境（`http://` 局域网地址等）自动退回 1.2.x 的无按钮通知，其余功能不受影响，`debug().bridge` 显示具体原因。
- 版本号 1.2.1 → 1.3.0；`window.__dshNotifyMe.version` 同步。

### 测试
- `smoke/smoke-test.cjs` 新增快捷裁决桥用例，把 bundle 的两半都在同一套件里跑起来（worker 半侧执行在 worker 形状的 vm 上下文，页面半侧走常规桩，两边用同一个 BroadcastChannel 桩对接）：单条目 combo URL 注册、按钮文案与 `data` 携带 key/会话、点「同意」→ `answer('allowed-once')`、点「拒绝」→ `answer('rejected')`、陈旧 key 与未知 key 一律不裁决、页面里先答掉后残留按钮失效、`quickActions` 关闭或无 Service Worker 时退回普通通知且不带 `actions`（构造函数带它会抛 `TypeError`）、测试按钮走完整 worker 链路。
- `smoke/cordis-host-test.mjs` 在 `sessionStatus` 宿主上补真 cordis 语义的裁决用例：`decide()` 经 `ctx.get("uiSession")` 找到活着的交互并调它的 `answer()`，重复裁决与未知 key 拒绝，标记随之释放。

### 已知限制
- 按钮要 Service Worker：`http://127.0.0.1`、`https` 可用，`http://192.168.x.x` 这类局域网地址不行；DSH Desktop（Electron）里按钮能否渲染未实测，不渲染时按上述降级走无按钮通知。

## [1.2.1] — 2026-10-03

### 修复
- **提示音叠着响两声**：`new Notification(...)` 没带 `silent: true`，平台自带通知音与插件自己的 WebAudio 提示音各响一遍。现在通知一律静音，声音统一由插件承担（attention / done 两种音型、音量设置不变）；设置页「提示音」关掉即完全安静。

### 变更
- `smoke/cordis-host-test.mjs` 借用 cordis 的探测路径补上 `~/.dsh/profiles/node_modules`（`healProfilesModuleFallback` 维护的平铺回退目录）：此前只探测 `profiles/web/node_modules`，多数机器上最强的那套真 cordis 端到端用例会静默跳过。

## [1.2.0] — 2026-09-30

### 修复
- **`0.1.6-alpha.2` 及以后（含 `0.2.0-rc.2`）宿主上「模型需要你操作」整条通道再次静默失效**：上游把待办交互从 `uiSession.pendingInteractions`（`Map<sessionId, interaction>`）搬进了 `uiSession.sessionStatus`（`Map<sessionId, {running, pendingInteraction, completionUnread}>`），旧 store 在新宿主上根本不存在——插件读不到就静默不提醒（审批卡片出现、模型停下，系统通知/提示音/标题标记全无；而「回复完成」与设置页测试按钮照常，现象与 1.1.5 那次一模一样）。现按宿主代际自动选源：`≥ 0.1.6-alpha.2` 绑定 `sessionStatus`，`0.1.2 .. 0.1.5` 仍用 `pendingInteractions`，`≤ 0.1.1` 仍走控制器快照；`window.__dshNotifyMe.debug()` 新增 `uiSessionSource`，直接显示这条通道绑的是哪个来源。
- **`0.1.6` 及以后的宿主上认不出「当前会话」**：会话列表快照不再有 `current`（`SessionListState` 只剩 `ids / byId / phase / projectionsBySession`），于是当前会话面（face）订阅从未建立、`onListChanged()` 还把当前会话当成后台会话评估——后果是 1.1.7 的「当前对话不弹通知」规则失效（审批卡片就在屏幕上，Toast 仍会盖上去），标签页标记的归属也随之错位。现在按宿主自己的口径推导：有 `current` 用它，没有就取 `retainedBy.mainView > 0` 的那一行（与内置 `DocumentTitle` / `ui-workspace` / `ui-session` 的判定一致）。
- **`0.1.6` 及以后点通知切不回对应会话**：`sessions.open(id)` 已被移除，导航改由 `uiWorkspace.openSession(id)` 承担；插件现在两个都试（`open` 优先，旧宿主行为不变），会话已不在列表时依旧不调用。`debug()` 新增 `currentSession` 便于核对。

### 变更
- 提醒语义在适配后原样保持（1.1.x 既有逻辑，不是新行为）：同一会话里等待被替换成新 key 时旧的标题标记随之释放，等待消失（`pendingInteraction` 变 `null`）时按 key 释放标记，重复通知不重复提醒。
- `peerDependencies` 放宽为 `^0.1.0-rc.6 || ^0.1.1-rc.2 || ^0.1.2-rc.1 || ^0.1.5-rc.1 || >=0.1.6-alpha.2 <0.2.0-0 || >=0.2.0-rc.1 <0.3.0-0`：原范围在 `0.2.0-rc.2` 上被 `evaluatePluginCompatibility` 判为不兼容，`dsh plugin add` 会拒绝并回滚安装（`0.3` 线仍被拒）。`dsh.compatibility.dshReleases` 增加 `0.2.0-rc.2: compatible`。范围对未实测的 `0.2.x` 正式版同样放行，是否兼容以 `dshReleases` 的实测声明为准。
- 版本号 1.1.8 → 1.2.0（新宿主代际）；`window.__dshNotifyMe.version` 同步。
- 设置页字典注册改为把 `locale.register()` 返回的 disposer 交给 `ctx.effect`（与官方 `ui-approval` 写法一致），客户端插件 HMR 重载时不会因「同名 namespace 已注册」而丢掉设置页。
- `uiSession` 绑定的诊断降噪：真实 `0.2.0-rc.2` 页面上每次加载都会出现的那条 `uiSession is provided but not reachable` 警告其实是**启动竞态**（本插件的客户端条目常早于 `ui-session` 条目激活，此时 `ctx.get()` 按 cordis 的严格语义拿不到尚未激活的服务），并非缺陷。现在只有**能拿到服务实例、但它既没有 `sessionStatus` 也没有 `pendingInteractions`** 时才打一条警告（并提示附上 `debug()` 输出）；「还没可见」保持安静，由 1.5s 重试定时器接管，`debug().uiSessionNote` 仍可查。

### 测试
- `smoke/smoke-test.cjs` 增加第三代宿主用例（`uiSession.sessionStatus`、列表无 `current`、无 `sessions.open`）：审批/提问/方案确认文案与详情、去重、等待消失释放标记、挂载前已存在的等待提醒一次、当前对话静默 + 转后台补发、后台会话前台提醒、主开关、`retainedBy.mainView` 推导当前会话、点通知走 `uiWorkspace.openSession`、会话已消失不打开。
- `smoke/cordis-host-test.mjs` 增加真 cordis 的 `sessionStatus` 宿主（兄弟插件提供 `sessionStatus` 与 `uiWorkspace`，`sessions` 不带 `open`）：断言订阅绑到 `sessionStatus`、审批只提醒一次且正文带工具名 + 理由、标题标记设置与释放、点通知调用 `uiWorkspace.openSession`。原有 `pendingInteractions` 宿主与无 `uiSession` 的旧宿主用例保留。
- 自检命令补 `DSH_CORDIS_PATH`：源码 checkout 里没有 profile 依赖时，用它把 `cordis-host-test.mjs` 指向 checkout 内的 `vendor/cordis/lib/index.js`（否则该用例按设计跳过）。

### 已知限制
- `≥ 0.1.6`（含 `0.2.0-rc.2`）的「回复完成」提醒正文不再附带回复摘要：宿主快照不再提供 `nodes`，摘要取不到；提醒本身照常触发。

## [1.1.8] — 2026-09-24

### 新增
- **点通知直接回到那条对话**：系统通知现在带着它所属的会话 id，点一下就用 `sessions.open(id)` 把那个会话切成当前会话——以前只把 DSH 窗口带到前台，还得自己找是哪条在等。若该会话已经不在列表里则不调用（`open()` 对未知 id 会直接抛错），点击仍会把窗口带到前台。
- `onEvent` 回调的 payload 增加 `sessionId`。

### 变更
- 设置项「点击通知把 DSH 切回前台」改为「点击通知回到对应对话」并补上说明；关掉后点击通知依然不做任何事。
- 顺手加固 `canToast()`：某些策略下 `Notification` 存在但读 `permission` 会抛错，原来会把整条投递链（连 `onEvent` 一起）打断，现在只在确认不了权限时按「不能弹」处理。
- 测试：两个套件各补「点击通知 → 宿主收到 `open(该会话)`」与「会话已消失 → 不调用 `open`」的用例。

## [1.1.7] — 2026-09-24

### 新增
- **当前对话的「需要你」提醒不再弹通知**（设置页新开关，默认开启）：当等待就发生在你正看着的那个对话里、且页面在前台时，只保留标签页标记，不弹系统通知、不响提示音——审批卡片本来就在屏幕上，Toast 只会盖住它。页面一转到后台，被压下的那条提醒立刻补发；若在补发之前你已经处理掉了，它随之作废。
- `window.__dshNotifyMe.debug()` 增加 `currentHiddenOnly` 与 `quietedKeys`（当前被压下、等着补发的提醒 key）。

### 变更
- 页面可见时**其它会话**（后台会话）的等待照常提醒，不受这条规则影响；把开关关掉即恢复 1.1.6 的行为。
- 测试：`smoke/smoke-test.cjs` 与 `smoke/cordis-host-test.mjs` 各补用例——「当前会话 + 前台 → 静默并排队」「转后台 → 补发一次」「当前会话 + 前台 + 已处理 → 不补发」「后台会话 + 前台 → 照常提醒」，并在两代宿主（`uiSession` 路径与 controller 路径）上都覆盖。

## [1.1.6] — 2026-09-24

### 修复
- **1.1.5 的「模型在等你操作」修复在真机上从未生效**（现象与 1.1.5 条目描述的一模一样：审批卡片出现、模型停下等待时，没有系统通知、没有提示音、标签页标题也不变；而「回复完成」提醒和设置页的测试按钮一切正常）。根因是**取服务的方式**：`bindUiSession()` 用 `rootCtx.uiSession` 属性读取，而 **cordis 4 只解析写在插件 `inject` 映射里的服务名**，其余名字一律抛 `cannot get property "uiSession" without inject`——同一 fiber 的兄弟条目（`dsh-client-ui-session`）提供的服务不会出现在祖先 store 里，属性查找必然落空；外层那个 `try/catch` 把这个异常吞成 `svc = null`，订阅永不建立，而 `0.1.2+` 的旧快照路径已经没有 `pending` 可用，待办提醒因此全程哑火。
  - 改用 **`ctx.get("uiSession")`**：这是 cordis 明文的「无需 inject 读取服务」通道；`ctx.reflect.get()` 与属性读取保留为该 API 之前的兜底。服务实例被换掉时（插件 HMR）也会重新绑定，而不是抱着旧 store 的失效订阅。
  - **仍然不把 `uiSession` 写进 `inject`**：那会让本插件在所有 `0.1.2-alpha.2` 之前的宿主上永远停在 `pending`（1.1.4 踩过的坑），而 cordis 的 `inject` 只有「必需」一种语义，没有可选依赖。

### 新增
- **`window.__dshNotifyMe.debug()`**：输出当前绑定状态（`uiSession: bound|unbound`、失败原因 `uiSessionNote`、会话基线与待办基线数量、已提醒 key、通知权限、页面可见性、最后一次提醒时刻）。这条链路失败时原本没有任何可见信号，排查只能翻宿主源码——这正是本次要补上的东西。
- 服务「已被某个条目提供、却拿不到」时打一条 `console.warn`；旧宿主根本没有该服务属于正常情况，保持安静。

### 变更
- 新增 `smoke/cordis-host-test.mjs`：用**真正的 cordis 4** 起根上下文、由兄弟插件提供 `uiSession`，把 `lib/client.js` 真身挂上去端到端验证。先断言宿主语义本身（属性读取必抛 `without inject`、`ctx.get()` 必能解析），再驱动一次 `approval` 交互，断言弹出提醒（标题「DSH · 审批请求」、正文带 `toolName · reason`）、标题标记、同 key 不重复、交互消失后释放标记；最后再跑一遍无 `uiSession` 的旧宿主路径。找不到本机 DSH 安装时自动跳过。
- `npm test` 现在依次跑 `smoke/smoke-test.cjs` 与 `smoke/cordis-host-test.mjs`。

### 更正
- 1.1.5 条目里「本版改为订阅该 store」的结论不成立：订阅从未建立。1.1.5 的测试之所以通过，是因为 `smoke/smoke-test.cjs` 传入的是**手写假 ctx（普通对象）**，`ctx.uiSession` 属性读取不经过 cordis 的 inject 门控——假 ctx 上的成功掩盖了真宿主上的失败。教训：用真宿主语义的 ctx 跑插件真身，比手写桩更能说明问题。

### 文档
- 新增 `docs/listing.md`：记录各插件目录/市场的收录方式（提交物、合并方式），以及本插件当前的收录状态；并记下 `awesome-dsh-plugin` 站点构建失败的排查入口（`build-site.yml` 最近一次运行 / issue #4731）。
- issue #1 / #2 报告的「等待审批 / 提问 / 方案确认不提醒」：1.1.5 判对了病因、开错了药（见上），1.1.6 才是真正生效的修复。

## [1.1.5] — 2026-09-14

### 修复
- **「模型在等你操作」这一路提醒在 DSH `0.1.2-alpha.2` 及以后的运行时上完全不触发**（现象：审批卡片出现、模型停下等待时，没有系统通知、没有提示音、标签页标题也不变；而「回复完成」提醒一直正常）。根因是两个待办数据源同时被上游搬走：
  - 选中会话的快照 —— `SessionSnapshot.pending` 已不存在（0.1.2-alpha.2 起只剩 `queue / pendingSubmissions / running / …`）；
  - 会话列表行摘要 —— `SessionSummary.pendingInteraction` 已不存在（只剩 `running / completed`）。

  待办交互改为由 `dsh-client-ui-approval` / `dsh-client-ui-user-questions` 经 `ctx.uiSession.registerPendingInteraction()` 发布到**独立 store** `ctx.uiSession.pendingInteractions`（`Map<sessionId, interaction>`，`interaction.kind` 为 `approval | question | plan-review`）。本版改为订阅该 store：新出现的交互弹一次提醒（`PendingApproval` 取 `toolName` / `reason`，`PendingQuestion` 取 `questions[0].question`），交互消失时释放标签页标记，挂载时已存在的等待也提醒一次。
  - **为什么不把 `uiSession` 写进 `inject`**：客户端条目的 `inject` 是**硬门控**——服务不存在时条目会永远停在 `pending`，而 web 启动断言会因「有条目未激活」直接抛错（这正是 1.1.3/1.1.4 两次踩过的坑）。`uiSession` 只存在于 `0.1.2-alpha.2` 及以后，写进 `inject` 会让本插件在 `0.1.1-rc.2` 上彻底失效。因此改为**惰性查找**：拿得到就订阅交互 store，拿不到就静默走旧的快照路径，两代宿主都保留完整功能。
  - 保留 `@deepseek-ai/dsh-client-ui-session` 在 `dsh.client.inject` 中（它是客户端加载图里的 bundle 条目，与服务门控无关）；实测该条目在加载图顺序上位于 `@deepseek-ai/dsh-client-ui-session` 之后（54 个条目中第 44 位 vs 第 10 位），且官方 `dsh-client-ui-approval` / `dsh-client-ui-user-questions` / `dsh-client-ui-open-in-app` / `dsh-client-ui-layout` 等同样以 `"uiSession"` 为服务依赖。

### 变更
- 两条来源同时可用时按交互 key 去重：同一次等待只提醒一次、也只有一个标签页标记；标题标记的归属固定给交互 store（可用时），避免两路各记一个标记。
- 测试：`smoke/smoke-test.cjs` 拆成**两代宿主**各跑一遍——旧宿主（无 `uiSession`，快照带 `pending`）与新宿主（`uiSession.pendingInteractions`），新增「重复通知不重复提醒」「挂载前已存在的等待仍提醒一次」「多会话并发等待各提醒一次并逐个释放标记」「两路去重」「主开关关闭时交互通道同样静音」等回归用例。

## [1.1.4] — 2026-09-13

### 修复
- **插件在 DSH `0.1.2-rc.1` 及以后的运行时上一直没有真正激活**（表现为：桌面端/网页端都不弹提醒、设置里也没有「通知提醒」分区，而启动清单里又能看到条目）。根因是 `dsh.client.inject` 里残留了 `@deepseek-ai/dsh-client-runtime`：该包从 `0.1.2-rc.1` 起已从官方客户端依赖图移除（`sessions` 服务改由 `@deepseek-ai/dsh-client-ui-session` 提供），而客户端条目的 `inject` 目标是**硬门控**——解析不到就停在 `pending (waiting for services: …)`，`apply` 永不执行。1.1.3 为兼容 0.1.0/0.1.1 线而保留该条目，正是这一处让插件在 0.1.2-rc.1 起的版本上全程哑火。
- 相应地，`dsh.client.inject` 现在只保留 `@deepseek-ai/dsh-client-ui-session` / `@deepseek-ai/dsh-client-locale` / `@deepseek-ai/dsh-client-ui-conversation` 三个官方包。

### 变更
- 兼容声明补到实测激活的 `0.1.5-rc.1` / `0.1.5-rc.2`（DSH Desktop 2.0.9 内置 0.1.5-rc.2 线）；`peerDependencies` 范围同步放宽到 `^0.1.5-rc.1`。
- 兼容性验证口径改为**「插件真的激活」**：在独立 `DSH_HOME` + 独立 profile 里启动目标版本，检查设置页出现本插件注册的「通知提醒」分区，而不只是看启动清单里有没有这个条目。

### 更正
- 1.1.3 的验证记录不成立：当时只确认了「条目进入 `__DSH_BOOT__`、`/plugins/??dsh-notify-me/client.js` 返回 200」，**没有验证插件是否被激活**，因此 `0.1.2-rc.1: compatible` 的声明与事实不符（该版本上插件同样被同一处 inject 门控）。同版条目里「原条目保留，供 0.1.0/0.1.1 线使用」的判断作废——保留即致命。

## [1.1.3] — 2026-09-09

### 新增
- **逐版本兼容声明**：`package.json` 增加 `dsh.compatibility.dshReleases`，声明 `0.1.1-rc.2` 与 `0.1.2-rc.1` 为 `compatible`（DSH-Store 目录用该矩阵决定条目是否保持上架）。
- **0.1.2-rc.1 实测记录**：用独立的 `DSH_HOME` + 临时 profile 启动 0.1.2-rc.1 的 web 应用，插件客户端模块进入 `__DSH_BOOT__`（47 个条目之一），`/plugins/??dsh-notify-me/client.js` 返回 200 且按 `__ModuleLoader__.load` 注册；运行时需要的 `sessions`（0.1.2 起由 `dsh-client-ui-session` 提供）、`locale` 与 `slots`（`dsh-client-locale`）三个服务均存在。

### 变更
- `dsh.client.inject` 补上 `@deepseek-ai/dsh-client-ui-session`：0.1.2-rc.1 已移除 `@deepseek-ai/dsh-client-runtime`，`sessions` 服务改由前者提供（原条目保留，供 0.1.0/0.1.1 线使用）。
- `peerDependencies` 由 `@deepseek-ai/dsh-client-runtime` 改为实际依赖的 `@deepseek-ai/dsh-client-locale`，范围扩到 `^0.1.2-rc.1`；仍为 optional。

## [1.1.2] — 2026-09-08

### 变更
- **README 新增「为什么需要它」**（中英双语）：把定位写清楚——不开完整访问要付「等待」成本，开了要付「不可逆风险」成本；插件把「监督」与「守在屏幕前」解耦，**让你敢不开完整访问**，并注明它不降低 full access 本身的权限风险（它不是沙箱）。
- README 预览图改用绝对地址：`docs/` 不在发布文件集内，相对路径在 npm 页面会裂；简体版补齐 bundle 体积 badge，与英文版对齐。
- 中文正文标点统一：半角 `;` → `；`，直引号 `"…"` → `「…」`。
- 仓库新增 `.gitignore`（`node_modules/`、`.npm-cache/`、`*.tgz`）。

### 修复
- `window.__dshNotifyMe.version` 与包版本脱节（停在 `0.2.0`），现随 `package.json` 同步为 `1.1.2`。
- `CHANGELOG` 1.0.0 条目中的字面量 `\n`（页面上会渲染成 "\n"）改为真实换行；1.0.1 条目英文措辞自相矛盾处修正；版本链接修正为真实存在的目标（1.0.0 / 1.0.1 没有对应 git tag，原链接 404）。

## [1.1.1] — 2026-09-08

### Fixed
- **测试按钮不再被「页面打开时也提醒」开关吞掉**：页面可见且「回复完成」保持默认（仅后台提醒）时，点「测试「回复完成」」现在会正常弹出提醒——测试路径改为绕过可见性规则（只受主开关与浏览器通知权限影响），并补上对应的回归用例。
- 「需要你」测试提醒的标签页标记约 6 秒后自动消失，不再留下一个看起来像「真有待办」的常驻标记。

## [1.1.0] — 2026-09-08

### Added
- **设置入口**：DSH web 的 **设置 → 通知提醒** 新增独立设置页（`settings.section` 槽位，浏览器半身可选 React 呈现，缺失能力时自动降级为纯提醒）：主开关、系统通知/提示音/音量、两种场景的可见时提醒开关、点击通知聚焦开关，以及 **通知语言**（跟随界面 / 简体中文 / English）与一键测试、恢复默认。
- **通知语言**：提醒文案（通知标题/正文/`🔔 …` 标题标记）不再硬编码中文——`language` 配置支持 `auto`（跟随 DSH 界面语言）/ `zh` / `en`；页面重新加载后按需即时解析。
- **总开关**：`enabled` 配置（默认开），关闭后不发通知、不响铃、不改标签页标题。
- **可发现性**：`package.json` 新增中英关键词（消息提醒 / 可操作提醒 / 桌面通知 / 需要你操作 / 回复完成提醒 / 后台完成提醒 / desktop-notification / message-alert / approval-alert 等），description 与 README 首页同步补齐搜索词。

### Changed
- `lib/client.js` 重写：提醒核心保持零第三方依赖与自包含；新增语言解析/多语言文案表与可选 Settings 页面（依赖 `slots`/`locale`/`react`，注册前做能力守卫）。
- 冒烟测试扩展：覆盖主开关、`language` 中英切换后的通知文案与标题标记、`resetConfig` 恢复新增默认项。

## 1.0.1 — 2026-09-08

### Changed
- README is now a **Simplified-Chinese-primary** homepage (`README.md`) with a parallel English version (`README.en.md`) and this changelog, mirroring the ecosystem's documentation conventions.
- `package.json`: added `publishConfig.access: public`, `repository`/`homepage`/`bugs` links, and added `README.en.md` + `CHANGELOG.md` to the published `files` set.

## 1.0.0 — 2026-09-08

### Added
- First release. Browser-layer desktop reminder plugin for the DeepSeek Harness web UI.
- 🔔 **Needs-your-input alerts**: fires on new pending interactions — sandbox `approval`, `plan-review`, and `question` (`ask_user_question`) — with toast + sound + `🔔 需要你 ·` tab-title marker (alerts even while the page is visible).
- ✅ **Reply-finished alerts**: detects the selected session's `running: true → false` edge (and background sessions' completion) — toast + sound, by default only while the page is hidden/backgrounded.
- Clicking a toast focuses the DSH window.
- Zero-UI, zero-server-logic: pure client-side bundle subscribing to the `sessions` service; preferences in `localStorage`; auditable, self-contained code (`<20 KB` at 1.0.0).
- Offline smoke test (`smoke/smoke-test.cjs`) covering the alert state machine.
- Screenshot + `screenshots.json` for the plugin-market page; UI preview shown in the README.

<!-- versions -->
> 1.0.0 与 1.0.1 早于本仓库的 GitHub 标签历史（tag 从 `v1.1.0` 起，且 npm 上只有 1.0.0 / 1.1.0 / 1.1.1），故不附链接。

[1.1.4]: https://github.com/chromoany/dsh-notify-me/compare/v1.1.3...v1.1.4
[1.1.3]: https://github.com/chromoany/dsh-notify-me/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/chromoany/dsh-notify-me/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/chromoany/dsh-notify-me/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/chromoany/dsh-notify-me/releases/tag/v1.1.0
