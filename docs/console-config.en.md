# Advanced console configuration

The Settings page is the first entry point; to script or bulk-edit preferences, or to reset them, the config lives in `localStorage` (`dshNotifyMe.config`) and can be adjusted live from the console:

<details>
<summary>Console API and storage reference</summary>

```js
window.__dshNotifyMe.config                       // view current config
window.__dshNotifyMe.setConfig({
  enabled: true,           // false = disable all reminders (master switch)
  language: "auto",        // 'auto' follow the UI | 'zh' Simplified Chinese | 'zh-TW' Traditional Chinese | 'en' English | 'ru' Russian
  attentionHiddenOnly: false, // true = don't alert "needs you" while the page is visible
  currentHiddenOnly: true,    // true = waits in the conversation on screen keep only the title marker (replayed once away)
  donePolicy: "background",   // "reply finished" policy: 'background' only when away (window not in front / page hidden / idle timeout; not while you are using the page, regardless of panel) | 'smart' quiet only for the open one | 'always' always alert | 'never' never alert
  idleMinutes: 3,             // minutes without keyboard/mouse input before "away" counts (0 = turn the idle rule off)
  autoDismiss: "present",     // toast auto-dismiss (the timer only; leftovers are withdrawn once you are back unless keepOnReturn is true): 'present' keep while away | 'always' always close | 'never' never close
  keepOnReturn: false,        // false = withdraw the leftovers when you come back; true = keep them until you dismiss or click Close
  ignoreSubagent: true,       // true = no alerts for background subagent sessions (the open one still alerts)
  mutedSessions: [],          // session ids muted per conversation (written by the sidebar bell or the right-click menu, survives reloads)
  mutedWorkspaces: [],        // muted workspace IDs, independent of individual session mutes
  muteRowButton: true,        // true = show the mute bell in the row hover strip; false = right-click menu only (a muted row keeps its bell)
  sound: true,                // sound switch (also governs the "system notification sound" mode)
  soundDone: "synth",         // "reply finished" sound source: 'synth' built-in | 'custom' picked file | 'system' OS notification sound
  soundAttention: "synth",    // "needs you" sound source, same values
  volume: 0.5,                // volume 0..1
  autoFocus: true,            // a toast click returns to the conversation that raised it
  quickActions: true,         // Approve / Reject buttons on approval toasts
  hostEnv: "auto",            // runtime: 'auto' detect | 'desktop' force the app | 'web' force the browser
  externalEnabled: false,     // external forwarding master switch (default off: no endpoint, nothing is sent)
  externalAttention: true,    // forward "needs you" (exactly the same trigger rules as local alerts)
  externalDone: true,         // forward "reply finished"
  externalRetryDelays: [2000, 6000], // backoff for retryable failures (ms, with jitter; [] = send once)
  externalTargets: []         // push targets, see the field notes below
})
// Target shape: {id, type, url, secret?, token?, uid?, botToken?, chatId?, template?, enabled?}
// type: 'discord' | 'bark' | 'gotify' | 'feishu' | 'serverchan' | 'wxpusher' | 'telegram' | 'custom'
// token/uid only for wxpusher (its URL is fixed to the official endpoint); botToken/chatId only for
// telegram (its URL is built from the token); secret signs Feishu bodies
// and custom HMAC headers; template is optional ({{title}} {{body}} {{event}} {{time}} {{session}});
// enabled:false disables that one target
window.__dshNotifyMe.resetConfig()                // restore defaults (also drops any picked audio files)
window.__dshNotifyMe.decide("approval:3", "allowed-once")  // programmatic decision: "allowed-once" | "rejected"
window.__dshNotifyMe.testExternal()               // explicit outbound test to valid targets; resolves {sent, unverified, failed, statuses}
```

> **External-test switch boundary:** the settings page's "Send test notification" needs the "Enable reminders" and "External notifications" master switches on, but ignores the two per-kind forwarding switches. The console `testExternal()` call is an explicit test: with valid configured targets it sends to them even when those master switches are off; with no valid targets it sends nothing. Ordinary `test("done")` / `test("attention")` / `test("approval")` calls only test local alerts and never forward externally.

> The "Alert in the foreground too" row at the top of the "When to alert" card on the Settings page is not its own config key: it is a derived view of `attentionHiddenOnly: false`, `currentHiddenOnly: false` and `donePolicy: "always"`. Changing any of the three on its own moves the row too; turning it off restores `attentionHiddenOnly: false`, `currentHiddenOnly: true` and `donePolicy: "background"`.

> Picked audio files do not live in `dshNotifyMe.config`: each kind gets its own key (`dshNotifyMe.sound.done` / `dshNotifyMe.sound.attention`, holding a `{name, size, data}` data URL), because one file inflates by ~1.37× once turned into a data URL and would slow down every config read. `resetConfig()` clears both keys along with the config.
>
> To confirm which source is actually in effect, check `soundDone` / `soundAttention` and `customSoundDone` / `customSoundAttention` in `window.__dshNotifyMe.debug()`.
>
> `macNotify` is profile-patch config on the `- id: notify-me` entry rather than a page preference in `localStorage`: `macNotify: { enabled: false }` turns native macOS Desktop notifications off, `macNotify: { appPath: "/path/to/DSH Notify.app" }` points at a helper built elsewhere (the bundled one is the default). `debug().macNative` says whether this page uses that channel; `debug().macNativeLast` is the last delivery result.

> `winToast` is likewise profile-patch config: `winToast: { enabled: false }` turns off the native Windows toasts the host posts (approvals with real Approve / Reject buttons, "needs you" and "reply finished" without buttons) and falls back to the page's own notification channel for all three (approvals without buttons). Before the first native notification the host performs a read-only check of the toast identity, `IconUri` and `CustomActivator` under `HKCU\Software\Classes\AppUserModelId\dsh-notify-me` and of that CLSID's `LocalServer32` (it writes the clicked action back to this machine and starts nothing). When the values match and the old protocol key is absent, no registry write happens; missing or mismatched values are repaired individually. The protocol handler older versions registered under `HKCU\Software\Classes\dsh-notify-me` is removed once, only when its existence is confirmed; a failed read falls back to the full registration path. No admin rights are needed, and installs that never raise these alerts — or that only run the local `dsh-app://` page — never trigger the registration. `debug().winNative` says whether this page uses that channel; `debug().winNativeLast` is the last delivery or action result.

> `debug().hostBridge` is the read-only snapshot of host coordination: `state` (`idle` the probe has not answered yet; `active` the host has a fallback and this page is holding the lease with its heartbeat; `unavailable` the host is there but offers no fallback, which is what a stock install looks like — a 204 from a current host and an unregistered 404 from an older one both count here and are not a fault; `error` the host answered nothing usable, or the gate refused this page outright), `leaseMs` (the lease the host granted, in milliseconds), `relayEnabled` and `relayPath` (the relay route, when the host enabled one), `relayUpstreamHost` / `relayUpstreamPath` (the gateway endpoint the fold matches), `lastReason` (why the last probe failed — `bad-host` / `cross-origin` / `http-403` — and `null` when it was not a fault), and `lastProbeAt` / `lastBeaconAt` (the last probe and the last heartbeat, as ISO strings or `null`). A gate refusal reads as `error` rather than as "off", because it is a configuration the user can fix: add this page's origin to the top-level `allowedOrigins` of the `- id: notify-me` entry in the profile.

</details>

---

[← Back to README](README.en.md)
