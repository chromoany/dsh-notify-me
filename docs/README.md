# docs

这里放的是仓库自己的材料，插件运行用不到。npm 包实际包含哪些文件，以 [`package.json`](../package.json) 的 `files` 白名单为准；`docs/` 下的说明、头图和贡献者头像不会打进包里。

三份译文（`README.en.md` / `README.zh-TW.md` / `README.ru.md`）也在这个目录，**不要放回仓库根目录**：npm 打包时在根目录 glob `{README,README.*}`，取第一个匹配到的 `.md`（实测是逆字典序，`README.zh-TW.md` 排在 `README.md` 前面），四份并排时 npm 页面上展示的会是繁体版。放在子目录里 glob 不递归，根目录只剩 `README.md`，展示才稳定。

| 路径 | 内容 | 什么时候要动 |
| --- | --- | --- |
| `listing.md` | 各插件市场条目的文案与提交状态 | 提交或修改市场条目时 |
| [`README.en.md`](README.en.md) · [`README.zh-TW.md`](README.zh-TW.md) · [`README.ru.md`](README.ru.md) | 仓库 `README.md` 的英 / 繁 / 俄三份译文 | `README.md` 改动后同步 |
| `brand/` | 图标源文件、各尺寸位图、仓库头图与社交预览、重新生成脚本 | 改图标或换头图时，取舍见 [`brand/README.md`](brand/README.md) |
| `contributors/` | README 致谢区用的头像 | 有人新增贡献、要进致谢区时 |
| `screenshots/` | README 里的界面截图 | DSH 设置界面改版后重拍 |
| [`compatibility.md`](compatibility.md) · [`compatibility.en.md`](compatibility.en.md) · [`compatibility.ru.md`](compatibility.ru.md) | 宿主兼容性全篇：逐版实测记录、代际形状差异、三个会静默失效的坑（无 zh-TW 版，繁体 README 链到简体并标注） | 适配新宿主版本后 |
| [`console-config.md`](console-config.md) · [`console-config.en.md`](console-config.en.md) · [`console-config.ru.md`](console-config.ru.md) | 控制台配置键、`decide()` / `testExternal()` 接口、外部通知目标字段 | 新增或改名配置项时 |
| [`testing.md`](testing.md) · [`testing.en.md`](testing.en.md) · [`testing.ru.md`](testing.ru.md) | 开发自检全篇：九套测试各自覆盖什么、手动检查、`cordis` 依赖怎么处置 | 新增、合并或改名测试套件时 |

README 只保留这三节的摘要与链接，完整内容在对应的 `.md` / `.en.md` / `.ru.md` 里。

## 截图

四张 settings 图宽 648 px，都是插件自己的面板（深色主题、页脚带当版版本号）；`notify-toast.png` 宽 593 px：

| 文件 | 尺寸 | 内容 |
| --- | --- | --- |
| `settings-zh.png` | 648×1212 | 简体中文设置页完整面板（1.28.10） |
| `settings-zh-tw.png` | 648×1212 | 繁體中文设置页完整面板（1.28.10，`README.zh-TW.md` 用） |
| `settings-en.png` | 648×1230 | 英文设置页完整面板（1.28.10，`README.en.md` 用） |
| `settings-ru.png` | 648×1286 | 俄语设置页完整面板（1.28.10，`README.ru.md` 用） |
| `notify-toast.png` | 593×239 | Edge 里的普通通知，不含审批按钮 |

口径：只截插件自己的面板、不带左侧导航、深色主题、页脚版本号是当版；设置界面改版后四张一起重截，同步上表与四份 README 的图注。

不必起整个 DSH 也能重截：设置面板就是 `lib/client.js` 里的 React 组件，宿主只提供 React 实例、`slots` / `locale` / `sessions` 三个服务和主题变量。把 `dsh-client-ui-theme` 的 `design-platform.css`、React 18 UMD 和真实的 `client.js` 放进一个静态页：先定义 `window.__ModuleLoader__`（`load` 里用 `factory(require)` 接住模块，`require("react")` 返回 React），可选地给 `window.__DSH_BOOT__` 一个 bundle URL（缺它会退化成「快捷裁决按钮暂不可用」的降级文案），再在**加载 `client.js` 之前**把 `localStorage["dshNotifyMe.config"]` 写成 `{"language":"zh"}`（打包体在模块初始化时就把配置读进闭包，之后再写无效）；接着构造假的 cordis `ctx` 调 `exports.apply(ctx)`——`slots.inject/register` 收下 `settings.section`，`locale.register/bind` 供词典，`sessions` 要给一个空 store（boot 块缺它会跳过整个 watcher，Service Worker 桥也就不注册）——把收到的组件渲染进 `<body data-ds-dark-theme>`，按 `#host` 高度截图即可。`.dnm-*` 样式由打包体自己注入，颜色走 `--dsw-alias-*`，放进深色 token 的页面里就是宿主里的样子。

README 用的是 `raw.githubusercontent.com` 绝对地址，换图后 Markdown 里的链接不用改。

## 头像

`contributors/` 里每位贡献者一张 48×48 PNG（32 位带 alpha，与其余头像同尺寸），文件名就是 GitHub 用户名，README 里按 40×40 显示。四角必须透明、整张呈圆形：4× 超采样画圆再缩到 48，边缘才平滑；圆心落在 (23.5, 23.5)、半径 24 的内切圆，边缘像素 alpha 落在 254–255，所有头像共用这一张遮罩。GitHub 返回的头像常是带底色的正方形，落盘后要重做圆形遮罩。加人时改动三处：这里的图片；四份 README（根目录 `README.md` 与这里的三份译文）致谢区**正文外那排头像**里加一个 `<a href="https://github.com/用户名"><img src="…/contributors/用户名.png" width="40" height="40" alt="@用户名" title="用户名"></a>`；同一节 `<details>` 折叠表格里加一行 `| [@用户名](https://github.com/用户名) | 贡献 |`。四份 README 的头像顺序和表格行顺序必须一致；同一人多次贡献时头像只有一张、表格里仍可逐条列多行，头像与贡献者一一对应而不是与表格行一一对应。顺序沿用首次贡献的先后。致谢区只把头像排留在正文外、明细一律折进 `<details>`，是为了让人一眼看见「都有谁」而不被四十多行贡献说明占掉两屏。GitHub 的 `avatars.githubusercontent.com` 有时不管扩展名直接返回 JPEG（`dsadw` 那次就是），落盘后按 PNG 重存一遍再进仓库。
