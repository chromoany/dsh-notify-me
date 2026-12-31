<div align="center">

<img src="https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/brand/header.jpg" width="100%" alt="Banner: a lit bell mark over a dark desk scene, titled dsh-notify-me, subtitled Step away. Stay informed.">

<h1 align="center">dsh-notify-me</h1>

**Step away from DSH and know when to come back.**

[简体中文](../README.md) | [繁體中文](README.zh-TW.md) | English | [Русский](README.ru.md)

[![npm version](https://img.shields.io/npm/v/dsh-notify-me?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/dsh-notify-me)
[![npm downloads](https://img.shields.io/npm/dm/dsh-notify-me?style=flat-square&label=downloads%2Fmonth&color=1F883D)](https://www.npmjs.com/package/dsh-notify-me)
[![npm downloads total](https://img.shields.io/npm/dt/dsh-notify-me?style=flat-square&label=downloads%20total&color=1F883D)](https://www.npmjs.com/package/dsh-notify-me)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](../LICENSE)
[![test](https://github.com/chromoany/dsh-notify-me/actions/workflows/test.yml/badge.svg)](https://github.com/chromoany/dsh-notify-me/actions/workflows/test.yml)
[![DSH Web and Desktop](https://img.shields.io/badge/DSH-Web%20%7C%20Desktop-blue?style=flat-square)](#installation)
[![Package size](https://img.shields.io/npm/unpacked-size/dsh-notify-me?style=flat-square&label=package%20size)](https://www.npmjs.com/package/dsh-notify-me)
[![DSH Compatibility](https://img.shields.io/badge/DSH-tested%200.4.0--alpha.1%20Web%20%2F%20Desktop-6366f1.svg?style=flat-square)](#compatibility)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

</div>

[Preview](#ui-preview) · [Install](#installation) · [First-use check](#first-use-check) · [What it alerts about](#what-it-alerts-about) · [Settings](#configure-it-from-dsh-settings) · [Alert channels](#alert-channels) · [Compatibility](#compatibility) · [Known limitations](#known-limitations) · [Changelog](../CHANGELOG.md)

A notification plugin for DSH Web / Desktop, so you can afford to keep full access off without watching the page all day.

- **When input is needed:** approval, plan review, and questions get a notification, a sound, and a title marker.
- **When a background reply finishes:** come back for the result; clicking the notification returns to that conversation. Pick "background only", "quiet for the open one", "always", or "never".
- **When you walk off but the window stays in front:** over 3 minutes without input counts as away, and the alert still fires as usual; the toast that arrived does not clear itself before you come back, and is withdrawn the moment you are back at the page (taskbar, Alt-Tab or the toast itself) — turn on "keep alerts when you come back" to let it wait there instead.
- **When you leave your computer:** optionally forward alerts to Discord, Bark, Gotify, Feishu group bots, ServerChan, WxPusher, Telegram, or your own webhook.
- **Without watching the sidebar:** a taskbar or Dock badge shows how many conversations are waiting for you (on by default); opening one, answering the wait or muting it drops the number, and platforms without the badge API draw nothing.
- **See who is waiting:** the sidebar's Pending page lists conversations with a pending request or a finished, unread reply, names the reason (approval, plan review, question, or reply finished) and its workspace, and jumps to a conversation when you click a row or Open next. Muted and archived conversations stay out.
- **When you close the page entirely:** optional host-side fallback — with no page open the host process keeps pushing "needs you" / "reply finished" to your gateway; or turn on just the same-origin relay so the page can reach an authenticated gateway. Both are off by default and configured in the profile's patch layer (see [After the page closes: host-side fallback and the same-origin relay](#after-the-page-closes-host-side-fallback-and-the-same-origin-relay)).

## UI Preview

![Plain DSH notification shown through Edge on Windows, without approval buttons](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/notify-toast.png)

*Plain notification example · Windows / Edge · no approval buttons.* [View full size](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/notify-toast.png)

<details>
<summary>See the settings interface</summary>

![The Notify me settings page: header, how you get told, when to alert, muted sessions, try it, and the collapsed Advanced block](https://raw.githubusercontent.com/chromoany/dsh-notify-me/main/docs/screenshots/settings-en.png)

Just the plugin's own panel (the real component, on the same dark theme as the host), without the DSH navigation sidebar; row explanations only appear once the pointer rests on the title text, which is why only the titles show here. (Captured on 1.28.10.)

</details>

> **macOS Desktop (DSH Desktop)** raises its system notifications through a small host-spawned helper, `DSH Notify.app`, which ships prebuilt in the npm package as a universal binary (Apple Silicon and Intel). No local build is needed. Allow notifications in System Settings if DSH Notify appears; if authorization is refused and the entry is absent, see the known limitation below (see [How macOS Desktop raises system notifications](#how-macos-desktop-raises-system-notifications)).

> The page or desktop app has to stay running (background / minimized is fine); system notifications need notification permission. Approval buttons work on Web and Windows Desktop (Windows 11 / 10); macOS Desktop and pages without a Service Worker get a plain notification — click it and decide in the conversation (see [Alert channels](#alert-channels)). With host-side fallback enabled you still get external push once the page is closed — local toasts and the approval buttons still need the page.

## Installation

We recommend DSH `0.2.0-rc.1` or later. DSH `0.4.0-alpha.1` requires plugin `1.28.17` or later. See `peerDependencies` in `package.json` for the full range and [Compatibility](#compatibility) for tested versions. The plugin requires Node 18 or later. The DSH 0.3.0 and 0.4.0-alpha.1 CLIs require `^24.22.3 || >=26.13.1`.

### DSH Web

With the DSH CLI already installed, run in a terminal:

```sh
# Install and auto-mount into the web profile
dsh plugin --profile web add dsh-notify-me
```

Restart `dsh web`, then hard-refresh the page (Ctrl+Shift+R on Windows / Linux, Cmd+Shift+R on macOS). If you use another Web profile, replace `web` with its actual name.

### DSH Desktop

1. Open **Plugins → Add plugin** in the desktop application.
2. Enter the npm package name `dsh-notify-me`, follow the installation prompts, and confirm that the plugin is enabled.
3. Quit DSH Desktop completely and relaunch it so the plugin loads.

The Electron application manages the `desktop` profile. Do not change the Web command above to `--profile desktop`: the CLI rejects that operation. Installing into the Web profile does not automatically install the plugin into Desktop.

## First-use check

1. Click once in the DSH page and allow notifications when prompted. If you declined before, allow them in the browser's site settings. The operating system also has to allow notifications from the browser / DSH Desktop.
2. Open **Settings → Notify me**. Confirm that the section and the plugin version at its foot appear, and leave "Enable reminders" and "Sound" on.
3. Click **Test "reply finished"** on the settings page. A test notification should appear and play a sound according to your current sound settings. This local test is not forwarded to any external endpoint, and the "also alert while the window is in front" switch does not apply to it.

Web users can also test the approval buttons, which then appear on the notification. Windows Desktop posts a native toast through the host and carries the same buttons, laid out like the dsh approval card (Reject on the left, Approve on the right), and on Windows builds 19041 and later tints them red / green — button and body clicks are caught by the COM activator the toast carries (see [below](#how-windows-desktop-raises-buttoned-notifications)); macOS Desktop sends a plain notification (the differences are in [Alert channels](#alert-channels)).

<details>
<summary>Optional console check</summary>

In environments with DevTools, you can also run:

```js
window.__dshNotifyMe.test("done")        // "reply finished" sample
window.__dshNotifyMe.test("attention")   // "needs you" sample
window.__dshNotifyMe.test("approval")    // Approve / Reject when the bridge is available (Web) or through the Windows desktop host's native toast; a plain notification otherwise (macOS Desktop, or no Service Worker)
window.__dshNotifyMe.debug()             // channel: bridge ("active" = buttons work), lastToastChannel (sw-actions / constructor / worker / refused / native), lastToastReject (the platform's refusal), displayMode ("standalone" = installed-app window), bridgeRetried
                                         // platform: raiseChannel / raiseLast, winNative / winNativeLast, macNative / macNativeLast, hostBridge, configStored
                                         // what's on screen: onScreenSession (null while a sidebar page covers it), mainPanel (which page covers it)
                                         // toasts: toastsLive / toastsWithdrawn / lastToastWithdrawAt
```

</details>

If no test notification appears, check in this order: whether the notification permission was declined (click once on the page and choose **Allow**; or address-bar lock → Site settings → Notifications → Allow → reload), whether DSH was restarted after installing, and whether the browser's notifications are switched off in the OS settings.

If Settings has **no "Notify me" section at all** and `window.__dshNotifyMe` is `undefined` in the console, the client half was never loaded — that happens on some hosts with 1.21.4 and older, and the page reports nothing ([#44](https://github.com/chromoany/dsh-notify-me/issues/44)). Upgrade to 1.21.6 or newer and restart DSH.

## Why you need it

- **Without full access (`workspace-write` + ask):** keep approval before actions, but a missed request leaves the agent waiting.
- **With full access:** fewer approval interruptions, at the cost of losing the ability to intercept beforehand.

dsh-notify-me decouples **supervision** from **sitting in front of the screen**: it pulls you back with a system notification only when a decision is genuinely needed (approval / plan review / question) or a reply finishes — **so you can afford to keep full access off** instead of trading away interception for speed. It does not lower the risk of full access itself (it is not a sandbox); it reduces the time spent waiting on missed approvals in ask-mode.

## What it alerts about

| Event | Default behavior |
| --- | --- |
| 🔔 Needs you | Alerts even in the foreground; the conversation on screen keeps only a title marker |
| ✅ Reply finished | Alerts while the page is hidden / backgrounded (or "quiet for the open one" / "always" / "never") |

**Needs you** covers approval requests, plan review, and questions (`ask_user_question`). Buttoned quick decisions are not available on every channel; where they are not, clicking the notification takes you back to the conversation to decide. What each channel can do is in [Alert channels](#alert-channels).

Where a channel cannot carry buttons (a page whose Service Worker never registered, and so on), 1.28.9 appends "(open the notification to decide in the conversation)" to the approval body; clicking it still returns you to that conversation, and channels with real buttons leave the body alone. An installed-app window (PWA) is the exception: from 1.28.10 the sentence is added there even when the buttons do render — a registration that failed once on a cold start left it button-less for the rest of the session (the same version retries once on the first approval that needs them), and whether the platform actually drew the buttons cannot be confirmed from the page.

Opening a sidebar page such as the plugin manager stops counting as having the conversation in front of you: alerts keep coming, and "current conversation only" no longer suppresses them. The host does not light the list's unread dot in that state; that mark comes from the host's own `isMain` judgement, which the plugin cannot write ([#79](https://github.com/chromoany/dsh-notify-me/issues/79)).

**Reply finished** also covers background sessions. A finished but unread session keeps the `✅ Reply finished ·` title marker until opened. Title markers are independent of the alert policy.

The first line of the alert body is the session title: the conversation you have open is treated like any other, instead of falling back to "Current conversation"; the placeholder only appears for a brand-new session whose title the host has not published yet.

> **Parent conversations** skip the “reply finished” alert while any of their direct subagents are running. Once all of them stop, your usual settings apply the next time the parent finishes a turn. The skipped alert is never replayed.
>
> **Subagent sessions** are muted in the background by default. The one you have open still alerts. Turning off “Ignore subagent sessions” restores alerts for the subagents themselves without changing when the parent alerts.

## Configure it from DSH Settings

Open **Settings → Notify me**. The page lays out three blocks — how you get told, when to alert, and try it — and the knobs you rarely change fold into **Advanced** at the bottom, one click to open. Rows show only a title; the explanation pops up in a small box when the pointer rests on the title text (only the title itself triggers it, not the empty rest of the row; for touch or keyboard a hidden copy is kept for screen readers). Rows marked with ▸ open a sub-item on click.

### How you get told

- **Enable reminders** — master switch: off means no toasts, no sound, and the tab title is left alone;
- **Sound / Volume** — the switch toggles directly; the volume slider is folded into that row and revealed by clicking the title (▸ becomes ▾). What it actually plays is decided by Advanced → Alert sound source;
- **Decide approvals from the toast** (on by default) — approvals carry Approve / Reject, one click settles the request without switching back. Who draws the buttons depends on the channel: Web gets a system notification with buttons, Windows Desktop a native toast posted by the host (since 1.28.3 in the same order as the in-page card, Reject on the left); macOS Desktop `dsh-app://` cannot register a Service Worker, so there you click the notification and decide in the conversation. The line under "Try it" states truthfully whether the current environment can provide buttons.

### When to alert

- **Also alert "needs you" while the window is in front** (on by default): off means you only hear it once the window goes to the background;
- **Alert in the foreground too (one switch)** (off by default): turns on "also alert 'needs you' in the foreground", turns off "stay quiet for the conversation on screen", and sets "reply finished" to "always" in one click — it is not its own stored key, just a derived view of those three, and the row follows if you change one of them individually; turn it off to restore the default background-only behaviour;
- **Stay quiet for the conversation on screen** (on by default): a wait in the conversation you are looking at keeps only the tab marker, and is delivered once you leave;
- **When "reply finished" alerts** (default "background only"): background only / quiet for the open one / always / never — pick one;
- **Dismiss the toast automatically** (default "keep while away"): keep while away / always close / never close — pick one; the choice only covers the closing on the timer, and leftover toasts are withdrawn once you are back at the page;
- **Keep alerts when you come back** (off by default): when on, alerts that arrived while you were away are not withdrawn after you return to the DSH page — they stay until you dismiss them or click Close. Meant for an OS notification style that keeps alerts on screen, when the reminder itself should wait there;
- **Ignore subagent sessions** (on by default): skips background subagent sessions, while the one you have open still alerts;
- **Count waiting conversations on the icon** (on by default): the taskbar / dock badge shows how many conversations are waiting for you — a pending answer or a finished-but-unread reply, counted once per conversation. Opening it, answering the wait or muting the row lowers the number by itself; the conversation on screen never counts, and neither do muted sessions or background subagents (the same rules the reminders use). Silent on platforms without `navigator.setAppBadge` — the Test badge button in settings greys out there;
- **Click a toast to open that conversation** (on by default): switches to that conversation and brings the window forward — on Windows through the host route, on macOS / Linux through the `dsh://open` deep link — and with several tabs only one is raised.

<details>
<summary>Edge cases behind the switches</summary>

- **What counts as background**: switching to another app, being covered by another window, or minimizing all count; a window left in front with 3 minutes of no keyboard or mouse input counts too, and `idleMinutes: 0` falls back to looking only at the window. A window in front that you are using — including with a plugin page or right-side panel open — does not count as background.
- **When "stay quiet for the conversation on screen" is replayed**: as usual once the window goes to the background or the idle timer fires; if you already handled it, it is dropped.
- **The four "reply finished" choices**: "background only" = alert when you are not watching the page; it only checks whether the window is in front and whether the page is hidden or idle, not whether the screen shows a conversation or a panel; "quiet for the open one" = the one on screen stays silent while other conversations still alert, useful with several open; "always" = alert even while you are reading the conversation, still skipping intermediate turns for Goals and subagents; "never" = never alert on a finished reply ("needs you" alerts are unaffected). An old profile's "also alert 'reply finished' while in front" switch migrates to this setting automatically.
- **A running Goal does not report "reply finished"**: every round of a continuing Goal looks like an ordinary finished turn to the host, but it is a step — the next round starts right away. Those rounds stay quiet now; the alert comes once, when the Goal actually stops (completed, paused, blocked). Where the Goal state cannot be read (older hosts), it still alerts as before.
- **"Keep while away"**: while you are at the page a plain toast closes itself after a few seconds; one that arrived while you were away stays in the notification centre until you come back. It is withdrawn the moment you are back (taskbar, Alt-Tab, the toast itself, or restoring a minimized window), and none of the three options affect that — so a toast you never opened in the notification centre is not left in your way. **With "keep alerts when you come back" on, the return no longer withdraws them either** — they wait until you dismiss them or click Close, and stay on screen under a persistent OS notification style. A Web toast with Approve / Reject carries no auto-dismiss timer — it stays until you click a button, answer the request in the page, or a newer request replaces it; a macOS desktop approval toast, which cannot render buttons, closes after 12 s, while a Windows 11 desktop native approval toast does not: it goes out with `scenario="reminder"`, the one shape Windows does not fold into Action Center after a few seconds, and stays until you answer, the same approval is decided on another client (DSH Go over Remote / Relay), or you return to the page, where `withdrawToasts()` closes it ([#53](https://github.com/chromoany/dsh-notify-me/issues/53)). Host-posted native notifications (the Windows native toast, macOS Notification Centre) are tracked by the same ledger: not withdrawn while you are away, withdrawn when you return unless that switch is on, and covered by the auto-dismiss choice as well.
- **Fallback for a toast click**: on Desktop a window that will not raise leaves only the conversation switch, with the reason in `debug().raiseLast`; turn this switch off and a click does nothing.

</details>

### Muting a workspace

In notification settings, expand **Muted workspaces** under **Muted sessions** and turn on the switch next to a workspace. All sessions in it, including the current session and any created or moved there later, stop sending notifications, sounds and external alerts. They also disappear from the title markers, badge and Pending list.

The setting follows the workspace ID across renames. Moving a session out or turning the switch off restores its previous settings. Individual mutes remain in effect. After the page closes, host fallback needs access to the workspace registry to apply workspace mutes.

Background sessions created by Mnemon for silent idle reviews (`mnemon-review-v1-<UUID v4>`) stay quiet even if only their unread records remain. Opening one restores the usual page rules for that session.

### Muting certain conversations

For the "this one runs automated work in the background — I do not need to hear about it tonight" case: silence one row and nothing else.

- **Mute**: hover a session in the sidebar, a bell appears on the right; click it to mute that conversation (the button reads "mute alerts for this session"), click again to resume. You can also right-click the session and pick "Mute alerts for this session" — touch devices have no hover strip, so that menu row is their entry point.
- **Mark**: a muted conversation shows a crossed bell before its title (announced as "alerts muted for this session").
- **The hover bell can be switched off**: the "Show the mute bell on hover" switch at the top of the "Muted sessions" card on the settings page defaults to on; off hides the bell from the hover strip, and unmuted conversations are muted from the right-click menu instead. A muted conversation keeps its bell — it shows the state and unmutes in one click; the crossed bell before the title is unaffected.
- **Scope**: "needs you", "reply finished", sound, the tab-title mark and external forwarding are all silenced for that conversation; every other conversation is untouched. The test buttons under "Try it" still fire — they exist to check the channel on the spot.
- **Persistence**: the list lives in local storage, so it survives reloads and restarts; a hand-edited list is pruned instead of breaking the page.
- **After the tab closes**: the list travels with the heartbeat, so the host-side fallback honours it too — otherwise closing the page would start the very alerts you turned off.

The settings page has a "Muted sessions" card under "When to alert" with the current count, the hover-bell switch at the top of the card, and an "Unmute all" button.

<details>
<summary>Edge cases</summary>

- The mark lives in the host's `sidebar.session.row.leading` slot, and the host puts its status dots there while a session is running, so the mark is not rendered then — a running background job shows no crossed bell until it stops. The mute itself is unaffected.
- The right-click menu row lives in the host's legacy `sidebar.workspaces.session.menu.item` slot; a host that does not declare that slot only loses that one row — the hover bell, the settings page and the mute itself keep working.
- With the hover bell off, an unmuted conversation has no mute control in the row at all, so checking or clearing the mute goes through the right-click menu; a muted conversation keeps its pressed-state bell at the end of the row.
- Muting keys on the session id: renaming or moving the directory changes nothing, and a deleted session is harmless in the list (capped at 200 ids; "Unmute all" clears it).
- Muting does not change the "reply finished" policy or "current conversation stays quiet"; when both apply, the mute wins.

</details>

### Try it

Four buttons send one "needs you", one "reply finished", one "approval buttons" alert and one badge test with the current settings, right away, and deliberately **not** limited by the switches under "when to alert"; the badge test is greyed out where `navigator.setAppBadge` is unavailable, and the line underneath states which channel can carry approval buttons right now.

The plugin version is always shown at the bottom of the settings page (`dsh-notify-me v…`) — copy that line when reporting a bug or checking whether an update landed.

### Advanced

Collapsed by default, one click to open. It holds the three things you rarely touch — alert sound sources, external push, and runtime & diagnostics — covered in the three subsections below.

#### Alert sound

For each alert kind — "needs you" and "reply finished" — you can pick a built-in cue (the default), a custom audio file, or the system notification sound, independently. A custom file is capped at 1 MiB, lives in the browser, and can be previewed and removed; the system notification sound plays no plugin cue at all — the toast still fires and the sound is handed to the operating system, so its timbre follows your system notification settings, and in that mode Preview sends a test alert instead. Any source that has no file, cannot be read, or does not fit falls back to the built-in cue, so an alert never goes silent.

#### External push

Off by default. Supports Discord Webhook / Bark / Gotify / Feishu group bots / ServerChan (Turbo and ServerChan³) / WxPusher / Telegram / custom webhooks. Alert text is sent to the addresses you enter; use trusted endpoints only.

<details>
<summary>Target URLs, forwarding switches, test messages, and the failure log</summary>

- **External notifications** (default off): forward each alert to your own push endpoints as well, so it reaches you away from the machine; any number of targets, each of which can be enabled or disabled on its own. "Forward 'needs you'" and "Forward 'reply finished'" switch independently; **Send test notification** sends one test message to every target (not limited by those two switches, and never pretending to be a real alert). Forwarding follows exactly the same trigger rules as local alerts ("stay quiet for the conversation on screen" and friends apply to it too); with the master switch off the **host-side fallback after a closed page stops too** (the switches ride the heartbeat — see "after the page closes"), so there is no "the page is gone but it still pushes"; the alert text is sent as-is to the addresses you fill in, so **only use endpoints you trust**;
- **What each target takes**: Discord — the webhook URL; Bark — `https://api.day.app/<device key>`; Gotify — `https://<server>/message?token=<app token>`; Feishu — the group-bot webhook plus an optional verification secret; ServerChan — the full `…/send/<SendKey>.send` URL; WxPusher — the appToken and the receiver UID; Telegram — the bot token from `@BotFather` plus a chat id, written as a number or as a public channel's `@username` (send the bot `/start` first for a private chat; add the bot to the group or channel and let it post); a custom endpoint receives one POST of JSON: `{source, event, title, body, text, sessionId, time}`;
- **Reliable delivery**: failures that look transient (network error, 5xx, 429) are retried after 2 s and 6 s; anything else stops at once. Switching forwarding off or deleting a target cancels a retry that is already on a timer — it is not counted as a failure and never reaches the failure log. A delivery that still fails is recorded in the failure log (10 entries at most — title and body snippet plus host only, never the full endpoint), which the settings page shows and can clear;
- **Service codes and "unverified"**: a 2xx from Feishu / ServerChan / WxPusher also carries a service code (`0` for Feishu and ServerChan, `1000` for WxPusher); a wrong code is recorded as a failure with the service's own message. Telegram answers with `ok`: `true` is a success, `false` is a failure carrying its `error_code` (only `429` and `5xx` are retried), and a missing or non-boolean `ok` is "sent but unverified". A 2xx whose body is not that service's JSON (empty, or a proxy/WAF HTML page) is likewise "sent but unverified" rather than a success;
- **Per-target state**: the right end of each target row shows how its last delivery went (last delivery ok / sent-unverified / failed with the reason) next to a switch of its own, so an endpoint that is temporarily down can be turned off alone instead of muting a whole alert kind;
- **Signing**: a custom target with a secret sends `X-DSH-Notify-Signature` (HMAC-SHA256 over the body, `sha256=<hex>`); a Feishu target with a secret carries `timestamp` / `sign` in the body per Feishu's own algorithm;
- **Message template** (optional): Feishu / ServerChan / WxPusher / Telegram / custom targets accept a template with `{{title}}` `{{body}}` `{{event}}` `{{time}}` `{{session}}`; empty means "title, newline, body". Telegram caps one message at 4096 characters, so a longer text is cut there and closed with an ellipsis (better than not arriving at all);
- **DingTalk is not supported**: its robot endpoint answers no CORS header at all and only accepts `application/json`, so a page can neither read the reply nor send a conforming request (under no-cors the content type is restricted to the safelisted ones). To reach DingTalk, relay it through a machine you control and point a custom webhook at that.

</details>

#### Runtime & diagnostics

The last block inside Advanced. The page protocol is detected automatically to tell Web from Desktop (DSH Desktop, `dsh-app://`); override it by hand if detection is wrong — on Windows a toast click goes through the host route for native raising, on macOS / Linux through the `dsh://open` deep link (see [How the Desktop window gets raised](#how-the-desktop-window-gets-raised)), and the raise path itself carries no quick-decision buttons — those come from the Service Worker bridge on Web and from the host-posted native toast on Windows Desktop. When the manual override disagrees with detection the page says so.

<details>
<summary>Alert language, Desktop window raising, and reset</summary>

- **Interface and alert language**: follow the UI / Simplified Chinese / Traditional Chinese / English / Russian — governs the alert copy, the `🔔 …` title marker and the Settings page itself;
- **Desktop window raising**: on Windows the host route does the native activation, on macOS / Linux the `dsh://open` deep link does; raising back a minimized or covered window is measured to work on Windows and Linux, and a window hidden to the tray with `SW_HIDE` is first shown with `SW_SHOW` on Windows since 1.21.0 (see [How the Desktop window gets raised](#how-the-desktop-window-gets-raised));
- **Reset settings**: restores every switch and sound setting to the factory defaults (external push targets and chosen custom audio files are kept).

</details>

## After the page closes: host-side fallback and the same-origin relay

Both live in the host process (`lib/host-fallback.js`, `lib/relay.js`, optional modules inside the package) and both are off by default: with no config the host subscribes to no session events and mounts none of their routes — only the four fixed ones (raise-window, reply excerpt, notification icon and the page bridge, which answers a bodyless 204 while closed), and alerts and deduplication behave as before. They are configured in the profile's patch layer, not on the Settings page — they make the host act on the page's behalf, they are not browser preferences; the Settings page only reports the state it probed.

<details>
<summary>Host-side fallback: the host keeps pushing after the page closes</summary>

With no page open the browser half does not run, and that is where alerts stop. The host-side fallback subscribes to the host's session event feed (`session/event`) and pushes the same two alerts to your gateway on its own once the page is closed. It shares the page's switches: the heartbeat reports `external: {enabled, attention, done}`, so turning off the "Forward to external targets" master switch (or just "needs you" / "reply finished") silences the fallback the same way — otherwise switching the master switch off and closing the tab would still deliver that last external alert.

An override example for the profile (`~/.dsh/profiles/<profile>/cordis.patch.yml`). **`config` is replaced wholesale, not deep-merged**: a patch row naming the same `id` assigns the whole `config`, which is why the example spells out all three blocks — an omitted key falls back to the plugin's own defaults (the same values as the bundled YAML), but a `gateway.target` wiped along with it does not come back on its own.

```yaml
- id: notify-me
  config:
    allowedOrigins: []            # top level: page-entry allow-list; empty = loopback / bind address only (shared by the host routes except focus-window)
    gateway:
      target: ''                  # e.g. https://cue.example/notify/<key>
      credentialsFile: ''         # mode-0600 JSON, see below
      headers: {}                 # extra request headers, optional
    hostFallback:
      enabled: true
      target: ''                  # empty = use gateway.target
      credentialsFile: ''         # empty = use gateway.credentialsFile
      events: ['turn/end', 'approval/asked']
      includeSubagents: false
      turnEndThrottleMs: 15000
      titlePrefix: 'DSH'
      language: 'auto'            # auto | zh | zh-TW | en | ru
      pageLeaseMs: 60000          # 0 = no coordination with the page (duplicates while it is open)
      healthPath: '/__dsh-notify-me/host-fallback'
    relay:
      enabled: false
      path: ''
      target: ''
      credentialsFile: ''
      bodyTemplate: ''            # optional JSON template, see "Same-origin relay"
      snippetLimit: 3000          # excerpt cap for a completion's body (0 = off; else 100..10000)
```

Key by key (defaults in parentheses):

- `enabled` (`false`): off means the host subscribes to nothing and registers no health probe;
- `target` / `credentialsFile` (empty): empty falls back to `gateway.*`; with both empty there is nowhere to push, so the module is not mounted at all and only one warning line lands in the host log — easier to act on than a failed delivery every time;
- `events` (`['turn/end', 'approval/asked']`): the events to push; listing one gives you only that one;
- `includeSubagents` (`false`) controls alerts for the subagents themselves. The host tracks child turn starts and ends to tell when the parent is waiting. It still forwards approval requests and abnormal turn endings for the parent.
- `turnEndThrottleMs` (`15000`): one "reply finished" per session inside that window; the window is only spent when an alert actually went out, so one held off by the lease does not consume it. The throttle covers `completed` only — `aborted` / `error` / `max-tokens` ends are never throttled: they are rare to begin with, and they are usually the one alert you want to see;
- **The copy matches the page's own toast verbatim**: the title is `<prefix> · Reply finished` / `<prefix> · Approval request`, the body is the session name for a finished turn and `session: tool · reason` for an approval — never any of the user message text (a user message often carries injected `<system-reminder>` blocks, memory context and timestamps, which make a notification unreadable); an abnormal end (`aborted` / `error` / `max-tokens`, …) appends a short parenthetical such as ` (error)`;
- `titlePrefix` (`DSH`): titles read `<prefix> · Approval request` / `<prefix> · Reply finished` (the page's own labels);
- `language` (`auto`): `auto` follows the language of the page's last heartbeat, reads English for a language the plugin has no table for (`ja` / `de` / `es` …), and only falls back to Chinese when the page reports no language at all; `zh` / `zh-TW` / `en` / `ru` force one;
- `pageLeaseMs` (`60000`): the page's online lease, see "deduplication" below;
- `healthPath` (`/__dsh-notify-me/host-fallback`): the path of the read-only health probe.

**The credentials file** is a mode-0600 JSON file readable by the host user, holding `{"user": "...", "password": "..."}` (sent as HTTP Basic) or `{"authorization": "Bearer ..."}` (sent verbatim; a bare token gets `Bearer ` prepended). It must not go into the patch layer — that layer is world-readable and lands in the profile directory. Leaving the key empty sends the request without an authentication header: plenty of webhook endpoints never ask for one, and treating a missing credentials file as an error would make every alert fail; only a path that is configured and unreadable counts as credentials-unavailable. When the gateway answers 401 / 403 the host drops the cached credential, re-reads the file and retries exactly once, so a rotated password needs no host restart.

**Deduplication rides on one page online lease**: on load the page probes `GET /__dsh-notify-me/host-bridge` once (and again every 60 s; no probe while the page is hidden, one catch-up probe when it becomes visible), and it only starts heartbeating when the reply says `hostFallback.enabled === true` — the body is `{alive, language, muted, mutedWorkspaces, external, donePolicy}` (`muted` being the ids of the sessions the user silenced, `mutedWorkspaces` the muted workspace IDs, `external` the `{enabled, attention, done}` forward switches, `donePolicy` the "reply finished" policy), the interval is `leaseMs/3` clamped to 5–20 s, a change to the mute list, the "reply finished" policy or any forward switch beats immediately instead of waiting for that interval, and `pagehide` releases immediately with one `{alive:false, language, external, donePolicy}` (sent with `keepalive`). A fresh host-side lease means no fallback push (the page is delivering), while an expired lease or an `alive:false` hands over, waiting at most `pageLeaseMs`. The heartbeat carries the language, the mute list, the forward switches and the "reply finished" policy, because all of them are settled state the user wrote into the config, so the host following them is the page speaking: the mute list keeps silenced sessions silent, and `external.enabled: false` (the "Forward to external targets" master switch off) stops the host fallback as well — otherwise turning the switch off and closing the tab would still deliver the external alert that was just switched off; `attention` / `done` gate "needs you" and "reply finished" respectively. With `donePolicy: 'never'` the host fallback's `turn/end` stays quiet too while approvals still go out; a missing field or an unknown value keeps the previous answer. What still stays out is the page's visibility and idle heuristics: the host cannot see them, and honouring half of them would produce a rule nobody can predict. The language it brings is what keeps an English page from getting Chinese host alerts, and it applies whenever `language: 'auto'`. `external` is only honoured when all three fields are booleans; an incomplete report keeps the previous answer, and a page that has never reported at all leaves the host on `hostFallback.enabled`. The list is trimmed by bytes on the wire (8 KiB for sessions and 7936 bytes for workspaces, up to 200 IDs each): a session past the cut is still silenced locally, it is just no longer covered by the fallback. `pageLeaseMs: 0` turns coordination off so the host always pushes — the page then gets everything twice while it is open, so use it for debugging only.

**The two route contracts**: the probe the page calls, `GET /__dsh-notify-me/host-bridge`, answers `{ok, version, features, hostFallback:{enabled, leaseMs}, relay:{enabled, path, upstreamHost, upstreamPath}, language, page:{alive, ageMs}}` (`upstreamHost` / `upstreamPath` name the gateway the host forwards to, present only while the relay is enabled; the credential is never published); it is always registered: while both `hostFallback.enabled` and `relay.enabled` are false, `GET` / `HEAD` answer a bodyless `204` (`POST` answers `404` — there is no lease to renew) and the page reads that as "off" rather than as a fault; the status body above is only served while one of them is true. The no-bridge probe skips the gate: it carries no status, version or relay path worth protecting, and a gate refusal on a tunnel-fronted stock install would surface as the kind of deployment fault the page expects an operator to fix. The heartbeat `POST` requires the intent header `x-dsh-notify-me-page: bridge` (missing header → `403`), answers `400` to bad JSON and `413` to a body over 16 KiB, and `200 {ok, leaseUntil}` on success.

**The health probe**: `GET <healthPath>` answers `{ok, version, enabled, events, includeSubagents, pageAlive, lastDelivery: {at, ok, status} | null}`, and any other method gets `405`. It shares the same gate as the other host entry points: the peer has to be this machine (loopback, or the exact address the listener itself is bound to), the `Host` has to be a loopback name, that bind address, or a public name derived from `allowedOrigins`, and a request that fails either is answered `403` with `reason` (`bad-remote` / `bad-host` / `cross-origin`). The probe carries no credential and forwards nothing — it is what you curl from a terminal to confirm that this host process is pushing at all and how the last delivery went.

**Behind a tunnel or reverse proxy `allowedOrigins` is mandatory**: there the `Host` reaching the host is the public domain rather than a loopback address, and `allowedOrigins` is both the `Origin` allow-list and the source of the public `Host` names that are accepted. Without it the page's heartbeat is refused as `bad-host` (the settings row reads "Host did not answer" and the note underneath points you at the top-level `allowedOrigins`), and the host pushes duplicates for a page that is open — exactly the duplication the lease exists to prevent.

</details>

<details>
<summary>Same-origin relay: reaching a gateway that wants authentication</summary>

The page pushes to its external targets with its own `fetch`, and a gateway behind Basic auth is a dead end, blocked three separate ways:

1. Credentials in the URL (`https://user:pass@host/…`): `fetch` throws before a byte leaves;
2. An `Authorization` header: the request turns into a preflighted one, and a gateway like Apprise answers no `Access-Control-Allow-*` at all, so the preflight fails;
3. The `no-cors` fallback: it cannot carry a custom header, which amounts to no authentication at all.

The page is left reporting "sent but unverifiable". The same-origin relay moves that leg into the host: the page POSTs to a route on its own origin, the host adds the credentials and calls the gateway, then answers the page with the gateway's real status.

Enabling it takes `relay.enabled: true`, an absolute `relay.path`, `relay.target` (empty falls back to `gateway.target`) and `relay.credentialsFile` (empty falls back to `gateway.credentialsFile`). The path is itself the capability — knowing it is enough to make the host send a notification for you, so it is worth as much as a password; keep a random token in it: `/__dsh-notify-me/relay/<32 hex token>`.

`relay.bodyTemplate` (optional) is for a gateway that does not accept the Apprise `{title, body, type}` shape: write a JSON template and the host renders the request body from it. Placeholders are `{{title}}` `{{body}}` `{{text}}` `{{event}}` `{{time}}` `{{session}}` (which reads the payload's `sessionId`) `{{source}}` `{{version}}`, and they belong inside JSON strings; values are JSON-string-escaped, so a quote or a newline in a title cannot break the template, a field the event does not carry renders as the empty string, and a field the template does not name never appears in the body.

The template is checked when the host boots: if it does not render to a JSON object, or the template is over 16 KiB (counted as UTF-8 bytes), the whole relay is not mounted, one warning line in the log names the reason, and both the status reply and the settings page show the relay as off — a misconfiguration shows up once instead of failing every alert with a 500. The rendered body has its own 256 KiB cap (a template may repeat placeholders and blow the body up); over it the route answers `500 {reason:'rendered-body-too-large'}` and sends nothing. Leaving the key empty keeps the original `{title, body, type:'info'}` payload unchanged.

**The body a completion lacks is filled in by the host**: hosts from `0.1.6` on carry no conversation text in `SessionSnapshot` (it holds lifecycle and control state only), so a completion alert from the page is the conversation label alone — `body` is one caption line and `text` is "title + newline + label", which reaches a phone as a "title only" notification. Before rendering, the relay reads that session's log through the host's own `sessionQuery`, walks back to the last `assistant/message`, and completes the body from its text blocks. The added text **keeps its newlines** (a markdown `##` heading or `- ` list item only reads as one from the line start); only runs of three or more blank lines and trailing spaces are collapsed. `relay.snippetLimit` bounds it (default `3000` characters; `0` turns the fill off and forwards only the page's label, otherwise clamped to `100`–`10000`). **A request that arrives on a public name is never completed**: a domain listed in `allowedOrigins` passes the gate, but such a request only forwards the page's own payload — the payload names any session it likes and the path itself is the capability, so reading the log for it would hand the conversation to whoever can reach that path. A page you open through a tunnel therefore keeps the label-only body; a page on this machine still gets the reply. A page body that already carries a second line (an older host with a snippet) is never overwritten; only `event: 'done'` is completed this way — an attention alert's body is written by the page, not a completion excerpt; an unreadable log or a host without that service still forwards the payload untouched, so the alert itself is never lost.

Example: push alerts to your own push service (a MagicPush-style API below — it wants `channel_ids` + `title` + `content`, with the Bearer token in the host's mode-0600 credentials file):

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

The YAML single quotes keep the template as written; in the settings page point a **custom webhook** target at the same `target` and the request folds onto the relay route — the credential stays on the host either way.

How to use it: **Settings → Notify me → Advanced → External push** gains two read-only rows, and the "Same-origin relay" one shows `Enabled · address: <origin><relay.path>`; paste that absolute address into the URL of a **custom webhook** target on the same page, and the page never has to know the credentials.

You do not have to change the address either: **a "custom webhook" target that names the relay's own upstream gateway is folded onto the relay route when it is sent.** Such an address cannot work from a browser (the three CORS facts above block it, and the `no-cors` fallback is a *cross-site* POST that Apprise answers `403 Cross-site request rejected`), and older builds recorded that as `unverified` — the settings row read "last delivery sent-unverified" and the test button reported "sent-unverified", **while the phone stayed silent**. Folded, the request stays same-origin and the host adds the credential, so the verdict is the gateway's real status. Folding requires all of: the target is of type "custom", its URL's host equals `relay.upstreamHost`, its path equals `relay.upstreamPath`, it carries no signature secret (the signature is computed in the page and the relay cannot carry it), and it is not already same-origin with this page. If either the host or the path differs it is posted exactly as configured — one gateway usually serves several notify keys by path, so comparing the host alone would send key A's alert to key B; the settings page prints a note under any target that will be folded.

Behind a tunnel or reverse proxy the relay passes the same `Host` gate as the bridge route: put the page's public origin in the top-level `allowedOrigins`, or both the probe and the `POST` are refused as `bad-host`.

What comes back (which is how the page turns "sent but unverifiable" into something checkable):

- `GET` / `HEAD` `<relay.path>` → `200 {ok, route, version, enabled}`: a read-only probe that forwards nothing and carries no credential, but it does go through **the same gate as the other host entry points** — the path itself is the capability, so an ungated probe would tell whoever guessed it that the guess was right; use it to confirm that this process mounted the path you configured;
- `POST` → reads the body (64 KiB cap), requires a JSON object (a completion's missing body is filled in from the session log first, see above), maps it onto the gateway's `{title, body, type:'info'}` (or onto a rendered `relay.bodyTemplate` JSON object when one is configured; the payload's `tag` is deliberately never forwarded: Apprise treats a tag as a service filter, and an unmatched one answers 424), and attaches `gateway.headers` plus the credentials; the request must carry the `x-dsh-notify-me-relay: relay` intent header, without it the answer is `403 {reason:'missing-intent'}` — a cross-site form post cannot set a custom header, and setting one costs a preflight the gateway always fails;
- `200 {ok, upstreamStatus, upstreamBody}` (with `upstreamBody` at most 500 characters) — the forward succeeded; a non-2xx from the gateway answers `502` in the same shape;
- `500 {reason}`: a template that cannot be used (`invalid-body-template` / `template-too-large` / `rendered-body-too-large`) — the first two are normally caught at boot; this is the runtime backstop, and nothing is sent;
- `400` (bad or empty JSON body), `413` (body over the cap), `405` (wrong method), `403` (refused by the gate, or a missing intent header), `429 {reason:'rate-limited'}` (more than 60 forwards from one address in a minute), `503` (a credentials file is configured but cannot be read), `502 {reason:'upstream-error'}` (the upstream call itself failed, or the gateway answered 3xx — redirects are not followed, because following one would replay the body and the `Authorization` header somewhere else).

Credentials stay in the host: the page cannot read them, and they are never echoed into a response or a log line. The `POST` goes through the same gate as the other host entry points, so a forged caller (a cross-site page, a DNS-rebinding page) is refused even if it learns the path.

Forwards are throttled too: one address may forward 60 times a minute, and the request past that answers `429` without its body being read and without touching the gateway, with one warning line in the host log. The gate already keeps every non-local caller out, so this covers the page itself being injected into or scripted into a loop, where each forward would become a real notification on the gateway — an external service with its own quota. The page sends one per event and retries with backoff, so normal use never comes close.

</details>

## Alert channels

| Channel | What it does |
| --- | --- |
| System notification | Through the browser into the Windows / macOS / Linux notification centre; clicking it returns to the conversation it came from. On macOS Desktop the host spawns `DSH Notify.app` to post it (see [How macOS Desktop raises system notifications](#how-macos-desktop-raises-system-notifications)); on Windows Desktop approvals, "needs you" and "reply finished" all come from the host as native toasts: approvals carry Approve / Reject, button-less alerts return you to the conversation when their body is clicked, and the icon is the plugin's own bell rather than DSH's whale (see [How Windows Desktop raises buttoned notifications](#how-windows-desktop-raises-buttoned-notifications)). Web can carry Approve / Reject too |
| Mobile browser | Android Chrome cannot `new Notification()` (`Illegal constructor`), so the plugin posts through the page's own Service Worker instead; clicking it returns to the conversation, and `debug().bridge` / `debug().lastToastReject` say whether the Worker carried it or refused it |
| Sound | WebAudio cue by default, with different patterns for "needs you" and "done"; swap in a custom audio file, or hand the sound over to the system notification sound |
| Tab title | `🔔 Action needed · …` / `✅ Reply finished · …`, following the alert language; gone once you open that session, and both markers can be up at the same time |
| External push (optional, default off) | Forwards the same alert to Discord / Bark / Gotify / Feishu / ServerChan / WxPusher / Telegram / a custom webhook |
| Host-side fallback (optional, default off) | After the page closes the host process keeps pushing "needs you" / "reply finished" to your gateway; needs profile config and a mode-0600 credentials file |
| Same-origin relay (optional, default off) | The page POSTs to a host route on its own origin, the host adds the credentials and forwards to an authenticated gateway, answering with the gateway's real status |

This is primarily a **browser-layer** plugin: local toasts, sound and the title marker still only work while the page is open (minimized or backgrounded is fine — that is exactly the "away" state it watches for); with host-side fallback enabled, external push keeps going from the host process once the page is closed. Same on a phone: Android Chrome posts through a Service Worker, and nothing is delivered once the page is closed.

## Compatibility

We tested plugin `1.28.17` on DSH Web `0.4.0-alpha.1`. The plugin subscribed to session status, the Pending page opened from the sidebar, and we could switch reminders off and back on in Settings. On Windows with the same DSH version and plugin `1.28.18`, we verified test notifications for input requests, finished replies and approvals with two buttons. We simulated both approval callbacks without acting on a real request.

Every release from `0.1.1-rc.2` through `0.2.2-rc.5`, plus `0.3.0-alpha.1` and `0.3.0-rc.1`, was tested to actually activate, including the npm `next` channel's `0.2.2-rc.3` / `0.2.2-rc.4` / `0.2.2-rc.5` (the criteria: the plugin entry lands in the boot page's `__DSH_BOOT__`, its runtime service inject `sessions` / `locale` / `slots` resolves, `/plugins/??dsh-notify-me/client.js` serves a build containing the new code, and the "Notify me" section appears in Settings). On `0.2.2-rc.3` the isolated run also exercised the settings section rendering, an enable-switch round trip and all four host routes, with no warnings in the host log; on the desktop side the reporter of [#41](https://github.com/chromoany/dsh-notify-me/issues/41) separately verified native toasts and window raising on the same version (1.21.3 only adds the Windows 10 build gate and touches no host API). On 2026-11-19 the then-`latest` `0.2.2-rc.5` and its predecessor `0.2.2-rc.4` each got an isolated run: both keep the 76 boot entries with the plugin at index 65 — the manifest's `dsh.client.inject` has been empty since 1.21.6, so the loader no longer treats other plugin bundles as a precondition ([#44](https://github.com/chromoany/dsh-notify-me/issues/44)) — a real `?token=` page loaded through headless Edge ran `apply` (`debug()` reports `version: 1.21.5` and `uiSession: bound`, no console errors; after the #44 fix it was re-run on `0.2.2-rc.5` with 1.21.6, again `apply`, `uiSession: bound`, `hostEnv: web`), all ten host APIs / slots plus the `allowed-once` approval contract are present, and the nine `npm test` suites pass against the cordis 4.1.0 the host ships. The `0.3.0` generation got isolated runs on 2026-12-12 / 13 (`0.3.0-alpha.1` and `0.3.0-rc.1`, each with its own `DSH_HOME` and profile): both boot payloads carry 94 entries with the plugin at index 80, `/plugins/??dsh-notify-me/client.js&rev=…` returns 200 (alpha.1 363,369 B / rc.1 364,181 B), headless Edge on a real token page runs `apply`, `debug()` reports `uiSession: bound`, `uiSessionSource: sessionStatus` and `hostEnvDetected: web`, and the four host routes answer as before (`focus-window` 200 on web, the rest 405 / 404 by method and option). The settings-section check could not be reproduced on 0.3.0 — rc.1 has no Settings entry before sign-in, and alpha.1 parks on the choose-a-workspace onboarding — so the new `splitStatusHost()` case in `npm test` covers it instead. Since 0.3.0 the host gates installation on `peerDependencies` with `includePrerelease` semantics, which is why the range now spells out `>=0.3.0-0 <0.4.0-0`; `ui-session` also moved `sessionStatus` into the new `dsh-client-ui-session-status` package (same service name), and a missed read degrades silently — fixed in 1.28.11. Per-release records, the host-generation shape differences and the three traps that fail silently are in **[compatibility.en.md](compatibility.en.md)**.

## Advanced console configuration

The Settings page is the first entry point. To script or bulk-edit preferences, reset them, or look up the external-target fields, see **[console-config.en.md](console-config.en.md)** — the full config keys, `decide()` / `testExternal()`, the external-test switch boundary, and how to read custom sounds and `debug().hostBridge`.

## How it works

The reminder core watches session state and pending interactions; approval decisions happen in the page, and Desktop window raising goes through a host route plus native Win32 activation on Windows, and through the `dsh://open` deep link on macOS / Linux.

<details>
<summary>Event sources and graceful degradation</summary>

The reminder core picks its interaction source per host generation (see the table in [compatibility.en.md](compatibility.en.md)); the current session always comes from the client `sessions` service:

- **The current session's** `SessionSnapshot`: a `running: true → false` edge means a reply finished;
- **pending interactions**: a new key in `uiSession`'s `sessionStatus` (`>= 0.1.6`, per-session `pendingInteraction`; since `0.3.0` the table comes from `dsh-client-ui-session-status`, with the service name `uiSession:sessionStatus` in `0.4.0-alpha.1`) or in `pendingInteractions` (`0.1.2 .. 0.1.5`) means the agent is waiting on you — the container carries the approval tool name / reason or the question text; older hosts fall back to the controller snapshot's `pending[]`;
- **Every other listed session's** summary: a `running: true → false` edge (or the legacy `completed` edge) alerts you about background work. The host's completion-unread level flag covers gaps and owns the title marker: `completionUnread` on `sessionStatus` rows on `>= 0.1.6` (lit when a background session finishes, cleared when it is opened / starts running again / disappears), the list row's `completed` reminder bit on older hosts (cleared on select). It re-reports a completion edge the page never saw (a plugin hot reload mid-turn, a snapshot merge that jumps) exactly once, and when the edge and the level flag arrive together a short window collapses them into a single alert;
- **Subagent sessions**: **background** rows carrying `origin: 'subagent'` (and a `parentId`) are muted by default; the subagent session you have open is not muted — its alerts follow the normal current-conversation rules (tab marker only while the page is visible by default, delivered once backgrounded), outstanding waits are caught up when you switch in, and it goes back to muted when you switch away. A fork has a `parentId` but no `origin`, is your own conversation, and keeps alerting as usual.
- **Side chats** (`origin: 'side'`) can remain marked unread in DSH after you read them in the sidebar. The badge and Pending page count a side chat only while it needs your input. The plugin still alerts you when it sees a reply finish, according to your settings. Reloading the page won’t replay that alert from the unread flag.

The reminder core still has zero third-party runtime dependencies and is fully self-contained: notification copy resolves at alert time from the chosen language (follow the interface / Simplified Chinese / Traditional Chinese / English / Russian). The Settings page is an **optional** React surface — it only registers into Settings → Notify me when the DSH web profile provides `slots` / `locale` / `react`; missing any of them, the plugin degrades gracefully to alerts-only (no Settings page), with no functional loss.

</details>

### Quick decisions, and how they reach the agent

On Web, notifications with Approve / Reject buttons can only be raised by a Service Worker (passing `actions` to `new Notification()` throws a `TypeError` outright), so the same bundle file is registered a second time as a worker whose only job is relaying which button was clicked back to the page; on Windows Desktop the host posts a native toast with the same two buttons instead. **The decision still happens in the page** either way, through the same `PendingApproval.answer('allowed-once' | 'rejected')` the approval panel uses for Allow once / Reject — so "Approve" is exactly "Allow once" and releases nothing extra.

<details>
<summary>Button-toast bookkeeping and window raising</summary>

Each button toast is booked against its interaction key, and one toast claims only one wait; once the request has been answered in the page, or replaced by a newer request, clicking the leftover buttons decides nothing and just closes it quietly. Button toasts carry no auto-dismiss timer — they stay until you click or answer; plain toasts close after 5 s, a desktop approval toast without buttons after 12 s, while a buttoned native approval toast on Windows Desktop carries no timer at all: it goes out with `scenario="reminder"` and stays until you answer or return to the page ([#53](https://github.com/chromoany/dsh-notify-me/issues/53)). With "never close" selected neither timed kind closes on the timer; all three options cover that timer only, so anything still up is withdrawn once you are back at the page (not when "keep alerts when you come back" is on). If you miss the click, the approval in the conversation is still waiting for you.

The "raise a window and switch its conversation" part of a body click is scheduled on the worker half as well: `client.focus()` raises exactly one window (a visible one first) and routes the conversation switch to that window alone, so several DSH tabs never fight over focus or all switch at once.

</details>

### How the Desktop window gets raised

DSH Desktop is a thin Electron shell and its page lives under `dsh-app://app`: DOM `window.focus()` only moves the browsing-context window and never touches the native one, and the shell's `will-navigate` closes the usual page-side exit of firing a `dsh:` URL. The plugin therefore takes two channels by platform: on Windows it uses its own host route — the page POSTs `/__dsh-notify-me/focus-window`, and the host prefers a small helper compiled on first use from `lib/win-focus-host.cs` (GUI subsystem, so it never owns a console; it enumerates native windows and activates one adaptively in roughly 70 ms end to end), falling back to `powershell.exe` running `lib/focus-window.ps1` when the machine has no .NET Framework compiler; on macOS / Linux it uses the shell's own `dsh://open` deep link — the page navigates a hidden iframe to `dsh://open` inside the click gesture (subframe navigation bypasses the shell's top-level `will-navigate` interception), which reaches the system protocol registration, and the shell's `second-instance` / `open-url` handler restores, shows, and focuses the main window. On Windows that deep link retested 3/3 ineffective on `0.2.1-rc.2`, so 1.14.0 moved Windows to the host route; on Linux (Plasma 6.8 / Wayland) it is measured to raise a minimized or background window back to the front, and macOS is untested.

<details>
<summary>The route, the raise order, the measurements, and the security gate</summary>

On Windows the host route works like this: the shell forwards every path under `dsh-app://app` other than static assets straight to the host HTTP server (with an origin check and the host cookie injected), so that POST is a same-origin request with no CORS involved; the host half (`lib/index.js`) already runs as a child of the Electron main process, so `process.ppid` is the browser process that owns the main window. On a toast click: the page POSTs → the host runs the focus helper — `win-focus-host-<hash>.exe`, compiled on first use in about 250 ms, or the PowerShell script described below when there is no compiler — which enumerates that pid's owner-less, non-toolwindow top-level windows (visible ones first; a DSH main window hidden to the tray with `SW_HIDE` is kept too, ahead of the same process's visible helper windows, and gets `ShowWindow(SW_SHOW)` first) → activates adaptively → compares `GetForegroundWindow()` and prints `FOCUSED=1|0` → the host answers `200` / `202`.

On Windows the raise order is adaptive: already in front means do nothing (the common case, zero flicker); minimized means `SW_RESTORE` first; then a synthetic Alt tap (`keybd_event` down/up) grants the calling thread foreground permission before `SetForegroundWindow`; when the foreground lock refuses all of that, the last step is a **non-activating topmost pulse** — `SetWindowPos(HWND_TOPMOST)` for 120 ms, then back to `HWND_NOTOPMOST`, which leaves the window at the top of the normal band with the keyboard focus untouched (since 1.21.4). It no longer falls back to `SW_MINIMIZE` + `SW_RESTORE`: that pair only shows the window, and Windows puts it back at its remembered z-order position — the bottom when it was buried — so every retry left it lower ([#42](https://github.com/chromoany/dsh-notify-me/issues/42)). `SetForegroundWindow` on its own gets refused by the foreground lock — per call, unrelated to `ForegroundLockTimeout`. That also re-reads why the 1.5.2 deep-link approach was "sometimes it works": the times the window did come forward were most likely the OS activating the app on the click itself.

Measured with `powershell.exe` 5.1 in one round: window in front ×3, minimized with Notepad in front ×3, visible but covered ×3 — all `FOCUSED=1` with the foreground comparison matching and every `IsIconic` flipped back from `true` to `false`; Notepad maximized covering it completely, minimized plus fully covered, and `-ProcessId 0` auto-detection all succeeded too. Script-internal time peaked at 434 ms, process start to exit at 782 ms, well inside the 8 s cap; `pwsh` 7.6 behaved the same in a control round, only ~100 ms slower compiling the `Add-Type` helpers (the script deliberately avoids PowerShell 7 syntax). A pid that does not exist and a pid with no visible window both settle on `FOCUSED=0` with `exit 0`. The compiled helper on the same machine (26200): 71 ms for the whole process when the window is already in front (11 ms inside the script), and 66 ms from invocation to `FOCUSED=1` for a minimized DSH window — the PowerShell route takes 440–1000 ms, and that is most of what [#77](https://github.com/chromoany/dsh-notify-me/issues/77) called "slow".

The pulse got its own cross-process round (Windows 11 26200, the target window owned by another process and completely covered by a maximized window): `SetWindowPos(HWND_TOP, SWP_NOACTIVATE)` on that window returns `True` yet moves nothing in the z-order, and `BringWindowToTop` is ignored the same way — a plain normal-band raise of another process's window does not take effect; `HWND_TOPMOST` jumps it to position 0, and after `HWND_NOTOPMOST` 120 ms later it stays at 0 while the foreground window never changes. That is why the fallback is a topmost pulse and not a bare `HWND_TOP`.

Security-wise the plugin opens exactly one exact route. Requests outside the vocabulary are refused: anything other than GET / HEAD / POST answers `405` (including a preflight `OPTIONS`, and it never returns a CORS header), a non-Windows host (Web, macOS / Linux, plain Node) `501` (macOS / Linux use the deep link and never reach this route), and a missing `x-dsh-notify-me-focus: focus` header `403`.

That header is only a "this came from the page" marker, not the defence — a DNS-rebinding page is same-origin with the address it resolved, so it can send any custom header and triggers no preflight. The real gate is three checks: the peer address must be loopback, or exactly the address the listener itself is bound to; `Host` must be a loopback name (`127.0.0.1` / `localhost` / `[::1]`, port optional) or that same bind address, because the shell deletes `host` when forwarding and fetch refills it from the URL it dialled, while a rebound page still has the attacker's domain in `Host`; and an `Origin`, when present, must be same-origin with that `Host`. Any failure answers `403`, with `reason` set to `bad-remote` / `bad-host` / `cross-origin`. A `GET` returns only `{ok, route, enabled, desktop, platform}`, so after installing you can open it in a browser to confirm the route is there. Calls within 400 ms coalesce into one, and a script that has not answered after 8 s is killed and counted as a failure.

All eight host routes (focus, reply excerpt, macOS notifications, Windows toasts, the page bridge, the host-fallback health probe, the same-origin relay and the notification icon) now also pass through a DSH admission step: when the host exposes a `connection` service, the handler first calls `connection.requestRejection(req)` — the same call DSH's own routes make, covering the Host / Origin fence and the browser session check. A 401 / 403 is relayed verbatim (`reason` `unauthenticated` / `untrusted`); only then does the plugin's own gate above run. The one exception is the page bridge's status probe while the bridge is off: it has no status body to protect, so its `204` for `GET` / `HEAD` (and `404` for `POST`) is answered before the admission step and the plugin gate. Hosts without that service (older DSH, plain Node, the offline tests) skip it and fall back to the plugin gate, so their behaviour is unchanged. The step lives in `guardRequest()` in `lib/page-bridge.js`.

The cases where it will not raise are the same ones listed under [Known limitations](#known-limitations) (elevated window, another virtual desktop, a foreground repeatedly stolen); they all answer `202` truthfully and the conversation switch still happens. A main window hidden to the tray with `SW_HIDE` used to answer `202` outright; since 1.21.0 it is `ShowWindow(SW_SHOW)`-ed first and then goes through the same activation steps ([#40](https://github.com/chromoany/dsh-notify-me/issues/40)).

</details>

### How macOS Desktop raises system notifications

On macOS Desktop (`dsh-app://app`) the page's own `new Notification()` never reaches the Notification Centre — nothing is shown and nothing throws (`Notification.permission` still reads `granted`). The plugin takes the host path there instead: the page POSTs `/__dsh-notify-me/mac-notify`, the host (`lib/mac-notify.js`) spawns the helper app in `macos/`, and that helper posts a real `UNUserNotificationCenter` notification.

<details>
<summary>Expand setup, click-through, title splitting and the gate</summary>

- **One-time setup**: the npm package ships a prebuilt `macos/DSH Notify.app` (a universal `arm64` + `x86_64` binary), so no Xcode Command Line Tools and no local compile are needed. If you deleted the bundle or want to rebuild it yourself, run `bash macos/build.sh` (needs Xcode Command Line Tools, a few seconds); an npm update replaces a locally built copy with the shipped one. Normally macOS prompts when the helper first requests notification permission; if you previously denied it, enable it in System Settings → Notifications → DSH Notify if that entry exists. Building it after DSH has started is fine: the host looks for the helper again on every probe, and the first time it finds one it also registers the bundle with LaunchServices (clicking a notification to return to the conversation depends on that registration), so no host restart is needed.
- **Authorization prompt and `ERROR=not-authorized` ([#96](https://github.com/chromoany/dsh-notify-me/issues/96))**: macOS prompts on the first notification-permission request; answer it in the prompt. The helper now waits up to 180 seconds for that answer and the host waits a little longer, so a pending prompt is no longer ended after 20 seconds. If permission was denied or the prompt was closed, later launches may return `ERROR=not-authorized` directly: enable it in System Settings → Notifications → DSH Notify if that entry exists. If no entry exists, the cause is still unconfirmed; use page sounds, title markers, or configured external push as a workaround without disabling system protections.
- **Which path is used is automatic**: the host registers the route only when all three hold — macOS, the desktop shell (the Electron binary), and a built helper. Otherwise the `GET` probe reports `enabled: false` and the page keeps its own notification, exactly as before this change. `dsh web` in a browser never reaches the route.
- **Clicking returns to that conversation**: the helper writes the session id to `dsh-notify-me-click.json` in the temp directory and opens `dsh://open` to raise the window; the next time the page regains focus it `GET`s that id once, switches to the conversation and clears it, so nothing jumps twice. When DSH is already in front, `dsh://open` produces no new activation and the page gets no `focus` event, so after a native toast is posted the page also probes the host once a second while it is in front (up to 120 s): a click switches within a second and the poll stops as soon as the click is read; nothing is polled while the window is not in front. With `autoFocus` off the window is raised but the conversation is left alone.
- **Sound**: the "system notification sound" mode hands the sound to macOS; the synthesized modes stay in the page, so the two never stack.
- **The settings page shows whether the helper is there**: the runtime section has a "macOS notification helper" row that reads "ready" — plus the helper's last return, `OK` or `ERROR=…`, which is what tells a failed send apart from a notification macOS swallowed — or "helper missing (bash macos/build.sh)", which means nothing appears on the desktop at all. With the helper missing, the test button says the helper is missing instead of claiming the alert was sent; when the last return is `ERROR=not-authorized`, both this row and the test button point to System Settings → Notifications → DSH Notify. No DSH restart once it is restored: press the button again and the host re-probes.
- **Title, subtitle and body all get used**: the first line of the alert body is the conversation name, and a "reply finished" alert with no snippet used to arrive as that line alone — which reads as nothing but "Main". The name now goes to the notification's subtitle (`--subtitle`, drawn between title and body) and the body carries the reply excerpt: an alert that arrived without one is filled on the host from `ctx.sessionQuery` — the last assistant message's opening 80 characters, collapsed to one line. When that read fails the body stays empty and the alert is still posted. An alert that does have a snippet lifts the name to the subtitle and keeps the snippet in the body. An approval alert stays one line verbatim: it carries both the name and the detail, so splitting it would only lose the detail. The split and the excerpt both live in `lib/mac-notify.js` (`splitNotificationBody()`, `lastReplySnippet()`) and the helper just draws, which is what makes them testable on every platform.
- **Still no Approve / Reject buttons**: notification actions require registered categories, and the helper never touches approval state — decisions stay in the conversation.
- **"When mirroring or sharing display" silences everything**: System Settings → Notifications → Notification Centre → "When mirroring or sharing display" is a master switch, and it does not default to allowing notifications. When it clamps down, the notification really was delivered — `usernoted` logs the banner — but `donotdisturbd` suppresses it (`suppressed`, reason `display shared`) and nothing appears on screen. Nothing on the plugin side can see that, so it looks exactly like a broken plugin. It is not only about actually sharing in a meeting: a DisplayLink driver holding two external displays is screen-capturing the whole time and counts too (nearly every notification was suppressed while two were online), and so do Sidecar, a KVM switch, a virtual display and screen recording. Set it to allow notifications; the plugin never touches this setting.
- **Turning it off**: add `macNotify: { enabled: false }` to the `notify-me` entry in the profile's patch layer, or delete `macos/DSH Notify.app` and the probe falls back to `enabled: false`.

Like the window-raise route, this one registers exactly one exact path and refuses everything else: anything but GET / POST is `405` (including the preflight `OPTIONS`, which never gets a CORS header), a non-loopback peer or an unlisted `Host` / `Origin` is `403`, a POST without the `x-dsh-notify-me-mac: notify` header is `403`, a missing helper is `501`, and a body that is not a notification is `400`. The reply carries no system information, only the helper's exit status.

</details>

### How Windows Desktop raises buttoned notifications

The page's own `new Notification()` is not refused on Windows Desktop, but it cannot carry buttons: Electron's renderer hands the platform only title / body / tag / icon / silent and drops the `actions` array entirely (`DisplayNotification()` in `shell/browser/notifications/platform_notification_service.cc`); and a `dsh-app://` page cannot register a Service Worker, while only a Service Worker can draw button notifications. The plugin therefore posts approval alerts through the host as native toasts. Both the buttons and the body click are caught by the COM activator the AUMID carries: the buttons use `activationType="background"`, and a click makes the system start the activator script registered under that CLSID on demand — the plugin never relies on the system dispatching protocol clicks for an unpackaged app ([#58](https://github.com/chromoany/dsh-notify-me/issues/58), [#74](https://github.com/chromoany/dsh-notify-me/issues/74)).

<details>
<summary>Expand routing, button handling, registration and the COM activator</summary>

Since 1.28.0 this route carries more than approvals: button-less "needs you" and "reply finished" alerts go out through it too. A packaged DSH desktop shell registers no AppUserModelID of its own, so what the page hands Windows through `new Notification()` is at best folded away and at worst never reaches the notification centre ([#64](https://github.com/chromoany/dsh-notify-me/pull/64)); the host route has its own AUMID and is not affected. The toast icon no longer comes from the page either — the platform reads `IconUri` off the AUMID registration, so the plugin ships a transparent-background bell (`assets/toast-icon.png`) and writes it into that current-user key; the page channel's `icon` was switched to the same file served by the host route, instead of DSH's root favicon.

- **Who posts it**: the host half (`lib/index.js`) registers `POST /__dsh-notify-me/win-toast` and runs one `powershell.exe` with `lib/win-toast.ps1`, which sends the toast through the WinRT `ToastNotificationManager` under the plugin's own AUMID, `dsh-notify-me`, so it follows the same system notification settings. **Do not borrow DSH's AUMID**: that one has a COM toast activator registered, and Windows hands every click to DSH itself, so the buttons on the toast are never dispatched ([#41](https://github.com/chromoany/dsh-notify-me/issues/41), fixed in 1.21.2).
- **How the buttons decide**: the toast's two buttons use `activationType="background"` and carry `dsh-notify-me://approve?token=…` / reject as their arguments. A click hands them to the COM activator the AUMID carries (next bullet), which writes the URL into the action directory; the host hands the action back on the page's next probe, and the page still goes through the same `decidePending()` the approval panel uses — "Approve" is "Allow once" and releases nothing extra. The chain needs the toast to carry its own AUMID; under another app's AUMID its activator swallows the click.
- **Button order and colours**: the XML declares Reject first and Approve second, and Windows draws actions left to right, so the toast puts Reject on the left and Approve on the right, matching the in-page approval card — up to 1.28.2 Approve came first, putting "Approve" on the far left, so anyone used to the card's layout could approve by mistake ([#70](https://github.com/chromoany/dsh-notify-me/issues/70)). Since 1.28.3, Windows builds 19041 and later also set `useButtonStyle="true"` on the `<toast>` and give the two actions `hint-buttonStyle="Critical"` (red) / `"Success"` (green); older systems ignore both attributes, keep the buttons unstyled and still receive the toast.
- **The body click raises too**: a body click now always goes through `dsh-notify-me://open` (with `?session=` when there is a conversation, and still kept as a plain raise request when there is none) instead of treating `dsh://open` as the Windows raising mechanism — that deep link neither restores a minimized window nor a window hidden to the tray with `SW_HIDE`. The page probes every 0.3 s (1.5 s up to 1.28.7); an `open` action first POSTs the host focus route to raise the window and only then switches the conversation, with tray-hidden windows shown first by the focus helper ([#40](https://github.com/chromoany/dsh-notify-me/issues/40)). Button-less alerts probe on the same interval, but for at most 60 s and they stop as soon as a body click lands (an approval keeps probing until it is decided, capped at 180 s). The interval came down to 0.3 s because the action file is written by the activator and the page only sees it on the next probe — at 1.5 s a click still waited up to 1.5 s before the window started to rise ([#77](https://github.com/chromoany/dsh-notify-me/issues/77)). The probe is a loopback GET answered from memory, so the cost is negligible.
- **How a click gets into the plugin**: the AUMID's `CustomActivator` points at `{F0C6A9D2-4B7E-4D1A-9C53-8E2B6F7A0D41}`, whose `LocalServer32` is `conhost.exe --headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File lib/win-toast-activator.ps1 -ActionDir <action directory>`. The `conhost --headless` wrapper is there because PowerShell is a console program and DCOM always gives it a console; `-WindowStyle Hidden` only covers a console that the console host draws itself, and when Windows Terminal is the default terminal that console is hosted by a Terminal tab the flag never reaches ([#76](https://github.com/chromoany/dsh-notify-me/issues/76)). A headless conhost creates no visible window for its child: measured on the click path (including a DCOM cold start) no window appears at all, and the cold start is 841–941 ms, slightly faster than the 1199 ms of the old hidden-console command. Before posting a toast the host starts that same command itself with `windowsHide`, and the activation reuses it: no cold start at click time (a dozen milliseconds warm). This is not a boot-time resident: it starts with a toast, exits by itself after 10 minutes without a new click, and is stopped when the host shuts down, the plugin is disposed, or the host process dies (the warm copy carries `-WatchPid`). The script registers `INotificationActivationCallback` with `CoRegisterClassObject(REGCLS_MULTIPLEUSE)` (IID `53E31837-6600-4A81-9395-75CFFE746F94`, marshalled by the system, no proxy/stub of our own) and writes `dsh-notify-me://<arguments>` into the action directory; claiming, token validation and `decidePending()` are then shared with the page channel. The callback's two strings must be marshalled as `LPWStr` — .NET reads them as BSTR by default, which turns `appUserModelId` and `invokedArgs` into empty strings: the click reaches the server but the approval arguments are empty, the easiest place to get stuck in this whole chain.
- **Non-ASCII user names**: the action directory arrives through the `LocalServer32` command line, which PowerShell reads as Unicode, and the activator script itself is pure ASCII. The UTF-16LE VBS that resolved the path with `ExpandEnvironmentStrings` is gone along with the protocol route, so the `800A004C` script error this used to raise ([#36](https://github.com/chromoany/dsh-notify-me/issues/36)) has no way back. The first toast after an upgrade clears the old protocol key and that script; nothing to do by hand.
- **Registration**: before the first toast the plugin performs a read-only check of `DisplayName`, optional `IconUri` and `CustomActivator` under `HKCU\Software\Classes\AppUserModelId\dsh-notify-me`, plus that CLSID's `LocalServer32` and the obsolete protocol key. When everything matches and the old protocol key is absent it reuses the registration and performs no `reg.exe` write. It writes only on first install, for missing or mismatched values (for example after the plugin path changes), or while the obsolete key still exists — and then only the missing or wrong values. The old `HKCU\Software\Classes\dsh-notify-me` protocol key is deleted once with `reg delete … /f` only when its existence was confirmed; the old VBS is removed only after that succeeds, and a refused delete counts as a failed registration for retry. If the read-only query fails or cannot be parsed, the code falls back to the full registration path so first-run availability is preserved. Every `reg.exe` call runs with `windowsHide`; all of this is current-user and needs no admin rights. "Never write again" holds only while those registry values remain and the plugin paths do not change; a reinstall, moved directory or registry cleanup triggers one new write. The toast is then booked into `ToastNotificationManager.History` by tag. Tokens are single-use and valid for 3 minutes; an action file is deleted once taken. Registration failures still log a warning with the failed subcommand and first stderr line, retry with the next toast after 5 minutes and cache only on success; meanwhile buttons and body clicks do not work and `debug().winNative.last` reports `ok:activation-unavailable`.
- **Why the route no longer splits on the build number**: Microsoft's own answer concedes that the fallback — dispatch protocol activations from the XML even though the unpackaged app implements no COM activator — was fixed only in the post-18967 preview branch and never reached the 19041 / 19045 servicing branch ([microsoft-ui-xaml#1939](https://github.com/microsoft/microsoft-ui-xaml/issues/1939)). The measurements agree: on 19045, with our own AUMID, the empty CLSID stub and a matching Start Menu shortcut all in place, clicking a button or the body still only dismissed the toast ([#41](https://github.com/chromoany/dsh-notify-me/issues/41)); the same on 22631 ([#74](https://github.com/chromoany/dsh-notify-me/issues/74)); only 26200 dispatched. The COM activator, by contrast, received the click on 19045, 22631 and 26200. Since 1.28.6 there is just that one route: no build-number guess, no bet on how lenient Windows is with unpackaged apps.
- **When it does not post**: outside the Windows desktop host, with `winToast.enabled: false`, without `powershell.exe`, or with the activator script missing (`reason` is `disabled` / `helper-missing`), the route reports `enabled: false` (`501`) and the page keeps its own buttonless notification — the same behaviour as before this change.
- **Turning it off**: add `winToast: { enabled: false }` to the `notify-me` entry in the profile's patch layer; all three alert kinds go back to the page's own notification (approvals without buttons).
- **Auto-dismiss and withdrawal**: native toasts are tracked by `trackToast()`: a plain toast closes after 5 s ("always close" / "never close" still apply), a buttoned approval carries no timer at all — it goes out with `scenario="reminder"`, so Windows does not fold it into Action Center after a few seconds, and it is withdrawn by `decidePending()` once answered, by the wait teardown when the approval is decided on another client (DSH Go over Remote / Relay), or by `withdrawToasts()` when you return to the page (unless "keep alerts when you come back" is on). A button-less alert takes the platform's own short duration, except under "never close", where it also goes out with `scenario="reminder"` and stays until dismissed or until you come back — the same semantics as the page channel.

Like the other routes, this one registers exactly one exact path and refuses everything else: anything but GET / POST is `405`, a non-loopback peer or an unlisted `Host` / `Origin` is `403`, a POST without the `x-dsh-notify-me-win: toast` header is `403`, and a body that is not a valid notification is `400`. The reply reports the delivery status only, never system information.

</details>

## Known limitations

**Runtime prerequisites**

- By default alerts only fire while the page is open (a background tab / minimized is fine; closing the tab stops it — inherent to a browser-layer plugin). With host-side fallback enabled you still get **external push** while the page is closed: it needs `hostFallback.enabled: true`, `gateway.target` (or `hostFallback.target`) and a mode-0600 credentials file in the profile, and the host process itself running.
- Notifications come through the browser, so notification permission must be granted; the first sound / toast after each page load needs one click on the page first; without permission only the sound and the title marker are left.
- System notification banners are drawn on the primary display only: Windows has no setting and Chromium no API to aim one at another monitor (on a multi-monitor setup the second screen never gets them). The only way across screens is external push to your phone (since 1.12.0 the page no longer draws an approval card).
- Config lives in browser `localStorage`: switching browsers / devices or clearing site data returns to the defaults (the Settings page restores them in one click).

**Platform differences**

- Quick-decision buttons need a Service Worker: `http://127.0.0.1` and `https` work, `http://192.168.x.x`-style LAN addresses do not; **the Desktop (`dsh-app://`) is tested and cannot register a Service Worker** (the host does not grant the `allowServiceWorkers` privilege): on Windows Desktop approval alerts are posted by the host as native toasts with real buttons (see [How Windows Desktop raises buttoned notifications](#how-windows-desktop-raises-buttoned-notifications)), while macOS Desktop falls back to a buttonless notification. When the host renders no notification buttons, the `bridge` field of `debug()` explains why, and nothing else is affected.
- **An installed window may show no buttons**: once the page is installed as an app (an Edge PWA), approval notifications may come without their buttons. A Service Worker registration that fails during a cold start leaves every later approval in that window on the button-less page channel (1.28.10 retries the registration once on the first approval that needs it); even a successful registration cannot prove from the page that the platform drew `actions`. So an installed window always gets the "open the notification to decide" sentence, while a tab with real buttons keeps its body unchanged. `debug()`'s `bridge` / `bridgeRetried` / `lastToastChannel` / `displayMode` tell the cases apart.
- **Windows has a single activation route**: on every build, button and body clicks land in the COM activator the AUMID carries, and from there in the same action directory with the same token and `decidePending()` (see [How Windows Desktop raises buttoned notifications](#how-windows-desktop-raises-buttoned-notifications)). `debug()`'s `winNative` says whether that channel is currently available.
- **A warm-up that misses is slower, but no longer shows a window**: with the activator warmed a click takes a dozen milliseconds; when the warm process was killed, is not ready yet (the host just started and the toast is clicked at once), or the registration was refused, the click falls back to the registry's `LocalServer32` command and the system starts conhost plus PowerShell — that one time waits out an ~0.85–0.95 s cold start, but still opens no console window (`conhost --headless`, [#76](https://github.com/chromoany/dsh-notify-me/issues/76)). While the host is alive, the warm process may stay up for up to 10 minutes (it exits when no new click arrives); when the host exits or dies the warm copy ends with it, and only the registry-started fallback has no host to watch and relies on the 10-minute idle exit. That residence is the trade between "a click never opens a console" and [#71](https://github.com/chromoany/dsh-notify-me/issues/71)'s "no resident PowerShell". Raising falls back to the PowerShell script on a machine with no .NET Framework compiler, 0.4–1 s slower than the compiled helper, with no loss of function.
- Windows caps a toast tag at 64 characters, and Chromium hands the platform the whole `n#<origin>#<tag>` string — the desktop page's `dsh-app://app` alone takes 16. The plugin sizes each tag against the current `location.origin` and, when it does not fit, keeps a readable prefix and swaps the tail for a short hash, so a tag seen through `debug()` may be shortened; if the platform still refuses one, its message lands in `debug().lastToastReject` and the settings test button reports it instead of claiming the toast was sent.
- On Desktop (Windows) a toast click can still fail to raise the window: when the target window is owned by a higher integrity level (elevated / UAC), sits on another virtual desktop, or has its foreground repeatedly stolen by another process, the host script answers `FOCUSED=0` and the route answers `202`, with the conversation switch intact (see [How the Desktop window gets raised](#how-the-desktop-window-gets-raised)). A window hidden to the tray with `SW_HIDE` is first `SW_SHOW`-ed since 1.21.0, so it no longer falls under this entry ([#40](https://github.com/chromoany/dsh-notify-me/issues/40)).
- Desktop (macOS / Linux) toast clicks rely on the `dsh://open` deep link: when the system has no `x-scheme-handler/dsh` registration, or the shell has no `second-instance` / `open-url` handling, the window will not raise. Measured to work on Linux; macOS is untested.
- macOS Desktop: the page's own `new Notification()` never reaches the Notification Centre (`Notification.permission` reads `granted` yet nothing shows), so the plugin posts through a host-spawned helper — the npm package ships it prebuilt as a universal binary, so no local build is needed; rebuild it with `bash macos/build.sh` if it goes missing (see [How macOS Desktop raises system notifications](#how-macos-desktop-raises-system-notifications)). Without the helper it falls back to the old behaviour, i.e. no system notification on Desktop; the settings page says "helper missing" and the test button says so too instead of claiming the alert was sent. The system-wide "When mirroring or sharing display" switch silences every notification — DisplayLink, Sidecar, a KVM switch, a virtual display, screen recording and actually sharing a meeting screen all trip it — and the plugin cannot see it; same entry. Approval buttons still do not render on the macOS desktop host; Windows Desktop posts a native toast with working buttons (see [How Windows Desktop raises buttoned notifications](#how-windows-desktop-raises-buttoned-notifications)).
- Android Chrome only allows a Service Worker in a secure context (`https` or `http://localhost`); opened from `http://192.168.x.x` the alert cannot be posted at all and only the sound and title marker are left, with `debug().bridge` / `debug().lastToastReject` saying why. Quick decisions being off does not cost you this path — plain and approval alerts both register that Service Worker themselves.
- "Traditional Chinese" and "Russian" are the plugin's own tables (the host language pack only has Simplified Chinese and English): each governs this plugin's alert copy, title marker and Settings page, while the rest of the host UI stays in the host's own language. Under `auto`, tags like `zh-TW` / `zh-HK` / `zh-MO` / `zh-Hant` all resolve to Traditional and a `ru` tag resolves to Russian.

**Alert content and timing**

- On `>= 0.1.6` (including `0.2.0-rc.2`, `0.2.1-rc.2`) host snapshots no longer provide `nodes`. When a completion alert lacks a snippet, the page asks the host through the same-origin `POST /__dsh-notify-me/reply-snippet` route, and the host reads the session log via `ctx.sessionQuery` for the last assistant message's opening 80 characters (collapsed to one line); Windows native toasts and page notifications both use that caption, while the macOS helper and relay still fill before sending on the host side. The route shares the local gate with the other host routes, accepts only `POST` and caps the body at 16 KiB; without the `sessionQuery` service, a failed read or an unreachable route it returns empty text, so the body keeps only the session label and the alert still fires.
- The title marker is written into `document.title` alongside the host: when the host recomputes the title the marker can be overwritten until the next alert event writes it again.
- "Stay quiet for the conversation on screen" is judged by whether the window is in front: covered by another app, switched to another app, or minimized all count as background; back in front or with fresh keyboard / mouse input it goes quiet again.
- The per-conversation mute mark lives in the host's `sidebar.session.row.leading` slot, and the host puts its status dots there while a session is running, so the mark is not rendered then — a running background job shows no crossed bell until it stops; the mute itself still applies.

**External push**

- Bounded by browser CORS: an endpoint that does not allow cross-origin degrades to "sent but unverifiable" (no-cors) and is labelled as such; Discord, Feishu, ServerChan, WxPusher and Telegram do allow cross-origin (Telegram answers `Access-Control-Allow-Origin: *`), so delivery to them is confirmed. DingTalk allows no CORS header at all and only accepts `application/json`, so a page cannot send to it — hence no DingTalk target type (relay it through your own box and use a custom target). A transient failure (network error, 5xx, 429) is retried on the backoff, and a delivery that still fails lands in the failure log; anything else stops at once, no retry. Forwarding is triggered only after the local alert has decided to fire, so an alert muted by the rules is never sent out either.
- The same-origin relay closes two of those gaps: a page reaching a gateway that wants authentication (the page POSTs to a same-origin route, the host adds the credentials and answers with the gateway's real status), and a completion alert that has no body (the host reads that session's log by `sessionId` and fills in the last reply before forwarding it to your gateway). The second one sends conversation content off the machine: only a request from loopback or the listener's own address reads the log, `relay.snippetLimit: 0` turns it off, and a request arriving on a public `Host` passes the gate but only forwards the page's own payload. What still holds: both the relay and the host-side fallback need the host process running (`dsh web` or the Desktop main process) — neither is a standalone daemon, so quitting the host stops both; on a host behind a proxy the gateway host has to be in `no_proxy`, or the delivery leaves through the proxy instead; the fallback only covers external push, so local toasts, sound, the title marker and the approval buttons still need the page; `pageLeaseMs: 0` is a debugging switch that gets an open page everything twice; and the relay path is a password, so keep it out of public records.

**Settings icon patch**

- The sidebar row icon relies on a DOM patch: the shell hard-codes an icon per section id and `settings.section` has no icon field, so the plugin can only swap that row's `<svg>` for a bell after the panel renders. It hinges on the host's current panel structure (`data-shortcut-modal="settings"` plus a label `<span>` inside the nav button); if DSH changes that structure it silently falls back to the default gear and nothing else is affected. The logo and naming decisions are in [brand/README.md](brand/README.md).

## Development

```sh
node --check lib/client.js
node --check lib/index.js
npm test                         # smoke-test (state machine) + host-route-test (host half) + page-bridge-test + host-fallback-test + relay-route-test + cordis-host-test + mac-notify-test + mac-notify-content-test + win-toast-test
npm pack --dry-run               # preview the published tarball
```

What each suite covers, plus the manual checks, lives in [testing.en.md](testing.en.md).

## Credits & how contributions land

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
<summary>Show</summary>

| Contributor | Contribution |
|:---:|:---|
| [@MengHsir](https://github.com/MengHsir) | [#1](https://github.com/chromoany/dsh-notify-me/issues/1): the report that approvals never alerted, which traced a stale `inject` to a never-applied entry (fixed in 1.1.4) |
| [@edision](https://github.com/edision) | [#2](https://github.com/chromoany/dsh-notify-me/issues/2): the report that approval/question/plan prompts never fired; the source had moved to `uiSession` (fixed in 1.1.6) |
| [@azy2](https://github.com/azy2) | [#3](https://github.com/chromoany/dsh-notify-me/issues/3): the device follow-up showing the 1.1.5 fix still failed under cordis 4 — `ctx.get()` was required (fixed in 1.1.6) |
| [@immofon](https://github.com/immofon) | [#4](https://github.com/chromoany/dsh-notify-me/issues/4): the macOS request; confirmed the plugin uses standard Web APIs only, so whether it works depends on the host |
| [@bakasbk](https://github.com/bakasbk) | [#5](https://github.com/chromoany/dsh-notify-me/issues/5): install rejected on `0.2.0-rc.1`; the peer range was widened (1.2.0) |
| [@XinAnzzZ](https://github.com/XinAnzzZ) | [#6](https://github.com/chromoany/dsh-notify-me/issues/6): the report that "needs you" stayed silent, pointing at the move to `uiSession.sessionStatus` (fixed in 1.2.0) |
| [@AgMahone](https://github.com/AgMahone) | [#7](https://github.com/chromoany/dsh-notify-me/pull/7): independent retest of host-generation compatibility (0.1.6+ / 0.2.0) |
| [@d0ublecl1ck](https://github.com/d0ublecl1ck) | [#8](https://github.com/chromoany/dsh-notify-me/pull/8): subagent session muting (`ignoreSubagent`) |
| [@EliteOtaku](https://github.com/EliteOtaku) | [#9](https://github.com/chromoany/dsh-notify-me/issues/9): the layer-by-layer trace of the desktop raise path plus a real-shell retest |
| [@Wh1stle05](https://github.com/Wh1stle05) | [#10](https://github.com/chromoany/dsh-notify-me/pull/10): alert sound sources (synth / custom file / system notification sound) |
| [@yanzhaohui1999](https://github.com/yanzhaohui1999) | [#13](https://github.com/chromoany/dsh-notify-me/issues/13) / [#14](https://github.com/chromoany/dsh-notify-me/pull/14): the idle-page CPU report across many sessions, and the fix |
| [@RiZhiZhaoYi](https://github.com/RiZhiZhaoYi) | [#12](https://github.com/chromoany/dsh-notify-me/issues/12): external forwarding (Discord / Bark / Gotify / webhook) |
| [@yuexian7](https://github.com/yuexian7) | [#17](https://github.com/chromoany/dsh-notify-me/issues/17): the phone-delivery request that brought Feishu / ServerChan / WxPusher |
| [@shrekcg](https://github.com/shrekcg) | [#16](https://github.com/chromoany/dsh-notify-me/pull/16): `idleMinutes` for away, `donePolicy` for "reply finished", `autoDismiss` for toasts |
| [@Donald-Yip](https://github.com/Donald-Yip) | #18 (issue deleted): Windows dropped >64-char notification tags and approval test toasts |
| [@thissensen](https://github.com/thissensen) | [#19](https://github.com/chromoany/dsh-notify-me/issues/19): the report that subagent sessions created by another plugin's wrapper get treated as standalone conversations and alert like them, which drew the line at "the check can only trust the host's `origin`" |
| [@dunxuan](https://github.com/dunxuan) | [#20](https://github.com/chromoany/dsh-notify-me/issues/20): the report that the on-screen conversation showed a placeholder instead of its title |
| [@unnamed42](https://github.com/unnamed42) | [#21](https://github.com/chromoany/dsh-notify-me/issues/21) / [#22](https://github.com/chromoany/dsh-notify-me/pull/22): the Linux deeplink raise failure report and patch (restored in 1.14.4) |
| [@LIEGU0317](https://github.com/LIEGU0317) | [#24](https://github.com/chromoany/dsh-notify-me/issues/24) / [#25](https://github.com/chromoany/dsh-notify-me/pull/25) / [#29](https://github.com/chromoany/dsh-notify-me/issues/29) / [#30](https://github.com/chromoany/dsh-notify-me/pull/30): the host fallback and same-origin relay modules (1.15.0), plus the fix for the fallback ignoring the forwarding switch (1.19.0) |
| [@ekexium](https://github.com/ekexium) | [#23](https://github.com/chromoany/dsh-notify-me/issues/23): the per-conversation mute request (1.16.0) |
| [@AomiRaku](https://github.com/AomiRaku) | [#26](https://github.com/chromoany/dsh-notify-me/issues/26): the mute bell covering titles; now hideable, plus a context-menu entry (1.18.0) |
| [@Matthew-Laplace](https://github.com/Matthew-Laplace) | [#27](https://github.com/chromoany/dsh-notify-me/issues/27) / [#28](https://github.com/chromoany/dsh-notify-me/pull/28): the `keepOnReturn` proposal and minimal implementation, plus the one-switch foreground preset (1.19.0) |
| [@xty13114150041](https://github.com/xty13114150041) | [#31](https://github.com/chromoany/dsh-notify-me/issues/31) / [#32](https://github.com/chromoany/dsh-notify-me/pull/32): the macOS page-notification investigation and host helper (1.19.0) |
| [@Inh-ui](https://github.com/Inh-ui) | [#33](https://github.com/chromoany/dsh-notify-me/issues/33): approval toasts without buttons, and the source-level finding that Electron drops `actions` (1.19.0) |
| [@sakurakugu](https://github.com/sakurakugu) | [#34](https://github.com/chromoany/dsh-notify-me/pull/34): the relay's custom JSON body template (1.20.0); [#52](https://github.com/chromoany/dsh-notify-me/pull/52): filling a completion's missing body from the session log (1.24.0) |
| [@AlbertDope](https://github.com/AlbertDope) | [#36](https://github.com/chromoany/dsh-notify-me/issues/36): root cause and fix verification for `800A004C` under non-ASCII usernames (1.20.1) |
| [@yangmin19990201-crypto](https://github.com/yangmin19990201-crypto) | [#37](https://github.com/chromoany/dsh-notify-me/issues/37): an independent reproduction and root-cause cross-check of the same `800A004C` (1.20.1) |
| [@TianqiCai](https://github.com/TianqiCai) | [#38](https://github.com/chromoany/dsh-notify-me/pull/38): macOS not switching conversations when a foreground toast is clicked (landed in 1.21.0) |
| [@MVennn](https://github.com/MVennn) | [#40](https://github.com/chromoany/dsh-notify-me/issues/40): native approval toasts not raising minimized/tray windows, with the trace (fixed in 1.21.0) |
| [@fgql](https://github.com/fgql) | [#41](https://github.com/chromoany/dsh-notify-me/issues/41) / [#42](https://github.com/chromoany/dsh-notify-me/issues/42): approval toast buttons not dispatching, and the desktop window sinking on every raise (1.21.2–1.21.4); [#71](https://github.com/chromoany/dsh-notify-me/issues/71): a hidden `powershell.exe` activator survived the tray exit on Windows 10, with the cause pinned to `PostQuitMessage` posting to the timer's thread-pool thread (fixed in 1.28.4) |
| [@you9you](https://github.com/you9you) | [#43](https://github.com/chromoany/dsh-notify-me/pull/43): the report and first patch for the page holding an output device after Sound is off (landed in 1.21.5) |
| [@Mz135mz](https://github.com/Mz135mz) | [#44](https://github.com/chromoany/dsh-notify-me/issues/44): the report and two-way bisect of the client half never applying (fixed in 1.21.6) |
| [@01101sam](https://github.com/01101sam) | [#45](https://github.com/chromoany/dsh-notify-me/pull/45) / [#46](https://github.com/chromoany/dsh-notify-me/pull/46): diagnosing the false "reply finished" alert between Goal rounds plus a first patch; Telegram external push (taken in 1.22.0) |
| [@CheungPuiKwan](https://github.com/CheungPuiKwan) | [#49](https://github.com/chromoany/dsh-notify-me/issues/49) / [#50](https://github.com/chromoany/dsh-notify-me/pull/50): tracing why the macOS alert showed only the conversation name, plus a patch that lifts it into the subtitle and lets the host caption the reply (taken in 1.23.0) |
| [@wx233Github](https://github.com/wx233Github) | [#51](https://github.com/chromoany/dsh-notify-me/issues/51): reporting and reproducing Android Chrome's `Illegal constructor` on `new Notification()`, plus a Service Worker fallback patch (fixed in 1.23.0) |
| [@HowardXue7790](https://github.com/HowardXue7790) | [#53](https://github.com/chromoany/dsh-notify-me/issues/53) / [#54](https://github.com/chromoany/dsh-notify-me/issues/54): the reports that approval toasts collapse within seconds on Windows ("never auto-close" failing too) and that clicking a button opens the Microsoft Store, each pointing straight at the timer and the VBS line (fixed in 1.25.0) |
| [@dsadw](https://github.com/dsadw) | [#55](https://github.com/chromoany/dsh-notify-me/issues/55) / [#56](https://github.com/chromoany/dsh-notify-me/pull/56): the request for a taskbar / Dock unread badge and the first implementation (adopted in 1.25.0, counted per conversation) |
| [@blue-bottle](https://github.com/blue-bottle) | [#57](https://github.com/chromoany/dsh-notify-me/issues/57): the report that the muted-session list empties itself after a desktop restart, with LevelDB evidence showing the writes were fine and the read at startup was at fault; it pointed at `MUTED_MAX` being declared after `readConfig()` in 1.17.0 (fixed in 1.18.0) |
| [@ceh-ylhy](https://github.com/ceh-ylhy) | [#58](https://github.com/chromoany/dsh-notify-me/issues/58): first-hand measurements and a fix proposal for dead approval buttons on Windows 10 (fixed in 1.26.0, including corrections to the interface IID and the `LPWStr` marshaling); [#67](https://github.com/chromoany/dsh-notify-me/issues/67): measurements of the "reply finished" cue losing its second note, and a patch that ends the cue on the audio clock (fixed in 1.28.0) |
| [@aleXela17](https://github.com/aleXela17) | [#59](https://github.com/chromoany/dsh-notify-me/issues/59) / [#60](https://github.com/chromoany/dsh-notify-me/pull/60) / [#61](https://github.com/chromoany/dsh-notify-me/issues/61) / [#63](https://github.com/chromoany/dsh-notify-me/pull/63): the Russian UI, notification copy and the full five-locale wiring (merged in 1.27.0), plus the proposal to read English for a UI language the plugin has no pack for (fixed in 1.27.1), plus a readability rewrite of the Russian README and a clearer label for the smart done-policy (#63), plus the 1.28.x Russian wording sync (#69) |
| [@YellowRandy](https://github.com/YellowRandy) | [#62](https://github.com/chromoany/dsh-notify-me/issues/62): the stuck test badge and the dockBadge / master switches that did not repaint on 1.26.0, plus the static analysis that pointed at `setCfg(setConfigLocal(...))` (fixed in 1.27.2, together with the clear path for hosts without `clearAppBadge`) |
| [@Yan-Jack-jie](https://github.com/Yan-Jack-jie) | [#64](https://github.com/chromoany/dsh-notify-me/pull/64): the report that button-less alerts ("needs you", "reply finished") never appear on the packaged Windows shell, the root cause (the shell never registers its own AppUserModelID), and a patch (picked up in 1.28.0, plus click-to-raise, falling back to the page channel when the host refuses, and a persistent "never close" toast) |
| [@SummerRay160](https://github.com/SummerRay160) | [#66](https://github.com/chromoany/dsh-notify-me/issues/66): the Windows icon is DSH's black whale and disappears on dark toasts, pointing out that it is the page favicon while the package ships no image at all, plus `debug().lastToastReject` and `api.test()` still claiming delivery when notifications are not permitted (fixed in 1.28.0) |
| [@No0-machine](https://github.com/No0-machine) | [#72](https://github.com/chromoany/dsh-notify-me/issues/72): after the same approval was decided on the phone (DSH Go over Remote), the desktop's native approval toast stayed up until it timed out; steps to reproduce, and the note that only a click on the page withdrew it (fixed in 1.28.4) |
| [@abworks-dev](https://github.com/abworks-dev) | [#73](https://github.com/chromoany/dsh-notify-me/issues/73): the default install's `host-bridge` probe putting a 404 in DevTools every 60 seconds, and the proposal to answer a bodyless 204 while the bridge is closed (fixed in 1.28.5) |
| [@baolang00](https://github.com/baolang00) | [#74](https://github.com/chromoany/dsh-notify-me/issues/74): approval-toast button clicks doing nothing on Windows 11 23H2 (22631), with event-log, action-directory and before/after evidence that pointed at the build split itself (fixed in 1.28.6) |
| [@lhy1111](https://github.com/lhy1111) | [#75](https://github.com/chromoany/dsh-notify-me/issues/75): diagnosis of every notification being silenced while macOS mirrors or shares the display — `usernoted` logs the delivery, `donotdisturbd` suppresses it with reason `display shared`, with a 356-vs-91 before/after count; plus the finding that a helper built after the host started was never recognized and `lsregister` never ran (fixed in 1.28.7) |
| [@msTemp001](https://github.com/msTemp001) | [#76](https://github.com/chromoany/dsh-notify-me/issues/76): reported the visible PowerShell window every button toast left behind when Windows Terminal is the default terminal on Win11, with a two-machine control comparison (non-zero `MainWindowHandle` under WT, zero under conhost) that pinned the root cause on `-WindowStyle Hidden` never reaching the Terminal delegation; also measured that `conhost --headless` swallows stdout/stderr, so it only fits processes that write no stdio (fixed in 1.28.8) |
| [@dawn2766](https://github.com/dawn2766) | [#77](https://github.com/chromoany/dsh-notify-me/issues/77): reported the console window and the slow jump when clicking a notification, plus the "a week ago this did not happen" regression point that led back to the COM activator path added in 1.28.6 (fixed in 1.28.8); [#79](https://github.com/chromoany/dsh-notify-me/issues/79): reproduced how alerts stop entirely once the sidebar opens a plugin page while "current conversation only" is on, which led to the host's `mainView` retention (fixed in 1.28.9) |
| [@wpz1212ccl](https://github.com/wpz1212ccl) | [#78](https://github.com/chromoany/dsh-notify-me/pull/78): measured the activator along the real click path (1247–1469 ms cold, 19 ms warm) and proposed warming the same CLSID server with `windowsHide` before posting a toast, with a patch; this repo built its own version (`conhost --headless` plus a native raise helper) and did not merge it (shipped in 1.28.8) |
| [@glvaper](https://github.com/glvaper) | [#80](https://github.com/chromoany/dsh-notify-me/issues/80): reported that approval notifications lose their approve / reject buttons once the page is installed as an Edge app (PWA), with Windows / Edge / DSH versions and the "fine in a tab, gone after install" comparison, and offered to test a branch (fixed in 1.28.9); [#82](https://github.com/chromoany/dsh-notify-me/issues/82): the same absence on the Computer Use application consent, still button-less for the whole window after #80 — which led to the registration never being retried (fixed in 1.28.10) |
| [@Enough1122](https://github.com/Enough1122) | [#84](https://github.com/chromoany/dsh-notify-me/issues/84): 1.28.10 would not install on `0.3.0-alpha.1`, with the host gate message quoted and a static comparison showing the two files identical (fixed in 1.28.11) |
| [@abworks-dev](https://github.com/abworks-dev) | [#85](https://github.com/chromoany/dsh-notify-me/pull/85): an injection-based read for 0.3.0, and the finding that real cordis returns a fresh traceable proxy from every `ctx.get`, so identity checks keep re-binding the subscription and re-announcing the same completion (1.28.11 adopts the diagnosis; reads by full service name instead) |
| [@AlbertDope](https://github.com/AlbertDope) | [#86](https://github.com/chromoany/dsh-notify-me/issues/86): an independent report on `0.3.0-rc.1` where the plugin does not load and the notification buttons plus the settings entry disappear together (same cause as #84, fixed in 1.28.11) |
| [@YiWanZhouer](https://github.com/YiWanZhouer) | [#87](https://github.com/chromoany/dsh-notify-me/pull/87): the same `ctx.get("uiSession.sessionStatus")` fix, an isolated `0.3.0-rc.1` verification, and an end-to-end nested-service case on real cordis (the case is adopted in 1.28.11, with thanks) |
| [@IronManCantFix](https://github.com/IronManCantFix) | [#88](https://github.com/chromoany/dsh-notify-me/issues/88): asked whether macOS requires building the app yourself, which led to shipping the prebuilt universal helper in the npm package (1.28.12) |
| [@xdedss](https://github.com/xdedss) | [#89](https://github.com/chromoany/dsh-notify-me/issues/89): proposed a "never" option for reply-finished alerts in Settings (1.28.13) |
| [@ttxs69](https://github.com/ttxs69) | [#92](https://github.com/chromoany/dsh-notify-me/pull/92): traced missing fallback alerts on self-hosted Bark servers (no CORS / OPTIONS route, no raw JSON body on its V1 handler) and patched the opaque fallback to send a form |
| [@JackyIsJacky](https://github.com/JackyIsJacky) | [#93](https://github.com/chromoany/dsh-notify-me/issues/93): asked for a way to tell which conversations in multiple workspaces are waiting, leading to the Pending page in the sidebar |
| [@magirisyang](https://github.com/magirisyang) | [#94](https://github.com/chromoany/dsh-notify-me/issues/94) / [#95](https://github.com/chromoany/dsh-notify-me/pull/95): reported the active conversation missing from the Windows taskbar badge once the window loses focus or is minimized, and patched badge accounting on focus, visibility and idle changes |
| [@DevilSpiderX](https://github.com/DevilSpiderX) | [#97](https://github.com/chromoany/dsh-notify-me/issues/97): reported that external message templates were single-line fields, and suggested a full-width multiline editor preserving line breaks through delivery |
| [@joyatcloudfall](https://github.com/joyatcloudfall) | [#96](https://github.com/chromoany/dsh-notify-me/issues/96): Reported the native helper authorization error on macOS 27.2.1 with direct invocation and system logs |
| [@ygttygtt](https://github.com/ygttygtt) | [#96](https://github.com/chromoany/dsh-notify-me/issues/96#issuecomment-8175671892): Reproduced the authorization prompt being cut off by the 20-second helper timeout, verified recovery after re-signing, and proposed the longer wait and `not-authorized` guidance (fixed in 1.28.21) |
| [@sryimnoob123](https://github.com/sryimnoob123) | [#99](https://github.com/chromoany/dsh-notify-me/issues/99): Reported the peer version gate on DSH 0.4.0-alpha.1 |
| [@immofon](https://github.com/immofon) | [#100](https://github.com/chromoany/dsh-notify-me/issues/100): Requested support for DSH `0.4.0-alpha.1` (1.28.17) |
| [@aiyinduiwoxiao](https://github.com/aiyinduiwoxiao) | [#101](https://github.com/chromoany/dsh-notify-me/issues/101): Reported premature parent alerts while subagents were running, provided an event timeline and suggested a fix (1.28.19) |
| [@stvsl](https://github.com/stvsl) | [#102](https://github.com/chromoany/dsh-notify-me/issues/102): Asked for a declared DSH plugin icon so the Plugin Manager stops falling back to the default placeholder (1.28.20) |
| [@a452149367-ops](https://github.com/a452149367-ops) | [#103](https://github.com/chromoany/dsh-notify-me/issues/103) / [#104](https://github.com/chromoany/dsh-notify-me/pull/104): Reported and fixed archived conversations still appearing in Pending, the app badge and alerts, and opening them landing on a blank conversation (1.28.20) |
| [@C-Joe1](https://github.com/C-Joe1) | [#105](https://github.com/chromoany/dsh-notify-me/pull/105): Proposed and implemented read-only verification and on-demand updates for Windows Toast activation registration, avoiding a registry rewrite on the first toast after every launch when it is already in place (1.28.22) |
| [@yidasanqian](https://github.com/yidasanqian) | [#106](https://github.com/chromoany/dsh-notify-me/issues/106): Reported and traced the stale Dock badge and Pending count after reading a side chat. (1.28.23) |
| [@Lizi-git-hub](https://github.com/Lizi-git-hub) | [#107](https://github.com/chromoany/dsh-notify-me/issues/107) Suggested muting an entire workspace. (1.29.0) |
| [@YiHui-Liu](https://github.com/YiHui-Liu) | [#108](https://github.com/chromoany/dsh-notify-me/issues/108) Reported and traced incorrect badge and Pending counts from silent Mnemon reviews. (1.29.0) |
| [@xu-weili](https://github.com/xu-weili) | [#109](https://github.com/chromoany/dsh-notify-me/issues/109) / [#110](https://github.com/chromoany/dsh-notify-me/pull/110) Reported missing notification banners on Windows 10, submitted a fix and verified that the Reject button sent the decision back to DSH. (1.29.1) |

</details>

Attribution policy: external PRs are landed as maintainer commits — the original commit is not reused and no Co-authored-by trailer is added, so GitHub's contributors graph lists the maintainer only and contributors are credited above.

## Star History

<details>
<summary>Show the Star History chart</summary>

<a href="https://www.star-history.com/?repos=chromoany%2Fdsh-notify-me&type=timeline&legend=bottom-right">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&theme=dark&legend=bottom-right" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&legend=bottom-right" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=chromoany/dsh-notify-me&type=date&legend=bottom-right" />
 </picture>
</a>

</details>

## License

MIT — see [LICENSE](../LICENSE).
