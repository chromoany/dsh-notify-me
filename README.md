<div align="center">

<img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/brand/header.jpg" width="100%" alt="仓库头图：深色桌面上亮起的铃铛标志，标题 dsh-notify-me，副标题 Step away. Stay informed.">

<h1 align="center">dsh-notify-me</h1>

**离开 DSH 页面，也能及时知道何时需要回来。**

简体中文 | [繁體中文](docs/README.zh-TW.md) | [English](docs/README.en.md) | [Русский](docs/README.ru.md)

[![npm version](https://img.shields.io/npm/v/dsh-notify-me?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/dsh-notify-me)
[![npm downloads](https://img.shields.io/npm/dm/dsh-notify-me?style=flat-square&label=downloads%2Fmonth&color=1F883D)](https://www.npmjs.com/package/dsh-notify-me)
[![npm downloads total](https://img.shields.io/npm/dt/dsh-notify-me?style=flat-square&label=downloads%20total&color=1F883D)](https://www.npmjs.com/package/dsh-notify-me)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![test](https://github.com/chromoany/dsh-notify-me/actions/workflows/test.yml/badge.svg)](https://github.com/chromoany/dsh-notify-me/actions/workflows/test.yml)
[![DSH Web and Desktop](https://img.shields.io/badge/DSH-Web%20%7C%20Desktop-blue?style=flat-square)](#安装)
[![Package size](https://img.shields.io/npm/unpacked-size/dsh-notify-me?style=flat-square&label=package%20size)](https://www.npmjs.com/package/dsh-notify-me)
[![DSH Compatibility](https://img.shields.io/badge/DSH-%E5%B7%B2%E9%80%82%E9%85%8D%200.4.0--alpha.1%20Web%20%2F%20Desktop-6366f1.svg?style=flat-square)](#兼容性)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

</div>

[效果预览](#效果预览) · [安装](#安装) · [首次验证](#首次验证) · [提醒时机](#提醒时机) · [配置](#在-dsh-设置里改配置) · [提醒渠道](#提醒渠道) · [兼容性](#兼容性) · [已知限制](#已知限制) · [更新日志](CHANGELOG.md)

DSH Web / Desktop 的通知插件，让你敢不开完整访问，也不必一直守着页面。

- **需要你操作时**：审批、方案确认、提问，用通知、提示音和标题标记提醒。
- **后台回复完成时**：及时回来查看结果，点击通知可回到对应对话；提醒时机可选「仅后台 / 仅当前对话静默 / 总是提醒 / 从不提醒」。
- **人走开但窗口没走**：窗口留在最前台、人却离开座位，超过 3 分钟没有输入也算离开，该提醒的照常提醒；收到的那条通知不会在你回来之前自己消失，一回到页面（点任务栏、Alt+Tab、点通知都算）就收起（想让它在回到页面后继续留着，打开「回到页面也保留提醒」）。
- **离开电脑时**：可选转发到 Discord、Bark、Gotify、飞书群机器人、Server酱、WxPusher、Telegram 或自己的 Webhook。
- **不用盯着侧栏**：任务栏 / Dock 图标带角标，显示还有几个对话在等你（默认开）；打开对话、答掉等待或把它静音，数字就自己降下去，平台没有角标接口时不画。
- **找到是谁在等你**：侧栏的「待处理」页把有待答请求或回复完成但未读的对话列在一起，标出是待审批、待确认方案、待回答还是回复已完成，以及它所属的工作区；点一行或「打开下一个」就回到对应对话，静音或已归档的会话不会出现。
- **连页面都关掉时**：可选让宿主进程兜底——页面不在时宿主继续把「需要你操作」「回复完成」推到你的网关；也可以只开同源中继，让页面够到要认证的网关。两项默认关，配置写在 profile 的 patch 层（见[页面关闭后：宿主侧兜底与同源中继](#页面关闭后宿主侧兜底与同源中继)）。

## 效果预览

![Windows 上经 Edge 显示的 DSH 普通通知，未包含审批按钮](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/notify-toast.png)

*普通通知示例 · Windows / Edge · 不含审批按钮。* [查看原图](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/notify-toast.png)

<details>
<summary>展开设置界面预览</summary>

![通知提醒设置页：页眉、提醒方式、什么时候提醒、会话静音、试一试与折叠的高级设置](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/settings-zh.png)

只截插件自己的面板（真实组件，与宿主同款深色主题），不带 DSH 左侧导航栏；每行说明在鼠标停在标题文字上时才出现，所以这里只看到标题。（截于 1.28.10。）

</details>

> **macOS 桌面端（DSH Desktop）** 的系统通知由宿主拉起的小助手 `DSH Notify.app` 发出。npm 包自带编好的通用版（Apple Silicon 与 Intel 通用），不用自己编译，若系统设置中出现 DSH Notify 条目，可在其中允许通知；若系统直接拒绝授权且无条目，见下方已知限制（见 [macOS 桌面端怎么发系统通知](#macos-桌面端怎么发系统通知)）。

> 页面或桌面应用需保持运行（后台 / 最小化可以）；系统通知需要通知权限。审批按钮在 Web 与 Windows 桌面端（Windows 11 / 10）可用，macOS 桌面端与没有 Service Worker 的页面点通知回对话里裁决（见[提醒渠道](#提醒渠道)）。开启宿主侧兜底后，页面关闭仍能收到外部推送——本地通知与审批按钮仍要页面在。

## 安装

推荐使用 DSH `0.2.0-rc.1` 及以上版本。DSH `0.4.0-alpha.1` 需要插件 `1.28.17` 或更新版本。具体范围见 `package.json` 的 `peerDependencies`，实测版本见[兼容性](#兼容性)。插件要求 Node 18 及以上，DSH 0.3.0 和 0.4.0-alpha.1 的命令行要求 `^24.22.3 || >=26.13.1`。

### DSH Web

已安装 DSH CLI 的用户，在终端执行：

```sh
# 安装并自动挂载进 web profile
dsh plugin --profile web add dsh-notify-me
```

重启 `dsh web`，然后硬刷新页面（Windows / Linux 是 Ctrl+Shift+R，macOS 是 Cmd+Shift+R）。如果你使用其他 Web profile，请把命令中的 `web` 换成实际名称。

### DSH Desktop

1. 在桌面应用打开 **插件 → 添加插件**。
2. 输入 npm 包名 `dsh-notify-me`，按应用提示完成安装，并确认插件已启用。
3. 完全退出并重新启动 DSH Desktop，使插件加载。

桌面端的 `desktop` profile 由 Electron 应用管理；不要把上面的 Web 命令改成 `--profile desktop`，CLI 会拒绝此操作。安装到 Web profile 也不会自动安装到桌面端。

## 首次验证

1. 在 DSH 页面上点击一次，按提示允许通知；若此前拒绝过，在浏览器站点设置中允许通知。操作系统也需要允许对应浏览器 / DSH Desktop 显示通知。
2. 打开 **设置 → 通知提醒**，确认出现该分区及底部插件版本号，保持「启用提醒」「提示音」开启。
3. 点击设置页的「测试『回复完成』」按钮：应出现一条测试通知，并按当前音效设置播放声音。这个本地测试不会转发到外部通知端点，也不受「窗口在前台时也提醒」开关限制。

Web 用户可再测审批按钮，通知上会带「同意 / 拒绝」。Windows 桌面端由宿主发原生 Toast，同样带按钮，左右顺序与 dsh 审批卡一致（拒绝在左、同意在右），build 19041 及以上的 Windows 还会给两个按钮上红 / 绿两色——按钮与正文点击都由 Toast 挂的 COM 激活器接住（见[下文](#windows-桌面端怎么发带按钮的通知)）；macOS 桌面端只发普通通知（渠道差异见[提醒渠道](#提醒渠道)）。

<details>
<summary>控制台验证（可选）</summary>

支持 DevTools 的环境也可执行：

```js
window.__dshNotifyMe.test("done")        // 「完成」示例
window.__dshNotifyMe.test("attention")   // 「需要你」示例
window.__dshNotifyMe.test("approval")    // Web 桥可用、或 Windows 桌面宿主原生 Toast 时带「同意 / 拒绝」按钮；macOS 桌面与无桥环境只发普通通知
window.__dshNotifyMe.debug()             // 通道：bridge（active = 按钮可用）、lastToastChannel（sw-actions / constructor / worker / refused / 原生）、lastToastReject（平台拒发原文）、displayMode（standalone = 装成应用后的窗口）、bridgeRetried（注册重试过没有）
                                         // 平台：raiseChannel / raiseLast（抬窗）、winNative / winNativeLast、macNative / macNativeLast、hostBridge、configStored
                                         // 眼前：onScreenSession（被侧栏页盖住时 null）、mainPanel（盖住它的是哪个页）
                                         // 通知去留：toastsLive / toastsWithdrawn / lastToastWithdrawAt（还挂着几条 / 累计收起几条 / 最后一次的时间）
```

</details>

没有测试通知时，先检查：通知权限是否被拒绝（在页面上点一下 → 选「允许」；或地址栏锁 → 站点设置 → 通知 → 允许 → 刷新）、装完没重启 DSH、系统设置里浏览器通知被关。

要是**设置里压根没有「通知提醒」这一栏**，控制台里 `window.__dshNotifyMe` 也是 `undefined`，那是客户端半身根本没加载——1.21.4 及更早在部分宿主上会这样，页面不会有任何报错（[#44](https://github.com/chromoany/dsh-notify-me/issues/44)）。把插件升到 1.21.6 以上再重启 DSH 即可。

## 为什么需要它

- **不开完整访问（`workspace-write` + ask）**：保留事前审批，但错过请求会让 agent 等待。
- **开完整访问（full access）**：减少审批打断，同时放弃事前拦截能力。

dsh-notify-me 把「监督」和「守在屏幕前」解耦：只在真的出现决策点（审批 / 方案确认 / 提问）或回复跑完时，才用系统通知把你叫回来——**让你敢不开完整访问**，不必靠放弃拦截能力来换效率。它不降低 full access 本身的权限风险（它不是沙箱），只是减少 ask 模式下因错过审批而产生的等待。

## 提醒时机

| 事件 | 默认行为 |
| --- | --- |
| 🔔 需要你操作 | 页面可见也提醒；当前对话只留标题标记 |
| ✅ 回复完成 | 页面隐藏 / 后台时提醒（可选「仅当前对话静默 / 总是提醒 / 从不提醒」） |

**需要你操作**包括审批请求、方案待确认（plan review）和提问（`ask_user_question`）。带按钮的快速裁决不是每个渠道都有；点不动按钮时，点通知回到对话里裁决，各渠道的差别见[提醒渠道](#提醒渠道)。

拿不到带按钮的通道时（Service Worker 没能注册等），1.28.9 起审批通知的正文末尾会补一句「（点开通知回到对话里裁决）」，点开仍回到对应对话；有真按钮的通道不加这句。装成应用的窗口（PWA）是例外：1.28.10 起即便按钮画得出来也一律补这句——那里冷启动注册失败过一次就整场没有按钮（同一版起，第一条需要按钮的审批会重试一次注册），而平台究竟有没有把按钮画出来，页面侧确认不了。

侧栏切到插件页这类页面时，对话不再算「在你眼前」：提醒照常发，「当前对话不弹通知」也不再压它。宿主在这种状态下不会点亮列表里的完成未读绿点——那份标记由宿主的 `isMain` 判定写，插件改不了（[#79](https://github.com/chromoany/dsh-notify-me/issues/79)）。

**回复完成**也覆盖后台会话；完成但还没看时，标题带 `✅ 回复完成 ·` 标记，打开对应会话即撤。标题标记不受提醒策略限制。

通知正文的第一行是会话标题：当前正在看的会话和其他会话一样显示自己的标题，只有宿主还没给出标题的新会话才用「当前对话」占位符兜底。

> **主对话**还有直属子代理在运行时，本轮不发「回复完成」通知。子代理全部结束后，等主对话再完成一轮，才按你的设置提醒。不会补发上一轮的通知。
>
> **子代理会话**在后台时默认静音，当前打开的子代理会话照常提醒。关闭「子代理会话不提醒」只会恢复子代理自己的提醒，不影响主对话的判断。

## 在 DSH 设置里改配置

打开 **设置 → 通知提醒**。页面按「提醒方式 → 什么时候提醒 → 试一试」三段排开，不常改的收进底部「高级设置」，点一下展开。每行只写标题，具体说明在鼠标停在标题文字上时弹出的小方框里（只有标题本身触发布局，整行空白处不会弹；触屏或键盘操作时留一份隐藏文本给读屏）。带 ▸ 的行点一下展开子项。

### 提醒方式

- **启用提醒** 总开关：关闭后不弹通知、不响提示音，也不改标签页标题；
- **提示音 / 音量**：开关直接切；音量滑块收在该行里，点一下标题（▸ 变成 ▾）展开。具体播什么由「高级设置 → 音效来源」决定；
- **审批通知上直接裁决**（默认开）：审批带「同意 / 拒绝」，点一下即完成裁决，不用切回页面。按钮由谁提供取决于渠道——Web 是带按钮的系统通知，Windows 桌面端是宿主发的原生 Toast，1.28.3 起顺序与页内卡片一致（拒绝在左）；macOS 桌面端注册不了 Service Worker，点通知回到对话里裁决。设置页「试一试」下面那行会如实说明当前环境能不能给按钮。

### 什么时候提醒

- **窗口在前台时也提醒「需要你」**（默认开）：关掉后只有窗口转到后台才提醒；
- **前台也提醒（一键）**（默认关）：一次把下面三项调成「前台也提醒」——「窗口在前台时也提醒『需要你』」打开、「当前对话不弹通知」关掉、「回复完成」设为「总是提醒」。它不新增存储键，只是那三项的派生视图：三项任一被单独改动，这一行会跟着变；关掉它恢复默认的「只在后台提醒」；
- **当前对话不弹通知**（默认开）：正看着的对话里的等待只留标签页标记，人离开后照常补发；
- **「回复完成」什么时候提醒**（默认「仅后台」）：仅后台 / 仅当前对话静默 / 总是提醒 / 从不提醒，四选一；
- **通知自动消失**（默认「离开时保留」）：离开时保留 / 总是关闭 / 从不关闭，三选一；三种设置只管「时间到点」那一次关闭，你回到页面时残留的通知一律收起；
- **回到页面也保留提醒**（默认关）：打开后，离开时收到的通知在你回到 DSH 页面后不再被收起，会一直留到你点掉或点「关闭」——适合把系统通知样式设成「持续」、希望提醒常驻屏幕的用法；
- **子代理会话不提醒**（默认开）：跳过后台子代理（subagent）会话，你正开着的那个照常提醒；
- **任务栏 / Dock 角标**（默认开）：图标上显示还有几个对话在等你——有待答的、或有完成未读的都算，打开对话、把等待答掉或静音就自己降下去；正在看的那个对话不计，静音会话与后台子代理也不计（与提醒规则同一套判据）。平台没有角标接口（`navigator.setAppBadge`）时这一项不画任何东西，设置页的「测试角标」按钮会灰掉；
- **点击通知回到对应对话**（默认开）：切到对应对话并把窗口带到前台，Windows 桌面走宿主路由原生抬窗、macOS / Linux 走 `dsh://open` 深链，多个标签页只调起一个。

<details>
<summary>展开各开关的边界条件</summary>

- **后台的判定**：切到别的应用、被别的窗口盖住、最小化都算；窗口一直留在前台但 3 分钟没有任何键鼠输入同样算，`idleMinutes: 0` 退回只看窗口。窗口在前台且你在操作页面时（包括打开插件页或右侧面板）不算后台。
- **「当前对话不弹通知」何时补发**：窗口转到后台或闲置超时后照常提醒；若你已处理掉就作废。
- **「回复完成」四档**：「仅后台」＝不在看页面才提醒，只看窗口是否在前台、页面是否可见/闲置，不区分屏幕里显示的是对话还是面板；「仅当前对话静默」＝屏幕上那条静默、别的对话照常提醒，多开对话时有用；「总是提醒」＝即使正在看当前对话也提醒，Goal 和子代理的中间轮次仍跳过；「从不提醒」＝永远不弹「回复完成」，「需要你」的提醒不受影响。老配置里的「窗口在前台时也提醒『回复完成』」开关自动迁移到这一项。
- **Goal 还在跑的时候不报「回复完成」**：连续 Goal 的每一轮在宿主看来都是普通的一轮结束，但它只是中间步骤，下一轮马上接着跑。这类轮次现在不提醒，等 Goal 真的停下（完成、暂停、阻塞）才报最后一条；取不到 Goal 状态时（更老的宿主）照旧提醒。
- **「离开时保留」**：你人在页面前时，普通通知几秒后自己收；人不在时收到的那条留在通知中心等你回来。回到页面（点任务栏、Alt+Tab、点通知、还原最小化的窗口都算）就立刻收起，三种设置都不影响这一条——不看通知中心，也不会被遗留通知挡着。**打开「回到页面也保留提醒」后，回到页面这一条也不再收起**，通知留到你点掉或点「关闭」，系统通知样式设成「持续」时会一直挂在屏幕上。带「同意 / 拒绝」的通知不设自动撤回，留到你点按钮、回页面把请求答掉、或被新请求顶替为止（仅 Web 端的 Service Worker 通知如此）；macOS 桌面端画不出按钮的审批通知按 12 秒收，Windows 桌面端带按钮的原生审批 Toast 则不再自动收——它用 `scenario="reminder"` 发出去，Windows 不会几秒后把它折进操作中心，一直留到你作答、在别的客户端把同一请求答掉、或回到页面时由 `withdrawToasts()` 收（[#53](https://github.com/chromoany/dsh-notify-me/issues/53)）。宿主发出的原生通知（Windows 原生 Toast、macOS 通知中心）同样归这套记账管：人不在时同样不撤，回到页面同样收起（该开关打开时也保留），「总是关闭 / 从不关闭」也管得到它们。
- **点击通知的兜底**：桌面端抬不起来时只切对话，原因记在 `debug().raiseLast` 里；关掉这一项后点通知不做任何事。

</details>

### 静音整个工作区

打开「设置 → 通知提醒 → 会话静音」，展开「工作区静音」，打开目标工作区旁的开关。该工作区中已有、新建和移入的会话都会静音，包括当前对话。它们不发通知、提示音或外部推送，也不显示标题标记、角标和「待处理」条目。

设置按工作区 ID 保存，改名后仍有效。移出工作区或关闭开关后，会话恢复原来的设置，单独静音的会话仍保持静音。页面关闭后的兜底推送需要宿主能查询会话所属的工作区。

Mnemon 静默闲时审阅的后台会话（`mnemon-review-v1-<UUID v4>`）自动静音，即使只剩未读记录也不计数。主动打开后，页面按普通会话规则处理。

### 静音某些对话

适合「后台跑着周期任务、但这次不用管它」的对话：只关掉那一行的提醒，别的照旧。

- **静音**：鼠标移到侧边栏的会话行上，右侧出现铃铛，点一下即静音（按钮读作「静音此会话的提醒」）；再点一次恢复。也可以右键点会话，在菜单里选「静音此会话的提醒」——触摸设备没有悬停条，菜单里这一行就是入口；
- **标记**：被静音的对话在标题前显示一个划掉的铃铛（读屏读作「此会话已静音」）；
- **悬停铃铛可以关掉**：设置页「会话静音」卡片顶部的「悬停时显示静音按钮」默认开；关掉后悬停不再出铃铛，未静音的会话改用右键菜单。已静音的会话仍保留这枚铃铛——它既表示状态，点一下就能取消静音；标题前的划掉铃铛不受影响；
- **范围**：「需要你」「回复完成」、提示音、标签页标记、外部推送一起关掉；别的对话完全不受影响；「试一试」里的测试按钮照发（它就是用来当场验证渠道的）；
- **持久化**：列表存在本地，刷新、重启都在；手工改坏的配置会被剪掉而不是让整页失效；
- **关掉标签页之后**：静音列表会随心跳交给宿主，所以「页面关闭后的宿主侧兜底」也不会为它推送——否则关掉页面反而开始响。

设置页「什么时候提醒」下面有一张「会话静音」卡片，显示当前静音了几个对话，悬停铃铛的开关就在卡片顶部，可以一键「全部取消静音」。

<details>
<summary>边界条件</summary>

- 标记注在宿主的 `sidebar.session.row.leading` 槽位，宿主在「这条会话有运行状态」时用状态点占着这个位置，标记就不渲染——正在跑的后台任务看不到划掉的铃铛，停下后自动回来。静音本身不受影响，通知照旧不发。
- 右键菜单里那一行注在宿主旧的 `sidebar.workspaces.session.menu.item` 槽位，宿主不声明这个槽位时只是菜单里少一行，悬停铃铛、设置页和静音本身都不受影响。
- 悬停铃铛关掉后，未静音的会话在行上没有任何静音入口，判断/取消静音都走右键菜单；已静音的会话行尾仍保留按下状态的铃铛。
- 静音只看会话 id：重命名、换目录都不影响，删掉的会话留在列表里也不会报错（列表上限 200 条，恢复按钮随时清空）。
- 静音不改变「回复完成」的 donePolicy 判定，也不改变「当前对话不弹通知」：两者叠加时以静音为准。

</details>

### 试一试

四个按钮分别发一条「需要你」「回复完成」「审批按钮」测试提醒和一次角标测试，用当前设置立即发，**不受**「什么时候提醒」里的开关限制；角标测试在不支持 `navigator.setAppBadge` 的平台上会灰掉，下方一行如实说明当前哪种渠道能给审批按钮。

设置页底部常显插件版本号（`dsh-notify-me v…`）——报障、核对是否装上新版本时直接照抄这一行。

### 高级设置

默认收起，点一下展开。里面收着三块不常改的东西：音效来源、外部推送、运行环境与诊断——分别见下面三节。

#### 音效

「需要你」与「回复完成」可独立选择内置合成音（默认）、自定义音频文件或系统通知音。自定义音频上限 1 MiB，存在浏览器本地，可试听与移除；选系统通知音时完全不播插件音效，通知照发，声音交给操作系统（音色跟着系统通知设置走），此时「试听」会改发一条测试通知。任一来源缺文件、读不出来或存不下时回落到内置合成音，提醒不会变成哑的。

#### 外部推送

默认关闭。支持 Discord Webhook / Bark / Gotify / 飞书群机器人 / Server酱（Turbo 与 Server酱³）/ WxPusher / Telegram / 自定义 Webhook；提醒正文会发往你填写的地址，只使用可信端点。

<details>
<summary>目标地址、转发开关、发送测试与失败记录</summary>

- **外部通知**（默认关）：把提醒同时转发到你自己的推送端点，人不在电脑前也能收到；可加多个目标，每个目标可单独启停。「转发「需要你」」「转发「回复完成」」各自独立开关；**发送测试通知**往所有目标发一条测试消息（不受这两类开关限制，也不会冒充真提醒）。转发跟本地提醒走同一套触发规则（「当前对话不弹通知」等开关同样管它）；总开关关闭后**页面关闭时的宿主侧兜底也一并停**（开关随心跳交给宿主，见「页面关闭后」一节），不会出现「页面关了还在推」；提醒正文会原样发往你填的地址，**只填你自己信任的端点**；
- **各目标的填法**：Discord 填 Webhook 地址；Bark 填 `https://api.day.app/<设备密钥>`；Gotify 填 `https://<服务器>/message?token=<应用令牌>`；飞书填群机器人 Webhook，可选填签名校验密钥；Server酱 填 `…/send/<SendKey>.send` 完整地址；WxPusher 填 appToken 与接收者 UID；Telegram 填 `@BotFather` 给的机器人令牌，聊天 ID 填数字或公开频道的 `@用户名`（私聊要先给机器人发 `/start`，群组与频道要把机器人拉进去并发消息权限）；自定义端点收一条 POST JSON：`{source, event, title, body, text, sessionId, time}`；
- **可靠投递**：明显是临时故障的失败（网络中断、5xx、429）按 2 秒 / 6 秒自动重试两次，其它错误立即停；关掉「外部通知」总开关或删掉某个目标后，已经排在定时器上的重试立刻作废，既不算失败也不进失败记录；重试仍失败会把这一条记进「失败记录」（最多 10 条，只留标题与正文摘要和主机名，不留完整端点），设置页能一眼看到并清空；
- **服务码与「不可确认」**：飞书 / Server酱 / WxPusher 的 2xx 还会读返回体里的服务码（飞书与 Server酱是 `0`，WxPusher 是 `1000`），码不对按失败记并带服务端文案；Telegram 的 2xx 看 `ok`：为 `true` 记成功，为 `false` 时按 `error_code` 记失败（`429` 与 `5xx` 属可重试），`ok` 缺失或不是布尔值记「已送出不可确认」。2xx 但正文不是该服务的 JSON（空白、代理或 WAF 的网页）同样记「已送出不可确认」，不冒充成功；
- **每个目标的状态**：目标行右侧显示它最近一次投递的结果（上次成功 / 上次已送出但不可确认 / 上次失败 + 原因），并各自带一个启停开关——某个端点临时不可用就单独关掉它，不用关掉整类事件；
- **签名**：自定义目标填了签名密钥时，请求带 `X-DSH-Notify-Signature`（对请求体做 HMAC-SHA256，`sha256=<hex>`）；飞书填了签名密钥时按官方算法在请求体里带 `timestamp` / `sign`；
- **消息模板**（可选）：飞书 / Server酱 / WxPusher / Telegram / 自定义目标可填模板，占位符 `{{title}}` `{{body}}` `{{event}}` `{{time}}` `{{session}}`，留空默认是「标题 + 换行 + 正文」；Telegram 单条上限 4096 字符，超出按这个上限截断后接一个省略号（整条发不出去比截断更糟）；
- **钉钉不在支持列表里**：钉钉群机器人接口不返回任何 CORS 头，且只接受 `application/json`——浏览器页面既读不到响应，也无法发出符合要求的请求（no-cors 下 Content-Type 会被限制成 safelisted 类型）。要用钉钉，请在自己能控制的机器上搭一个中转，再把「自定义 Webhook」指向它。

</details>

#### 运行环境与诊断

在「高级设置」最后一块。默认自动识别当前是 Web 端还是桌面端（DSH Desktop，`dsh-app://`）；识别不准时可手动指定——Windows 桌面点通知走宿主路由做原生抬窗、macOS / Linux 走 `dsh://open` 深链（见[桌面端怎么抬窗的](#桌面端怎么抬窗的)）；抬窗通道本身不带快捷裁决按钮——按钮来自 Web 的 Service Worker 桥，或 Windows 桌面端的宿主原生 Toast。手动覆盖与自动识别不一致时，设置页会明示检测结果。

<details>
<summary>通知语言、桌面端抬窗与恢复默认</summary>

- **界面与通知语言**：跟随界面 / 简体中文 / 繁體中文 / English / Русский——决定通知文字、`🔔 …` 标题标记与设置界面本身使用的语言（繁體与俄语两档都由插件自带）；
- **桌面端抬窗**：Windows 走宿主路由做原生激活、macOS / Linux 走 `dsh://open` 深链；最小化、被别的窗口盖住的窗口在 Windows 与 Linux 上都实测能抬回来，Windows 上 `SW_HIDE` 到托盘的窗口也会先 `SW_SHOW` 再抬（1.21.0 起，见[桌面端怎么抬窗的](#桌面端怎么抬窗的)）；
- **恢复默认设置**：把所有开关与音效设置还原成出厂值（不动外部推送目标和已选的自定义音频文件）。

</details>

## 页面关闭后：宿主侧兜底与同源中继

这两块能力住在宿主进程里（`lib/host-fallback.js`、`lib/relay.js`，都是包内的可选模块），默认关：没有配置时宿主不订阅任何会话事件，也不挂这两个模块的路由，只留抬窗、回复摘要、通知图标与页面桥四条固定路由（桥关闭时只回无正文的 204），提醒与去重行为不变。它们的配置写在 profile 的 patch 层，不在设置页里——它们让宿主替页面干活，不是浏览器偏好；设置页只如实显示探测到的状态。

<details>
<summary>宿主侧兜底：页面关闭后由宿主接着推</summary>

页面不在时页面半体不运行，提醒就断在这里。宿主侧兜底订阅宿主的会话事件流（`session/event`），在页面关闭后自己把同样两条提醒发到你配置的网关。它跟页面共用同一组开关：心跳把 `external: {enabled, attention, done}` 报给宿主，页面里「转发外部通知」总开关关掉（或只关掉「需要你」/「回复完成」其中一类）时，兜底也照同样规则闭嘴——否则关掉总开关、再关掉标签页，最后那条外部通知还是会到。

profile 覆盖示例（`~/.dsh/profiles/<profile>/cordis.patch.yml`）。**`config` 是整块替换、不是深合并**：patch 里写同一个 `id` 就把整个 `config` 赋过去，所以示例把三块都写全——漏写的键会回落到插件内的默认值（与随包 YAML 是同一份），但被一起冲掉的 `gateway.target` 不会自己回来。

```yaml
- id: notify-me
  config:
    allowedOrigins: []            # 顶层：页面入口白名单，留空 = 只接受回环 / 绑定地址（除抬窗外的宿主入口共用）
    gateway:
      target: ''                  # 例：https://cue.example/notify/<key>
      credentialsFile: ''         # 0600 JSON，见下
      headers: {}                 # 额外请求头，可选
    hostFallback:
      enabled: true
      target: ''                  # 留空 = 用 gateway.target
      credentialsFile: ''         # 留空 = 用 gateway.credentialsFile
      events: ['turn/end', 'approval/asked']
      includeSubagents: false
      turnEndThrottleMs: 15000
      titlePrefix: 'DSH'
      language: 'auto'            # auto | zh | zh-TW | en | ru
      pageLeaseMs: 60000          # 0 = 不与页面协调（页面开着也会重复）
      healthPath: '/__dsh-notify-me/host-fallback'
    relay:
      enabled: false
      path: ''
      target: ''
      credentialsFile: ''
      bodyTemplate: ''            # 可选：JSON 请求体模板，见「同源中继」
      snippetLimit: 3000          # 「回复完成」补正文上限，0 = 不补（非 0 时 100..10000）
```

逐键说明（括号内是默认值）：

- `enabled`（`false`）：关着时宿主不订阅任何事件，也不注册健康探针；
- `target` / `credentialsFile`（空）：留空回落到 `gateway.*`；两处都空等于没地方可推，模块干脆不挂载，只在宿主日志里留一行 warning——比每次投递都失败好查；
- `events`（`['turn/end', 'approval/asked']`）：要推的事件，只列一种就只有那一种；
- `includeSubagents`（`false`）只控制子代理自身的推送。宿主根据子代理的开始和结束事件判断主对话是否仍在等结果。等待期间照常推送主对话的审批请求和异常结束提醒。
- `turnEndThrottleMs`（`15000`）：同一会话的「回复完成」在这个窗口内只推一条；窗口只在真发出去时才消耗，被租约挡掉的那次不算。节流只管 `completed`——`aborted` / `error` / `max-tokens` 这些收尾不节流，它们本来就少，而且往往是此刻最该看到的那一条；
- **文案与页面通知逐字一致**：标题是 `<前缀> · 回复完成` / `<前缀> · 审批请求`，正文「回复完成」只有会话名、「审批请求」是 `会话名：工具名 · 原因`——不含任何用户消息正文（用户消息里常带注入的 `<system-reminder>`、记忆上下文与时间戳，复制进通知就没法读了）；非正常收尾（`aborted` / `error` / `max-tokens`…）会在正文尾部附一个短后缀，如 `（error）`；
- `titlePrefix`（`DSH`）：标题是 `<前缀> · 审批请求` / `<前缀> · 回复完成`（与页面通知同一套标签）；
- `language`（`auto`）：`auto` 用页面最近一次心跳报的语言；插件没有对应表的语言（`ja` / `de` / `es` 等）按英文处理；页面上完全没有语言信号时才回落到中文；`zh` / `zh-TW` / `en` / `ru` 强制；
- `pageLeaseMs`（`60000`）：页面在线租约，见下面「去重」；
- `healthPath`（`/__dsh-notify-me/host-fallback`）：只读健康探针的路径。

**凭据文件**：宿主用户可读的 0600 JSON，内容是 `{"user": "...", "password": "..."}`（按 HTTP Basic 发）或 `{"authorization": "Bearer ..."}`（原样发；裸 token 会自动补上 `Bearer `）。它不能写进 patch 层——那一层世界可读、还会进 profile 目录。不填这个键时请求不带认证头：很多 webhook 端点本来就不要认证，把「没配凭据」当成错误会让每个提醒都失败；只有「配了路径却读不出来」才算凭据不可用。网关回 401 / 403 时宿主丢掉缓存的凭据、重读文件、只重试一次，所以轮换密码不需要重启宿主。

**去重靠一条页面在线租约**：页面加载后 `GET /__dsh-notify-me/host-bridge` 探测一次（之后每 60 秒复探，页面隐藏时不探、回到可见补探一次），只有回包 `hostFallback.enabled === true` 才开始心跳——body 是 `{alive, language, muted, mutedWorkspaces, external, donePolicy}`（`muted` 是被静音会话的 id 列表，`mutedWorkspaces` 是静音工作区的 ID 列表，`external` 是 `{enabled, attention, done}` 三个转发开关，`donePolicy` 是「回复完成」策略），间隔取 `leaseMs/3`、夹在 5–20 秒；改静音列表、回复完成策略或任一转发开关时不等间隔，立刻补一次心跳；`pagehide` 时发一条 `{alive:false, language, external, donePolicy}`（带 `keepalive`）立刻释放。宿主侧租约新鲜就不补推（页面自己在推），租约过期或收到 `alive:false` 才接手，最多等 `pageLeaseMs` 这么久。心跳带语言、静音列表、转发开关与「回复完成」策略：这些都是用户亲手写进配置的确定状态，宿主照它们执行就是页面自己的意思——静音列表决定哪些会话闭嘴，`external.enabled: false`（设置页「转发外部通知」关掉）则连宿主兜底一起停，否则关掉总开关、再关掉标签页，宿主照样把刚被关掉的那条外部通知推出去；`attention` / `done` 分别管「需要你」「回复完成」两类。`donePolicy: 'never'` 时宿主兜底的 `turn/end` 也不推，审批照常；缺字段或未知值保留上一次答案。仍然不带的是页面的可见性与闲置判定：那是宿主看不见的启发式，只照做一半会得到谁也算不清的规则。语言带过来是为了英文页面不收中文宿主提醒，`language: 'auto'` 时生效。`external` 只有三个字段全是布尔才被采纳，缺字段或类型不对保留上一次答案；页面从没报过（宿主刚起、页面还没开）时兜底照旧按 `hostFallback.enabled` 推。列表在心跳里按字节截断（会话 8 KiB、工作区 7936 字节，各最多 200 条）：被截掉的会话仍在本页静音，只是不由兜底接管。`pageLeaseMs: 0` 关掉协调，宿主永远推——页面开着时会收到两份，只在调试时用。

**两个路由的契约**：页面探测的那条 `GET /__dsh-notify-me/host-bridge` 回 `{ok, version, features, hostFallback:{enabled, leaseMs}, relay:{enabled, path, upstreamHost, upstreamPath}, language, page:{alive, ageMs}}`（`upstreamHost` / `upstreamPath` 是宿主替你转发时的网关主机名与路径，只在中继启用时给出，凭据永不下发）；它始终注册：`hostFallback.enabled` 与 `relay.enabled` 都为假时，`GET` / `HEAD` 只回无正文的 `204`（`POST` 回 `404`——没有租约可续），页面按「未启用」处理而不是当故障；任一为真时才回上面的状态体。无桥探测不过闸门：它没有状态、版本或中继路径可保护，而隧道/反代下的默认安装若被闸门判 `403`，页面会把它当成需要运维去修的故障。心跳 `POST` 要求意图头 `x-dsh-notify-me-page: bridge`（缺了回 `403`），坏 JSON 回 `400`，body 超 16 KiB 回 `413`，成功回 `200 {ok, leaseUntil}`。

**健康探针**：`GET <healthPath>` 回 `{ok, version, enabled, events, includeSubagents, pageAlive, lastDelivery: {at, ok, status} | null}`，非 GET / HEAD 回 `405`。它和其它宿主入口共用同一道闸门：对端必须是本机（回环或监听器自己绑定的那个地址），`Host` 必须是回环名 / 绑定地址 / `allowedOrigins` 派生的公网域名，不符回 `403` 并带 `reason`（`bad-remote` / `bad-host` / `cross-origin`）。探针不收凭据、不转发，用它在终端确认「这个宿主进程到底有没有在推、上一次投递是什么结果」。

**走隧道或反代时必须配 `allowedOrigins`**：那种部署下发往宿主的 `Host` 是公网域名而不是回环地址，而 `allowedOrigins` 既是 `Origin` 白名单，也是可接受的 `Host` 来源。不写它，页面的心跳会被闸门判 `bad-host`（设置页那行显示「宿主未响应」，下方直接提示去顶层 `allowedOrigins` 补本页来源），宿主于是把开着页面的提醒也补推一遍——正是租约要避免的那种重复。

</details>

<details>
<summary>同源中继：让页面够到要认证的网关</summary>

页面用自己的 `fetch` 往外部目标推，碰上要 Basic 认证的网关就是死路，三条 CORS 事实各堵一次：

1. 把凭据写进 URL（`https://user:pass@host/…`）：`fetch` 直接抛错，请求根本没发出去；
2. 加 `Authorization` 头：请求变成预检，而 Apprise 这类网关不回任何 `Access-Control-Allow-*`，预检失败；
3. 退到 `no-cors`：带不了自定义头，等于没有认证。

于是页面只能报「已送出不可确认」。同源中继把这一段搬到宿主：页面 POST 到与自己同源的路由，宿主补上凭据再打网关，然后把网关的真实状态回给页面。

启用需要 `relay.enabled: true`、`relay.path`（必须是绝对路径）、`relay.target`（留空回落到 `gateway.target`）和 `relay.credentialsFile`（留空回落到 `gateway.credentialsFile`）。路径本身就是能力——知道它就能让宿主替你发一条通知，价值等同口令，所以建议带一段随机 token：`/__dsh-notify-me/relay/<32 hex token>`。

`relay.bodyTemplate`（可选）给不接受 Apprise `{title, body, type}` 形状的网关用：写一段 JSON 模板，宿主按模板渲染请求体。占位符是 `{{title}}` `{{body}}` `{{text}}` `{{event}}` `{{time}}` `{{session}}`（取载荷里的 `sessionId`）`{{source}}` `{{version}}`，要写在 JSON 字符串里；代入的值先按 JSON 字符串转义，所以标题里的引号、换行不会把模板弄坏，载荷里没有的字段渲染成空串，模板里没写的字段不会出现在请求体里。

模板在宿主启动时就校验：渲染结果不是 JSON 对象、或模板超过 16 KiB（按 UTF-8 字节算），整条中继不挂载，日志里留一行 warning 写明原因，状态回包与设置页也显示中继未启用——配错一次就能看见，不用等每条提醒都回 500。渲染后的请求体另有 256 KiB 上限（模板可以重复占位符放大体积），超了回 `500 {reason:'rendered-body-too-large'}` 且不发送。不写这个键时保持原来的 `{title, body, type:'info'}` 不变。

**「回复完成」缺的正文由宿主补齐**：`0.1.6` 起的宿主把会话文本从 `SessionSnapshot` 里移走了（快照只剩生命周期与控制状态），页面上的完成提醒于是只有会话名——`body` 是一行标题、`text` 是「标题 + 换行 + 会话名」，推到手机上就是一条「只有标题」的通知。中继在渲染前用宿主自己的 `sessionQuery` 读该会话日志，倒扫最后一条 `assistant/message` 的 text block 补成正文，再交给模板；补上来的文本**保留换行**（markdown 的 `##` 标题、`- ` 列表只有行首还在才算结构），只压掉三行以上空行与行尾空白。`relay.snippetLimit` 控制上限（默认 `3000` 字符；`0` 表示不补、只转发页面给的那行会话名，非 `0` 时夹在 `100`–`10000` 之间）。**从公网名字进来的请求不补**：`allowedOrigins` 里列出的域名能过闸门，但这样的请求只转发页面自己的载荷——载荷里的 `sessionId` 能指向任意会话、路径本身又是能力，按它去读日志等于把会话内容交给能打到这条路的人；所以隧道下打开自己的页面只收到会话名，本机页面照常拿正文。页面已经给出多行正文（旧宿主带摘要）时不覆盖；只有 `event: 'done'` 这样补，「需要你」的正文是页面写的、不是完成摘要；读不到会话日志或没有该服务时原样转发，提醒本身照发。

例：把提醒推给自己的推送服务（下面以 MagicPush 风格接口为例，它要求 `channel_ids` + `title` + `content`，Bearer 令牌放在宿主的 0600 凭据文件里）：

```yaml
- id: notify-me
  config:
    relay:
      enabled: true
      path: '/__dsh-notify-me/relay/<32 hex token>'
      target: 'https://push.example.com/api/v1/notifications/send'
      credentialsFile: '/absolute/path/push-credentials.json'   # {"authorization":"Bearer fn_push_..."}
      bodyTemplate: '{"channel_ids":["<channel-id>"],"title":"{{title}}","content":"{{text}}"}'
```

YAML 的单引号里模板原样保留；页面设置里把「自定义 Webhook」的地址填成同一个 `target`，请求会自动折叠到中继路由，凭据仍只留在宿主。

用法：**设置 → 通知提醒 → 高级设置 → 外部推送** 里多出两行只读状态，「同源中继」一行显示 `已启用 · 地址：<origin><relay.path>`；把那个绝对地址填进同页「自定义 Webhook」目标的地址即可，页面不必知道凭据。

不想改地址也行：**「自定义 Webhook」目标里如果填的是中继上游网关本身的地址，发送时会自动折叠到中继路由**。这类地址在浏览器里注定失败（上面三条 CORS 事实各堵一次，其中 `no-cors` 兜底还会被 Apprise 当成跨站请求直接 `403 Cross-site request rejected`），旧版把它记成 `unverified`——设置页显示「上次已送出（不可确认）」、测试按钮报「已送出不可确认」，**而手机一声不响**。折叠之后请求走同源、凭据由宿主补，回执就是网关的真实状态。折叠要同时满足：目标类型是「自定义」、URL 主机名等于 `relay.upstreamHost`、路径也等于 `relay.upstreamPath`、目标没配签名密钥（签名在页面算，中继带不过去）、且目标不是本页同源。主机名或路径有一项对不上就原样直发（一个网关常按路径分多个 notify key，只比主机名会把 A key 的提醒发到 B key 去），设置页会在会被折叠的目标下写一行说明。

走隧道 / 反代时中继要和桥接路由过同一道 `Host` 闸门：把页面的公网来源写进顶层 `allowedOrigins`，否则探针与 `POST` 都会被判 `bad-host`。

回包口径（页面据此把「已送出不可确认」变成可核对的状态）：

- `GET` / `HEAD` `<relay.path>` → `200 {ok, route, version, enabled}`：只读探针，不转发、不带凭据，但**和其它宿主入口走同一道闸门**——路径本身就是能力，不设闸门的探针会把「猜对了」告诉猜的人；拿它确认「这个进程挂的是不是我配的那条路径」；
- `POST` → 读 body（上限 64 KiB）、要求是 JSON 对象（完成提醒缺正文时先由宿主从会话日志补齐，见上），映射成网关的 `{title, body, type:'info'}`（配了 `relay.bodyTemplate` 时改为按模板渲染出的 JSON 对象；页面载荷里的 `tag` 一律不透传：Apprise 把 tag 当服务过滤，不匹配会回 424），附上 `gateway.headers` 与凭据；请求必须带 `x-dsh-notify-me-relay: relay` 意图头，缺了回 `403 {reason:'missing-intent'}`——跨站表单发不出自定义头，要发就得多一次预检，而预检在网关这里必然失败；
- `200 {ok, upstreamStatus, upstreamBody}`（`upstreamBody` 最多 500 字符）＝转发成功；上游非 2xx 回 `502`，同为这一形状；
- `500 {reason}`：模板配错（`invalid-body-template` / `template-too-large` / `rendered-body-too-large`）——前两种正常在宿主启动校验时就拦下了，这里只是运行期的兜底，且什么都不发；
- `400`（坏 JSON 或空 body）、`413`（body 超限）、`405`（方法不对）、`403`（闸门拒绝或缺少意图头）、`429 {reason:'rate-limited'}`（同一来源地址一分钟内转发超过 60 次）、`503`（配了凭据文件但读不出来）、`502 {reason:'upstream-error'}`（上游异常或网关回了 3xx——跳转不跟，因为跟过去会把 body 和 `Authorization` 重放到别处）。

凭据只在宿主：页面拿不到它，它也不会回显在响应或日志里。`POST` 走与其它宿主入口同一道闸门，所以跨站页面或 DNS rebinding 的伪造来源即使猜到路径也会被拒。

转发另有一道节流：同一来源地址每分钟最多 60 次，第 61 次回 `429`，这一次既不读 body、也不碰网关，日志里留一行 warning。闸门已经把非本机来源全挡在外面，这层针对的是页面自己被注入或脚本跑成循环的情况——每一次转发都会变成网关上的真通知，而网关是外部服务、有自己的配额。页面一次事件只发一条、失败按退避重试，正常使用碰不到这个上限。

</details>

## 提醒渠道

| 渠道 | 表现 |
| --- | --- |
| 系统通知 | 经浏览器进 Windows / macOS / Linux 的系统通知中心，点击回到对应对话；macOS 桌面端由宿主拉起 `DSH Notify.app` 发（见 [macOS 桌面端怎么发系统通知](#macos-桌面端怎么发系统通知)）；Windows 桌面端的审批、「需要你」与「回复完成」都由宿主发原生 Toast：审批带「同意 / 拒绝」按钮，不带按钮的提醒点正文同样回到对应会话，图标是插件自己的铃铛而不是 DSH 的鲸鱼（见 [Windows 桌面端怎么发带按钮的通知](#windows-桌面端怎么发带按钮的通知)）；Web 端可带「同意 / 拒绝」 |
| 手机浏览器 | Android Chrome 不能 `new Notification()`（`Illegal constructor`），插件改用页面自带的 Service Worker 发通知，点一下回对应对话；`debug().bridge` 与 `debug().lastToastReject` 会说明是走了 Worker 还是被拒 |
| 提示音 | 默认 WebAudio 合成音，「需要你」与「完成」音型不同；可换自定义音频，或交给系统通知音 |
| 标签页标题 | `🔔 需要你 · …` / `✅ 回复完成 · …`（随通知语言切换），打开对应会话即消失；两种标记可同时出现 |
| 外部推送（可选，默认关） | 把同一条提醒转发到 Discord / Bark / Gotify / 飞书 / Server酱 / WxPusher / Telegram / 自定义 Webhook |
| 宿主侧兜底（可选，默认关） | 页面关闭后由宿主进程继续把「需要你操作」「回复完成」推到你的网关；要 profile 配置与 0600 凭据文件 |
| 同源中继（可选，默认关） | 页面 POST 到宿主同源路由，由宿主补凭据转发给要认证的网关，并回传网关真实状态码 |

本插件以**浏览器层**为主：本地通知、提示音、标题标记仍只在页面开着时工作（最小化 / 后台即可——那正是它监听的「离开」状态）；开启宿主侧兜底后，外部推送在页面关闭后由宿主进程接着发。手机浏览器同理：Android Chrome 的通知走 Service Worker，页面关掉就不再发。

## 兼容性

在 DSH `0.4.0-alpha.1` Web 上实测了插件 `1.28.17`。会话状态订阅正常，侧栏「待处理」能打开，设置里的「启用提醒」可以关闭再开启。在同版 DSH 的 Windows 桌面端，用插件 `1.28.18` 验证了「需要你」「回复完成」和带双按钮的审批测试通知。通过模拟按钮回调验证了同意和拒绝，未处理真实审批。

已逐版实测在 `0.1.1-rc.2` 到 `0.2.2-rc.5` 上真正激活，含 npm `next` 渠道的 `0.2.2-rc.3` / `0.2.2-rc.4` / `0.2.2-rc.5`（判定标准：插件条目进启动页 `__DSH_BOOT__`、运行时服务依赖 `sessions` / `locale` / `slots` 解析通过、`/plugins/??dsh-notify-me/client.js` 返回含新代码的构建、设置里出现「通知提醒」分区）。`0.2.2-rc.3` 这版在隔离宿主里除了上述四条，还实测了设置分区渲染与「启用提醒」开关往返、四条宿主路由的挂载，宿主日志零告警；桌面端另有 [#41](https://github.com/chromoany/dsh-notify-me/issues/41) 的报告人在同一版本上验过原生 Toast 与抬窗（1.21.3 只加了 Windows 10 的 build 判定，没有碰宿主 API）。2026-11-19 又对当时的 `latest` `0.2.2-rc.5` 与前一版 `0.2.2-rc.4` 各跑了一轮隔离验证：两版都是 76 个启动条目、插件在 index 65，清单 `dsh.client.inject` 自 1.21.6 起为空、加载器不再把别的插件包当前置条件（[#44](https://github.com/chromoany/dsh-notify-me/issues/44)），无头 Edge 载入带 token 的真实页面后 `apply` 正常执行（`debug()` 报 `version: 1.21.5`、`uiSession: bound`，控制台零报错；改完 #44 之后又在 `0.2.2-rc.5` 上用 1.21.6 复测一轮，同样 `apply`、`uiSession: bound`、`hostEnv: web`），宿主侧十项 API / 槽位与审批契约 `allowed-once` 全在，九套件 `npm test` 在宿主自带的 cordis 4.1.0 上也全过。`0.3.0` 代际在 2026-12-12 / 13 补跑了隔离验证（`0.3.0-alpha.1`、`0.3.0-rc.1` 各一套独立 `DSH_HOME` 与 profile）：两版都是 94 个启动条目、插件在 index 80，`/plugins/??dsh-notify-me/client.js&rev=…` 返 200（alpha.1 363,369 B / rc.1 364,181 B），无头 Edge 载入带 token 的真实页面后 `apply` 正常执行，`debug()` 报 `uiSession: bound`、`uiSessionSource: sessionStatus`、`hostEnvDetected: web`，四条宿主路由按既有形状应答（Web 上 `focus-window` 200，其余按方法与开关回 405 / 404）。设置分区这条在 0.3.0 上没能复现——`0.3.0-rc.1` 未登录时页面没有「设置」入口，alpha.1 停在「选择工作区」引导页——改由 `npm test` 里新增的 0.3.0 形状用例覆盖。0.3.0 起宿主把 `peerDependencies` 当硬门控、按 `includePrerelease` 语义解释，范围里因此显式写了 `>=0.3.0-0 <0.4.0-0`；`ui-session` 把 `sessionStatus` 挪进 `dsh-client-ui-session-status` 新包（服务名不变），插件漏读时只静默退源，1.28.11 修掉了。逐版适配记录、宿主代际的形状差异与三个会静默失效的坑，见 **[docs/compatibility.md](docs/compatibility.md)**。

## 控制台高级配置

设置页是第一入口。想脚本化批量改、恢复默认，或查外部通知目标的字段，见 **[docs/console-config.md](docs/console-config.md)**——完整的配置键、`decide()` / `testExternal()` 接口、外部通知测试的开关边界，以及自定义音效和 `debug().hostBridge` 的读法都在那里。

## 工作原理

提醒核心监听会话状态与待处理交互；审批裁决由页面侧完成，Windows 桌面抬窗走宿主路由加 Win32 原生激活、macOS / Linux 走 `dsh://open` 深链。

<details>
<summary>展开事件来源与降级说明</summary>

提醒核心按宿主代际取源（对照表见 [docs/compatibility.md](docs/compatibility.md)），当前会话一律来自客户端 `sessions` 服务：

- **当前会话** `SessionSnapshot`：`running` true→false = 回复完成；
- **待办交互**：`uiSession` 的 `sessionStatus`（`≥ 0.1.6`，逐会话 `pendingInteraction`；`0.3.0` 起这张表改由 `dsh-client-ui-session-status` 提供，`0.4.0-alpha.1` 使用 `uiSession:sessionStatus`）或 `pendingInteractions`（`0.1.2 .. 0.1.5`）出现新 key = 模型在等你，容器里带上审批工具名 / 理由、提问文本；旧宿主回落到控制器快照的 `pending[]`；
- **其它已列会话**摘要：`running` true→false（或旧宿主的 `completed` 边沿）= 后台工作提醒。宿主的「完成未读」级别标志负责补漏与标题标记：`≥ 0.1.6` 用 `sessionStatus` 行的 `completionUnread`（后台会话完成即点亮、打开该会话/再次开跑/会话消失即清零），旧宿主用列表行的 `completed` 提醒位（选中会话即清零）；页面没看见的完成边沿（插件热重载中途、快照合并跳变）由此补报一次，边沿与级别标志同来时按短时间窗合并，只响一声。
- **子代理会话**：列表行带 `origin: 'subagent'`（并有 `parentId`）的**后台**会话默认静音；你正打开着的那个子代理会话不算静音对象，它的提醒走当前对话的常规规则（页面可见时默认只留标题标记、转后台补发），切进来时积压的等待同样补上，切走后重新静音。只有 `parentId`、没有 `origin` 的分支（fork）会话属于你自己的对话，始终照常提醒。
- **侧边对话**（`origin: 'side'`）在侧栏里读完后，DSH 仍可能标为未读。插件忽略这类完成未读，角标和「待处理」只统计仍需你操作的侧边对话。插件观察到回复结束时仍按设置提醒，重载后不会根据旧标记补发。

提醒核心仍然零第三方运行时依赖、完全自包含：通知文字按所选语言（跟随界面 / 简体中文 / 繁體中文 / English / Русский）即时解析。设置页是**可选**的 React 呈现层——当 DSH web profile 提供 `slots` / `locale` / `react` 时才注册进「设置 → 通知提醒」，缺任一能力时插件自动降级为纯提醒（无设置页），不影响功能。

</details>

### 快捷裁决怎么走通的

Web 端带「同意 / 拒绝」按钮的通知只能由 Service Worker 弹出（往 `new Notification()` 里传 `actions` 会直接抛 `TypeError`），所以 bundle 的同一份文件再注册成一个只干转信的 worker，把「点了哪个按钮」带回页面；Windows 桌面端改由宿主发原生 Toast，按钮同样是「同意 / 拒绝」。**裁决仍在页面里发生**，调的是审批面板里「允许一次 / 拒绝」用的同一个 `PendingApproval.answer('allowed-once' | 'rejected')`——「同意」就是「允许一次」，不多放行任何东西。

<details>
<summary>展开按钮通知的记账与调窗口</summary>

每条按钮通知按交互 key 记账，一次只认领一条等待；请求被页面里答掉、或被新请求顶替之后，残留通知上的按钮再点也不会误裁，只是安静地关掉。Web 端带按钮的通知不设自动撤回，等你点按钮或把请求答掉才消失；普通通知 5 秒自收，macOS 桌面端没有按钮的审批通知 12 秒自收；Windows 桌面端带按钮的原生审批 Toast 不挂计时器，用 `scenario="reminder"` 发出去后一直留到你作答或回到页面（[#53](https://github.com/chromoany/dsh-notify-me/issues/53)）。「通知自动消失」选「从不关闭」时，有计时器的两类都不因到点而收；三种设置都只管定时器那一次关闭，你回到页面时残留的通知一律收起（「回到页面也保留提醒」打开时不收起）。没来得及点就回页面里裁决，对话里的审批一直等着你。

点正文的「调窗口 + 切对话」也归 worker 这半侧调度：`client.focus()` 只调起一个窗口（优先当前可见的），也只让那个窗口切对话——多个 DSH 标签页不会互相抢焦点或一起乱切。

</details>

### 桌面端怎么抬窗的

DSH Desktop 是一层 Electron 壳，页面跑在 `dsh-app://app` 下：DOM 的 `window.focus()` 只动浏览器窗口对象、碰不到原生窗口，壳的 `will-navigate` 又把页面里发 `dsh:` 的常规出口堵上了。插件按平台走两条通道：Windows 走插件自己的宿主路由——页面 POST `/__dsh-notify-me/focus-window`，宿主优先跑按需编译的 `lib/win-focus-host.cs`（GUI 子系统小 exe：枚举原生窗口、自适应激活，实测进程 70 ms 上下），机器上没有 .NET Framework 编译器时退回 `powershell.exe` 跑 `lib/focus-window.ps1`；macOS / Linux 走壳自己的 `dsh://open` 深链——页面在点击手势里插一个隐藏 iframe 导航 `dsh://open`（子框架导航不经过壳的顶层 `will-navigate` 拦截），交给系统协议注册，壳的 `second-instance` / `open-url` 处理器据此 restore + show + focus 主窗口。Windows 上这条深链在 `0.2.1-rc.2` 复测 3/3 无效，1.14.0 起改走宿主路由；Linux（Plasma 6.8 / Wayland）已实测能把最小化或后台的窗口抬回前台，macOS 未实测。

<details>
<summary>展开路由、激活顺序、实测数据与安全闸门</summary>

Windows 的宿主路由：壳把 `dsh-app://app` 下除静态资源以外的所有路径原样转发给宿主 HTTP server（带 origin 校验、注入宿主 cookie），所以上面那个 POST 是同源请求，没有 CORS 问题；宿主半（`lib/index.js`）本来就跑在 Electron 主进程的子进程里，`process.ppid` 就是主窗口所属的浏览器进程。点通知时：页面 POST → 宿主起一次 focus helper——`lib/win-focus-host.cs` 编译出的 `win-focus-host-<hash>.exe`（首次用到时当场编译，约 250 ms；编译不了就退回下面那套 PowerShell）→ 枚举该 pid 下无 owner、非 toolwindow 的顶层窗口（可见的优先；被 `SW_HIDE` 藏到托盘的 DSH 主窗也保留，优先于同进程的可见辅助窗口，选中后先 `ShowWindow(SW_SHOW)`）→ 自适应激活 → 比对 `GetForegroundWindow()` 打印 `FOCUSED=1|0` → 宿主回 `200` / `202`。

Windows 的激活顺序是实的：已经在前台就什么都不做（最常见的情况，零闪烁）；最小化了先 `SW_RESTORE`；然后合成一次 ALT 按键（`keybd_event` 按下抬起）给本线程前台权限，再 `SetForegroundWindow`；全程都被前台锁拒掉时，最后做一次**不抢焦点的置顶脉冲**——`SetWindowPos(HWND_TOPMOST)` 亮 120 ms 再落回 `HWND_NOTOPMOST`，窗口停在普通层的最上面、键鼠焦点原地不动（1.21.4 起）。不再用 `SW_MINIMIZE` + `SW_RESTORE` 兜底：那一对只把窗口「显示」出来，Windows 按它记住的位置放回——被压在底下时还是底下——所以每次重试都更低（[#42](https://github.com/chromoany/dsh-notify-me/issues/42)）。单独调 `SetForegroundWindow` 会被前台锁直接拒，按调用算、跟 `ForegroundLockTimeout` 无关；这也重新解释了 1.5.2 那套深链「时灵时不灵」——能抬起来的那些次，多半是系统在通知被点击时自己激活了应用。

实测（`powershell.exe` 5.1，同一轮跑完）：窗口在前台 ×3、最小化 + 记事本在前台 ×3、可见但被盖住 ×3，全部 `FOCUSED=1` 且前台窗口比对一致，最小化那几个的 `IsIconic` 都从 `true` 变回 `false`；记事本最大化完全遮挡、最小化 + 完全遮挡、`-ProcessId 0` 自动探测同样成功。脚本内部耗时最坏 434 ms，进程启动到退出最坏 782 ms，都在 8 秒上限内；`pwsh` 7.6 对照一轮行为一致，只是 `Add-Type` 编译慢约 100 ms（脚本刻意不用 7 的语法）。编译出的 helper 在同一台机器（26200）上实测：窗口已经在前台时进程 71 ms、脚本内部 11 ms；图标化的 DSH 主窗从调用到 `FOCUSED=1` 66 ms——PowerShell 那条要 440–1000 ms，[#77](https://github.com/chromoany/dsh-notify-me/issues/77) 里「跳转太慢」的主因就是它。不存在的 pid、存在但没有可见窗口的 pid 都稳定 `FOCUSED=0` 并 `exit 0`。

置顶脉冲另做了一轮跨进程实测（Windows 11 26200，目标窗口属于另一个进程、被最大化窗口整个盖住）：直接对目标窗 `SetWindowPos(HWND_TOP, SWP_NOACTIVATE)` 返回 `True` 但 z-order 一点没动，`BringWindowToTop` 同样无效——跨进程的普通层抬窗会被忽略；换成 `HWND_TOPMOST` 立刻到第 0 位，120 ms 后 `HWND_NOTOPMOST` 仍留在第 0 位，前台窗口始终没变。这也是兜底只能走置顶脉冲、不能只写一句 `HWND_TOP` 的原因。

安全上只开一条 exact 路由。词表之外的请求一律拒：非 GET / HEAD / POST 回 `405`（包括预检的 `OPTIONS`，且从不回任何 CORS 头），非 Windows 宿主（Web 版、macOS / Linux、纯 Node）回 `501`（macOS / Linux 走深链，不经过这条路由），缺 `x-dsh-notify-me-focus: focus` 头回 `403`。

那个头只是「这是页面发来的」标记，不是防线——DNS rebinding 的恶意页对目标地址而言是同源的，能带任意自定义头、也不触发预检。真正的闸门是三层：对端地址必须是 loopback，或恰好是监听器自己绑定的那个 IP；`Host` 必须是 loopback 名（`127.0.0.1` / `localhost` / `[::1]`，可带端口）或同一个绑定地址，因为壳转发时 `host` 已被删掉、由 fetch 按它拨号的 URL 重填，而 rebinding 的页面 Host 仍是攻击者域名；带了 `Origin` 就必须和 `Host` 同源。任一条不符回 `403`，`reason` 分别是 `bad-remote` / `bad-host` / `cross-origin`。`GET` 只回 `{ok, route, enabled, desktop, platform}`，装完可以先用浏览器打开确认路由在不在。400 毫秒内的重复调用合并成一次，脚本超过 8 秒没回话就 kill 掉按失败处理。

这八条宿主路由（focus、回复摘要、macOS 通知、Windows Toast、页面桥接、host-fallback 健康探针、同源中继、通知图标）现在还共用一层 DSH 准入：宿主若提供 `connection` 服务，handler 会先调 `connection.requestRejection(req)`——DSH 自己的路由也走这里，包含 Host / Origin 围栏和浏览器登录态校验；它返回 401 / 403 就原样转发（`reason` 为 `unauthenticated` / `untrusted`），通过后才轮到上面这套插件自己的闸门。唯一的例外是页面桥接关闭时的那条状态探测：没有状态体可保护，`GET` / `HEAD` 的 `204`（以及 `POST` 的 `404`）在准入与插件闸门之前就答完。宿主没有这个服务（旧版 DSH、纯 Node、离线测试）时跳过前者、退回插件闸门，行为与之前相同。这一层收在 `lib/page-bridge.js` 的 `guardRequest()` 里。

抬不起来的几种场合与[已知限制](#已知限制)里列的一致（提权窗口、另一虚拟桌面、前台被反复抢走），一律如实回 `202`、对话照常切。`SW_HIDE` 到托盘的隐藏主窗原来直接回 `202`，1.21.0 起先 `SW_SHOW` 再走同一套激活步骤（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）。

</details>

### macOS 桌面端怎么发系统通知

页面里的 `new Notification()` 在 macOS 的 DSH Desktop（`dsh-app://app`）上进不了通知中心——不弹，也不报错（`Notification.permission` 照样是 `granted`）。插件在这一平台上改走宿主：页面 POST `/__dsh-notify-me/mac-notify`，宿主（`lib/mac-notify.js`）拉起 `macos/` 下的小助手 `DSH Notify.app`，由它用 `UNUserNotificationCenter` 发一条真正的系统通知。

<details>
<summary>展开一次性准备、点击回跳、标题拆分与闸门</summary>

- **一次性准备**：npm 包自带编好的 `macos/DSH Notify.app`（`arm64` + `x86_64` 通用二进制，随包发布），不需要 Xcode Command Line Tools，也不用手动编译。想自己重建或这份目录被删了，可执行 `bash macos/build.sh`（需要 Xcode Command Line Tools，几秒钟）重编；npm 更新会用随包版本覆盖本地自建版本。通常首次请求通知授权时系统会询问；如果拒绝过，可在「系统设置 → 通知 → DSH Notify」里打开（前提是该条目存在）。编译晚于 DSH 启动也不要紧：宿主每次探测都会重新看一眼助手，第一次发现它时还会补一次 LaunchServices 注册（点了通知要回到对话，靠的就是这条注册），不用重启宿主。
- **授权弹窗与 `ERROR=not-authorized`（[#96](https://github.com/chromoany/dsh-notify-me/issues/96)）**：首次请求通知授权时系统会弹窗询问；请直接在弹窗里允许。小助手最多等 180 秒并等用户回答，宿主再多等几秒，不会在 20 秒时把还在等待的弹窗提前结束。若已经拒绝或被系统关闭，之后可能直接返回 `ERROR=not-authorized`：在「系统设置 → 通知 → DSH Notify」里允许（前提是该条目存在）；若列表中仍没有条目，原因尚待确认，临时可使用页面提示音、标题标记或已配置的外部推送，无需关闭系统安全功能。
- **走哪条路是自动的**：宿主只在「macOS + 桌面壳（Electron 二进制）+ 助手已编译」三个条件都满足时注册这条路由；任一不满足，`GET` 探测报 `enabled: false`，页面继续用自己原来的通知，行为与改动前一致。`dsh web`（浏览器）永远走不到这条路由。
- **点通知回到对应对话**：小助手把会话 id 写进临时目录的 `dsh-notify-me-click.json` 并打开 `dsh://open` 抬窗；页面重新获得焦点时 `GET` 一次取走这个 id、切到对应对话，取走后即清掉，不会重复跳转。DSH 本来就处于前台时 `dsh://open` 不产生新的激活，页面收不到 `focus`，所以通知挂出后、页面在前台时还会每秒探测一次宿主（最多 120 秒），点击后 1 秒内完成切换，读到点击即停；窗口不在前台时不轮询。`autoFocus` 关掉时只抬窗不切会话。
- **提示音**：设置里选「系统通知音」时交给 macOS，其余音效模式仍由页面自己合成，不会两声叠在一起。
- **设置页能看出助手在不在**：「运行环境与诊断」里有一行「macOS 通知助手」，写「已就绪」时还带上助手最近一次的返回（`OK` 或 `ERROR=…`，够判断是发不出去还是被系统收掉了），写「助手缺失（bash macos/build.sh）」时说明桌面端这会儿一条都弹不出来。助手缺席时点「试一试」会直接说没找到助手，不再报「已发送」；最近一次返回 `ERROR=not-authorized` 时，这一行和测试按钮都会提示去「系统设置 → 通知 → DSH Notify」允许。助手补回后不必重启 DSH：回设置页点一次，宿主会重新探测。
- **标题、副标题、正文三段都用上**：通知正文的第一行是对话名，「回复完成」这类没有摘要的提醒以前正文就只剩这一行，读起来像只告诉你「Main」。现在对话名放副标题（`--subtitle`，画在标题和正文之间），正文放回复摘要：没有摘要的提醒由主机的 `ctx.sessionQuery` 读回会话日志，取最后一条 assistant 消息的开头（80 字符，压成一行）。读不到就留空，提醒照发。带摘要的提醒把对话名升为副标题、摘要留在正文。审批提醒本来是一行「对话名 + 内容」，原样不动——拆开只会把内容弄丢。拆分放在 `lib/mac-notify.js`（`splitNotificationBody()`），摘要在同一处（`lastReplySnippet()`），小助手只负责画，因此这两条逻辑在任何平台都能测。
- **通知上仍然没有「同意 / 拒绝」按钮**：macOS 的通知动作要求注册通知类别，助手不碰审批状态，裁决仍在对话里做。
- **「镜像或共享屏幕」时系统会整体静音通知**：「系统设置 → 通知 → 通知中心 → 当镜像或共享屏幕时」有一个总开关，默认不是「允许通知」。它一掐住，通知其实已经发出、`usernoted` 日志里也能看到横幅投递记录，真正拦下的是 `donotdisturbd`（判成 `suppressed`，原因 `display shared`），屏幕上一条都不出现——插件这侧完全看不出来，观感就是「插件坏了」。触发它的不只是开会共享屏幕：DisplayLink 驱动接外接屏时一直在抓屏也算（两台屏在线时几乎每条都被掐），Sidecar、KVM 切屏、虚拟显示器、录屏同理。改成「允许通知」即可，插件不碰这个设置。
- **关掉它**：在 profile 的 patch 层给 `notify-me` 加 `macNotify: { enabled: false }`；或删掉 `macos/DSH Notify.app`，路由会退回 `enabled: false`。

与抬窗路由一样，这条路由只开一个 exact 路径，其余一律拒：非 GET / POST 回 `405`（含从不回 CORS 头的预检 `OPTIONS`），非 loopback 或未放行的 `Host` / `Origin` 回 `403`，POST 缺 `x-dsh-notify-me-mac: notify` 头回 `403`，助手不存在回 `501`，请求体不是合法通知回 `400`。响应里不含系统信息，只回报助手的退出状态。

</details>

### Windows 桌面端怎么发带按钮的通知

页面里的 `new Notification()` 在 Windows 桌面端不会被拒，但它带不了按钮：Electron 的渲染进程收到通知请求后只把 title / body / tag / icon / silent 抄给平台，`actions` 数组整个丢掉（`shell/browser/notifications/platform_notification_service.cc` 的 `DisplayNotification()`）；`dsh-app://` 页面又注册不了 Service Worker，而按钮通知只有 Service Worker 才画得出来。于是插件把审批提醒改由宿主发原生 Toast。Toast 的按钮与正文点击都由 AUMID 挂的 COM 激活器接住：按钮用 `activationType="background"`，点下去系统按需拉起注册在该 CLSID 下的激活器脚本，不依赖系统对未打包应用派发协议点击（[#58](https://github.com/chromoany/dsh-notify-me/issues/58)、[#74](https://github.com/chromoany/dsh-notify-me/issues/74)）。

<details>
<summary>展开路由、按钮裁决、注册表与 COM 激活器</summary>

1.28.0 起这条路由不只发审批：不带按钮的「需要你」与「回复完成」也由宿主发。打包的 DSH 桌面壳没有注册自己的 AppUserModelID，页面 `new Notification()` 交出去的那些通知在 Windows 上好一点的被折叠、差一点连通知中心都不进（[#64](https://github.com/chromoany/dsh-notify-me/pull/64)）；宿主这条通道有自己的 AUMID，不受这个影响。原生 Toast 的图标不再由页面指定——通知平台认的是 AUMID 注册项里的 `IconUri`，所以插件随包发一张透明底的铃铛（`assets/toast-icon.png`），注册时写进当前用户级的那条键；页面通道的 `icon` 也改成同一个文件的宿主路由，不再是 DSH 的根 favicon。

- **谁去弹**：宿主半（`lib/index.js`）注册 `POST /__dsh-notify-me/win-toast`，由它起一次 `powershell.exe` 跑 `lib/win-toast.ps1`，用 WinRT `ToastNotificationManager` 把通知发到插件自己的 AUMID `dsh-notify-me` 下，走同一套系统通知设置。**不能借 DSH 的 AUMID**：那个 AUMID 挂着 COM Toast 激活器，Windows 会把每次点击都交给 DSH 本体，Toast 上的按钮永远等不到派发（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)，1.21.2 修）。
- **按钮怎么裁决**：Toast 的两个按钮是 `activationType="background"`，分别带 `dsh-notify-me://approve?token=…` / reject 的参数。点按钮后系统把参数交给 AUMID 挂的 COM 激活器（见下条），激活器把 URL 写进动作目录，宿主在页面下一次探针时把动作交回页面；页面仍走审批面板里同一个 `decidePending()`——「同意」就是「允许一次」，不多放行任何东西。这条链路要求 Toast 挂在自己的 AUMID 下，否则点击会被别的应用的激活器截走。
- **按钮的左右与颜色**：XML 里先声明「拒绝」、再声明「同意」，Windows 按声明顺序从左往右画，所以 Toast 上拒绝在左、同意在右，和页内审批卡一致——1.28.2 及以前先声明「同意」，最左边那个按钮成了「同意」，习惯卡片位置的人一点就放行（[#70](https://github.com/chromoany/dsh-notify-me/issues/70)）。1.28.3 起，build 19041 及以上的 Windows 还给 `<toast>` 加 `useButtonStyle="true"`、两个按钮分别带 `hint-buttonStyle="Critical"`（红）/ `"Success"`（绿）；更老的系统不认这些属性，保持无样式，Toast 照发。
- **点正文也会抬窗**：正文点击统一走 `dsh-notify-me://open`（有会话时带 `?session=`，没有会话也保留为一次纯抬窗），不再把 `dsh://open` 当 Windows 抬窗手段——那条深链拉不起最小化窗口，更拉不起 `SW_HIDE` 到托盘的窗口。页面每 0.3 秒取一次动作（1.28.7 及以前是 1.5 秒），取到 `open` 先 POST 宿主 focus 路由抬窗、再切会话；不带按钮的提醒也按同样的间隔取，只是最多取 60 秒，点过正文就停（审批取到裁决为止，上限 180 秒）。间隔收到 0.3 秒，是因为动作文件由激活器写盘、页面只能在下一次探针看到它——按 1.5 秒取，点完正文最多还要再等 1.5 秒才开始抬窗（[#77](https://github.com/chromoany/dsh-notify-me/issues/77)）。探针是 loopback 上一个只读内存的 GET，代价可以忽略。托盘隐藏的窗口由 focus helper 先 `SW_SHOW` 再激活（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）。
- **点击怎么进插件**：AUMID 的 `CustomActivator` 指向 `{F0C6A9D2-4B7E-4D1A-9C53-8E2B6F7A0D41}`，这个 CLSID 的 `LocalServer32` 是 `conhost.exe --headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File lib/win-toast-activator.ps1 -ActionDir <动作目录>`。之所以用 `conhost --headless` 包一层：PowerShell 是控制台程序，DCOM 拉起它时一定会分配一个控制台；`-WindowStyle Hidden` 只在控制台宿主自己画窗口时有效，默认终端是 Windows Terminal 时那个控制台被交给 Terminal 的标签页承载，隐藏请求够不着它（[#76](https://github.com/chromoany/dsh-notify-me/issues/76)）。headless 的 conhost 不为子进程建可见窗口，实测点击路径（含系统冷启动）不出现任何窗口，冷启动 841–941 ms，还比原来带隐藏窗口的 1199 ms 快一点。发 Toast 之前宿主先用同样的命令把激活器起好（`windowsHide`），系统激活时直接复用，点下去不必再等冷启动（复用十几毫秒）。这不是开机常驻：随发通知而起，10 分钟没有新点击就自己退出，宿主停止或插件卸载时主动回收，宿主进程意外退出时预热副本也会跟着结束（`-WatchPid` 看门狗）。脚本用 `CoRegisterClassObject(REGCLS_MULTIPLEUSE)` 注册 `INotificationActivationCallback`（IID `53E31837-6600-4A81-9395-75CFFE746F94`，系统自带封送，不用自建 proxy/stub），把 `dsh-notify-me://<参数>` 写进动作目录；之后的认领、token 校验与 `decidePending()` 与页面通道共用一套。回调的两个字符串必须按 `LPWStr` 封送——.NET 默认按 BSTR 解释，会让 `appUserModelId` 与 `invokedArgs` 都变成空串：点击明明到了服务器，审批参数却是空的，这是整条链路里最容易卡住的一步。
- **中文用户名等非 ASCII profile**：动作目录由注册表里的 `LocalServer32` 命令行传入、由 PowerShell 按 Unicode 解释，激活器脚本正文全是 ASCII；此前那层按 UTF-16LE + BOM 写盘、靠 `ExpandEnvironmentStrings` 解析路径的 VBS 已随协议路线一起删掉，[#36](https://github.com/chromoany/dsh-notify-me/issues/36) 那类 `800A004C` 没有复发的入口。升级后第一次发 Toast 前会清掉旧协议键与该脚本，不用手动处理。
- **注册**：第一次发 Toast 前先只读检查 `HKCU\Software\Classes\AppUserModelId\dsh-notify-me` 的 `DisplayName`、可选 `IconUri`、`CustomActivator`，以及该 CLSID 的 `LocalServer32` 和旧协议键。全部一致且旧协议键不存在时直接复用，不调用 `reg.exe` 写操作；只有首次安装、值缺失/不一致（例如插件路径变化）或旧协议键仍存在时才写，并且只补缺失或错误的项。旧版 `HKCU\Software\Classes\dsh-notify-me` 协议键仅在确认存在时调用 `reg delete … /f` 清理一次，删键成功才删旧 VBS，删键失败按注册失败重试；只读查询失败或无法解析时回退到完整注册，保证首次可用。所有 `reg.exe` 调用都带 `windowsHide`，当前用户级、不需要管理员权限。“永久不写”只在注册表项未被清理、插件路径未变化时成立；重装、移动目录或清理注册表后会重新写一次。随后按 tag 记账到 `ToastNotificationManager.History`。token 单次、3 分钟有效；动作文件被取走后即删。注册失败仍按原机制记 warning（含失败子命令与 stderr 首行），5 分钟后随下一次 Toast 重试，成功才缓存；期间按钮与正文点击不生效，`debug().winNative.last` 显示 `ok:activation-unavailable`。
- **为什么不再按 build 分流**：微软自己的回复承认，「未打包应用不实现 COM 激活器、系统也照 XML 派发协议激活」这条替代路线只修在 18967 之后的预览分支，没进 19041 / 19045 的服务分支（[microsoft-ui-xaml#1939](https://github.com/microsoft/microsoft-ui-xaml/issues/1939)）。实测也印证：19045 上 AUMID + 空存根 + 开始菜单快捷方式全补齐，点按钮、点正文仍然只把通知收掉（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)）；22631 上同样（[#74](https://github.com/chromoany/dsh-notify-me/issues/74)）；只有 26200 会派发。而 COM 激活器在 19045、22631、26200 上都收到了点击。1.28.6 起只剩这一条：不猜 build 号，也不赌系统对未打包应用的宽容。
- **不弹的场合**：非 Windows 桌面宿主、`winToast.enabled: false`、`powershell.exe` 不存在、或激活器脚本缺失（`reason` 分别是 `disabled` / `helper-missing`），路由报 `enabled: false`（`501`），页面继续用自己那条不带按钮的通知，行为与改动前一致。
- **关掉它**：在 profile 的 patch 层给 `notify-me` 加 `winToast: { enabled: false }`，三种提醒都回到页面自己的通知（审批没有按钮）。
- **自动消失与收起**：原生 Toast 归 `trackToast()` 记账，普通通知 5 秒（「总是关闭 / 从不关闭」照旧），带按钮的审批不挂计时器——它按 `scenario="reminder"` 发，等 `decidePending()` 结算、或在别的客户端（手机 DSH Go 走 Remote / Relay）被答掉时随这条等待一起收回、或回到页面（`keepOnReturn` 关闭时）由 `withdrawToasts()` 收起，Windows 不会几秒后把它折进操作中心。不带按钮的提醒用平台自己的短时长；「从不关闭」时也按 `reminder` 发、常驻到点掉或回到页面，跟页面通道的语义一致。

路由只开一个 exact 路径，其余一律拒：非 GET / POST 回 `405`，非 loopback 或未放行的 `Host` / `Origin` 回 `403`，POST 缺 `x-dsh-notify-me-win: toast` 头回 `403`，请求体不合法回 `400`。响应只回报投递状态，不含系统信息。

</details>

## 已知限制

**运行前提**

- 默认只在页面开着时提醒（后台标签 / 最小化可以，关标签页即失效——浏览器层方案固有限制）。开启宿主侧兜底后，页面关闭仍能收到**外部推送**：它要 profile 里 `hostFallback.enabled: true`、`gateway.target`（或 `hostFallback.target`）与一个 0600 凭据文件，而且宿主进程自己在跑。
- 通知经由浏览器弹出，需允许浏览器通知权限；每次页面加载后第一次出声 / 弹通知前要先在页面上点过一下；未授权时只剩提示音与标题标记。
- 系统通知横幅只画在主屏：Windows 没有设置项、Chromium 没有 API 能把它指到别的显示器（多屏时副屏收不到）。要跨屏只能靠外部推送转到手机（1.12.0 起页面里不再画审批卡片）。
- 配置存在浏览器 `localStorage`：换浏览器 / 设备或清除站点数据后回到默认值（设置页可一键恢复默认）。

**平台差异**

- 快捷裁决按钮要 Service Worker：`http://127.0.0.1`、`https` 可用，`http://192.168.x.x` 这类局域网地址不行；**桌面端（`dsh-app://`）已实测无法注册 Service Worker**（宿主未开放 `allowServiceWorkers` 特权）。因此 Windows 桌面端的审批按钮改由宿主发原生 Toast（见 [Windows 桌面端怎么发带按钮的通知](#windows-桌面端怎么发带按钮的通知)），macOS 桌面端仍无按钮、点通知回对话裁决。宿主不渲染通知按钮时，`debug()` 的 `bridge` 字段会说明原因，其余功能不受影响。
- **装成应用的窗口里按钮可能不出现**：把页面装成应用（Edge 的 PWA）后，审批通知的按钮不一定画得出来。Service Worker 的注册只要在冷启动时失败一次，这个窗口之后的审批就都会落到没有按钮的页面通知上（1.28.10 起第一条需要按钮的审批会重试一次注册）；注册成功也仍无法从页面确认平台是否真把 `actions` 画出来。所以装成应用的窗口里审批正文一律补「（点开通知回到对话里裁决）」，标签页里有真按钮时正文不变。`debug()` 的 `bridge` / `bridgeRetried` / `lastToastChannel` / `displayMode` 能分清是哪一种。
- **Windows 上只有一条激活路线**：不论 build 多少，按钮与正文点击都进 AUMID 挂的 COM 激活器，再落到同一个动作目录、同一套 token 与 `decidePending()`（见 [Windows 桌面端怎么发带按钮的通知](#windows-桌面端怎么发带按钮的通知)）。`debug()` 的 `winNative` 会说明这条通道当前可不可用。
- **预热没赶上时会慢一点，但不会再露窗**：宿主预热了激活器，点击是十几毫秒；预热进程被杀、还没就绪（宿主刚起就点了通知）、或注册被拒时，点击退回注册表里那条 `LocalServer32` 命令，由系统拉起 conhost + PowerShell，这一次要等约 0.85–0.95 秒的冷启动，但同样不出现控制台窗口（`conhost --headless`，[#76](https://github.com/chromoany/dsh-notify-me/issues/76)）。宿主还在时，发过通知后预热进程会驻留至多 10 分钟（没有新点击就退出）；宿主一退出或崩溃，预热副本立刻结束，只有注册表兜底起的那份没有宿主可跟，靠 10 分钟自退。驻留这件事是「点击不弹窗」与 [#71](https://github.com/chromoany/dsh-notify-me/issues/71)「不要留常驻 PowerShell」之间的折中。抬窗在没有 .NET Framework 编译器的机器上退回 PowerShell 脚本，比编译出的 helper 慢 0.4–1 秒，功能不受影响。
- Windows 的系统通知标签上限 64 字符，而 Chromium 交给平台的是 `n#<origin>#<tag>` 整串——桌面页面 `dsh-app://app` 一项就占去 16 个。插件按当前 `location.origin` 算剩余预算，超长时保留可读前缀、尾部换成短哈希，所以 `debug()` 里看到的标签可能被截短；平台仍然拒发时，原文记在 `debug().lastToastReject`，设置页的测试按钮也会如实报出来，不再「提示已发送但什么都没弹」。
- 桌面端（Windows）点通知后窗口仍可能抬不起来：目标窗口属于更高完整性级别（提权 / UAC）、在另一个虚拟桌面、或前台被别的进程反复抢回去时，宿主脚本回 `FOCUSED=0`、路由回 `202`，对话照常切（详见[桌面端怎么抬窗的](#桌面端怎么抬窗的)）。`SW_HIDE` 到托盘的隐藏窗口 1.21.0 起先 `SW_SHOW` 再抬，不再属于这一条（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）。
- 桌面端（macOS / Linux）点通知依赖 `dsh://open` 深链：系统未注册 `x-scheme-handler/dsh`、或壳没有 `second-instance` / `open-url` 处理时抬不起来；Linux 上已实测正常，macOS 未实测。
- macOS 桌面端：页面自带的 `new Notification()` 进不了通知中心（`Notification.permission` 报 `granted` 却什么也不弹），所以插件改由宿主拉起助手发通知；npm 包自带编好的通用助手，不用自己编译，助手缺失时可用 `bash macos/build.sh` 重建（见 [macOS 桌面端怎么发系统通知](#macos-桌面端怎么发系统通知)）。助手缺失时退回原行为，即桌面端弹不出系统通知；设置页会写明「助手缺失」，测试按钮也照实说，不会报「已发送」。系统级的「当镜像或共享屏幕时」开关会静音全部通知（DisplayLink / Sidecar / KVM / 虚拟显示器 / 录屏 / 会议共享屏幕都会触发），插件感知不到，见同一条目。审批按钮在 macOS 桌面宿主上仍然不渲染；Windows 桌面端改由宿主发原生 Toast，按钮可用（见 [Windows 桌面端怎么发带按钮的通知](#windows-桌面端怎么发带按钮的通知)）。
- Android Chrome 只允许安全上下文注册 Service Worker（`https` 或 `http://localhost`）；用 `http://192.168.x.x` 打开时通知发不出，只剩提示音与标题标记，`debug().bridge` / `debug().lastToastReject` 会写明原因。关掉快捷裁决不影响这条退路——普通通知与审批通知都会自己注册那个 Service Worker。
- 「繁體中文」与「Русский」这两档都是插件自带的（宿主语言包只有简体中文与 English）：各自只管本插件的通知文字、标题标记与设置界面，宿主其余界面仍按宿主自己的语言显示。`auto` 下 `zh-TW` / `zh-HK` / `zh-MO` / `zh-Hant` 这类标签都按繁體处理，`ru` 按俄语处理。

**提醒内容与时机**

- `≥ 0.1.6`（含 `0.2.0-rc.2`、`0.2.1-rc.2`）的宿主快照不再提供 `nodes`。完成提醒缺摘要时，页面通过同源 `POST /__dsh-notify-me/reply-snippet` 请宿主从 `ctx.sessionQuery` 读会话日志，取最后一条 assistant 消息开头 80 字符（压成一行），Windows 原生 Toast 与页面通知都用这条摘要；macOS 桌面助手与中继仍由宿主在发送前补。路由与其他宿主路由共用本机闸门，只收 `POST`，请求体上限 16 KiB；宿主没有 `sessionQuery`、读日志失败或路由不可用时返回空文本，正文只剩会话名，提醒照常触发。
- 标题标记由宿主与插件共同写 `document.title`：宿主重算标题时标记可能被覆盖，直到下一次提醒事件重新写成。
- 「当前对话不弹通知」按「窗口是否在前台」判定：被别的应用盖住、切到别的应用、最小化都算后台；回到前台或重新有键鼠输入后恢复静默。
- 按对话静音的标记注在宿主的 `sidebar.session.row.leading` 槽位，而宿主在「这条会话有运行状态」时用状态点占着这个位置，标记就不渲染——正在跑的后台任务看不到划掉的铃铛，停下后自动回来；静音本身不受影响。

**外部推送**

- 受浏览器跨域（CORS）限制：端点不放行时自动降级为「送出但不可确认」（no-cors），如实标为「已送出不可确认」；Discord、飞书、Server酱、WxPusher、Telegram 放行跨域（Telegram 回 `Access-Control-Allow-Origin: *`），可直接确认送达。钉钉不放行任何 CORS 头、又只收 `application/json`，页面发不出去，所以没有做成目标类型（自建中转 + 自定义目标才行）。临时失败（网络中断、5xx、429）按退避重试，重试仍失败进失败记录，其余错误立即停、不重试；转发在本地提醒决定要发之后才触发，所以被静音的提醒也不会外发。
- 同源中继补的是两件页面做不到的事：「页面够不到要认证的网关」，以及「回复完成」缺正文。前者由页面 POST 到同源路由、宿主补凭据并回传网关真实状态码；后者由宿主用 `sessionId` 读该会话日志，把最后一条回复补成正文再推给你的网关。第二件会把会话内容送出去：只有本机或监听地址来的请求才读，`relay.snippetLimit` 设 `0` 可关掉，从公网名字进来的请求过了闸门也只转发页面自己的载荷。仍然成立的边界有几条——中继与宿主侧兜底都要求宿主进程在运行（`dsh web` 或桌面端主进程），它们不是独立守护进程，宿主退出就都停；宿主跑在代理环境里时网关域名要进 `no_proxy`，否则投递会绕到代理出去；兜底只补外部推送，本地系统通知、提示音、标题标记与审批按钮仍要页面在；`pageLeaseMs: 0` 是调试开关，页面开着也会收到两份；中继路由路径等同于口令，别让它出现在公开记录里。

**设置页图标补丁**

- 左侧导航行图标靠 DOM 补丁：外壳按分区 id 硬编码图标且 `settings.section` 没有图标字段，插件只能在面板渲染后把那一行的 `<svg>` 换成铃铛。命中依赖宿主当前的面板结构（`data-shortcut-modal="settings"` + 导航按钮里的标签 `<span>`），DSH 改了这套结构就会静默回落到默认齿轮，其余功能不受影响。标志与命名的取舍见 [docs/brand/README.md](docs/brand/README.md)。

## 开发自检

```sh
node --check lib/client.js
node --check lib/index.js
npm test                         # smoke-test（状态机）+ host-route-test（宿主半路由）+ page-bridge-test + host-fallback-test + relay-route-test + cordis-host-test + mac-notify-test + mac-notify-content-test + win-toast-test
npm pack --dry-run               # 预览发布包
```

各套件覆盖范围、手动检查与失败排查见 [docs/testing.md](docs/testing.md)。

## 致谢与贡献须知

<a href="https://github.com/MengHsir"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/MengHsir.png" width="40" height="40" alt="@MengHsir" title="MengHsir"></a>
<a href="https://github.com/edision"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/edision.png" width="40" height="40" alt="@edision" title="edision"></a>
<a href="https://github.com/azy2"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/azy2.png" width="40" height="40" alt="@azy2" title="azy2"></a>
<a href="https://github.com/immofon"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/immofon.png" width="40" height="40" alt="@immofon" title="immofon"></a>
<a href="https://github.com/bakasbk"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/bakasbk.png" width="40" height="40" alt="@bakasbk" title="bakasbk"></a>
<a href="https://github.com/XinAnzzZ"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/XinAnzzZ.png" width="40" height="40" alt="@XinAnzzZ" title="XinAnzzZ"></a>
<a href="https://github.com/AgMahone"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/AgMahone.png" width="40" height="40" alt="@AgMahone" title="AgMahone"></a>
<a href="https://github.com/d0ublecl1ck"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/d0ublecl1ck.png" width="40" height="40" alt="@d0ublecl1ck" title="d0ublecl1ck"></a>
<a href="https://github.com/EliteOtaku"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/EliteOtaku.png" width="40" height="40" alt="@EliteOtaku" title="EliteOtaku"></a>
<a href="https://github.com/Wh1stle05"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Wh1stle05.png" width="40" height="40" alt="@Wh1stle05" title="Wh1stle05"></a>
<a href="https://github.com/yanzhaohui1999"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/yanzhaohui1999.png" width="40" height="40" alt="@yanzhaohui1999" title="yanzhaohui1999"></a>
<a href="https://github.com/RiZhiZhaoYi"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/RiZhiZhaoYi.png" width="40" height="40" alt="@RiZhiZhaoYi" title="RiZhiZhaoYi"></a>
<a href="https://github.com/yuexian7"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/yuexian7.png" width="40" height="40" alt="@yuexian7" title="yuexian7"></a>
<a href="https://github.com/shrekcg"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/shrekcg.png" width="40" height="40" alt="@shrekcg" title="shrekcg"></a>
<a href="https://github.com/Donald-Yip"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Donald-Yip.png" width="40" height="40" alt="@Donald-Yip" title="Donald-Yip"></a>
<a href="https://github.com/thissensen"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/thissensen.png" width="40" height="40" alt="@thissensen" title="thissensen"></a>
<a href="https://github.com/dunxuan"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/dunxuan.png" width="40" height="40" alt="@dunxuan" title="dunxuan"></a>
<a href="https://github.com/unnamed42"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/unnamed42.png" width="40" height="40" alt="@unnamed42" title="unnamed42"></a>
<a href="https://github.com/LIEGU0317"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/LIEGU0317.png" width="40" height="40" alt="@LIEGU0317" title="LIEGU0317"></a>
<a href="https://github.com/ekexium"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/ekexium.png" width="40" height="40" alt="@ekexium" title="ekexium"></a>
<a href="https://github.com/AomiRaku"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/AomiRaku.png" width="40" height="40" alt="@AomiRaku" title="AomiRaku"></a>
<a href="https://github.com/Matthew-Laplace"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Matthew-Laplace.png" width="40" height="40" alt="@Matthew-Laplace" title="Matthew-Laplace"></a>
<a href="https://github.com/xty13114150041"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/xty13114150041.png" width="40" height="40" alt="@xty13114150041" title="xty13114150041"></a>
<a href="https://github.com/Inh-ui"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Inh-ui.png" width="40" height="40" alt="@Inh-ui" title="Inh-ui"></a>
<a href="https://github.com/sakurakugu"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/sakurakugu.png" width="40" height="40" alt="@sakurakugu" title="sakurakugu"></a>
<a href="https://github.com/AlbertDope"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/AlbertDope.png" width="40" height="40" alt="@AlbertDope" title="AlbertDope"></a>
<a href="https://github.com/yangmin19990201-crypto"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/yangmin19990201-crypto.png" width="40" height="40" alt="@yangmin19990201-crypto" title="yangmin19990201-crypto"></a>
<a href="https://github.com/TianqiCai"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/TianqiCai.png" width="40" height="40" alt="@TianqiCai" title="TianqiCai"></a>
<a href="https://github.com/MVennn"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/MVennn.png" width="40" height="40" alt="@MVennn" title="MVennn"></a>
<a href="https://github.com/fgql"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/fgql.png" width="40" height="40" alt="@fgql" title="fgql"></a>
<a href="https://github.com/you9you"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/you9you.png" width="40" height="40" alt="@you9you" title="you9you"></a>
<a href="https://github.com/Mz135mz"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Mz135mz.png" width="40" height="40" alt="@Mz135mz" title="Mz135mz"></a>
<a href="https://github.com/01101sam"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/01101sam.png" width="40" height="40" alt="@01101sam" title="01101sam"></a>
<a href="https://github.com/CheungPuiKwan"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/CheungPuiKwan.png" width="40" height="40" alt="@CheungPuiKwan" title="CheungPuiKwan"></a>
<a href="https://github.com/wx233Github"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/wx233Github.png" width="40" height="40" alt="@wx233Github" title="wx233Github"></a>
<a href="https://github.com/HowardXue7790"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/HowardXue7790.png" width="40" height="40" alt="@HowardXue7790" title="HowardXue7790"></a>
<a href="https://github.com/dsadw"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/dsadw.png" width="40" height="40" alt="@dsadw" title="dsadw"></a>
<a href="https://github.com/blue-bottle"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/blue-bottle.png" width="40" height="40" alt="@blue-bottle" title="blue-bottle"></a>
<a href="https://github.com/ceh-ylhy"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/ceh-ylhy.png" width="40" height="40" alt="@ceh-ylhy" title="ceh-ylhy"></a>
<a href="https://github.com/aleXela17"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/aleXela17.png" width="40" height="40" alt="@aleXela17" title="aleXela17"></a>
<a href="https://github.com/YellowRandy"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/YellowRandy.png" width="40" height="40" alt="@YellowRandy" title="YellowRandy"></a>
<a href="https://github.com/Yan-Jack-jie"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Yan-Jack-jie.png" width="40" height="40" alt="@Yan-Jack-jie" title="Yan-Jack-jie"></a>
<a href="https://github.com/SummerRay160"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/SummerRay160.png" width="40" height="40" alt="@SummerRay160" title="SummerRay160"></a>
<a href="https://github.com/No0-machine"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/No0-machine.png" width="40" height="40" alt="@No0-machine" title="No0-machine"></a>
<a href="https://github.com/abworks-dev"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/abworks-dev.png" width="40" height="40" alt="@abworks-dev" title="abworks-dev"></a>
<a href="https://github.com/baolang00"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/baolang00.png" width="40" height="40" alt="@baolang00" title="baolang00"></a>
<a href="https://github.com/lhy1111"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/lhy1111.png" width="40" height="40" alt="@lhy1111" title="lhy1111"></a>
<a href="https://github.com/msTemp001"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/msTemp001.png" width="40" height="40" alt="@msTemp001" title="msTemp001"></a>
<a href="https://github.com/dawn2766"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/dawn2766.png" width="40" height="40" alt="@dawn2766" title="dawn2766"></a>
<a href="https://github.com/wpz1212ccl"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/wpz1212ccl.png" width="40" height="40" alt="@wpz1212ccl" title="wpz1212ccl"></a>
<a href="https://github.com/glvaper"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/glvaper.png" width="40" height="40" alt="@glvaper" title="glvaper"></a>
<a href="https://github.com/Enough1122"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Enough1122.png" width="40" height="40" alt="@Enough1122" title="Enough1122"></a>
<a href="https://github.com/YiWanZhouer"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/YiWanZhouer.png" width="40" height="40" alt="@YiWanZhouer" title="YiWanZhouer"></a>
<a href="https://github.com/IronManCantFix"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/IronManCantFix.png" width="40" height="40" alt="@IronManCantFix" title="IronManCantFix"></a>
<a href="https://github.com/xdedss"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/xdedss.png" width="40" height="40" alt="@xdedss" title="xdedss"></a>
<a href="https://github.com/ttxs69"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/ttxs69.png" width="40" height="40" alt="@ttxs69" title="ttxs69"></a>
<a href="https://github.com/JackyIsJacky"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/JackyIsJacky.png" width="40" height="40" alt="@JackyIsJacky" title="JackyIsJacky"></a>
<a href="https://github.com/magirisyang"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/magirisyang.png" width="40" height="40" alt="@magirisyang" title="magirisyang"></a>
<a href="https://github.com/DevilSpiderX"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/DevilSpiderX.png" width="40" height="40" alt="@DevilSpiderX" title="DevilSpiderX"></a>
<a href="https://github.com/joyatcloudfall"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/joyatcloudfall.png" width="40" height="40" alt="@joyatcloudfall" title="joyatcloudfall"></a>
<a href="https://github.com/ygttygtt"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/ygttygtt.png" width="40" height="40" alt="@ygttygtt" title="ygttygtt"></a>
<a href="https://github.com/sryimnoob123"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/sryimnoob123.png" width="40" height="40" alt="@sryimnoob123" title="sryimnoob123"></a>
<a href="https://github.com/aiyinduiwoxiao"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/aiyinduiwoxiao.png" width="40" height="40" alt="@aiyinduiwoxiao" title="aiyinduiwoxiao"></a>
<a href="https://github.com/stvsl"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/stvsl.png" width="40" height="40" alt="@stvsl" title="stvsl"></a>
<a href="https://github.com/a452149367-ops"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/a452149367-ops.png" width="40" height="40" alt="@a452149367-ops" title="a452149367-ops"></a>
<a href="https://github.com/C-Joe1"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/C-Joe1.png" width="40" height="40" alt="@C-Joe1" title="C-Joe1"></a>
<a href="https://github.com/yidasanqian"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/yidasanqian.png" width="40" height="40" alt="@yidasanqian" title="yidasanqian"></a>
<a href="https://github.com/Lizi-git-hub"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/Lizi-git-hub.png" width="40" height="40" alt="@Lizi-git-hub" title="Lizi-git-hub"></a>
<a href="https://github.com/YiHui-Liu"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/YiHui-Liu.png" width="40" height="40" alt="@YiHui-Liu" title="YiHui-Liu"></a>
<a href="https://github.com/xu-weili"><img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/contributors/xu-weili.png" width="40" height="40" alt="@xu-weili" title="xu-weili"></a>

<details>
<summary>展开</summary>

| 贡献者 | 贡献 |
|:---:|:---|
| [@MengHsir](https://github.com/MengHsir) | [#1](https://github.com/chromoany/dsh-notify-me/issues/1)：「等待审批」不弹提醒的报障，由此定位到 `inject` 残留让条目停在 `pending`（1.1.4 修复） |
| [@edision](https://github.com/edision) | [#2](https://github.com/chromoany/dsh-notify-me/issues/2)：「等待审批 / 提问 / 方案确认」不触发的报障，指出数据源已迁到 `uiSession`（1.1.6 修复） |
| [@azy2](https://github.com/azy2) | [#3](https://github.com/chromoany/dsh-notify-me/issues/3)：上一条修复在真机上仍失效的定位——cordis 4 下必须走 `ctx.get()`（1.1.6 修复） |
| [@immofon](https://github.com/immofon) | [#4](https://github.com/chromoany/dsh-notify-me/issues/4)：macOS 支持的诉求，确认插件只用标准 Web API、能否运行取决于宿主 |
| [@bakasbk](https://github.com/bakasbk) | [#5](https://github.com/chromoany/dsh-notify-me/issues/5)：`0.2.0-rc.1` 上安装被拒的报障，peer 范围随后放宽（1.2.0） |
| [@XinAnzzZ](https://github.com/XinAnzzZ) | [#6](https://github.com/chromoany/dsh-notify-me/issues/6)：「需要你操作」全程哑火的报障，指出要迁到 `uiSession.sessionStatus`（1.2.0 修复） |
| [@AgMahone](https://github.com/AgMahone) | [#7](https://github.com/chromoany/dsh-notify-me/pull/7)：宿主代际兼容（0.1.6+ / 0.2.0）的独立复测 |
| [@d0ublecl1ck](https://github.com/d0ublecl1ck) | [#8](https://github.com/chromoany/dsh-notify-me/pull/8)：子代理会话静音（`ignoreSubagent`） |
| [@EliteOtaku](https://github.com/EliteOtaku) | [#9](https://github.com/chromoany/dsh-notify-me/issues/9)：桌面端抬窗链路的逐层排查与真实壳复测 |
| [@Wh1stle05](https://github.com/Wh1stle05) | [#10](https://github.com/chromoany/dsh-notify-me/pull/10)：「音效来源」（合成音 / 自定义音频 / 系统通知音） |
| [@yanzhaohui1999](https://github.com/yanzhaohui1999) | [#13](https://github.com/chromoany/dsh-notify-me/issues/13) / [#14](https://github.com/chromoany/dsh-notify-me/pull/14)：多会话下空闲页面占 CPU 的性能报告与修复 |
| [@RiZhiZhaoYi](https://github.com/RiZhiZhaoYi) | [#12](https://github.com/chromoany/dsh-notify-me/issues/12)：外部通知转发（Discord / Bark / Gotify / Webhook） |
| [@yuexian7](https://github.com/yuexian7) | [#17](https://github.com/chromoany/dsh-notify-me/issues/17)：手机端收消息的诉求，促成飞书 / Server酱 / WxPusher 三种目标 |
| [@shrekcg](https://github.com/shrekcg) | [#16](https://github.com/chromoany/dsh-notify-me/pull/16)：离开判定 `idleMinutes`、「回复完成」`donePolicy`、自动消失 `autoDismiss` |
| [@Donald-Yip](https://github.com/Donald-Yip) | #18（原 issue 已删除）：Windows 通知 tag 超 64 字符、审批测试通知被平台拒收的报告 |
| [@thissensen](https://github.com/thissensen) | [#19](https://github.com/chromoany/dsh-notify-me/issues/19)：被别的插件包装出来的子代理会话被当成独立对话、照常提醒的报障，划清了「判定只能依赖宿主给的 `origin`」这条边界 |
| [@dunxuan](https://github.com/dunxuan) | [#20](https://github.com/chromoany/dsh-notify-me/issues/20)：当前会话的通知正文用占位符、未取会话标题的报告 |
| [@unnamed42](https://github.com/unnamed42) | [#21](https://github.com/chromoany/dsh-notify-me/issues/21) / [#22](https://github.com/chromoany/dsh-notify-me/pull/22)：Linux 上深链抬窗失效的报障与补丁（1.14.4 恢复） |
| [@LIEGU0317](https://github.com/LIEGU0317) | [#24](https://github.com/chromoany/dsh-notify-me/issues/24) / [#25](https://github.com/chromoany/dsh-notify-me/pull/25) / [#29](https://github.com/chromoany/dsh-notify-me/issues/29) / [#30](https://github.com/chromoany/dsh-notify-me/pull/30)：宿主兜底推送与同源中继两个模块（1.15.0），以及兜底漏读转发开关的修复（1.19.0） |
| [@ekexium](https://github.com/ekexium) | [#23](https://github.com/chromoany/dsh-notify-me/issues/23)：按对话静音的诉求（1.16.0 支持） |
| [@AomiRaku](https://github.com/AomiRaku) | [#26](https://github.com/chromoany/dsh-notify-me/issues/26)：静音铃铛遮挡标题的反馈，改为可隐藏并补右键入口（1.18.0 支持） |
| [@Matthew-Laplace](https://github.com/Matthew-Laplace) | [#27](https://github.com/chromoany/dsh-notify-me/issues/27) / [#28](https://github.com/chromoany/dsh-notify-me/pull/28)：`keepOnReturn` 的提案与最小实现、「前台也提醒」一键预设（1.19.0 支持） |
| [@xty13114150041](https://github.com/xty13114150041) | [#31](https://github.com/chromoany/dsh-notify-me/issues/31) / [#32](https://github.com/chromoany/dsh-notify-me/pull/32)：macOS 页面通知不响的排查与宿主助手方案（1.19.0 支持） |
| [@Inh-ui](https://github.com/Inh-ui) | [#33](https://github.com/chromoany/dsh-notify-me/issues/33)：审批通知缺按钮的反馈，以及 Electron 丢弃 `actions` 的源码级定位（1.19.0 支持） |
| [@sakurakugu](https://github.com/sakurakugu) | [#34](https://github.com/chromoany/dsh-notify-me/pull/34)：同源中继的自定义 JSON 请求体模板（1.20.0 支持）；[#52](https://github.com/chromoany/dsh-notify-me/pull/52)：完成提醒缺正文时由宿主从会话日志补齐（1.24.0 支持） |
| [@AlbertDope](https://github.com/AlbertDope) | [#36](https://github.com/chromoany/dsh-notify-me/issues/36)：中文用户名下审批按钮必弹 `800A004C` 的根因定位与修复验证（1.20.1） |
| [@yangmin19990201-crypto](https://github.com/yangmin19990201-crypto) | [#37](https://github.com/chromoany/dsh-notify-me/issues/37)：同一 `800A004C` 的独立复现与根因核对（1.20.1） |
| [@TianqiCai](https://github.com/TianqiCai) | [#38](https://github.com/chromoany/dsh-notify-me/pull/38)：macOS 前台点通知不切会话的修复（1.21.0 收编） |
| [@MVennn](https://github.com/MVennn) | [#40](https://github.com/chromoany/dsh-notify-me/issues/40)：原生审批 Toast 点正文不唤醒最小化/托盘窗口的报障与定位（1.21.0 修复） |
| [@fgql](https://github.com/fgql) | [#41](https://github.com/chromoany/dsh-notify-me/issues/41) / [#42](https://github.com/chromoany/dsh-notify-me/issues/42)：审批 Toast 按钮不派发协议激活、桌面端窗口越抬越沉（1.21.2–1.21.4 修复）；[#71](https://github.com/chromoany/dsh-notify-me/issues/71)：Windows 10 上从托盘退出后残留一个隐藏的 `powershell.exe` 激活器，指出 `PostQuitMessage` 投给了计时器所在的线程池线程（1.28.4 修复） |
| [@you9you](https://github.com/you9you) | [#43](https://github.com/chromoany/dsh-notify-me/pull/43)：关掉「提醒音」后页面仍占音频输出设备的报障、管道级复现与首版补丁（1.21.5 收编） |
| [@Mz135mz](https://github.com/Mz135mz) | [#44](https://github.com/chromoany/dsh-notify-me/issues/44)：客户端半身从未 apply 的报障与双向复现（1.21.6 修复） |
| [@01101sam](https://github.com/01101sam) | [#45](https://github.com/chromoany/dsh-notify-me/pull/45) / [#46](https://github.com/chromoany/dsh-notify-me/pull/46)：连续 Goal 中间轮次误报「回复完成」的诊断与首版补丁、Telegram 外部推送（1.22.0 收编） |
| [@CheungPuiKwan](https://github.com/CheungPuiKwan) | [#49](https://github.com/chromoany/dsh-notify-me/issues/49) / [#50](https://github.com/chromoany/dsh-notify-me/pull/50)：macOS 通知只剩对话名、正文取不到回复内容的定位，与把对话名抬进 subtitle、宿主补回复摘要的补丁（1.23.0 收编） |
| [@wx233Github](https://github.com/wx233Github) | [#51](https://github.com/chromoany/dsh-notify-me/issues/51)：Android Chrome 里 `new Notification()` 抛 Illegal constructor 的报障、复现与改走 Service Worker 的补丁（1.23.0 修复） |
| [@HowardXue7790](https://github.com/HowardXue7790) | [#53](https://github.com/chromoany/dsh-notify-me/issues/53) / [#54](https://github.com/chromoany/dsh-notify-me/issues/54)：审批 Toast 在 Windows 上几秒就被收走（「从不关闭」同时失效）、点按钮弹 Microsoft Store 的报障，以及直接指到计时器与 VBS 那一行的定位（1.25.0 修复） |
| [@dsadw](https://github.com/dsadw) | [#55](https://github.com/chromoany/dsh-notify-me/issues/55) / [#56](https://github.com/chromoany/dsh-notify-me/pull/56)：任务栏 / Dock 未读角标的诉求与首版实现（1.25.0 收编，改成按会话计数） |
| [@blue-bottle](https://github.com/blue-bottle) | [#57](https://github.com/chromoany/dsh-notify-me/issues/57)：桌面端重启后静音列表整表失效的报障，附 LevelDB 证据证明存储写入正常、坏的是启动时读出的那份，由此定位到 1.17.0 里 `MUTED_MAX` 的声明晚于 `readConfig()`（1.18.0 修复） |
| [@ceh-ylhy](https://github.com/ceh-ylhy) | [#58](https://github.com/chromoany/dsh-notify-me/issues/58)：Windows 10 上原生审批按钮点不动的一手实测与改法建议（1.26.0 修复，顺带纠正 interface IID 与 `LPWStr` 封送两处）；[#67](https://github.com/chromoany/dsh-notify-me/issues/67)：「回复完成」第二声偶发被截断的量测与按音频时钟收尾的补丁（1.28.0 修复） |
| [@aleXela17](https://github.com/aleXela17) | [#59](https://github.com/chromoany/dsh-notify-me/issues/59) / [#60](https://github.com/chromoany/dsh-notify-me/pull/60) / [#61](https://github.com/chromoany/dsh-notify-me/issues/61) / [#63](https://github.com/chromoany/dsh-notify-me/pull/63)：俄语界面、通知文案与五档语言的整套接线（1.27.0 收编），以及未知界面语言改为回落英文的提案（1.27.1 修复），以及俄语 README 的可读性重写与「回复完成」策略标签改名（#63），以及 1.28.x 的俄语措辞同步（#69） |
| [@YellowRandy](https://github.com/YellowRandy) | [#62](https://github.com/chromoany/dsh-notify-me/issues/62)：1.26.0 上「测试角标」卡在 3、角标与插件总开关点后界面不刷新的报障，以及把根因指到 `setCfg(setConfigLocal(...))` 的静态定位（1.27.2 修复，顺带补上缺 `clearAppBadge` 时的清角标退路） |
| [@Yan-Jack-jie](https://github.com/Yan-Jack-jie) | [#64](https://github.com/chromoany/dsh-notify-me/pull/64)：打包的 Windows 桌面壳里不带按钮的提醒（「需要你」「回复完成」）根本不弹的报障、把根因指到壳从未注册自己的 AppUserModelID，并给出补丁（1.28.0 收编，另补点击抬窗、宿主拒绝时回退页面通道与「从不关闭」的常驻） |
| [@SummerRay160](https://github.com/SummerRay160) | [#66](https://github.com/chromoany/dsh-notify-me/issues/66)：Windows 通知图标是 DSH 的黑鲸鱼、在深色通知上看不清的报障，指出图标取的是页面 favicon、包内根本没有图片；以及通知权限被拒时 `debug().lastToastReject` 与 `api.test()` 仍说「已发送」（1.28.0 修复） |
| [@No0-machine](https://github.com/No0-machine) | [#72](https://github.com/chromoany/dsh-notify-me/issues/72)：手机端（DSH Go / Remote）裁决审批后电脑端原生 Toast 不收起、滞留到自动消失超时的报障与复现步骤，指出只有页面上的点击才会撤回它（1.28.4 修复） |
| [@abworks-dev](https://github.com/abworks-dev) | [#73](https://github.com/chromoany/dsh-notify-me/issues/73)：默认安装下页面每 60 秒一次的 `host-bridge` 探测在 DevTools 里刷出一条 404 的报障，提议关闭时回无正文 204（1.28.5 修复） |
| [@baolang00](https://github.com/baolang00) | [#74](https://github.com/chromoany/dsh-notify-me/issues/74)：Windows 11 23H2（22631）上审批 Toast 按钮点了没反应的报障，附事件日志、动作目录与改动前后的对照实测，把问题定位到 build 分流本身（1.28.6 修复） |
| [@lhy1111](https://github.com/lhy1111) | [#75](https://github.com/chromoany/dsh-notify-me/issues/75)：macOS「镜像或共享屏幕」下通知被系统整体静音的诊断——`usernoted` 有投递记录、`donotdisturbd` 判 `suppressed` 且原因 `display shared`，附 356 条与 91 条的前后对照；以及助手编译晚于宿主启动时永远认不出、`lsregister` 从未执行的定位（1.28.7 修复） |
| [@msTemp001](https://github.com/msTemp001) | [#76](https://github.com/chromoany/dsh-notify-me/issues/76)：Win11 默认终端为 Windows Terminal 时，每次带按钮的通知都留下一个可见 PowerShell 窗口的报障，两台机器上的对照实测（WT 下 `MainWindowHandle` 非 0、conhost 下为 0），把根因指到 `-WindowStyle Hidden` 够不着 Terminal 委派；并实测 `conhost --headless` 会吞掉 stdout/stderr，只能用在不出 stdio 的进程上（1.28.8） |
| [@dawn2766](https://github.com/dawn2766) | [#77](https://github.com/chromoany/dsh-notify-me/issues/77)：点通知弹命令行窗口、跳转过慢的报障与「一周前还没有」的回归时间点，指向 1.28.6 引入的 COM 激活器路径（1.28.8）；[#79](https://github.com/chromoany/dsh-notify-me/issues/79)：开着「当前对话不弹通知」时，侧栏切到插件页后提醒全断的复现，以及宿主 `mainView` 持有关系的定位（1.28.9 修复） |
| [@wpz1212ccl](https://github.com/wpz1212ccl) | [#78](https://github.com/chromoany/dsh-notify-me/pull/78)：按真实点击路径测出激活器冷启动 1247–1469 ms、预热命中 19 ms 的对照，提出「发 Toast 前用 `windowsHide` 预热同一 CLSID 服务器」并给出补丁；本仓库据此自研（`conhost --headless` 加原生抬窗 helper），未合并（1.28.8） |
| [@glvaper](https://github.com/glvaper) | [#80](https://github.com/chromoany/dsh-notify-me/issues/80)：Edge 装成应用（PWA）后审批通知没有「同意 / 拒绝」的报障，附 Windows / Edge / DSH 版本与「标签页正常、安装后消失」的对照，并主动提出帮忙验证分支（1.28.9 修复）；[#82](https://github.com/chromoany/dsh-notify-me/issues/82)：同样的缺失也出现在 Computer Use 的应用同意上，且 #80 之后同一窗口里仍整场没有按钮——据此定位到注册失败后不再重试（1.28.10 修复） |
| [@Enough1122](https://github.com/Enough1122) | [#84](https://github.com/chromoany/dsh-notify-me/issues/84)：`0.3.0-alpha.1` 上 1.28.10 装不进去的报障，附宿主门控的原文与「两个文件完全相同」的静态比对（1.28.11 修复） |
| [@abworks-dev](https://github.com/abworks-dev) | [#85](https://github.com/chromoany/dsh-notify-me/pull/85)：0.3.0 的注入式读法，以及真实 cordis 每次 `ctx.get()` 都返回新 traceable proxy、按对象判等会反复重绑订阅并重复播报的定位（1.28.11 采纳其定位，读法改为 `ctx.get` 全名） |
| [@AlbertDope](https://github.com/AlbertDope) | [#86](https://github.com/chromoany/dsh-notify-me/issues/86)：`0.3.0-rc.1` 上插件不加载、通知按钮与设置入口一起消失的独立报障（与 #84 同因，1.28.11 修复） |
| [@YiWanZhouer](https://github.com/YiWanZhouer) | [#87](https://github.com/chromoany/dsh-notify-me/pull/87)：与维护者同向的 `ctx.get("uiSession.sessionStatus")` 修复、`0.3.0-rc.1` 隔离实测，以及真实 cordis 下嵌套服务的端到端用例（1.28.11 收编该用例，致谢） |
| [@IronManCantFix](https://github.com/IronManCantFix) | [#88](https://github.com/chromoany/dsh-notify-me/issues/88)：macOS 是否必须自行编译 App 的疑问，促成预编译通用助手随 npm 包分发（1.28.12） |
| [@xdedss](https://github.com/xdedss) | [#89](https://github.com/chromoany/dsh-notify-me/issues/89)：「回复完成」提醒增加「从不提醒」选项的提案（1.28.13） |
| [@ttxs69](https://github.com/ttxs69) | [#92](https://github.com/chromoany/dsh-notify-me/pull/92)：自建 Bark 服务没有 CORS / OPTIONS 路由、不读原始 JSON 请求体导致降级提醒发不出的定位，以及把不透明回退改成表单的补丁 |
| [@JackyIsJacky](https://github.com/JackyIsJacky) | [#93](https://github.com/chromoany/dsh-notify-me/issues/93)：多工作区下想知道具体是谁在等你的诉求，促成侧栏「待处理」清单页 |
| [@magirisyang](https://github.com/magirisyang) | [#94](https://github.com/chromoany/dsh-notify-me/issues/94) / [#95](https://github.com/chromoany/dsh-notify-me/pull/95)：Windows 桌面端当前会话在失焦 / 最小化后不计入任务栏角标的报障，以及按焦点、可见性和空闲状态重算角标的补丁 |
| [@DevilSpiderX](https://github.com/DevilSpiderX) | [#97](https://github.com/chromoany/dsh-notify-me/issues/97)：报告设置页的消息模板只能单行输入，建议改为独占一行的多行编辑框并保留推送换行 |
| [@joyatcloudfall](https://github.com/joyatcloudfall) | [#96](https://github.com/chromoany/dsh-notify-me/issues/96)：报告 macOS 27.2.1 原生助手授权错误，附直接调用及系统日志 |
| [@ygttygtt](https://github.com/ygttygtt) | [#96](https://github.com/chromoany/dsh-notify-me/issues/96#issuecomment-8175671892)：补充 20 秒授权等待打断系统弹窗的复现、重新签名后恢复的验证，并提出延长等待与 `not-authorized` 引导的建议（1.28.21 修复） |
| [@sryimnoob123](https://github.com/sryimnoob123) | [#99](https://github.com/chromoany/dsh-notify-me/issues/99)：报告 DSH 0.4.0-alpha.1 的 peer 版本门控问题 |
| [@immofon](https://github.com/immofon) | [#100](https://github.com/chromoany/dsh-notify-me/issues/100)：提出支持 DSH `0.4.0-alpha.1` 的需求（1.28.17） |
| [@aiyinduiwoxiao](https://github.com/aiyinduiwoxiao) | [#101](https://github.com/chromoany/dsh-notify-me/issues/101)：报告子代理运行期间主对话提前提醒，提供事件时间线和修复建议（1.28.19） |
| [@stvsl](https://github.com/stvsl) | [#102](https://github.com/chromoany/dsh-notify-me/issues/102)：提出为插件声明 DSH 插件图标，解决插件管理器里显示默认占位图的问题（1.28.20） |
| [@a452149367-ops](https://github.com/a452149367-ops) | [#103](https://github.com/chromoany/dsh-notify-me/issues/103) / [#104](https://github.com/chromoany/dsh-notify-me/pull/104)：报告并修复已归档会话仍出现在「待处理」、角标与提醒中，点击还会落到空白对话的问题（1.28.20） |
| [@C-Joe1](https://github.com/C-Joe1) | [#105](https://github.com/chromoany/dsh-notify-me/pull/105)：提出并实现 Windows Toast 激活信息已注册且一致时只读校验、按需补写，避免每次启动后的首次通知都重写注册表（1.28.22） |
| [@yidasanqian](https://github.com/yidasanqian) | [#106](https://github.com/chromoany/dsh-notify-me/issues/106)：报告并定位侧边对话读完后 Dock 角标和「待处理」数量不减的问题（1.28.23） |
| [@Lizi-git-hub](https://github.com/Lizi-git-hub) | [#107](https://github.com/chromoany/dsh-notify-me/issues/107)：建议增加工作区静音选项（1.29.0） |
| [@YiHui-Liu](https://github.com/YiHui-Liu) | [#108](https://github.com/chromoany/dsh-notify-me/issues/108)：报告并定位 Mnemon 静默审阅导致的角标和「待处理」误计数（1.29.0） |
| [@xu-weili](https://github.com/xu-weili) | [#109](https://github.com/chromoany/dsh-notify-me/issues/109) / [#110](https://github.com/chromoany/dsh-notify-me/pull/110)：报告 Windows 10 通知只有提示音、不显示横幅的问题，提交修复并验证了审批按钮回传（1.29.1） |

</details>

署名口径：本仓库收编外部 PR 时以维护者提交落地——不沿用原 commit、不挂 Co-authored-by，GitHub 的 contributors 图只显示维护者，贡献者以上面的致谢署名。

## Star History

<details>
<summary>展开 Star History 图表</summary>

<a href="https://www.star-history.com/?repos=chromoany%2Fdsh-notify-me&type=timeline&legend=bottom-right">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&theme=dark&legend=bottom-right" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&legend=bottom-right" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&legend=bottom-right" />
 </picture>
</a>

</details>

## License

MIT — 见 [LICENSE](LICENSE)。
