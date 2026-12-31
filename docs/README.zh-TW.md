<div align="center">

<img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/brand/header.jpg" width="100%" alt="倉庫頭圖：深色桌面上亮起的鈴鐺標誌，標題 dsh-notify-me，副標題 Step away. Stay informed.">

<h1 align="center">dsh-notify-me</h1>

**離開 DSH 頁面，也能及時知道何時需要回來。**

[简体中文](../README.md) | 繁體中文 | [English](README.en.md) | [Русский](README.ru.md)

[![npm version](https://img.shields.io/npm/v/dsh-notify-me?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/dsh-notify-me)
[![npm downloads](https://img.shields.io/npm/dm/dsh-notify-me?style=flat-square&label=downloads%2Fmonth&color=1F883D)](https://www.npmjs.com/package/dsh-notify-me)
[![npm downloads total](https://img.shields.io/npm/dt/dsh-notify-me?style=flat-square&label=downloads%20total&color=1F883D)](https://www.npmjs.com/package/dsh-notify-me)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](../LICENSE)
[![test](https://github.com/chromoany/dsh-notify-me/actions/workflows/test.yml/badge.svg)](https://github.com/chromoany/dsh-notify-me/actions/workflows/test.yml)
[![DSH Web and Desktop](https://img.shields.io/badge/DSH-Web%20%7C%20Desktop-blue?style=flat-square)](#安裝)
[![Package size](https://img.shields.io/npm/unpacked-size/dsh-notify-me?style=flat-square&label=package%20size)](https://www.npmjs.com/package/dsh-notify-me)
[![DSH Compatibility](https://img.shields.io/badge/DSH-%E5%B7%B2%E9%81%A9%E9%85%8D%200.4.0--alpha.1%20Web%20%2F%20Desktop-6366f1.svg?style=flat-square)](#相容性)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

</div>

[效果預覽](#效果預覽) · [安裝](#安裝) · [首次驗證](#首次驗證) · [提醒時機](#提醒時機) · [設定](#在-dsh-設定裡調整) · [提醒渠道](#提醒渠道) · [相容性](#相容性) · [已知限制](#已知限制) · [更新日誌](../CHANGELOG.md)

DSH Web / Desktop 的通知插件，讓你敢不開完整存取，也不必一直守著頁面。

- **需要你操作時**：核准、方案確認、提問，用通知、提示音和標題標記提醒。
- **後台回覆完成時**：及時回來檢視結果，點選通知可回到對應對話；提醒時機可選「僅後台 / 僅目前對話靜默 / 總是提醒 / 從不提醒」。
- **人走開但視窗沒走**：視窗留在最前台、人卻離開座位，超過 3 分鐘沒有輸入也算離開，該提醒的照常提醒；收到的那條通知不會在你回來之前自己消失，一回到頁面（點工作列、Alt+Tab、點通知都算）就收起（想讓它在回到頁面後繼續留著，開啟「回到頁面也保留提醒」）。
- **離開電腦時**：可選轉發到 Discord、Bark、Gotify、飛書群機器人、Server酱、WxPusher、Telegram 或自己的 Webhook。
- **不用盯著側欄**：工作列 / Dock 圖示帶角標，顯示還有幾個對話在等你（預設開）；開啟對話、答掉等待或把它靜音，數字就自己降下去，平台沒有角標介面時不畫。
- **找到是誰在等你**：側欄的「待處理」頁把有待答請求或回覆完成但未讀的對話列在一起，標出是待核准、方案待確認、待回答還是回覆已完成，以及它所屬的工作區；點一列或「開啟下一個」就回到對應對話，靜音或已歸檔的對話不會出現。
- **連頁面都關掉時**：可選讓宿主行程兜底——頁面不在時宿主繼續把「需要你操作」「回覆完成」推到你的閘道；也可以只開同源中繼，讓頁面夠到要認證的閘道。兩項預設關，設定寫在 profile 的 patch 層（見[頁面關閉後：宿主側兜底與同源中繼](#頁面關閉後宿主側兜底與同源中繼)）。

## 效果預覽

![Windows 上經 Edge 顯示的 DSH 普通通知，未包含核准按鈕](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/notify-toast.png)

*普通通知範例 · Windows / Edge · 不含核准按鈕。* [檢視原圖](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/notify-toast.png)

<details>
<summary>展開設定介面預覽</summary>

![通知提醒設定頁：頁首、提醒方式、什麼時候提醒、對話靜音、試一試與摺疊的進階設定](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/settings-zh-tw.png)

只截插件自己的面板（真實元件，與宿主同款深色主題），不帶 DSH 左側導航欄；每行說明在滑鼠停在標題文字上時才出現，所以這裡只看到標題。（截於 1.28.10。）

</details>

> **macOS 桌面端（DSH Desktop）** 的系統通知由宿主拉起的小助手 `DSH Notify.app` 發出。npm 包已自帶編好的通用版（Apple Silicon 與 Intel 通用），不用自己編譯，若系統設定中有 DSH Notify 項目，可在其中允許通知；若系統直接拒絕授權且無項目，請參見下方已知限制（見 [macOS 桌面端怎麼發系統通知](#macos-桌面端怎麼發系統通知)）。

> 頁面或桌面應用需保持執行（後台 / 最小化可以）；系統通知需要通知權限。核准按鈕在 Web 與 Windows 桌面端（Windows 11 / 10）可用，macOS 桌面端與沒有 Service Worker 的頁面點通知回對話裡裁決（見[提醒渠道](#提醒渠道)）。開啟宿主側兜底後，頁面關閉仍能收到外部推送——本地通知與核准按鈕仍要頁面在。

## 安裝

建議使用 DSH `0.2.0-rc.1` 以上版本。DSH `0.4.0-alpha.1` 需要外掛 `1.28.17` 或更新版本。完整範圍見 `package.json` 的 `peerDependencies`，實測版本見[相容性](#相容性)。外掛要求 Node 18 以上，DSH 0.3.0 和 0.4.0-alpha.1 的命令列要求 `^24.22.3 || >=26.13.1`。

### DSH Web

已安裝 DSH CLI 的使用者，在終端機執行：

```sh
# 安裝並自動掛載進 web profile
dsh plugin --profile web add dsh-notify-me
```

重啟 `dsh web`，然後硬重新整理頁面（Windows / Linux 是 Ctrl+Shift+R，macOS 是 Cmd+Shift+R）。如果你使用其他 Web profile，請把命令中的 `web` 換成實際名稱。

### DSH Desktop

1. 在桌面應用開啟 **插件 → 新增插件**。
2. 輸入 npm 包名 `dsh-notify-me`，按應用提示完成安裝，並確認插件已啟用。
3. 完全退出並重新啟動 DSH Desktop，使插件載入。

桌面端的 `desktop` profile 由 Electron 應用管理；不要把上面的 Web 命令改成 `--profile desktop`，CLI 會拒絕此操作。安裝到 Web profile 也不會自動安裝到桌面端。

## 首次驗證

1. 在 DSH 頁面上點選一次，按提示允許通知；若此前拒絕過，在瀏覽器站點設定中允許通知。作業系統也需要允許對應瀏覽器 / DSH Desktop 顯示通知。
2. 開啟 **設定 → 通知提醒**，確認出現該區段及底部插件版本號，保持「啟用提醒」「提示音」開啟。
3. 點選設定頁的「測試『回覆完成』」按鈕：應出現一條測試通知，並按目前音效設定播放聲音。這個本地測試不會轉發到外部通知端點，也不受「視窗在前台時也提醒」開關限制。

Web 使用者可再測核准按鈕，通知上會帶「同意 / 拒絕」。Windows 桌面端由宿主發原生 Toast，同樣帶按鈕，左右順序與 dsh 核准卡一致（拒絕在左、同意在右），build 19041 以上的 Windows 還會給兩個按鈕上紅 / 綠兩色——按鈕與正文點選都由掛在 Toast 上的 COM 啟用器接住（見[下文](#windows-桌面端怎麼發出帶按鈕的通知)）；macOS 桌面端只發普通通知（渠道差異見[提醒渠道](#提醒渠道)）。

<details>
<summary>控制台驗證（可選）</summary>

支援 DevTools 的環境也可執行：

```js
window.__dshNotifyMe.test("done")        // 「完成」範例
window.__dshNotifyMe.test("attention")   // 「需要你」範例
window.__dshNotifyMe.test("approval")    // Web 橋可用、或 Windows 桌面宿主原生 Toast 時帶「同意 / 拒絕」按鈕；macOS 桌面與無橋環境只發普通通知
window.__dshNotifyMe.debug()             // 通道：bridge（active = 按鈕可用）、lastToastChannel（sw-actions / constructor / worker / refused / 原生）、lastToastReject（平臺拒發原文）、displayMode（standalone = 裝成應用後的視窗）、bridgeRetried（註冊重試過沒有）
                                         // 平臺：raiseChannel / raiseLast（抬窗）、winNative / winNativeLast、macNative / macNativeLast、hostBridge、configStored
                                         // 眼前：onScreenSession（被側欄頁蓋住時 null）、mainPanel（蓋住它的是哪個頁）
                                         // 通知去留：toastsLive / toastsWithdrawn / lastToastWithdrawAt（還掛著幾條 / 累計收起幾條 / 最後一次的時間）
```

</details>

沒有測試通知時，先檢查：通知權限是否被拒絕（在頁面上點一下 → 選「允許」；或位址列鎖 → 站點設定 → 通知 → 允許 → 重新整理）、裝完沒重啟 DSH、系統設定裡瀏覽器通知被關。

要是**設定裡壓根沒有「通知提醒」這一欄**，控制台裡 `window.__dshNotifyMe` 也是 `undefined`，那是客戶端半身根本沒載入——1.21.4 及更早在部分宿主上會這樣，頁面不會有任何報錯（[#44](https://github.com/chromoany/dsh-notify-me/issues/44)）。把插件升到 1.21.6 以上再重啟 DSH 即可。

## 為什麼需要它

- **不開完整存取（`workspace-write` + ask）**：保留事前核准，但錯過請求會讓 agent 等待。
- **開完整存取（full access）**：減少核准打斷，同時放棄事前攔截能力。

dsh-notify-me 把「監督」和「守在螢幕前」解耦：只在真的出現決策點（核准 / 方案確認 / 提問）或回覆跑完時，才用系統通知把你叫回來——**讓你敢不開完整存取**，不必靠放棄攔截能力來換效率。它不降低 full access 本身的權限風險（它不是沙箱），只是減少 ask 模式下因錯過核准而產生的等待。

## 提醒時機

| 事件 | 預設行為 |
| --- | --- |
| 🔔 需要你操作 | 頁面可見也提醒；目前對話只留標題標記 |
| ✅ 回覆完成 | 頁面隱藏 / 後台時提醒（可選「僅目前對話靜默 / 總是提醒 / 從不提醒」） |

**需要你操作**包括核准請求、方案待確認（plan review）和提問（`ask_user_question`）。帶按鈕的快速裁決不是每個渠道都有；點不動按鈕時，點通知回到對話裡裁決，各渠道的差別見[提醒渠道](#提醒渠道)。

拿不到帶按鈕的通道時（Service Worker 沒能註冊等），1.28.9 起核准通知的正文末尾會補一句「（點開通知回到對話裡裁決）」，點開仍回到對應對話；有真按鈕的通道不加這句。裝成應用的視窗（PWA）是例外：1.28.10 起即便按鈕畫得出來也一律補這句——那裡冷啟動註冊失敗過一次就整場沒有按鈕（同一版起，第一條需要按鈕的核准會重試一次註冊），而平臺究竟有沒有把按鈕畫出來，頁面側確認不了。

側欄切到插件頁這類頁面時，對話不再算「在你眼前」：提醒照常發，「目前對話不彈通知」也不再壓它。宿主在這種狀態下不會點亮清單裡的完成未讀綠點——那份標記由宿主的 `isMain` 判定寫，插件改不了（[#79](https://github.com/chromoany/dsh-notify-me/issues/79)）。

**回覆完成**也覆蓋後台對話；完成但還沒看時，標題帶 `✅ 回覆完成 ·` 標記，開啟對應對話即撤。標題標記不受提醒策略限制。

通知正文的第一行是對話標題：目前正在看的對話和其他對話一樣顯示自己的標題，只有宿主還沒給出標題的新對話才用「目前對話」佔位符兜底。

> **主對話**還有直屬子代理在執行時，本輪不發「回覆完成」通知。子代理全部結束後，等主對話再完成一輪，才依你的設定提醒。不會補發上一輪的通知。
>
> **子代理對話**在背景執行時預設靜音，目前開啟的子代理對話照常提醒。關閉「子代理對話不提醒」只會恢復子代理自己的提醒，不影響主對話的判斷。

## 在 DSH 設定裡調整

開啟 **設定 → 通知提醒**。頁面按「提醒方式 → 什麼時候提醒 → 試一試」三段排開，不常改的收進底部「進階設定」，點一下展開。每行只寫標題，具體說明在滑鼠停在標題文字上時彈出的小方框裡（只有標題本身觸發佈局，整行空白處不會彈；觸控螢幕或鍵盤操作時留一份隱藏文本給螢幕閱讀器）。帶 ▸ 的行點一下展開子項。

### 提醒方式

- **啟用提醒** 總開關：關閉後不彈通知、不響提示音，也不改分頁標題；
- **提示音 / 音量**：開關直接切；音量滑桿收在該行裡，點一下標題（▸ 變成 ▾）展開。具體播什麼由「進階設定 → 音效來源」決定；
- **核准通知上直接裁決**（預設開）：核准帶「同意 / 拒絕」，點一下即完成裁決，不用切回頁面。按鈕由誰提供取決於渠道——Web 是帶按鈕的系統通知，Windows 桌面端是宿主發的原生 Toast，1.28.3 起順序與頁內卡片一致（拒絕在左）；macOS 桌面端註冊不了 Service Worker，點通知回到對話裡裁決。設定頁「試一試」下面那行會如實說明目前環境能不能給按鈕。

### 什麼時候提醒

- **視窗在前台時也提醒「需要你」**（預設開）：關掉後只有視窗轉到後台才提醒；
- **前台也提醒（一鍵）**（預設關）：一次把下面三項調成「前台也提醒」——「視窗在前台時也提醒『需要你』」開啟、「目前對話不彈通知」關掉、「回覆完成」設為「總是提醒」。它不新增儲存鍵，只是那三項的派生檢視：三項任一被單獨改動，這一行會跟著變；關掉它恢復預設的「只在後台提醒」；
- **目前對話不彈通知**（預設開）：正看著的對話裡的等待只留分頁標記，人離開後照常補發；
- **「回覆完成」什麼時候提醒**（預設「僅後台」）：僅後台 / 僅目前對話靜默 / 總是提醒 / 從不提醒，四選一；
- **通知自動消失**（預設「離開時保留」）：離開時保留 / 總是關閉 / 從不關閉，三選一；三種設定只管「時間到點」那一次關閉，你回到頁面時殘留的通知一律收起；
- **回到頁面也保留提醒**（預設關）：開啟後，離開時收到的通知在你回到 DSH 頁面後不再被收起，會一直留到你點掉或點「關閉」——適合把系統通知樣式設成「持續」、希望提醒常駐螢幕的用法；
- **子代理對話不提醒**（預設開）：跳過後台子代理（subagent）對話，你正開著的那個照常提醒；
- **工作列 / Dock 角標**（預設開）：圖示上顯示還有幾個對話在等你——有待答的、或有完成未讀的都算，開啟對話、把等待答掉或靜音就自己降下去；目前看著的那個對話不計，靜音對話與後台子代理也不計（與提醒規則同一套判據）。平台沒有角標介面（`navigator.setAppBadge`）時這一項不畫任何東西，設定頁的「測試角標」按鈕會變灰；
- **點選通知回到對應對話**（預設開）：切到對應對話並把視窗帶到前台，Windows 桌面走宿主路由原生抬窗、macOS / Linux 走 `dsh://open` 深鏈，多個分頁只調起一個。

<details>
<summary>展開各開關的邊界條件</summary>

- **後台的判定**：切到別的應用、被別的視窗蓋住、最小化都算；視窗一直留在前台但 3 分鐘沒有任何鍵鼠輸入同樣算，`idleMinutes: 0` 退回只看視窗。視窗在前台且你在操作頁面時（包括開啟外掛頁面或右側面板）不算後台。
- **「目前對話不彈通知」何時補發**：視窗轉到後台或閒置超時後照常提醒；若你已處理掉就作廢。
- **「回覆完成」四檔**：「僅後台」＝不在看頁面才提醒，只看視窗是否在前台、頁面是否可見/閒置，不區分螢幕裡顯示的是對話還是面板；「僅目前對話靜默」＝螢幕上那條靜默、別的對話照常提醒，多開對話時有用；「總是提醒」＝即使正在看目前的對話也提醒，Goal 和子代理的中間輪次仍會略過；「從不提醒」＝永遠不彈「回覆完成」，「需要你」的提醒不受影響。舊設定裡的「視窗在前台時也提醒『回覆完成』」開關自動遷移到這一項。
- **Goal 還在跑的時候不報「回覆完成」**：連續 Goal 的每一輪在宿主看來都是普通的一輪結束，但它只是中間步驟，下一輪馬上接著跑。這類輪次現在不提醒，等 Goal 真的停下（完成、暫停、阻塞）才報最後一條；取不到 Goal 狀態時（更老的宿主）照舊提醒。
- **「離開時保留」**：你人在頁面前時，普通通知幾秒後自己收；人不在時收到的那條留在通知中心等你回來。回到頁面（點工作列、Alt+Tab、點通知、還原最小化的視窗都算）就立刻收起，三種設定都不影響這一條——不看通知中心，也不會被遺留通知擋著。**開啟「回到頁面也保留提醒」後，回到頁面這一條也不再收起**，通知留到你點掉或點「關閉」，系統通知樣式設成「持續」時會一直掛在螢幕上。帶「同意 / 拒絕」的通知不設自動撤回，留到你點按鈕、回頁面把請求答掉、或被新請求頂替為止（僅 Web 端的 Service Worker 通知如此）；macOS 桌面端畫不出按鈕的核准通知按 12 秒收，Windows 桌面端帶按鈕的原生核准 Toast 則不再自動收——它用 `scenario="reminder"` 送出，Windows 不會幾秒後把它折進操作中心，一直留到你作答、在別的客戶端把同一請求答掉、或回到頁面時由 `withdrawToasts()` 收（[#53](https://github.com/chromoany/dsh-notify-me/issues/53)）。宿主發出的原生通知（Windows 原生 Toast、macOS 通知中心）同樣歸這套記賬管：人不在時同樣不撤，回到頁面同樣收起（該開關開啟時也保留），「總是關閉 / 從不關閉」也管得到它們。
- **點選通知的兜底**：桌面端抬不起來時只切對話，原因記在 `debug().raiseLast` 裡；關掉這一項後點通知不做任何事。

</details>

### 靜音整個工作區

開啟「設定 → 通知提醒 → 對話靜音」，展開「工作區靜音」，開啟目標工作區旁的開關。工作區內現有、新建和移入的對話都會靜音，包括目前開啟的對話。這些對話不發通知、提示音或外部推播，也不顯示標題標記、角標和「待處理」項目。

設定依工作區 ID 儲存，改名後仍有效。移出工作區或關閉開關後，對話恢復原來的設定，個別靜音的對話仍保持靜音。關閉頁面後的備援推播需要宿主能查詢對話所屬的工作區。

Mnemon 靜默閒時審閱的背景對話（`mnemon-review-v1-<UUID v4>`）自動靜音，即使只剩未讀記錄也不計數。主動開啟後，頁面依一般對話規則處理。

### 靜音某些對話

適合「後台跑著週期任務、但這次不用管它」的對話：只關掉那一行的提醒，別的照舊。

- **靜音**：滑鼠移到側邊欄的對話行上，右側出現鈴鐺，點一下即靜音（按鈕讀作「靜音此對話的提醒」）；再點一次恢復。也可以右鍵點對話，在選單裡選「靜音此對話的提醒」——觸控裝置沒有滑鼠移上條，選單裡這一行就是入口；
- **標記**：被靜音的對話在標題前顯示一個劃掉的鈴鐺（螢幕閱讀器讀作「此對話已靜音」）；
- **滑鼠移上鈴鐺可以關掉**：設定頁「對話靜音」卡片頂部的「滑鼠移上時顯示靜音按鈕」預設開；關掉後滑鼠移上不再出鈴鐺，未靜音的對話改用右鍵選單。已靜音的對話仍保留這枚鈴鐺——它既表示狀態，點一下就能取消靜音；標題前的劃掉鈴鐺不受影響；
- **範圍**：「需要你」「回覆完成」、提示音、分頁標記、外部推送一起關掉；別的對話完全不受影響；「試一試」裡的測試按鈕照發（它就是用來當場驗證渠道的）；
- **持久化**：列表存在本地，重新整理、重啟都在；手工改壞的設定會被剪掉而不是讓整頁失效；
- **關掉分頁之後**：靜音列表會隨心跳交給宿主，所以「頁面關閉後的宿主側兜底」也不會為它推送——否則關掉頁面反而開始響。

設定頁「什麼時候提醒」下面有一張「對話靜音」卡片，顯示目前靜音了幾個對話，滑鼠移上鈴鐺的開關就在卡片頂部，可以一鍵「全部取消靜音」。

<details>
<summary>邊界條件</summary>

- 標記注在宿主的 `sidebar.session.row.leading` 槽位，宿主在「這條對話有執行狀態」時用狀態點佔著這個位置，標記就不渲染——正在跑的後台任務看不到劃掉的鈴鐺，停下後自動回來。靜音本身不受影響，通知照舊不發。
- 右鍵選單裡那一行注在宿主舊的 `sidebar.workspaces.session.menu.item` 槽位，宿主不宣告這個槽位時只是選單裡少一行，滑鼠移上鈴鐺、設定頁和靜音本身都不受影響。
- 滑鼠移上鈴鐺關掉後，未靜音的對話在行上沒有任何靜音入口，判斷/取消靜音都走右鍵選單；已靜音的對話行尾仍保留按下狀態的鈴鐺。
- 靜音只看對話 id：重新命名、換目錄都不影響，刪掉的對話留在列表裡也不會報錯（列表上限 200 條，恢復按鈕隨時清空）。
- 靜音不改變「回覆完成」的 donePolicy 判定，也不改變「目前對話不彈通知」：兩者疊加時以靜音為準。

</details>

### 試一試

四個按鈕分別發一條「需要你」「回覆完成」「核准按鈕」測試提醒和一次角標測試，用目前設定立即發，**不受**「什麼時候提醒」裡的開關限制；角標測試在不支援 `navigator.setAppBadge` 的平台上會變灰，下方一行如實說明目前哪種渠道能給核准按鈕。

設定頁底部常顯插件版本號（`dsh-notify-me v…`）——報障、核對是否裝上新版本時直接照抄這一行。

### 進階設定

預設收起，點一下展開。裡面收著三塊不常改的東西：音效來源、外部推送、執行環境與診斷——分別見下面三節。

#### 音效

「需要你」與「回覆完成」可獨立選擇內建合成音（預設）、自定義音訊檔案或系統通知音。自定義音訊上限 1 MiB，存在瀏覽器本地，可試聽與移除；選系統通知音時完全不播插件音效，通知照發，聲音交給作業系統（音色跟著系統通知設定走），此時「試聽」會改發一條測試通知。任一來源缺檔案、讀不出來或存不下時回落到內建合成音，提醒不會變成啞的。

#### 外部推送

預設關閉。支援 Discord Webhook / Bark / Gotify / 飛書群機器人 / Server酱（Turbo 與 Server酱³）/ WxPusher / Telegram / 自定義 Webhook；提醒正文會發往你填寫的位址，只使用可信端點。

<details>
<summary>目標位址、轉發開關、傳送測試與失敗記錄</summary>

- **外部通知**（預設關）：把提醒同時轉發到你自己的推送端點，人不在電腦前也能收到；可加多個目標，每個目標可單獨啟停。「轉發「需要你」」「轉發「回覆完成」」各自獨立開關；**傳送測試通知**往所有目標發一條測試訊息（不受這兩類開關限制，也不會冒充真提醒）。轉發跟本地提醒走同一套觸發規則（「目前對話不彈通知」等開關同樣管它）；總開關關閉後**頁面關閉時的宿主側兜底也一併停**（開關隨心跳交給宿主，見「頁面關閉後」一節），不會出現「頁面關了還在推」；提醒正文會原樣發往你填的位址，**只填你自己信任的端點**；
- **各目標的填法**：Discord 填 Webhook 位址；Bark 填 `https://api.day.app/<裝置金鑰>`；Gotify 填 `https://<伺服器>/message?token=<應用權杖>`；飛書填群機器人 Webhook，可選填簽名校驗金鑰；Server酱 填 `…/send/<SendKey>.send` 完整位址；WxPusher 填 appToken 與接收者 UID；Telegram 填 `@BotFather` 給的機器人權杖，聊天 ID 填數字或公開頻道的 `@使用者名`（私聊要先給機器人發 `/start`，群組與頻道要把機器人拉進去併發訊息權限）；自定義端點收一條 POST JSON：`{source, event, title, body, text, sessionId, time}`；
- **可靠投遞**：明顯是臨時故障的失敗（網路中斷、5xx、429）按 2 秒 / 6 秒自動重試兩次，其它錯誤立即停；關掉「外部通知」總開關或刪掉某個目標後，已經排在定時器上的重試立刻作廢，既不算失敗也不進失敗記錄；重試仍失敗會把這一條記進「失敗記錄」（最多 10 條，只留標題與正文摘要和主機名，不留完整端點），設定頁能一眼看到並清空；
- **服務碼與「不可確認」**：飛書 / Server酱 / WxPusher 的 2xx 還會讀返回體裡的服務碼（飛書與 Server酱是 `0`，WxPusher 是 `1000`），碼不對按失敗記並帶服務端文案；Telegram 的 2xx 看 `ok`：為 `true` 記成功，為 `false` 時按 `error_code` 記失敗（`429` 與 `5xx` 屬可重試），`ok` 缺失或不是布林值記「已送出不可確認」。2xx 但正文不是該服務的 JSON（空白、代理或 WAF 的網頁）同樣記「已送出不可確認」，不冒充成功；
- **每個目標的狀態**：目標行右側顯示它最近一次投遞的結果（上次成功 / 上次已送出但不可確認 / 上次失敗 + 原因），並各自帶一個啟停開關——某個端點臨時不可用就單獨關掉它，不用關掉整類事件；
- **簽名**：自定義目標填了簽名金鑰時，請求帶 `X-DSH-Notify-Signature`（對請求體做 HMAC-SHA256，`sha256=<hex>`）；飛書填了簽名金鑰時按官方演算法在請求體裡帶 `timestamp` / `sign`；
- **訊息模板**（可選）：飛書 / Server酱 / WxPusher / Telegram / 自定義目標可填模板，佔位符 `{{title}}` `{{body}}` `{{event}}` `{{time}}` `{{session}}`，留空預設是「標題 + 換行 + 正文」；Telegram 單條上限 4096 字元，超出按這個上限截斷後接一個省略號（整條發不出去比截斷更糟）；
- **釘釘不在支援列表裡**：釘釘群機器人介面不返回任何 CORS 頭，且只接受 `application/json`——瀏覽器頁面既讀不到回應，也無法發出符合要求的請求（no-cors 下 Content-Type 會被限制成 safelisted 型別）。要用釘釘，請在自己能控制的機器上搭一箇中轉，再把「自定義 Webhook」指向它。

</details>

#### 執行環境與診斷

在「進階設定」最後一塊。預設自動識別目前是 Web 端還是桌面端（DSH Desktop，`dsh-app://`）；識別不準時可手動指定——Windows 桌面點通知走宿主路由做原生抬窗、macOS / Linux 走 `dsh://open` 深鏈（見[桌面端怎麼抬窗的](#桌面端怎麼抬窗的)）；抬窗通道本身不帶快速裁決按鈕——按鈕來自 Web 的 Service Worker 橋，或 Windows 桌面端的宿主原生 Toast。手動覆蓋與自動識別不一致時，設定頁會明示檢測結果。

<details>
<summary>通知語言、桌面端抬窗與恢復預設</summary>

- **介面與通知語言**：跟隨介面 / 簡體中文 / 繁體中文 / English / Русский——決定通知文字、`🔔 …` 標題標記與設定介面本身使用的語言（繁體與俄語兩檔都由插件自帶）；
- **桌面端抬窗**：Windows 走宿主路由做原生啟用、macOS / Linux 走 `dsh://open` 深鏈；最小化、被別的視窗蓋住的視窗在 Windows 與 Linux 上都實測能抬回來，Windows 上 `SW_HIDE` 到系統匣的視窗也會先 `SW_SHOW` 再抬（1.21.0 起，見[桌面端怎麼抬窗的](#桌面端怎麼抬窗的)）；
- **恢復預設設定**：把所有開關與音效設定還原成出廠值（不動外部推送目標和已選的自定義音訊檔案）。

</details>

## 頁面關閉後：宿主側兜底與同源中繼

這兩塊能力住在宿主行程裡（`lib/host-fallback.js`、`lib/relay.js`，都是包內的可選模組），預設關：沒有設定時宿主不訂閱任何對話事件，也不掛這兩個模組的路由，只留抬窗、回覆摘要、通知圖示與頁面橋四條固定路由（橋關閉時只回無正文的 204），提醒與去重行為不變。它們的設定寫在 profile 的 patch 層，不在設定頁裡——它們讓宿主替頁面幹活，不是瀏覽器偏好；設定頁只如實顯示探測到的狀態。

<details>
<summary>宿主側兜底：頁面關閉後由宿主接著推</summary>

頁面不在時頁面半體不執行，提醒就斷在這裡。宿主側兜底訂閱宿主的對話事件流（`session/event`），在頁面關閉後自己把同樣兩條提醒發到你設定的閘道。它跟頁面共用同一組開關：心跳把 `external: {enabled, attention, done}` 報給宿主，頁面裡「轉發外部通知」總開關關掉（或只關掉「需要你」/「回覆完成」其中一類）時，兜底也照同樣規則閉嘴——否則關掉總開關、再關掉分頁，最後那條外部通知還是會到。

profile 覆蓋範例（`~/.dsh/profiles/<profile>/cordis.patch.yml`）。**`config` 是整塊替換、不是深合併**：patch 裡寫同一個 `id` 就把整個 `config` 賦過去，所以範例把三塊都寫全——漏寫的鍵會回落到插件內的預設值（與隨包 YAML 是同一份），但被一起沖掉的 `gateway.target` 不會自己回來。

```yaml
- id: notify-me
  config:
    allowedOrigins: []            # 頂層：頁面入口白名單，留空 = 只接受迴環 / 繫結位址（除抬窗外各宿主入口共用）
    gateway:
      target: ''                  # 例：https://cue.example/notify/<key>
      credentialsFile: ''         # 0600 JSON，見下
      headers: {}                 # 額外請求頭，可選
    hostFallback:
      enabled: true
      target: ''                  # 留空 = 用 gateway.target
      credentialsFile: ''         # 留空 = 用 gateway.credentialsFile
      events: ['turn/end', 'approval/asked']
      includeSubagents: false
      turnEndThrottleMs: 15000
      titlePrefix: 'DSH'
      language: 'auto'            # auto | zh | zh-TW | en | ru
      pageLeaseMs: 60000          # 0 = 不與頁面協調（頁面開著也會重複）
      healthPath: '/__dsh-notify-me/host-fallback'
    relay:
      enabled: false
      path: ''
      target: ''
      credentialsFile: ''
      bodyTemplate: ''            # 可選：JSON 請求體模板，見「同源中繼」
      snippetLimit: 3000          # 「回覆完成」補正文上限，0 = 不補（非 0 時 100..10000）
```

逐鍵說明（括號內是預設值）：

- `enabled`（`false`）：關著時宿主不訂閱任何事件，也不註冊健康探針；
- `target` / `credentialsFile`（空）：留空回落到 `gateway.*`；兩處都空等於沒地方可推，模組乾脆不掛載，只在宿主日誌裡留一行 warning——比每次投遞都失敗好查；
- `events`（`['turn/end', 'approval/asked']`）：要推的事件，只列一種就只有那一種；
- `includeSubagents`（`false`）只控制子代理本身的推播。宿主根據子代理的開始和結束事件判斷主對話是否仍在等結果。等待期間照常推播主對話的核准請求和異常結束提醒。
- `turnEndThrottleMs`（`15000`）：同一對話的「回覆完成」在這個視窗內只推一條；視窗只在真發出去時才消耗，被租約擋掉的那次不算。節流只管 `completed`——`aborted` / `error` / `max-tokens` 這些收尾不節流，它們本來就少，而且往往是此刻最該看到的那一條；
- **文案與頁面通知逐字一致**：標題是 `<字首> · 回覆完成` / `<字首> · 核准請求`，正文「回覆完成」只有對話名、「核准請求」是 `對話名：工具名 · 原因`——不含任何使用者訊息正文（使用者訊息裡常帶注入的 `<system-reminder>`、記憶上下文與時間戳，複製進通知就沒法讀了）；非正常收尾（`aborted` / `error` / `max-tokens`…）會在正文尾部附一個短後綴，如 `（error）`；
- `titlePrefix`（`DSH`）：標題是 `<字首> · 核准請求` / `<字首> · 回覆完成`（與頁面通知同一套標籤）；
- `language`（`auto`）：`auto` 用頁面最近一次心跳報的語言；插件沒有對應表的語言（`ja` / `de` / `es` 等）按英文處理；頁面上完全沒有語言信號時才回落到中文；`zh` / `zh-TW` / `en` / `ru` 強制；
- `pageLeaseMs`（`60000`）：頁面線上租約，見下面「去重」；
- `healthPath`（`/__dsh-notify-me/host-fallback`）：只讀健康探針的路徑。

**憑證檔案**：宿主使用者可讀的 0600 JSON，內容是 `{"user": "...", "password": "..."}`（按 HTTP Basic 發）或 `{"authorization": "Bearer ..."}`（原樣發；裸 token 會自動補上 `Bearer `）。它不能寫進 patch 層——那一層世界可讀、還會進 profile 目錄。不填這個鍵時請求不帶認證頭：很多 webhook 端點本來就不要認證，把「沒配憑證」當成錯誤會讓每個提醒都失敗；只有「配了路徑卻讀不出來」才算憑證不可用。閘道回 401 / 403 時宿主丟掉快取的憑證、重讀檔案、只重試一次，所以輪換密碼不需要重啟宿主。

**去重靠一條頁面線上租約**：頁面載入後 `GET /__dsh-notify-me/host-bridge` 探測一次（之後每 60 秒復探，頁面隱藏時不探、回到可見補探一次），只有回包 `hostFallback.enabled === true` 才開始心跳——body 是 `{alive, language, muted, mutedWorkspaces, external, donePolicy}`（`muted` 是被靜音對話的 id 列表，`mutedWorkspaces` 是靜音工作區的 ID 列表，`external` 是 `{enabled, attention, done}` 三個轉發開關，`donePolicy` 是「回覆完成」策略），間隔取 `leaseMs/3`、夾在 5–20 秒；改靜音列表、回覆完成策略或任一轉發開關時不等間隔，立刻補一次心跳；`pagehide` 時發一條 `{alive:false, language, external, donePolicy}`（帶 `keepalive`）立刻釋放。宿主側租約新鮮就不補推（頁面自己在推），租約過期或收到 `alive:false` 才接手，最多等 `pageLeaseMs` 這麼久。心跳帶語言、靜音列表、轉發開關與「回覆完成」策略：這些都是使用者親手寫進設定的確定狀態，宿主照它們執行就是頁面自己的意思——靜音列表決定哪些對話閉嘴，`external.enabled: false`（設定頁「轉發外部通知」關掉）則連宿主兜底一起停，否則關掉總開關、再關掉分頁，宿主照樣把剛被關掉的那條外部通知推出去；`attention` / `done` 分別管「需要你」「回覆完成」兩類。`donePolicy: 'never'` 時宿主兜底的 `turn/end` 也不推，審批照常；缺欄位或未知值保留上一次答案。仍然不帶的是頁面的可見性與閒置判定：那是宿主看不見的啟發式，只照做一半會得到誰也算不清的規則。語言帶過來是為了英文頁面不收中文宿主提醒，`language: 'auto'` 時生效。`external` 只有三個欄位全是布林才被採納，缺欄位或型別不對保留上一次答案；頁面從沒報過（宿主剛起、頁面還沒開）時兜底照舊按 `hostFallback.enabled` 推。列表在心跳裡按位元組截斷（對話 8 KiB、工作區 7936 位元組，各最多 200 條）：被截掉的對話仍在本頁靜音，只是不由兜底接管。`pageLeaseMs: 0` 關掉協調，宿主永遠推——頁面開著時會收到兩份，只在除錯時用。

**兩個路由的契約**：頁面探測的那條 `GET /__dsh-notify-me/host-bridge` 回 `{ok, version, features, hostFallback:{enabled, leaseMs}, relay:{enabled, path, upstreamHost, upstreamPath}, language, page:{alive, ageMs}}`（`upstreamHost` / `upstreamPath` 是宿主替你轉發時的閘道主機名與路徑，只在中繼啟用時給出，憑證永不下發）；它始終註冊：`hostFallback.enabled` 與 `relay.enabled` 都為假時，`GET` / `HEAD` 只回無正文的 `204`（`POST` 回 `404`——沒有租約可續），頁面按「未啟用」處理而不是當故障；任一為真時才回上面的狀態體。無橋探測不過閘門：它沒有狀態、版本或中繼路徑可保護，而隧道/反代下的預設安裝若被閘門判 `403`，頁面會把它當成需要維運去修的故障。心跳 `POST` 要求意圖頭 `x-dsh-notify-me-page: bridge`（缺了回 `403`），壞 JSON 回 `400`，body 超 16 KiB 回 `413`，成功回 `200 {ok, leaseUntil}`。

**健康探針**：`GET <healthPath>` 回 `{ok, version, enabled, events, includeSubagents, pageAlive, lastDelivery: {at, ok, status} | null}`，非 GET / HEAD 回 `405`。它和其它宿主入口共用同一道閘門：對端必須是本機（迴環或監聽器自己繫結的那個位址），`Host` 必須是迴環名 / 繫結位址 / `allowedOrigins` 派生的公網域名，不符回 `403` 並帶 `reason`（`bad-remote` / `bad-host` / `cross-origin`）。探針不收憑證、不轉發，用它在終端機確認「這個宿主行程到底有沒有在推、上一次投遞是什麼結果」。

**走隧道或反代時必須配 `allowedOrigins`**：那種部署下發往宿主的 `Host` 是公網域名而不是迴環位址，而 `allowedOrigins` 既是 `Origin` 白名單，也是可接受的 `Host` 來源。不寫它，頁面的心跳會被閘門判 `bad-host`（設定頁那行顯示「宿主未回應」，下方直接提示去頂層 `allowedOrigins` 補本頁來源），宿主於是把開著頁面的提醒也補推一遍——正是租約要避免的那種重複。

</details>

<details>
<summary>同源中繼：讓頁面夠到要認證的閘道</summary>

頁面用自己的 `fetch` 往外部目標推，碰上要 Basic 認證的閘道就是死路，三條 CORS 事實各堵一次：

1. 把憑證寫進 URL（`https://user:pass@host/…`）：`fetch` 直接拋錯，請求根本沒發出去；
2. 加 `Authorization` 頭：請求變成預檢，而 Apprise 這類閘道不回任何 `Access-Control-Allow-*`，預檢失敗；
3. 退到 `no-cors`：帶不了自定義頭，等於沒有認證。

於是頁面只能報「已送出不可確認」。同源中繼把這一段搬到宿主：頁面 POST 到與自己同源的路由，宿主補上憑證再打閘道，然後把閘道的真實狀態回給頁面。

啟用需要 `relay.enabled: true`、`relay.path`（必須是絕對路徑）、`relay.target`（留空回落到 `gateway.target`）和 `relay.credentialsFile`（留空回落到 `gateway.credentialsFile`）。路徑本身就是能力——知道它就能讓宿主替你發一條通知，價值等同口令，所以建議帶一段隨機 token：`/__dsh-notify-me/relay/<32 hex token>`。

`relay.bodyTemplate`（可選）給不接受 Apprise `{title, body, type}` 形狀的閘道用：寫一段 JSON 模板，宿主按模板渲染請求體。佔位符是 `{{title}}` `{{body}}` `{{text}}` `{{event}}` `{{time}}` `{{session}}`（取載荷裡的 `sessionId`）`{{source}}` `{{version}}`，要寫在 JSON 字串裡；代入的值先按 JSON 字串轉義，所以標題裡的引號、換行不會把模板弄壞，載荷裡沒有的欄位渲染成空串，模板裡沒寫的欄位不會出現在請求體裡。

模板在宿主啟動時就校驗：渲染結果不是 JSON 物件、或模板超過 16 KiB（按 UTF-8 位元組算），整條中繼不掛載，日誌裡留一行 warning 寫明原因，狀態回包與設定頁也顯示中繼未啟用——配錯一次就能看見，不用等每條提醒都回 500。渲染後的請求體另有 256 KiB 上限（模板可以重複佔位符放大體積），超了回 `500 {reason:'rendered-body-too-large'}` 且不傳送。不寫這個鍵時保持原來的 `{title, body, type:'info'}` 不變。

**「回覆完成」缺的正文由宿主補齊**：`0.1.6` 起的宿主把對話文字從 `SessionSnapshot` 裡移走了（快照只剩生命週期與控制狀態），頁面上的完成提醒於是只有對話名——`body` 是一行標題、`text` 是「標題 + 換行 + 對話名」，推到手機上就是一條「只有標題」的通知。中繼在渲染前用宿主自己的 `sessionQuery` 讀該對話日誌，倒掃最後一條 `assistant/message` 的 text block 補成正文，再交給模板；補上來的文字**保留換行**（markdown 的 `##` 標題、`- ` 清單只有行首還在才算結構），只壓掉三行以上空行與行尾空白。`relay.snippetLimit` 控制上限（預設 `3000` 字元；`0` 表示不補、只轉發頁面給的那行對話名，非 `0` 時夾在 `100`–`10000` 之間）。**從公網名字進來的請求不補**：`allowedOrigins` 裡列出的網域能過閘門，但這樣的請求只轉發頁面自己的載荷——載荷裡的 `sessionId` 能指向任意對話、路徑本身又是能力，按它去讀日誌等於把對話內容交給能打到這條路的人；所以隧道下打開自己的頁面只收到對話名，本機頁面照常拿正文。頁面已經給出多行正文（舊宿主帶摘要）時不覆蓋；只有 `event: 'done'` 這樣補，「需要你」的正文是頁面寫的、不是完成摘要；讀不到對話日誌或沒有該服務時原樣轉發，提醒本身照發。

例：把提醒推給自己的推送服務（下面以 MagicPush 風格介面為例，它要求 `channel_ids` + `title` + `content`，Bearer 權杖放在宿主的 0600 憑證檔案裡）：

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

YAML 的單引號裡模板原樣保留；頁面設定裡把「自定義 Webhook」的位址填成同一個 `target`，請求會自動摺疊到中繼路由，憑證仍只留在宿主。

用法：**設定 → 通知提醒 → 進階設定 → 外部推送** 裡多出兩行只讀狀態，「同源中繼」一行顯示 `已啟用 · 位址：<origin><relay.path>`；把那個絕對位址填進同頁「自定義 Webhook」目標的位址即可，頁面不必知道憑證。

不想改位址也行：**「自定義 Webhook」目標裡如果填的是中繼上游閘道本身的位址，傳送時會自動摺疊到中繼路由**。這類位址在瀏覽器裡註定失敗（上面三條 CORS 事實各堵一次，其中 `no-cors` 兜底還會被 Apprise 當成跨站請求直接 `403 Cross-site request rejected`），舊版把它記成 `unverified`——設定頁顯示「上次已送出（不可確認）」、測試按鈕報「已送出不可確認」，**而手機一聲不響**。摺疊之後請求走同源、憑證由宿主補，回執就是閘道的真實狀態。摺疊要同時滿足：目標型別是「自定義」、URL 主機名等於 `relay.upstreamHost`、路徑也等於 `relay.upstreamPath`、目標沒配簽名金鑰（簽名在頁面算，中繼帶不過去）、且目標不是本頁同源。主機名或路徑有一項對不上就原樣直送（一個閘道常按路徑分多個 notify key，只比主機名會把 A key 的提醒發到 B key 去），設定頁會在會被摺疊的目標下寫一行說明。

走隧道 / 反代時中繼要和橋接路由過同一道 `Host` 閘門：把頁面的公網來源寫進頂層 `allowedOrigins`，否則探針與 `POST` 都會被判 `bad-host`。

回包口徑（頁面據此把「已送出不可確認」變成可核對的狀態）：

- `GET` / `HEAD` `<relay.path>` → `200 {ok, route, version, enabled}`：只讀探針，不轉發、不帶憑證，但**和其它宿主入口走同一道閘門**——路徑本身就是能力，不設閘門的探針會把「猜對了」告訴猜的人；拿它確認「這個行程掛的是不是我配的那條路徑」；
- `POST` → 讀 body（上限 64 KiB）、要求是 JSON 物件，對映成閘道的 `{title, body, type:'info'}`（配了 `relay.bodyTemplate` 時改為按模板渲染出的 JSON 物件；頁面載荷裡的 `tag` 一律不透傳：Apprise 把 tag 當服務過濾，不匹配會回 424），附上 `gateway.headers` 與憑證；請求必須帶 `x-dsh-notify-me-relay: relay` 意圖頭，缺了回 `403 {reason:'missing-intent'}`——跨站表單發不出自定義頭，要發就得多一次預檢，而預檢在閘道這裡必然失敗；
- `200 {ok, upstreamStatus, upstreamBody}`（`upstreamBody` 最多 500 字元）＝轉發成功；上游非 2xx 回 `502`，同為這一形狀；
- `500 {reason}`：模板配錯（`invalid-body-template` / `template-too-large` / `rendered-body-too-large`）——前兩種正常在宿主啟動校驗時就攔下了，這裡只是執行期的兜底，且什麼都不發；
- `400`（壞 JSON 或空 body）、`413`（body 超限）、`405`（方法不對）、`403`（閘門拒絕或缺少意圖頭）、`429 {reason:'rate-limited'}`（同一來源位址一分鐘內轉發超過 60 次）、`503`（配了憑證檔案但讀不出來）、`502 {reason:'upstream-error'}`（上游異常或閘道回了 3xx——跳轉不跟，因為跟過去會把 body 和 `Authorization` 重放到別處）。

憑證只在宿主：頁面拿不到它，它也不會回顯在回應或日誌裡。`POST` 走與其它宿主入口同一道閘門，所以跨站頁面或 DNS rebinding 的偽造來源即使猜到路徑也會被拒。

轉發另有一道節流：同一來源位址每分鐘最多 60 次，第 61 次回 `429`，這一次既不讀 body、也不碰閘道，日誌裡留一行 warning。閘門已經把非本機來源全擋在外面，這層針對的是頁面自己被注入或腳本跑成迴圈的情況——每一次轉發都會變成閘道上的真通知，而閘道是外部服務、有自己的配額。頁面一次事件只送一條、失敗按退避重試，正常使用碰不到這個上限。

</details>

## 提醒渠道

| 渠道 | 表現 |
| --- | --- |
| 系統通知 | 經瀏覽器進 Windows / macOS / Linux 的系統通知中心，點選回到對應對話；macOS 桌面端由宿主拉起 `DSH Notify.app` 發（見 [macOS 桌面端怎麼發系統通知](#macos-桌面端怎麼發系統通知)）；Windows 桌面端的核准、「需要你」與「回覆完成」都由宿主發原生 Toast：核准帶「同意 / 拒絕」按鈕，不帶按鈕的提醒點正文同樣回到對應對話，圖示是插件自己的鈴鐺而不是 DSH 的鯨魚（見 [Windows 桌面端怎麼發出帶按鈕的通知](#windows-桌面端怎麼發出帶按鈕的通知)）；Web 端可帶「同意 / 拒絕」 |
| 手機瀏覽器 | Android Chrome 不能 `new Notification()`（`Illegal constructor`），插件改用頁面自帶的 Service Worker 發通知，點一下回對應對話；`debug().bridge` 與 `debug().lastToastReject` 會說明是走了 Worker 還是被拒 |
| 提示音 | 預設 WebAudio 合成音，「需要你」與「完成」音型不同；可換自定義音訊，或交給系統通知音 |
| 分頁標題 | `🔔 需要你 · …` / `✅ 回覆完成 · …`（隨通知語言切換），開啟對應對話即消失；兩種標記可同時出現 |
| 外部推送（可選，預設關） | 把同一條提醒轉發到 Discord / Bark / Gotify / 飛書 / Server酱 / WxPusher / Telegram / 自定義 Webhook |
| 宿主側兜底（可選，預設關） | 頁面關閉後由宿主行程繼續把「需要你操作」「回覆完成」推到你的閘道；要 profile 設定與 0600 憑證檔案 |
| 同源中繼（可選，預設關） | 頁面 POST 到宿主同源路由，由宿主補憑證轉發給要認證的閘道，並回傳閘道真實狀態碼 |

本插件以**瀏覽器層**為主：本地通知、提示音、標題標記仍只在頁面開著時工作（最小化 / 後台即可——那正是它監聽的「離開」狀態）；開啟宿主側兜底後，外部推送在頁面關閉後由宿主行程接著發。手機瀏覽器同理：Android Chrome 的通知走 Service Worker，頁面關掉就不再發。

## 相容性

在 DSH `0.4.0-alpha.1` Web 上實測了外掛 `1.28.17`。對話狀態訂閱正常，側欄「待處理」能開啟，設定裡的「啟用提醒」可以關閉再開啟。在同版 DSH 的 Windows 桌面端，使用外掛 `1.28.18` 驗證了「需要你」「回覆完成」和帶雙按鈕的核准測試通知。透過模擬按鈕回呼驗證了同意和拒絕，未處理真實核准請求。

已逐版實測在 `0.1.1-rc.2` 到 `0.2.2-rc.5` 以及 `0.3.0-alpha.1` / `0.3.0-rc.1` 上真正啟用，含 npm `next` 渠道的 `0.2.2-rc.3` / `0.2.2-rc.4` / `0.2.2-rc.5`（判定標準：插件條目進啟動頁 `__DSH_BOOT__`、執行時服務依賴 `sessions` / `locale` / `slots` 解析通過、`/plugins/??dsh-notify-me/client.js` 返回含新程式碼的構建、設定裡出現「通知提醒」區段）。`0.2.2-rc.3` 這版在隔離宿主裡除了上述四條，還實測了設定區段渲染與「啟用提醒」開關往返、四條宿主路由的掛載，宿主日誌零告警；桌面端另有 [#41](https://github.com/chromoany/dsh-notify-me/issues/41) 的報告人在同一版本上驗過原生 Toast 與抬窗（1.21.3 只加了 Windows 10 的 build 判定，沒有碰宿主 API）。2026-11-19 又對當時的 `latest` `0.2.2-rc.5` 與前一版 `0.2.2-rc.4` 各跑了一輪隔離驗證：兩版都是 76 個啟動條目、插件在 index 65，清單 `dsh.client.inject` 自 1.21.6 起為空、載入器不再把別的插件包目前置條件（[#44](https://github.com/chromoany/dsh-notify-me/issues/44)），無頭 Edge 載入帶 token 的真實頁面後 `apply` 正常執行（`debug()` 報 `version: 1.21.5`、`uiSession: bound`，控制台零報錯；改完 #44 之後又在 `0.2.2-rc.5` 上用 1.21.6 複測一輪，同樣 `apply`、`uiSession: bound`、`hostEnv: web`），宿主側十項 API / 槽位與核准契約 `allowed-once` 全在，九套件 `npm test` 在宿主自帶的 cordis 4.1.0 上也全過。`0.3.0` 代際在 2026-12-12 / 13 補跑了隔離驗證（`0.3.0-alpha.1`、`0.3.0-rc.1` 各一套獨立 `DSH_HOME` 與 profile）：兩版都是 94 個啟動條目、插件在 index 80，`/plugins/??dsh-notify-me/client.js&rev=…` 返 200（alpha.1 363,369 B / rc.1 364,181 B），無頭 Edge 載入帶 token 的真實頁面後 `apply` 正常執行，`debug()` 報 `uiSession: bound`、`uiSessionSource: sessionStatus`、`hostEnvDetected: web`，四條宿主路由按既有形狀應答（Web 上 `focus-window` 200，其餘按方法與開關回 405 / 404）。設定分區這條在 0.3.0 上沒能重現——`0.3.0-rc.1` 未登入時頁面沒有「設定」入口，alpha.1 停在「選擇工作區」引導頁——改由 `npm test` 裡新增的 0.3.0 形狀用例覆蓋。0.3.0 起宿主把 `peerDependencies` 當硬門控、按 `includePrerelease` 語意解釋，範圍裡因此顯式寫了 `>=0.3.0-0 <0.4.0-0`；`ui-session` 把 `sessionStatus` 挪進 `dsh-client-ui-session-status` 新包（服務名不變），插件漏讀時只靜默退源，1.28.11 修掉了。逐版適配記錄、宿主代際的形狀差異與三個會靜默失效的坑，見 **[compatibility.md](compatibility.md)（簡體）**。

## 控制台進階設定

設定頁是第一入口。想指令碼化批次改、恢復預設，或查外部通知目標的欄位，見 **[console-config.md](console-config.md)**——完整的設定鍵、`decide()` / `testExternal()` 介面、外部通知測試的開關邊界，以及自定義音效和 `debug().hostBridge` 的讀法都在那裡。

## 工作原理

提醒核心監聽對話狀態與待處理互動；核准裁決由頁面側完成，Windows 桌面抬窗走宿主路由加 Win32 原生啟用、macOS / Linux 走 `dsh://open` 深鏈。

<details>
<summary>展開事件來源與降級說明</summary>

提醒核心按宿主代際取源（對照表見 [compatibility.md](compatibility.md)），目前對話一律來自客戶端 `sessions` 服務：

- **目前對話** `SessionSnapshot`：`running` true→false = 回覆完成；
- **待辦互動**：`uiSession` 的 `sessionStatus`（`≥ 0.1.6`，逐對話 `pendingInteraction`；`0.3.0` 起這張表改由 `dsh-client-ui-session-status` 提供，`0.4.0-alpha.1` 使用 `uiSession:sessionStatus`）或 `pendingInteractions`（`0.1.2 .. 0.1.5`）出現新 key = 模型在等你，容器裡帶上核准工具名 / 理由、提問文本；舊宿主回落到控制器快照的 `pending[]`；
- **其它已列對話**摘要：`running` true→false（或舊宿主的 `completed` 邊沿）= 後台工作提醒。宿主的「完成未讀」級別標誌負責補漏與標題標記：`≥ 0.1.6` 用 `sessionStatus` 行的 `completionUnread`（後台對話完成即點亮、開啟該對話/再次開跑/對話消失即清零），舊宿主用列表行的 `completed` 提醒位（選中對話即清零）；頁面沒看見的完成邊沿（插件熱過載中途、快照合併跳變）由此補報一次，邊沿與級別標誌同來時按短時間窗合併，只響一聲。
- **子代理對話**：列表行帶 `origin: 'subagent'`（並有 `parentId`）的**後台**對話預設靜音；你正開啟著的那個子代理對話不算靜音物件，它的提醒走目前對話的常規規則（頁面可見時預設只留標題標記、轉後台補發），切進來時積壓的等待同樣補上，切走後重新靜音。只有 `parentId`、沒有 `origin` 的分支（fork）對話屬於你自己的對話，始終照常提醒。
- **側邊對話**（`origin: 'side'`）在側欄裡讀完後，DSH 仍可能標為未讀。外掛忽略這類完成未讀，角標和「待處理」只統計仍需你操作的側邊對話。外掛偵測到回覆結束時仍依設定提醒，重新載入後不會依舊標記補發。

提醒核心仍然零第三方執行時依賴、完全自包含：通知文字按所選語言（跟隨介面 / 簡體中文 / 繁體中文 / English / Русский）即時解析。設定頁是**可選**的 React 呈現層——當 DSH web profile 提供 `slots` / `locale` / `react` 時才註冊進「設定 → 通知提醒」，缺任一能力時插件自動降級為純提醒（無設定頁），不影響功能。

</details>

### 快速裁決怎麼走通的

Web 端帶「同意 / 拒絕」按鈕的通知只能由 Service Worker 彈出（往 `new Notification()` 裡傳 `actions` 會直接拋 `TypeError`），所以 bundle 的同一份檔案再註冊成一個只幹轉信的 worker，把「點了哪個按鈕」帶回頁面；Windows 桌面端改由宿主發原生 Toast，按鈕同樣是「同意 / 拒絕」。**裁決仍在頁面裡發生**，調的是核准面板裡「允許一次 / 拒絕」用的同一個 `PendingApproval.answer('allowed-once' | 'rejected')`——「同意」就是「允許一次」，不多放行任何東西。

<details>
<summary>展開按鈕通知的記賬與調視窗</summary>

每條按鈕通知按互動 key 記賬，一次只認領一條等待；請求被頁面裡答掉、或被新請求頂替之後，殘留通知上的按鈕再點也不會誤裁，只是安靜地關掉。Web 端帶按鈕的通知不設自動撤回，等你點按鈕或把請求答掉才消失；普通通知 5 秒自收，macOS 桌面端沒有按鈕的核准通知 12 秒自收；Windows 桌面端帶按鈕的原生核准 Toast 不掛計時器，用 `scenario="reminder"` 送出後一直留到你作答或回到頁面（[#53](https://github.com/chromoany/dsh-notify-me/issues/53)）。「通知自動消失」選「從不關閉」時，有計時器的兩類都不因到點而收；三種設定都只管定時器那一次關閉，你回到頁面時殘留的通知一律收起（「回到頁面也保留提醒」開啟時不收起）。沒來得及點就回頁面裡裁決，對話裡的核准一直等著你。

點正文的「調視窗 + 切對話」也歸 worker 這半側排程：`client.focus()` 只調起一個視窗（優先目前可見的），也只讓那個視窗切對話——多個 DSH 分頁不會互相搶焦點或一起亂切。

</details>

### 桌面端怎麼抬窗的

DSH Desktop 是一層 Electron 殼，頁面跑在 `dsh-app://app` 下：DOM 的 `window.focus()` 只動瀏覽器視窗物件、碰不到原生視窗，殼的 `will-navigate` 又把頁面裡發 `dsh:` 的常規出口堵上了。插件按平臺走兩條通道：Windows 走插件自己的宿主路由——頁面 POST `/__dsh-notify-me/focus-window`，宿主優先跑按需編譯的 `lib/win-focus-host.cs`（GUI 子系統小 exe：列舉原生視窗、自適應啟用，實測行程 70 ms 上下），機器上沒有 .NET Framework 編譯器時退回 `powershell.exe` 跑 `lib/focus-window.ps1`；macOS / Linux 走殼自己的 `dsh://open` 深鏈——頁面在點選手勢裡插一個隱藏 iframe 導航 `dsh://open`（子框架導航不經過殼的頂層 `will-navigate` 攔截），交給系統協議註冊，殼的 `second-instance` / `open-url` 處理器據此 restore + show + focus 主視窗。Windows 上這條深鏈在 `0.2.1-rc.2` 複測 3/3 無效，1.14.0 起改走宿主路由；Linux（Plasma 6.8 / Wayland）已實測能把最小化或後台的視窗抬回前台，macOS 未實測。

<details>
<summary>展開路由、啟用順序、實測資料與安全閘門</summary>

Windows 的宿主路由：殼把 `dsh-app://app` 下除靜態資源以外的所有路徑原樣轉發給宿主 HTTP server（帶 origin 校驗、注入宿主 cookie），所以上面那個 POST 是同源請求，沒有 CORS 問題；宿主半（`lib/index.js`）本來就跑在 Electron 主行程的子行程裡，`process.ppid` 就是主視窗所屬的瀏覽器行程。點通知時：頁面 POST → 宿主起一次 focus helper——`lib/win-focus-host.cs` 編譯出的 `win-focus-host-<hash>.exe`（首次用到時當場編譯，約 250 ms；編譯不了就退回下面那套 PowerShell）→ 列舉該 pid 下無 owner、非 toolwindow 的頂層視窗（可見的優先；被 `SW_HIDE` 藏到系統匣的 DSH 主窗也保留，優先於同行程的可見輔助視窗，選中後先 `ShowWindow(SW_SHOW)`）→ 自適應啟用 → 比對 `GetForegroundWindow()` 列印 `FOCUSED=1|0` → 宿主回 `200` / `202`。

Windows 的啟用順序是實的：已經在前台就什麼都不做（最常見的情況，零閃爍）；最小化了先 `SW_RESTORE`；然後合成一次 ALT 按鍵（`keybd_event` 按下抬起）給本執行緒前台權限，再 `SetForegroundWindow`；全程都被前台鎖拒掉時，最後做一次**不搶焦點的置頂脈衝**——`SetWindowPos(HWND_TOPMOST)` 亮 120 ms 再落回 `HWND_NOTOPMOST`，視窗停在普通層的最上面、鍵鼠焦點原地不動（1.21.4 起）。不再用 `SW_MINIMIZE` + `SW_RESTORE` 兜底：那一對只把視窗「顯示」出來，Windows 按它記住的位置放回——被壓在底下時還是底下——所以每次重試都更低（[#42](https://github.com/chromoany/dsh-notify-me/issues/42)）。單獨調 `SetForegroundWindow` 會被前台鎖直接拒，按呼叫算、跟 `ForegroundLockTimeout` 無關；這也重新解釋了 1.5.2 那套深鏈「時靈時不靈」——能抬起來的那些次，多半是系統在通知被點選時自己啟用了應用。

實測（`powershell.exe` 5.1，同一輪跑完）：視窗在前台 ×3、最小化 + 記事本在前台 ×3、可見但被蓋住 ×3，全部 `FOCUSED=1` 且前台視窗比對一致，最小化那幾個的 `IsIconic` 都從 `true` 變回 `false`；記事本最大化完全遮擋、最小化 + 完全遮擋、`-ProcessId 0` 自動探測同樣成功。指令碼內部耗時最壞 434 ms，行程啟動到退出最壞 782 ms，都在 8 秒上限內；`pwsh` 7.6 對照一輪行為一致，只是 `Add-Type` 編譯慢約 100 ms（指令碼刻意不用 7 的語法）。不存在的 pid、存在但沒有可見視窗的 pid 都穩定 `FOCUSED=0` 並 `exit 0`。同一臺機器（26200）上編譯出的 helper：視窗已在前台時整個行程 71 ms（指令碼內部 11 ms），圖示化的 DSH 主窗從呼叫到 `FOCUSED=1` 66 ms——PowerShell 那條要 440–1000 ms，[#77](https://github.com/chromoany/dsh-notify-me/issues/77) 裡「跳轉太慢」的主因就是它。

置頂脈衝另做了一輪跨行程實測（Windows 11 26200，目標視窗屬於另一個行程、被最大化視窗整個蓋住）：直接對目標窗 `SetWindowPos(HWND_TOP, SWP_NOACTIVATE)` 返回 `True` 但 z-order 一點沒動，`BringWindowToTop` 同樣無效——跨行程的普通層抬窗會被忽略；換成 `HWND_TOPMOST` 立刻到第 0 位，120 ms 後 `HWND_NOTOPMOST` 仍留在第 0 位，前台視窗始終沒變。這也是兜底只能走置頂脈衝、不能只寫一句 `HWND_TOP` 的原因。

安全上只開一條 exact 路由。詞表之外的請求一律拒：非 GET / HEAD / POST 回 `405`（包括預檢的 `OPTIONS`，且從不回任何 CORS 頭），非 Windows 宿主（Web 版、macOS / Linux、純 Node）回 `501`（macOS / Linux 走深鏈，不經過這條路由），缺 `x-dsh-notify-me-focus: focus` 頭回 `403`。

那個頭只是「這是頁面發來的」標記，不是防線——DNS rebinding 的惡意頁對目標位址而言是同源的，能帶任意自定義頭、也不觸發預檢。真正的閘門是三層：對端位址必須是 loopback，或恰好是監聽器自己繫結的那個 IP；`Host` 必須是 loopback 名（`127.0.0.1` / `localhost` / `[::1]`，可帶埠）或同一個繫結位址，因為殼轉發時 `host` 已被刪掉、由 fetch 按它撥號的 URL 重填，而 rebinding 的頁面 Host 仍是攻擊者域名；帶了 `Origin` 就必須和 `Host` 同源。任一條不符回 `403`，`reason` 分別是 `bad-remote` / `bad-host` / `cross-origin`。`GET` 只回 `{ok, route, enabled, desktop, platform}`，裝完可以先用瀏覽器開啟確認路由在不在。400 毫秒內的重複呼叫合併成一次，指令碼超過 8 秒沒回話就 kill 掉按失敗處理。

這八條宿主路由（focus、回覆摘要、macOS 通知、Windows Toast、頁面橋接、host-fallback 健康探針、同源中繼、通知圖示）現在還共用一層 DSH 准入：宿主若提供 `connection` 服務，handler 會先調 `connection.requestRejection(req)`——DSH 自己的路由也走這裡，包含 Host / Origin 圍欄和瀏覽器登入態校驗；它返回 401 / 403 就原樣轉發（`reason` 為 `unauthenticated` / `untrusted`），通過後才輪到上面這套插件自己的閘門。唯一的例外是頁面橋接關閉時的那條狀態探測：沒有狀態體可保護，`GET` / `HEAD` 的 `204`（以及 `POST` 的 `404`）在准入與插件閘門之前就答完。宿主沒有這個服務（舊版 DSH、純 Node、離線測試）時跳過前者、退回插件閘門，行為與之前相同。這一層收在 `lib/page-bridge.js` 的 `guardRequest()` 裡。

抬不起來的幾種場合與[已知限制](#已知限制)裡列的一致（提權視窗、另一虛擬桌面、前台被反覆搶走），一律如實回 `202`、對話照常切。`SW_HIDE` 到系統匣的隱藏主窗原來直接回 `202`，1.21.0 起先 `SW_SHOW` 再走同一套啟用步驟（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）。

</details>

### macOS 桌面端怎麼發系統通知

頁面裡的 `new Notification()` 在 macOS 的 DSH Desktop（`dsh-app://app`）上進不了通知中心——不彈，也不報錯（`Notification.permission` 照樣是 `granted`）。插件在這一平臺上改走宿主：頁面 POST `/__dsh-notify-me/mac-notify`，宿主（`lib/mac-notify.js`）拉起 `macos/` 下的小助手 `DSH Notify.app`，由它用 `UNUserNotificationCenter` 發一條真正的系統通知。

<details>
<summary>展開一次性準備、點擊回跳、標題拆分與拒絕規則</summary>

- **一次性準備**：npm 包自帶編好的 `macos/DSH Notify.app`（`arm64` + `x86_64` 通用二進位檔，隨包發布），不需要 Xcode Command Line Tools，也不用手動編譯。想自己重建或這份目錄被刪了，可執行 `bash macos/build.sh`（需要 Xcode Command Line Tools，幾秒鐘）重編；npm 更新會用隨包版本覆蓋本地自建版本。通常首次請求通知授權時系統會詢問；如果拒絕過，可在「系統設定 → 通知 → DSH Notify」裡開啟（前提是該項目存在）。編譯晚於 DSH 啟動也不要緊：宿主每次探測都會重新看一眼助手，第一次發現它時還會補一次 LaunchServices 註冊（點了通知要回到對話，靠的就是這條註冊），不用重啟宿主。
- **授權彈窗與 `ERROR=not-authorized`（[#96](https://github.com/chromoany/dsh-notify-me/issues/96)）**：首次請求通知授權時系統會彈窗詢問；請直接在彈窗裡允許。小幫手最多等 180 秒並等待回答，宿主再多等幾秒，不會在 20 秒時把還在等待的彈窗提前結束。若已拒絕或被系統關閉，之後可能直接回傳 `ERROR=not-authorized`：在「系統設定 → 通知 → DSH Notify」裡允許（前提是該項目存在）；若清單中仍沒有項目，原因尚待確認，暫時可使用頁面提示音、標題標記或已設定的外部推送，無需關閉系統安全功能。
- **走哪條路是自動的**：宿主只在「macOS + 桌面殼（Electron 二進位檔）+ 助手已編譯」三個條件都滿足時註冊這條路由；任一不滿足，`GET` 探測報 `enabled: false`，頁面繼續用自己原來的通知，行為與改動前一致。`dsh web`（瀏覽器）永遠走不到這條路由。
- **點通知回到對應對話**：小助手把對話 id 寫進臨時目錄的 `dsh-notify-me-click.json` 並開啟 `dsh://open` 抬窗；頁面重新獲得焦點時 `GET` 一次取走這個 id、切到對應對話，取走後即清掉，不會重複跳轉。DSH 本來就處於前台時 `dsh://open` 不產生新的啟用，頁面收不到 `focus`，所以通知掛出後、頁面在前台時還會每秒探測一次宿主（最多 120 秒），點選後 1 秒內完成切換，讀到點選即停；視窗不在前台時不輪詢。`autoFocus` 關掉時只抬窗不切對話。
- **提示音**：設定裡選「系統通知音」時交給 macOS，其餘音效模式仍由頁面自己合成，不會兩聲疊在一起。
- **設定頁能看出助手在不在**：「執行環境與診斷」裡有一行「macOS 通知助手」，寫「已就緒」時還帶上助手最近一次的返回（`OK` 或 `ERROR=…`，夠判斷是發不出去還是被系統收掉了），寫「小幫手缺失（bash macos/build.sh）」時說明桌面端這會兒一則都彈不出來。助手缺席時點「試一試」會直接說找不到助手，不再報「已傳送」；最近一次返回 `ERROR=not-authorized` 時，這一列和測試按鈕都會提示去「系統設定 → 通知 → DSH Notify」允許。小幫手補回後不必重啟 DSH：回設定頁點一次，宿主會重新探測。
- **標題、副標題、正文三段都用上**：通知正文的第一行是對話名，「回覆完成」這類沒有摘要的提醒以前正文就只剩這一行，讀起來像只告訴你「Main」。現在對話名放副標題（`--subtitle`，畫在標題和正文之間），正文放回復摘要：沒有摘要的提醒由主機的 `ctx.sessionQuery` 讀回對話日誌，取最後一條 assistant 訊息的開頭（80 字元，壓成一行）。讀不到就留空，提醒照發。帶摘要的提醒把對話名升為副標題、摘要留在正文。核准提醒本來是一行「對話名 + 內容」，原樣不動——拆開只會把內容弄丟。拆分放在 `lib/mac-notify.js`（`splitNotificationBody()`），摘要在同一處（`lastReplySnippet()`），小助手只負責畫，因此這兩條邏輯在任何平臺都能測。
- **通知上仍然沒有「同意 / 拒絕」按鈕**：macOS 的通知動作要求註冊通知類別，助手不碰核准狀態，裁決仍在對話裡做。
- **「鏡像或共享螢幕」時系統會整體靜音通知**：「系統設定 → 通知 → 通知中心 → 當鏡像或共享螢幕時」有一個總開關，預設不是「允許通知」。它一掐住，通知其實已經送出、`usernoted` 日誌裡也能看到橫幅投遞記錄，真正攔下的是 `donotdisturbd`（判成 `suppressed`，原因 `display shared`），螢幕上一則都不出現——外掛這一側完全看不出來，觀感就是「外掛壞了」。觸發它的不只是開會共享螢幕：DisplayLink 驅動接外接螢幕時一直在抓屏也算（兩台螢幕同時在線時幾乎每則都被掐），Sidecar、KVM 切屏、虛擬顯示器、錄屏同理。改成「允許通知」即可，外掛不碰這個設定。
- **關掉它**：在 profile 的 patch 層給 `notify-me` 加 `macNotify: { enabled: false }`；或刪掉 `macos/DSH Notify.app`，路由會退回 `enabled: false`。

與抬窗路由一樣，這條路由只開一個 exact 路徑，其餘一律拒：非 GET / POST 回 `405`（含從不回 CORS 頭的預檢 `OPTIONS`），非 loopback 或未放行的 `Host` / `Origin` 回 `403`，POST 缺 `x-dsh-notify-me-mac: notify` 頭回 `403`，助手不存在回 `501`，請求體不是合法通知回 `400`。回應裡不含系統資訊，只回報助手的退出狀態。

</details>

### Windows 桌面端怎麼發出帶按鈕的通知

頁面裡的 `new Notification()` 在 Windows 桌面端不會被拒，但它帶不了按鈕：Electron 的渲染行程收到通知請求後只把 title / body / tag / icon / silent 抄給平臺，`actions` 陣列整個丟掉（`shell/browser/notifications/platform_notification_service.cc` 的 `DisplayNotification()`）；`dsh-app://` 頁面又註冊不了 Service Worker，而按鈕通知只有 Service Worker 才畫得出來。於是插件把核准提醒改由宿主發原生 Toast。Toast 的按鈕與正文點選都由 AUMID 掛的 COM 啟用器接住：按鈕用 `activationType="background"`，點下去系統按需拉起註冊在該 CLSID 下的啟用器指令碼，不依賴系統對未打包應用派發協議點選（[#58](https://github.com/chromoany/dsh-notify-me/issues/58)、[#74](https://github.com/chromoany/dsh-notify-me/issues/74)）。

<details>
<summary>展開路由、按鈕裁決、登錄檔與 COM 啟用器</summary>

1.28.0 起這條路由不只發核准：不帶按鈕的「需要你」與「回覆完成」也由宿主發。打包的 DSH 桌面殼沒有註冊自己的 AppUserModelID，頁面 `new Notification()` 交出去的那些通知在 Windows 上好一點的被折疊、差一點連通知中心都不進（[#64](https://github.com/chromoany/dsh-notify-me/pull/64)）；宿主這條通道有自己的 AUMID，不受這個影響。原生 Toast 的圖示不再由頁面指定——通知平臺認的是 AUMID 註冊項裡的 `IconUri`，所以插件隨包發一張透明底的鈴鐺（`assets/toast-icon.png`），註冊時寫進目前使用者級的那條鍵；頁面通道的 `icon` 也改成同一個檔案的宿主路由，不再是 DSH 的根 favicon。

- **誰去彈**：宿主半（`lib/index.js`）註冊 `POST /__dsh-notify-me/win-toast`，由它起一次 `powershell.exe` 跑 `lib/win-toast.ps1`，用 WinRT `ToastNotificationManager` 把通知發到插件自己的 AUMID `dsh-notify-me` 下，走同一套系統通知設定。**不能借 DSH 的 AUMID**：那個 AUMID 掛著 COM Toast 啟用器，Windows 會把每次點選都交給 DSH 本體，Toast 上的按鈕永遠等不到派發（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)，1.21.2 修）。
- **按鈕怎麼裁決**：Toast 的兩個按鈕是 `activationType="background"`，分別帶 `dsh-notify-me://approve?token=…` / reject 的參數。點按鈕後系統把參數交給 AUMID 掛的 COM 啟用器（見下條），啟用器把 URL 寫進動作目錄，宿主在頁面下一次探針時把動作交回頁面；頁面仍走核准面板裡同一個 `decidePending()`——「同意」就是「允許一次」，不多放行任何東西。這條鏈路要求 Toast 掛在自己的 AUMID 下，否則點選會被別的應用的啟用器截走。
- **按鈕的左右與顏色**：XML 裡先宣告「拒絕」、再宣告「同意」，Windows 按宣告順序從左往右畫，所以 Toast 上拒絕在左、同意在右，和頁內核准卡一致——1.28.2 及以前先宣告「同意」，最左邊那個按鈕成了「同意」，習慣卡片位置的人一點就放行（[#70](https://github.com/chromoany/dsh-notify-me/issues/70)）。1.28.3 起，build 19041 以上的 Windows 還給 `<toast>` 加 `useButtonStyle="true"`、兩個按鈕分別帶 `hint-buttonStyle="Critical"`（紅）/ `"Success"`（綠）；更老的系統不認這些屬性，保持無樣式，Toast 照發。
- **點正文也會抬窗**：正文點選統一走 `dsh-notify-me://open`（有對話時帶 `?session=`，沒有對話也保留為一次純抬窗），不再把 `dsh://open` 當 Windows 抬窗手段——那條深鏈拉不起最小化視窗，更拉不起 `SW_HIDE` 到系統匣的視窗。頁面每 0.3 秒取一次動作（1.28.7 及以前是 1.5 秒），取到 `open` 先 POST 宿主 focus 路由抬窗、再切對話；不帶按鈕的提醒也按同樣的間隔取，只是最多取 60 秒，點過正文就停（核准取到裁決為止，上限 180 秒）。間隔收到 0.3 秒，是因為動作檔案由啟用器寫盤、頁面只能在下一次探針看到它——按 1.5 秒取，點完正文最多還要再等 1.5 秒才開始抬窗（[#77](https://github.com/chromoany/dsh-notify-me/issues/77)）。探針是 loopback 上一個只讀記憶體的 GET，代價可以忽略。系統匣隱藏的視窗由 focus helper 先 `SW_SHOW` 再啟用（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）。
- **點選怎麼進插件**：AUMID 的 `CustomActivator` 指向 `{F0C6A9D2-4B7E-4D1A-9C53-8E2B6F7A0D41}`，這個 CLSID 的 `LocalServer32` 是 `conhost.exe --headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File lib/win-toast-activator.ps1 -ActionDir <動作目錄>`。之所以用 `conhost --headless` 包一層：PowerShell 是主控台程式，DCOM 拉起它時一定會配置一個主控台；`-WindowStyle Hidden` 只在主控台宿主自己畫視窗時有效，預設終端是 Windows Terminal 時那個主控台被交給 Terminal 分頁承載，隱藏請求夠不著它（[#76](https://github.com/chromoany/dsh-notify-me/issues/76)）。headless 的 conhost 不為子行程建可見視窗，實測點選路徑（含系統冷啟動）不出現任何視窗，冷啟動 841–941 ms，還比原來帶隱藏視窗的 1199 ms 快一點。發 Toast 之前宿主先用同樣的命令把啟用器起好（`windowsHide`），系統啟用時直接複用，點下去不必再等冷啟動（複用十幾毫秒）。這不是開機常駐：隨發通知而起，10 分鐘沒有新點選就自己結束，宿主停止或插件卸載時主動回收，宿主行程意外結束時預熱副本也會跟著結束（`-WatchPid` 看門狗）。指令碼用 `CoRegisterClassObject(REGCLS_MULTIPLEUSE)` 註冊 `INotificationActivationCallback`（IID `53E31837-6600-4A81-9395-75CFFE746F94`，系統自帶封送，不用自建 proxy/stub），把 `dsh-notify-me://<參數>` 寫進動作目錄；之後的認領、token 校驗與 `decidePending()` 與頁面通道共用一套。回呼的兩個字串必須按 `LPWStr` 封送——.NET 預設按 BSTR 解釋，會讓 `appUserModelId` 與 `invokedArgs` 都變成空字串：點選明明到了伺服器，核准參數卻是空的，這是整條鏈路裡最容易卡住的一步。
- **中文使用者名等非 ASCII profile**：動作目錄由登錄檔裡的 `LocalServer32` 命令列傳入、由 PowerShell 按 Unicode 解釋，啟用器指令碼正文全是 ASCII；此前那層按 UTF-16LE + BOM 寫盤、靠 `ExpandEnvironmentStrings` 解析路徑的 VBS 已隨協議路線一起刪掉，[#36](https://github.com/chromoany/dsh-notify-me/issues/36) 那類 `800A004C` 沒有復發的入口。升級後第一次發 Toast 前會清掉舊協議鍵與該指令碼，不用手動處理。
- **註冊**：第一次發 Toast 前先唯讀檢查 `HKCU\Software\Classes\AppUserModelId\dsh-notify-me` 的 `DisplayName`、可選 `IconUri`、`CustomActivator`，以及該 CLSID 的 `LocalServer32` 和舊協議鍵。全部一致且舊協議鍵不存在時直接複用，不呼叫 `reg.exe` 寫入；只有首次安裝、值缺失/不一致（例如外掛路徑改變）或舊協議鍵仍存在時才寫，且只補缺失或錯誤的項。舊版 `HKCU\Software\Classes\dsh-notify-me` 協議鍵只在確認存在時呼叫 `reg delete … /f` 清理一次，刪鍵成功才刪舊 VBS，刪鍵失敗按註冊失敗重試；唯讀查詢失敗或無法解析時回退到完整註冊，保證首次可用。所有 `reg.exe` 呼叫都帶 `windowsHide`，目前使用者級、不需要管理員權限。「永久不寫」只在登錄檔項未被清理、外掛路徑未改變時成立；重裝、移動目錄或清理登錄檔後會重新寫一次。隨後按 tag 記賬到 `ToastNotificationManager.History`。token 單次、3 分鐘有效；動作檔案被取走後即刪。註冊失敗仍按原機制記 warning（含失敗子命令與 stderr 首行），5 分鐘後隨下一次 Toast 重試，成功才快取；期間按鈕與正文點選不生效，`debug().winNative.last` 顯示 `ok:activation-unavailable`。
- **為什麼不再按 build 分流**：微軟自己的回覆承認，「未打包應用不實現 COM 啟用器、系統也照 XML 派發協議啟用」這條替代路線只修在 18967 之後的預覽分支，沒進 19041 / 19045 的服務分支（[microsoft-ui-xaml#1939](https://github.com/microsoft/microsoft-ui-xaml/issues/1939)）。實測也印證：19045 上 AUMID + 空存根 + 開始選單捷徑全補齊，點按鈕、點正文仍然只把通知收掉（[#41](https://github.com/chromoany/dsh-notify-me/issues/41)）；22631 上同樣（[#74](https://github.com/chromoany/dsh-notify-me/issues/74)）；只有 26200 會派發。而 COM 啟用器在 19045、22631、26200 上都收到了點選。1.28.6 起只剩這一條：不猜 build 號，也不賭系統對未打包應用的寬容。
- **不彈的場合**：非 Windows 桌面宿主、`winToast.enabled: false`、`powershell.exe` 不存在、或啟用器指令碼缺失（`reason` 分別是 `disabled` / `helper-missing`），路由報 `enabled: false`（`501`），頁面繼續用自己那條不帶按鈕的通知，行為與改動前一致。
- **關掉它**：在 profile 的 patch 層給 `notify-me` 加 `winToast: { enabled: false }`，三種提醒都回到頁面自己的通知（核准沒有按鈕）。
- **自動消失與收起**：原生 Toast 歸 `trackToast()` 記賬，普通通知 5 秒（「總是關閉 / 從不關閉」照舊），帶按鈕的核准不掛計時器——它按 `scenario="reminder"` 送出，等 `decidePending()` 結算、或在別的客戶端（手機 DSH Go 走 Remote / Relay）被答掉時隨這條等待一起收回、或回到頁面（`keepOnReturn` 關閉時）由 `withdrawToasts()` 收起，Windows 不會幾秒後把它折進操作中心。不帶按鈕的提醒用平臺自己的短時長；「從不關閉」時也按 `reminder` 送、常駐到點掉或回到頁面，跟頁面通道的語義一致。

路由只開一個 exact 路徑，其餘一律拒：非 GET / POST 回 `405`，非 loopback 或未放行的 `Host` / `Origin` 回 `403`，POST 缺 `x-dsh-notify-me-win: toast` 頭回 `403`，請求體不合法回 `400`。回應只回報投遞狀態，不含系統資訊。

</details>

## 已知限制

**執行前提**

- 預設只在頁面開著時提醒（後台標籤 / 最小化可以，關分頁即失效——瀏覽器層方案固有限制）。開啟宿主側兜底後，頁面關閉仍能收到**外部推送**：它要 profile 裡 `hostFallback.enabled: true`、`gateway.target`（或 `hostFallback.target`）與一個 0600 憑證檔案，而且宿主行程自己在跑。
- 通知經由瀏覽器彈出，需允許瀏覽器通知權限；每次頁面載入後第一次出聲 / 彈通知前要先在頁面上點過一下；未授權時只剩提示音與標題標記。
- 系統通知橫幅只畫在主螢幕：Windows 沒有設定項、Chromium 沒有 API 能把它指到別的顯示器（多屏時副螢幕收不到）。要跨屏只能靠外部推送轉到手機（1.12.0 起頁面裡不再畫核准卡片）。
- 設定存在瀏覽器 `localStorage`：換瀏覽器 / 裝置或清除站點資料後回到預設值（設定頁可一鍵恢復預設）。

**平臺差異**

- 快速裁決按鈕要 Service Worker：`http://127.0.0.1`、`https` 可用，`http://192.168.x.x` 這類區域網路位址不行；**桌面端（`dsh-app://`）已實測無法註冊 Service Worker**（宿主未開放 `allowServiceWorkers` 特權）。因此 Windows 桌面端的核准按鈕改由宿主發原生 Toast（見 [Windows 桌面端怎麼發出帶按鈕的通知](#windows-桌面端怎麼發出帶按鈕的通知)），macOS 桌面端仍無按鈕、點通知回對話裁決。宿主不渲染通知按鈕時，`debug()` 的 `bridge` 欄位會說明原因，其餘功能不受影響。
- **裝成應用的視窗裡按鈕可能不出現**：把頁面裝成應用（Edge 的 PWA）後，核准通知的按鈕不一定畫得出來。Service Worker 的註冊只要在冷啟動時失敗一次，這個視窗之後的核准就都會落到沒有按鈕的頁面通知上（1.28.10 起第一條需要按鈕的核准會重試一次註冊）；註冊成功也仍無法從頁面確認平臺是否真的把 `actions` 畫出來。所以裝成應用的視窗裡核准正文一律補「（點開通知回到對話裡裁決）」，分頁裡有真按鈕時正文不變。`debug()` 的 `bridge` / `bridgeRetried` / `lastToastChannel` / `displayMode` 能分清是哪一種。
- **Windows 上只有一條啟用路線**：不論 build 多少，按鈕與正文點選都進 AUMID 掛的 COM 啟用器，再落到同一個動作目錄、同一套 token 與 `decidePending()`（見 [Windows 桌面端怎麼發出帶按鈕的通知](#windows-桌面端怎麼發出帶按鈕的通知)）。`debug()` 的 `winNative` 會說明這條通道目前可不可用。
- **預熱沒趕上時會慢一點，但不會再露窗**：宿主預熱了啟用器，點選是十幾毫秒；預熱進程被殺、還沒就緒（宿主剛起就點了通知）、或註冊被拒時，點選退回登錄檔裡那條 `LocalServer32` 命令，由系統拉起 conhost + PowerShell，這一次要等約 0.85–0.95 秒的冷啟動，但同樣不出現主控台視窗（`conhost --headless`，[#76](https://github.com/chromoany/dsh-notify-me/issues/76)）。宿主還在時，發過通知後預熱進程會駐留至多 10 分鐘（沒有新點選就結束）；宿主一結束或崩潰，預熱副本立刻結束，只有登錄檔兜底起的那份沒有宿主可跟，靠 10 分鐘自退。駐留這件事是「點選不彈窗」與 [#71](https://github.com/chromoany/dsh-notify-me/issues/71)「不要留常駐 PowerShell」之間的折中。抬窗在沒有 .NET Framework 編譯器的機器上退回 PowerShell 指令碼，比編譯出的 helper 慢 0.4–1 秒，功能不受影響。
- Windows 的系統通知標籤上限 64 字元，而 Chromium 交給平臺的是 `n#<origin>#<tag>` 整串——桌面頁面 `dsh-app://app` 一項就佔去 16 個。插件按目前 `location.origin` 算剩餘預算，超長時保留可讀字首、尾部換成短雜湊，所以 `debug()` 裡看到的標籤可能被截短；平臺仍然拒發時，原文記在 `debug().lastToastReject`，設定頁的測試按鈕也會如實報出來，不再「提示已傳送但什麼都沒彈」。
- 桌面端（Windows）點通知後視窗仍可能抬不起來：目標視窗屬於更高完整性級別（提權 / UAC）、在另一個虛擬桌面、或前台被別的行程反覆搶回去時，宿主腳本回 `FOCUSED=0`、路由回 `202`，對話照常切（詳見[桌面端怎麼抬窗的](#桌面端怎麼抬窗的)）。`SW_HIDE` 到系統匣的隱藏視窗 1.21.0 起先 `SW_SHOW` 再抬，不再屬於這一條（[#40](https://github.com/chromoany/dsh-notify-me/issues/40)）。
- 桌面端（macOS / Linux）點通知依賴 `dsh://open` 深鏈：系統未註冊 `x-scheme-handler/dsh`、或外殼沒有 `second-instance` / `open-url` 處理時抬不起來；Linux 上已實測正常，macOS 未實測。
- macOS 桌面端：頁面自帶的 `new Notification()` 進不了通知中心（`Notification.permission` 報 `granted` 卻什麼也不彈），所以插件改由宿主拉起助手發通知；npm 包自帶編好的通用小幫手，不用自己編譯，小幫手缺失時可用 `bash macos/build.sh` 重建（見 [macOS 桌面端怎麼發系統通知](#macos-桌面端怎麼發系統通知)）。小幫手缺失時退回原行為，即桌面端彈不出系統通知；設定頁會寫明「小幫手缺失」，測試按鈕也照實說，不會報「已傳送」。系統級的「當鏡像或共享螢幕時」開關會靜音全部通知（DisplayLink / Sidecar / KVM / 虛擬顯示器 / 錄屏 / 會議共享螢幕都會觸發），插件感知不到，見同一條目。核准按鈕在 macOS 桌面宿主上仍然不渲染；Windows 桌面端改由宿主發原生 Toast，按鈕可用（見 [Windows 桌面端怎麼發出帶按鈕的通知](#windows-桌面端怎麼發出帶按鈕的通知)）。
- Android Chrome 只允許安全上下文註冊 Service Worker（`https` 或 `http://localhost`）；用 `http://192.168.x.x` 開啟時通知發不出，只剩提示音與標題標記，`debug().bridge` / `debug().lastToastReject` 會寫明原因。關掉快速裁決不影響這條退路——普通通知與核准通知都會自己註冊那個 Service Worker。
- 「繁體中文」與「Русский」這兩檔都是插件自帶的（宿主語言包只有簡體中文與 English）：各自只管本插件的通知文字、標題標記與設定介面，宿主其餘介面仍按宿主自己的語言顯示。`auto` 下 `zh-TW` / `zh-HK` / `zh-MO` / `zh-Hant` 這類標籤都按繁體處理，`ru` 按俄語處理。

**提醒內容與時機**

- `≥ 0.1.6`（含 `0.2.0-rc.2`、`0.2.1-rc.2`）的宿主快照不再提供 `nodes`。完成提醒缺摘要時，頁面透過同源 `POST /__dsh-notify-me/reply-snippet` 請宿主從 `ctx.sessionQuery` 讀對話日誌，取最後一條 assistant 訊息開頭 80 字元（壓成一行），Windows 原生 Toast 與頁面通知都用這條摘要；macOS 桌面小幫手與中繼仍由宿主在傳送前補。路由與其他宿主路由共用本機閘門，只收 `POST`，請求體上限 16 KiB；宿主沒有 `sessionQuery`、讀日誌失敗或路由不可用時返回空文本，正文只剩對話名，提醒照常觸發。
- 標題標記由宿主與插件共同寫 `document.title`：宿主重算標題時標記可能被覆蓋，直到下一次提醒事件重新寫成。
- 「目前對話不彈通知」按「視窗是否在前台」判定：被別的應用蓋住、切到別的應用、最小化都算後台；回到前台或重新有鍵鼠輸入後恢復靜默。
- 按對話靜音的標記注在宿主的 `sidebar.session.row.leading` 槽位，而宿主在「這條對話有執行狀態」時用狀態點佔著這個位置，標記就不渲染——正在跑的後台任務看不到劃掉的鈴鐺，停下後自動回來；靜音本身不受影響。

**外部推送**

- 受瀏覽器跨域（CORS）限制：端點不放行時自動降級為「送出但不可確認」（no-cors），如實標為「已送出不可確認」；Discord、飛書、Server酱、WxPusher、Telegram 放行跨域（Telegram 回 `Access-Control-Allow-Origin: *`），可直接確認送達。釘釘不放行任何 CORS 頭、又只收 `application/json`，頁面發不出去，所以沒有做成目標型別（自建中轉 + 自定義目標才行）。臨時失敗（網路中斷、5xx、429）按退避重試，重試仍失敗進失敗記錄，其餘錯誤立即停、不重試；轉發在本地提醒決定要發之後才觸發，所以被靜音的提醒也不會外發。
- 同源中繼補的是兩件頁面做不到的事：「頁面夠不到要認證的閘道」，以及「回覆完成」缺正文。前者由頁面 POST 到同源路由、宿主補憑證並回傳閘道真實狀態碼；後者由宿主用 `sessionId` 讀該對話日誌，把最後一條回覆補成正文再推給你的閘道。第二件會把對話內容送出去：只有本機或監聽位址來的請求才讀，`relay.snippetLimit` 設 `0` 可關掉，從公網名字進來的請求過了閘門也只轉發頁面自己的載荷。仍然成立的邊界有幾條——中繼與宿主側兜底都要求宿主行程在執行（`dsh web` 或桌面端主行程），它們不是獨立守護行程，宿主退出就都停；宿主跑在代理環境裡時閘道域名要進 `no_proxy`，否則投遞會繞到代理出去；兜底只補外部推送，本地系統通知、提示音、標題標記與核准按鈕仍要頁面在；`pageLeaseMs: 0` 是除錯開關，頁面開著也會收到兩份；中繼路由路徑等同於口令，別讓它出現在公開記錄裡。

**設定頁圖示補丁**

- 左側導航行圖示靠 DOM 補丁：外殼按區段 id 硬編碼圖示且 `settings.section` 沒有圖示欄位，插件只能在面板渲染後把那一行的 `<svg>` 換成鈴鐺。命中依賴宿主目前的面板結構（`data-shortcut-modal="settings"` + 導航按鈕裡的標籤 `<span>`），DSH 改了這套結構就會靜默回落到預設齒輪，其餘功能不受影響。標誌與命名的取捨見 [brand/README.md](brand/README.md)。

## 開發自檢

```sh
node --check lib/client.js
node --check lib/index.js
npm test                         # smoke-test（狀態機）+ host-route-test（宿主半路由）+ page-bridge-test + host-fallback-test + relay-route-test + cordis-host-test + mac-notify-test + mac-notify-content-test + win-toast-test
npm pack --dry-run               # 預覽釋出包
```

各套件覆蓋範圍、手動檢查與失敗排查見 [testing.md](testing.md)。

## 致謝與貢獻須知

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
<summary>展開</summary>

| 貢獻者 | 貢獻 |
|:---:|:---|
| [@MengHsir](https://github.com/MengHsir) | [#1](https://github.com/chromoany/dsh-notify-me/issues/1)：「等待核准」不彈提醒的報障，由此定位到 `inject` 殘留讓條目停在 `pending`（1.1.4 修復） |
| [@edision](https://github.com/edision) | [#2](https://github.com/chromoany/dsh-notify-me/issues/2)：「等待核准 / 提問 / 方案確認」不觸發的報障，指出資料來源已遷到 `uiSession`（1.1.6 修復） |
| [@azy2](https://github.com/azy2) | [#3](https://github.com/chromoany/dsh-notify-me/issues/3)：上一條修復在真機上仍失效的定位——cordis 4 下必須走 `ctx.get()`（1.1.6 修復） |
| [@immofon](https://github.com/immofon) | [#4](https://github.com/chromoany/dsh-notify-me/issues/4)：macOS 支援的訴求，確認插件只用標準 Web API、能不能跑取決於宿主 |
| [@bakasbk](https://github.com/bakasbk) | [#5](https://github.com/chromoany/dsh-notify-me/issues/5)：`0.2.0-rc.1` 上安裝被拒的報障，peer 範圍隨後放寬（1.2.0） |
| [@XinAnzzZ](https://github.com/XinAnzzZ) | [#6](https://github.com/chromoany/dsh-notify-me/issues/6)：「需要你操作」全程啞火的報障，指出要遷到 `uiSession.sessionStatus`（1.2.0 修復） |
| [@AgMahone](https://github.com/AgMahone) | [#7](https://github.com/chromoany/dsh-notify-me/pull/7)：宿主代際相容（0.1.6+ / 0.2.0）的獨立複測 |
| [@d0ublecl1ck](https://github.com/d0ublecl1ck) | [#8](https://github.com/chromoany/dsh-notify-me/pull/8)：子代理對話靜音（`ignoreSubagent`） |
| [@EliteOtaku](https://github.com/EliteOtaku) | [#9](https://github.com/chromoany/dsh-notify-me/issues/9)：桌面端抬窗鏈路的逐層排查與真實殼複測 |
| [@Wh1stle05](https://github.com/Wh1stle05) | [#10](https://github.com/chromoany/dsh-notify-me/pull/10)：「音效來源」（合成音 / 自定義音訊 / 系統通知音） |
| [@yanzhaohui1999](https://github.com/yanzhaohui1999) | [#13](https://github.com/chromoany/dsh-notify-me/issues/13) / [#14](https://github.com/chromoany/dsh-notify-me/pull/14)：多對話下空閒頁面佔 CPU 的效能報告與修復 |
| [@RiZhiZhaoYi](https://github.com/RiZhiZhaoYi) | [#12](https://github.com/chromoany/dsh-notify-me/issues/12)：外部通知轉發（Discord / Bark / Gotify / Webhook） |
| [@yuexian7](https://github.com/yuexian7) | [#17](https://github.com/chromoany/dsh-notify-me/issues/17)：手機端收訊息的訴求，促成飛書 / Server酱 / WxPusher 三種目標 |
| [@shrekcg](https://github.com/shrekcg) | [#16](https://github.com/chromoany/dsh-notify-me/pull/16)：離開判定 `idleMinutes`、「回覆完成」`donePolicy`、自動消失 `autoDismiss` |
| [@Donald-Yip](https://github.com/Donald-Yip) | #18（原 issue 已刪除）：Windows 通知 tag 超 64 字元、核准測試通知被平臺拒收的報告 |
| [@thissensen](https://github.com/thissensen) | [#19](https://github.com/chromoany/dsh-notify-me/issues/19)：被別的插件包裝出來的子代理對話被當成獨立對話、照常提醒的報障，劃清了「判定只能依賴宿主給的 `origin`」這條邊界 |
| [@dunxuan](https://github.com/dunxuan) | [#20](https://github.com/chromoany/dsh-notify-me/issues/20)：目前對話的通知正文用佔位符、未取對話標題的報告 |
| [@unnamed42](https://github.com/unnamed42) | [#21](https://github.com/chromoany/dsh-notify-me/issues/21) / [#22](https://github.com/chromoany/dsh-notify-me/pull/22)：Linux 上深鏈抬窗失效的報障與補丁（1.14.4 恢復） |
| [@LIEGU0317](https://github.com/LIEGU0317) | [#24](https://github.com/chromoany/dsh-notify-me/issues/24) / [#25](https://github.com/chromoany/dsh-notify-me/pull/25) / [#29](https://github.com/chromoany/dsh-notify-me/issues/29) / [#30](https://github.com/chromoany/dsh-notify-me/pull/30)：宿主兜底推送與同源中繼兩個模組（1.15.0），以及兜底漏讀轉發開關的修復（1.19.0） |
| [@ekexium](https://github.com/ekexium) | [#23](https://github.com/chromoany/dsh-notify-me/issues/23)：按對話靜音的訴求（1.16.0 支援） |
| [@AomiRaku](https://github.com/AomiRaku) | [#26](https://github.com/chromoany/dsh-notify-me/issues/26)：靜音鈴鐺遮擋標題的反饋，改為可隱藏並補右鍵入口（1.18.0 支援） |
| [@Matthew-Laplace](https://github.com/Matthew-Laplace) | [#27](https://github.com/chromoany/dsh-notify-me/issues/27) / [#28](https://github.com/chromoany/dsh-notify-me/pull/28)：`keepOnReturn` 的提案與最小實現、「前台也提醒」一鍵預設（1.19.0 支援） |
| [@xty13114150041](https://github.com/xty13114150041) | [#31](https://github.com/chromoany/dsh-notify-me/issues/31) / [#32](https://github.com/chromoany/dsh-notify-me/pull/32)：macOS 頁面通知不響的排查與宿主助手方案（1.19.0 支援） |
| [@Inh-ui](https://github.com/Inh-ui) | [#33](https://github.com/chromoany/dsh-notify-me/issues/33)：核准通知缺按鈕的反饋，以及 Electron 丟棄 `actions` 的原始碼級定位（1.19.0 支援） |
| [@sakurakugu](https://github.com/sakurakugu) | [#34](https://github.com/chromoany/dsh-notify-me/pull/34)：同源中繼的自定義 JSON 請求體模板（1.20.0 支援）；[#52](https://github.com/chromoany/dsh-notify-me/pull/52)：完成提醒缺正文時由宿主從對話日誌補齊（1.24.0 支援） |
| [@AlbertDope](https://github.com/AlbertDope) | [#36](https://github.com/chromoany/dsh-notify-me/issues/36)：中文使用者名下核准按鈕必彈 `800A004C` 的根因定位與修復驗證（1.20.1） |
| [@yangmin19990201-crypto](https://github.com/yangmin19990201-crypto) | [#37](https://github.com/chromoany/dsh-notify-me/issues/37)：同一 `800A004C` 的獨立復現與根因核對（1.20.1） |
| [@TianqiCai](https://github.com/TianqiCai) | [#38](https://github.com/chromoany/dsh-notify-me/pull/38)：macOS 前台點通知不切對話的修復（1.21.0 收編） |
| [@MVennn](https://github.com/MVennn) | [#40](https://github.com/chromoany/dsh-notify-me/issues/40)：原生核准 Toast 點正文不喚醒最小化/系統匣視窗的報障與定位（1.21.0 修復） |
| [@fgql](https://github.com/fgql) | [#41](https://github.com/chromoany/dsh-notify-me/issues/41) / [#42](https://github.com/chromoany/dsh-notify-me/issues/42)：核准 Toast 按鈕不派發協議啟用、桌面端視窗越抬越沉（1.21.2–1.21.4 修復）；[#71](https://github.com/chromoany/dsh-notify-me/issues/71)：Windows 10 上從托盤結束後殘留一個隱藏的 `powershell.exe` 啟用器，指出 `PostQuitMessage` 投給了計時器所在的執行緒集區執行緒（1.28.4 修復） |
| [@you9you](https://github.com/you9you) | [#43](https://github.com/chromoany/dsh-notify-me/pull/43)：關掉「提醒音」後頁面仍佔音訊輸出裝置的報障、管道級復現與首版補丁（1.21.5 收編） |
| [@Mz135mz](https://github.com/Mz135mz) | [#44](https://github.com/chromoany/dsh-notify-me/issues/44)：客戶端半身從未 apply 的報障與雙向復現（1.21.6 修復） |
| [@01101sam](https://github.com/01101sam) | [#45](https://github.com/chromoany/dsh-notify-me/pull/45) / [#46](https://github.com/chromoany/dsh-notify-me/pull/46)：連續 Goal 中間輪次誤報「回覆完成」的診斷與首版補丁、Telegram 外部推送（1.22.0 收編） |
| [@CheungPuiKwan](https://github.com/CheungPuiKwan) | [#49](https://github.com/chromoany/dsh-notify-me/issues/49) / [#50](https://github.com/chromoany/dsh-notify-me/pull/50)：macOS 通知只剩對話名、正文取不到回覆內容的定位，與把對話名抬進 subtitle、宿主補回覆摘要的補丁（1.23.0 收編） |
| [@wx233Github](https://github.com/wx233Github) | [#51](https://github.com/chromoany/dsh-notify-me/issues/51)：Android Chrome 裡 `new Notification()` 拋 Illegal constructor 的報障、重現與改走 Service Worker 的補丁（1.23.0 修復） |
| [@HowardXue7790](https://github.com/HowardXue7790) | [#53](https://github.com/chromoany/dsh-notify-me/issues/53) / [#54](https://github.com/chromoany/dsh-notify-me/issues/54)：核准 Toast 在 Windows 上幾秒就被收走（「從不關閉」同時失效）、點按鈕彈 Microsoft Store 的報障，以及直接指到計時器與 VBS 那一行的定位（1.25.0 修復） |
| [@dsadw](https://github.com/dsadw) | [#55](https://github.com/chromoany/dsh-notify-me/issues/55) / [#56](https://github.com/chromoany/dsh-notify-me/pull/56)：工作列 / Dock 未讀角標的訴求與首版實作（1.25.0 收編，改成按對話計數） |
| [@blue-bottle](https://github.com/blue-bottle) | [#57](https://github.com/chromoany/dsh-notify-me/issues/57)：桌面端重啟後靜音清單整表失效的報障，附 LevelDB 證據證明儲存寫入正常、壞的是啟動時讀出的那份，由此定位到 1.17.0 裡 `MUTED_MAX` 的宣告晚於 `readConfig()`（1.18.0 修復） |
| [@ceh-ylhy](https://github.com/ceh-ylhy) | [#58](https://github.com/chromoany/dsh-notify-me/issues/58)：Windows 10 上原生核准按鈕點不動的第一手實測與改法建議（1.26.0 修復，一併更正 interface IID 與 `LPWStr` 封送兩處）；[#67](https://github.com/chromoany/dsh-notify-me/issues/67)：「回覆完成」第二聲偶發被截斷的量測與按音訊時鐘收尾的補丁（1.28.0 修復） |
| [@aleXela17](https://github.com/aleXela17) | [#59](https://github.com/chromoany/dsh-notify-me/issues/59) / [#60](https://github.com/chromoany/dsh-notify-me/pull/60) / [#61](https://github.com/chromoany/dsh-notify-me/issues/61) / [#63](https://github.com/chromoany/dsh-notify-me/pull/63)：俄文介面、通知文案與五檔語言的整套接線（1.27.0 收編），以及未知介面語言改為回落英文的提案（1.27.1 修復），以及俄語 README 的可讀性重寫與「回覆完成」策略標籤改名（#63），以及 1.28.x 俄文措辭同步（#69） |
| [@YellowRandy](https://github.com/YellowRandy) | [#62](https://github.com/chromoany/dsh-notify-me/issues/62)：1.26.0 上「測試角標」卡在 3、角標與插件總開關點後介面不重新整理的報障，以及把根因指到 `setCfg(setConfigLocal(...))` 的靜態定位（1.27.2 修正，順帶補上缺 `clearAppBadge` 時的清角標退路） |
| [@Yan-Jack-jie](https://github.com/Yan-Jack-jie) | [#64](https://github.com/chromoany/dsh-notify-me/pull/64)：打包的 Windows 桌面殼裡不帶按鈕的提醒（「需要你」「回覆完成」）根本不彈的報障、把根因指到殼從未註冊自己的 AppUserModelID，並給出補丁（1.28.0 收編，另補點擊抬窗、宿主拒絕時回退頁面通道與「從不關閉」的常駐） |
| [@SummerRay160](https://github.com/SummerRay160) | [#66](https://github.com/chromoany/dsh-notify-me/issues/66)：Windows 通知圖示是 DSH 的黑鯨魚、在深色通知上看不清的報障，指出圖示取的是頁面 favicon、包內根本沒有圖片；以及通知權限被拒時 `debug().lastToastReject` 與 `api.test()` 仍說「已傳送」（1.28.0 修復） |
| [@No0-machine](https://github.com/No0-machine) | [#72](https://github.com/chromoany/dsh-notify-me/issues/72)：手機端（DSH Go / Remote）裁決核准後電腦端原生 Toast 不收起、滯留到自動消失逾時的報障與重現步驟，指出只有頁面上的點擊才會撤回它（1.28.4 修復） |
| [@abworks-dev](https://github.com/abworks-dev) | [#73](https://github.com/chromoany/dsh-notify-me/issues/73)：預設安裝下頁面每 60 秒一次的 `host-bridge` 探測在 DevTools 裡刷出一條 404 的報障，提議關閉時回無正文 204（1.28.5 修復） |
| [@baolang00](https://github.com/baolang00) | [#74](https://github.com/chromoany/dsh-notify-me/issues/74)：Windows 11 23H2（22631）上核准 Toast 按鈕點選無效的報障，附事件日誌、動作目錄與改動前後的對照實測，定位到 build 分流本身（1.28.6 修復） |
| [@lhy1111](https://github.com/lhy1111) | [#75](https://github.com/chromoany/dsh-notify-me/issues/75)：macOS「鏡像或共享螢幕」下通知被系統整體靜音的診斷——`usernoted` 有投遞記錄、`donotdisturbd` 判 `suppressed` 且原因 `display shared`，附 356 則與 91 則的前後對照；以及小幫手編譯晚於宿主啟動時永遠認不出、`lsregister` 從未執行的定位（1.28.7 修復） |
| [@msTemp001](https://github.com/msTemp001) | [#76](https://github.com/chromoany/dsh-notify-me/issues/76)：Win11 預設終端為 Windows Terminal 時，每次帶按鈕的通知都留下一個可見 PowerShell 視窗的報障，兩台機器上的對照實測（WT 下 `MainWindowHandle` 非 0、conhost 下為 0），把根因指到 `-WindowStyle Hidden` 搆不到 Terminal 委派；並實測 `conhost --headless` 會吞掉 stdout/stderr，只能用在不出 stdio 的程式上（1.28.8） |
| [@dawn2766](https://github.com/dawn2766) | [#77](https://github.com/chromoany/dsh-notify-me/issues/77)：點通知彈命令列視窗、跳轉過慢的報障與「一週前還沒有」的回歸時間點，指向 1.28.6 引入的 COM 啟用器路徑（1.28.8）；[#79](https://github.com/chromoany/dsh-notify-me/issues/79)：開著「目前對話不彈通知」時，側欄切到插件頁後提醒全斷的復現，以及宿主 `mainView` 持有關係的定位（1.28.9 修復） |
| [@wpz1212ccl](https://github.com/wpz1212ccl) | [#78](https://github.com/chromoany/dsh-notify-me/pull/78)：按真實點擊路徑測出啟用器冷啟動 1247–1469 ms、預熱命中 19 ms 的對照，提出「發 Toast 前用 `windowsHide` 預熱同一 CLSID 伺服器」並給出補丁；本倉庫據此自研（`conhost --headless` 加原生抬窗 helper），未合併（1.28.8） |
| [@glvaper](https://github.com/glvaper) | [#80](https://github.com/chromoany/dsh-notify-me/issues/80)：Edge 裝成應用（PWA）後核准通知沒有「同意 / 拒絕」的報障，附 Windows / Edge / DSH 版本與「分頁正常、安裝後消失」的對照，並主動提出幫忙驗證分支（1.28.9 修復）；[#82](https://github.com/chromoany/dsh-notify-me/issues/82)：同樣的缺失也出現在 Computer Use 的應用同意上，且 #80 之後同一視窗裡仍整場沒有按鈕——據此定位到註冊失敗後不再重試（1.28.10 修復） |
| [@Enough1122](https://github.com/Enough1122) | [#84](https://github.com/chromoany/dsh-notify-me/issues/84)：`0.3.0-alpha.1` 上 1.28.10 裝不進去的報障，附宿主閘門原文與「兩個檔案完全相同」的靜態比對（1.28.11 修復） |
| [@abworks-dev](https://github.com/abworks-dev) | [#85](https://github.com/chromoany/dsh-notify-me/pull/85)：0.3.0 的注入式讀法，以及真實 cordis 每次 `ctx.get()` 都回傳新的 traceable proxy、按物件判等會反覆重綁訂閱並重複播報的定位（1.28.11 採納其定位，讀法改為 `ctx.get` 全名） |
| [@AlbertDope](https://github.com/AlbertDope) | [#86](https://github.com/chromoany/dsh-notify-me/issues/86)：`0.3.0-rc.1` 上外掛不載入、通知按鈕與設定入口一起消失的獨立報障（與 #84 同因，1.28.11 修復） |
| [@YiWanZhouer](https://github.com/YiWanZhouer) | [#87](https://github.com/chromoany/dsh-notify-me/pull/87)：與維護者同向的 `ctx.get("uiSession.sessionStatus")` 修復、`0.3.0-rc.1` 隔離實測，以及真實 cordis 下巢狀服務的端到端用例（1.28.11 收編該用例，致謝） |
| [@IronManCantFix](https://github.com/IronManCantFix) | [#88](https://github.com/chromoany/dsh-notify-me/issues/88)：macOS 是否必須自行編譯 App 的疑問，促成預編譯通用助手隨 npm 套件分發（1.28.12） |
| [@xdedss](https://github.com/xdedss) | [#89](https://github.com/chromoany/dsh-notify-me/issues/89)：「回覆完成」提醒新增「從不提醒」選項的提案（1.28.13） |
| [@ttxs69](https://github.com/ttxs69) | [#92](https://github.com/chromoany/dsh-notify-me/pull/92)：自架 Bark 服務沒有 CORS / OPTIONS 路由、不讀原始 JSON 請求體導致降級提醒送不出的定位，以及把不透明回退改成表單的補丁 |
| [@JackyIsJacky](https://github.com/JackyIsJacky) | [#93](https://github.com/chromoany/dsh-notify-me/issues/93)：多工作區下想知道具體是誰在等你的訴求，促成側欄「待處理」清單頁 |
| [@magirisyang](https://github.com/magirisyang) | [#94](https://github.com/chromoany/dsh-notify-me/issues/94) / [#95](https://github.com/chromoany/dsh-notify-me/pull/95)：Windows 桌面端目前對話在失焦 / 最小化後不計入工作列角標的報障，以及依焦點、可見性與閒置狀態重新計算角標的補丁 |
| [@DevilSpiderX](https://github.com/DevilSpiderX) | [#97](https://github.com/chromoany/dsh-notify-me/issues/97)：回報設定頁的訊息範本只能單行輸入，建議改為獨佔一列的多行編輯框並保留推播換行 |
| [@joyatcloudfall](https://github.com/joyatcloudfall) | [#96](https://github.com/chromoany/dsh-notify-me/issues/96)：回報 macOS 27.2.1 原生助手授權錯誤，附直接呼叫及系統日誌 |
| [@ygttygtt](https://github.com/ygttygtt) | [#96](https://github.com/chromoany/dsh-notify-me/issues/96#issuecomment-8175671892)：重現 20 秒授權等待打斷系統彈窗的問題、重新簽名後恢復的驗證，並提出延長等待與 `not-authorized` 引導的建議（1.28.21 修復） |
| [@sryimnoob123](https://github.com/sryimnoob123) | [#99](https://github.com/chromoany/dsh-notify-me/issues/99)：回報 DSH 0.4.0-alpha.1 的 peer 版本閘門問題 |
| [@immofon](https://github.com/immofon) | [#100](https://github.com/chromoany/dsh-notify-me/issues/100)：提出支援 DSH `0.4.0-alpha.1` 的需求（1.28.17） |
| [@aiyinduiwoxiao](https://github.com/aiyinduiwoxiao) | [#101](https://github.com/chromoany/dsh-notify-me/issues/101)：回報子代理執行期間主對話提前提醒，提供事件時間軸和修正建議（1.28.19） |
| [@stvsl](https://github.com/stvsl) | [#102](https://github.com/chromoany/dsh-notify-me/issues/102)：提出為外掛宣告 DSH 外掛圖示，解決外掛管理器中顯示預設佔位圖的問題（1.28.20） |
| [@a452149367-ops](https://github.com/a452149367-ops) | [#103](https://github.com/chromoany/dsh-notify-me/issues/103) / [#104](https://github.com/chromoany/dsh-notify-me/pull/104)：回報並修正已封存對話仍出現在「待處理」、角標與提醒中，點擊還會落到空白對話的問題（1.28.20） |
| [@C-Joe1](https://github.com/C-Joe1) | [#105](https://github.com/chromoany/dsh-notify-me/pull/105)：提出並實作 Windows Toast 啟用資訊已註冊且一致時唯讀校驗、按需補寫，避免每次啟動後的首次通知都重寫登錄檔（1.28.22） |
| [@yidasanqian](https://github.com/yidasanqian) | [#106](https://github.com/chromoany/dsh-notify-me/issues/106)：回報並找出側邊對話讀完後 Dock 角標和「待處理」數量不減的原因（1.28.23） |
| [@Lizi-git-hub](https://github.com/Lizi-git-hub) | [#107](https://github.com/chromoany/dsh-notify-me/issues/107)：建議新增工作區靜音選項（1.29.0） |
| [@YiHui-Liu](https://github.com/YiHui-Liu) | [#108](https://github.com/chromoany/dsh-notify-me/issues/108)：回報並找出 Mnemon 靜默審閱造成角標和「待處理」誤計數的原因（1.29.0） |
| [@xu-weili](https://github.com/xu-weili) | [#109](https://github.com/chromoany/dsh-notify-me/issues/109) / [#110](https://github.com/chromoany/dsh-notify-me/pull/110)：回報 Windows 10 通知只有提示音、未顯示橫幅的問題，提交修正並驗證了審批按鈕回傳（1.29.1） |

</details>

署名口徑：本倉庫收編外部 PR 時以維護者提交落地——不沿用原 commit、不掛 Co-authored-by，GitHub 的 contributors 圖只顯示維護者，貢獻者以上面的致謝署名。

## Star History

<details>
<summary>展開 Star History 圖表</summary>

<a href="https://www.star-history.com/?repos=chromoany%2Fdsh-notify-me&type=timeline&legend=bottom-right">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&theme=dark&legend=bottom-right" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&legend=bottom-right" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&legend=bottom-right" />
 </picture>
</a>

</details>

## License

MIT — 見 [LICENSE](../LICENSE)。
