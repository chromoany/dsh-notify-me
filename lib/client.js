// dsh-notify-me — browser half (client plugin bundle).
//
// Loaded by dsh-client-modules at /plugins/dsh-notify-me/client.js and
// executed through the vendored cordis Loader's lazy-CJS module table
// (window.__ModuleLoader__.load). The factory body is plain CJS with
// require() resolved against the shell's module table — the same shape the
// shipped ui-* packages' tsdown bundles emit. react is part of the platform
// base, so require("react") resolves to the shell-seeded instance (same as
// every shipped ui-* bundle); the settings page is skipped when react or the
// slots/locale services are absent, keeping the reminder core self-contained.
//
// What this plugin does (all client-side, no settings transport needed):
//   - watches two services, because pending interactions and the running bit
//     have different owners on current hosts:
//       * "uiSession" -> the pending-interaction source, whose *store* changed
//         shape once and is therefore read through one adapter:
//           - DSH 0.1.2-alpha.2 .. 0.1.5-rc.3: `pendingInteractions`, a
//             Map<sessionId, interaction> whose values carry kind
//             'approval' | 'plan-review' | 'question' (the controller snapshots
//             stopped carrying `pending` in 0.1.2-alpha.2, so that store was the
//             only live source back then);
//           - DSH 0.1.6-alpha.2 and later (including 0.2.0-rc.2):
//             `sessionStatus`, a Map<sessionId, {running, pendingInteraction,
//             completionUnread}>; the old store is gone, so this is the only
//             live source on those hosts.
//         Both are resolved through ctx.get() — cordis throws on a plain
//         ctx.uiSession read for any name absent from the plugin's inject map;
//       * "sessions" -> the selected session's ConversationSnapshot (running)
//         and the session-list summaries of every other session (running /
//         completed), which carry the "reply finished" edge on every version.
//         The host's completion-unread level flag backs that edge up and owns
//         the "完成未读" title marker: `sessionStatus.completionUnread` on
//         0.1.6+ (armed when a background session finishes, cleared when it is
//         opened / re-runs / disappears), the list row's `completed` reminder
//         bit on older hosts. The edge path stays the reporter for the on-screen
//         session (its snippet comes from the face snapshot); the two views of
//         one completion are collapsed by reportDone's short dedupe window.
//         The selected ("current") session is read from the list snapshot's
//         `current` field where it exists (<= 0.1.5-rc.3) and otherwise derived
//         from the mainView retention count (0.1.6+, the way the shipped
//         DocumentTitle / ui-session pick it);
//   - mutes background subagent child sessions by default
//     (config.ignoreSubagent): DSH lists them as ordinary rows carrying
//     `origin: 'subagent'`, but their waits and finish edges are steps of the
//     parent conversation's turn. The subagent session the user has open is not
//     muted — it is on screen like any other conversation and alerts by the
//     normal rules;
//   - fires a Windows desktop Notification (+ optional sound) when the agent
//     needs the user's input — pending interaction kinds 'approval',
//     'plan-review' or 'question' — and when a reply/turn finishes;
//   - quick-decides approvals from the toast itself (option, on by default):
//     approval notifications carry 同意/拒绝 action buttons and one click on a
//     button settles the request through the interaction's own
//     answer('allowed-once' | 'rejected') — the exact verb the in-page approval
//     card uses. Action buttons only exist on persistent notifications, so this
//     file is dual-context: registered as a Service Worker as well, whose
//     notificationclick relays the chosen button back to this page (broadcast +
//     client postMessage) and, on a body click, raises exactly one window
//     (client.focus()) and routes the conversation switch to that window alone. Where a worker cannot run (insecure context, no
//     bundle URL) the plugin degrades to today's plain toast;
//   - registers a "通知提醒 / Notify me" page into DSH Settings
//     (settings.section slot) exposing an on/off master switch, per-event
//     toggles, volume and the notification language (follow-interface /
//     Simplified Chinese / Traditional Chinese / English);
//   - preferences persist in localStorage (origin-scoped, like other
//     third-party client plugins) and are tweakable on window.__dshNotifyMe.

// One file, two jobs. The DSH module loader evaluates this script in the page
// (registering the factory below), and the very same served bytes are also
// registered as the plugin's Service Worker — see the bridge at the bottom of
// this wrapper.
(function (root) {
    if (!root) return;

    // ─────────────────────────────── icon ────────────────────────────────
    // Every page-channel toast used to point at the DSH shell's own favicon.
    // On a desktop shell that file is the app mark — a black whale on black,
    // which disappears inside a dark notification — and the npm package shipped
    // no image of its own (issue #66). The host half serves the plugin's bell
    // (assets/toast-icon.png, transparent ground) on this path instead; the
    // Windows native channel uses the same file through its IconUri.
    var NOTIFY_ICON_PATH = "/__dsh-notify-me/icon.png";

    // ──────────────── service-worker half (notification bridge) ────────────
    var BRIDGE_CHANNEL = "dsh-notify-me:bridge";
    // A real Service Worker global is the only context with a registration and
    // no document; the page (and any test harness) never matches.
    function isServiceWorkerScope(g) {
      return !!g && typeof g.registration === "object" && g.registration !== null &&
        typeof g.addEventListener === "function" && typeof g.document === "undefined";
    }
    // The worker never decides anything: it only relays which button was
    // clicked to the page that owns the pending interaction. Both a
    // BroadcastChannel and a direct client postMessage are used — the channel
    // covers every same-origin page, the postMessage covers environments where
    // the worker cannot open one.
    function installNotificationBridge(g) {
      function relay(msg) {
        try {
          if (typeof g.BroadcastChannel === "function") {
            var ch = new g.BroadcastChannel(BRIDGE_CHANNEL);
            ch.postMessage(msg);
            try { ch.close(); } catch (e) {}
          }
        } catch (e) {}
        try {
          if (g.clients && typeof g.clients.matchAll === "function") {
            g.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
              for (var i = 0; i < list.length; i++) {
                try { list[i].postMessage(msg); } catch (e) {}
              }
            }, function () {});
          }
        } catch (e) {}
      }
      // One relayed click; `navigate` says whether the receiving page may
      // steer its window (raise it + switch to the alerted conversation).
      function clickMsg(base, navigate) {
        return {
          source: base.source,
          type: base.type,
          action: base.action,
          key: base.key,
          sessionId: base.sessionId,
          navigate: navigate
        };
      }
      // A body click means "take me there", and both halves of that request are
      // this handler's job. The window raise belongs here because only a
      // notificationclick carries the click's user activation — the page-side
      // window.focus() a plain relay triggers afterwards can lose the OS
      // foreground race and leave DSH behind other windows. So exactly one
      // window client is picked (a visible one first), that client alone gets
      // `navigate: true` plus the focus() call, and every other recipient gets
      // `navigate: false` and stays put: several open DSH tabs must not fight
      // over focus or all switch their own conversation at once. Buttons stay
      // hands-off — deciding from the toast must not drag a window up. The
      // `data.focus` flag (the autoFocus setting at show time) keeps the
      // "off = clicking does nothing" promise even though a worker cannot read
      // the page's config; toasts from older versions carry no flag and keep
      // the previous best-effort behavior.
      function deliverClick(base, wantsFocus) {
        var send = function (list) {
          list = list || [];
          var best = null;
          if (wantsFocus) {
            for (var i = 0; i < list.length; i++) {
              var c = list[i];
              if (!c || typeof c.postMessage !== "function") continue;
              if (c.visibilityState === "visible") { best = c; break; }
              if (!best) best = c;
            }
          }
          for (var j = 0; j < list.length; j++) {
            try { list[j].postMessage(clickMsg(base, wantsFocus && list[j] === best)); } catch (e) {}
          }
          try {
            if (typeof g.BroadcastChannel === "function") {
              var ch = new g.BroadcastChannel(BRIDGE_CHANNEL);
              ch.postMessage(clickMsg(base, false));
              try { ch.close(); } catch (e) {}
            }
          } catch (e) {}
          if (best && typeof best.focus === "function") {
            try {
              var fp = best.focus();
              if (fp && typeof fp.then === "function") fp.then(null, function () {});
            } catch (e) {}
          }
        };
        try {
          if (g.clients && typeof g.clients.matchAll === "function") {
            var p = g.clients.matchAll({ type: "window", includeUncontrolled: true });
            if (p && typeof p.then === "function") {
              p.then(send, function () { relay(clickMsg(base, wantsFocus)); });
              return;
            }
          }
        } catch (e) {}
        relay(clickMsg(base, wantsFocus));
      }
      g.addEventListener("notificationclick", function (event) {
        try {
          var n = event.notification;
          var data = (n && n.data) || {};
          var action = event.action || "";
          var base = {
            source: "dsh-notify-me",
            type: "notification",
            action: action,
            key: data.key || null,
            sessionId: data.sessionId || null
          };
          try { if (n && typeof n.close === "function") n.close(); } catch (e) {}
          var run = action
            ? function () { relay(base); }
            : function () { deliverClick(base, data.focus !== false); };
          if (typeof event.waitUntil === "function") {
            event.waitUntil(Promise.resolve().then(run));
          } else {
            run();
          }
        } catch (e) {}
      });
    }
    if (isServiceWorkerScope(root)) { installNotificationBridge(root); return; }
    if (!root.__ModuleLoader__ || typeof root.__ModuleLoader__.load !== "function") return;

    root.__ModuleLoader__.load({
      id: "dsh-notify-me",
      factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    // react is externalized into the loader module table; never required by
    // the reminder core, only by the optional Settings page.
    var React = null;
    try { React = require("react") || null; } catch (e) { React = null; }
    // The Session menu row uses the host's own menu primitive so it looks like
    // the shipped rows instead of an unstyled button. It is a platform seed
    // module the loader resolves for every Module Loader plugin, not a package
    // dependency (issue #26); a host that does not seed it leaves this null and
    // the row falls back to a local role="menuitem" button.
    var UI_PRIMITIVES = null;
    try { UI_PRIMITIVES = require("@deepseek-ai/dsh-client-ui-primitives") || null; } catch (e) { UI_PRIMITIVES = null; }

    // ───────────────────────── configuration ─────────────────────────
    var LS_CONFIG = "dshNotifyMe.config";
    var DEFAULTS = {
      enabled: true, // master switch: off = no toast/sound/title marker at all
      // language of the notification copy: 'auto' follows the DSH UI locale
      // (a Traditional Chinese tag picks 'zh-TW'), 'zh' / 'zh-TW' / 'en' pin
      // Simplified Chinese / Traditional Chinese / English.
      language: "auto",
      // Which host environment this page runs in: 'auto' detects from the page
      // protocol (dsh-app:// = the packaged DSH Desktop shell), 'desktop' and
      // 'web' force it. The desktop needs its own raise path (raiseWindow
      // below) and cannot carry quick-decision buttons at all; the browser uses
      // window.focus() and the Service Worker bridge.
      hostEnv: "auto",
      // toast + sound are only useful while the user is elsewhere; the tab
      // being hidden is the reliable "away" signal.
      attentionHiddenOnly: false, // needs-input alerts even while the page is visible
      // A wait inside the conversation already on screen needs no toast: the
      // request is right in front of the user. Leaving the page brings that
      // alert back (see flushQuieted).
      currentHiddenOnly: true, // the visible session's own waits stay silent
      doneHiddenOnly: true, // legacy boolean, kept in sync with donePolicy below
      // When a finished reply should raise a toast. "background" alerts only
      // while the page is not being watched; "smart" stays silent only for the
      // conversation already on screen, so a second conversation finishing
      // behind the one you are reading still reaches you; "always" never
      // suppresses; "never" keeps reply-finished alerts silent altogether
      // (needs-input alerts are unaffected). "Watched" is away(), so a window
      // left in front with nobody at the keyboard still counts as away.
      donePolicy: "background",
      // Minutes without pointer/keyboard input before a focused page counts as
      // away. 0 disables the idle half and restores the focus-only rule.
      idleMinutes: 3,
      // Whether a toast goes away on its own. "present" closes it a few
      // seconds later only while you are at the page, so an alert that arrived
      // while you were away is still in the notification center when you come
      // back; "always" is the old tidy-up; "never" leaves plain toasts up until
      // you dismiss them — the notification is then raised with
      // requireInteraction, because "never" has to survive Windows collapsing a
      // toast into Action Center a few seconds in (issue #53). An approval has
      // no timer at all: it stays until the request is settled.
      autoDismiss: "present",
      // Whether the alerts kept while away survive the return to the page.
      // 1.17.0 made "coming back withdraws the leftovers" unconditional; this
      // opt-in keeps them for an OS that shows persistent alerts (macOS
      // "持续" style) and a user who wants the reminder to stay on screen until
      // they dismiss it themselves. Off by default: closing leftover toasts on
      // return is still the tidy behaviour most pages want.
      keepOnReturn: false,
      // Whether the app icon counts the conversations waiting for the user
      // (Badging API: the dock on macOS, the taskbar badge where the build
      // implements it). Counted per conversation out of the host's status rows,
      // never per toast: "three need you" has to fall as each one is opened, and
      // a muted conversation or a page that just reloaded must not report a
      // number the sidebar does not show. Silent on platforms without a badge.
      dockBadge: true,
      // Background subagent child sessions are steps of another conversation's
      // turn: DSH lists each of them as its own row (origin: 'subagent'), so
      // their waits and finish edges would toast noise the user cannot act on.
      // Muted by default; the list row's own origin field is the only thing this
      // keys on, plus "not the session on screen" — an open subagent session is
      // just another conversation to alert for.
      ignoreSubagent: true,
      // Session ids the user silenced from the sidebar row ("静音" on the row
      // menu / hover button). Unlike ignoreSubagent this is a per-session hand
      // choice, remembered across restarts; ids are opaque host strings and the
      // list is pruned on read, so a hand-edited config cannot break matching.
      mutedSessions: [],
      mutedWorkspaces: [],
      // Whether the row's hover strip carries the mute bell (issue #26). The
      // strip already holds two shipped icons plus ours, and three glyphs over
      // the title read as clutter. Turning it off keeps the state reachable:
      // the right-click menu always offers the switch, this page lists and
      // clears the list, and a muted row keeps its bell — before the title and
      // in the hover strip, where it doubles as "unmute".
      muteRowButton: true,
      sound: true,
      // Where each alert's cue comes from (per kind, so "needs you" and "reply
      // finished" stay independent):
      //   'synth'  — the built-in WebAudio cue (default, needs no asset)
      //   'custom' — an audio file the user picked, kept in its own
      //              localStorage key and played through an <audio> element
      //   'system' — no plugin cue at all: the toast is raised un-silenced so
      //              the operating system plays its own notification sound
      soundDone: "synth",
      soundAttention: "synth",
      volume: 0.5,
      autoFocus: true, // clicking the toast raises DSH and switches to the alerted conversation
      // Approval notifications carry 同意/拒绝 buttons and settle the request on
      // one click (the same answer('allowed-once' | 'rejected') a manual
      // decision sends). Buttons need persistent notifications, served through
      // the Service Worker half of this same file; where that cannot run, the
      // alert is a plain notification without buttons.
      quickActions: true,
      // Alerts reach the user through the OS notification center and nowhere
      // else. 1.11.0 dropped the in-page overlay (invisible the moment the window
      // is not in front — exactly when a reminder is worth anything), and 1.12.0
      // dropped the approval card that outlived it: a second on-page copy next
      // to the notification is noise.
      // External forwarding: mirror every alert the plugin actually delivers to
      // webhook endpoints (Discord / Bark / Gotify / Feishu / ServerChan /
      // WxPusher / Telegram / custom), so a phone or another box can tell the
      // user to come back. Off by default — nothing leaves the browser until the
      // user fills in an endpoint of their own.
      // DingTalk is deliberately absent: its robot endpoint answers no CORS
      // header at all and only accepts application/json, so a page cannot send
      // to it (a no-cors POST loses the content type). A relay on the user's
      // own box, wired as a custom target, is the only route.
      externalEnabled: false,
      externalAttention: true, // forward the "needs you" alerts
      externalDone: true, // forward the "reply finished" alerts
      // Backoff between delivery attempts. Failed attempts are retried on this
      // schedule (with jitter) when the failure looks transient (network error,
      // HTTP 5xx, 429); a non-retryable failure stops at once. An empty list
      // means "send once".
      externalRetryDelays: [2000, 6000],
      // [{ id, type, url?, secret?, token?, uid?, botToken?, chatId?, template?, enabled? }]
      // type: 'discord' | 'bark' | 'gotify' | 'feishu'
      //     | 'serverchan' | 'wxpusher' | 'telegram' | 'custom'
      // WxPusher and Telegram carry no URL: their endpoint is fixed and built
      // from the fields (appToken/uid, botToken), so there is none to get wrong.
      externalTargets: []
    };
    // Per-session mute limits (see #23). Declared before readConfig() on
    // purpose: readConfig() prunes the stored list while the factory is still
    // evaluating, and a `var` read before its assignment leaves the caps
    // `undefined` — every id fails the `out.length < undefined` guard, the list
    // comes back empty, and a reload silently forgets the mutes until the next
    // settings write happens to re-read the storage.
    var MUTED_MAX = 200;
    var MUTED_ID_MAX = 200;
    // The heartbeat body is capped at 16 KiB by the host, and the stored list
    // can be longer than one beat may carry (200 ids of up to 200 chars is
    // already ~40 KB worst case). Trim what goes on the wire by bytes, keeping
    // the head of the list: a session past the cut still stops its own local
    // alerts, it just is not covered by the host-side fallback.
    var MUTED_BEAT_BUDGET = 8 * 1024;
    // Fits 200 workspace UUIDs and leaves 256 bytes for all other fields.
    var WORKSPACE_BEAT_BUDGET = 8 * 1024 - 256;
    function readConfig() {
      var cfg = {};
      try {
        var raw = localStorage.getItem(LS_CONFIG);
        if (raw) cfg = JSON.parse(raw);
      } catch (e) { /* corrupt storage -> defaults */ }
      // JSON.parse also accepts `null`, `"x"` and `7`. A non-object would make
      // the default fill below throw on `in` and take the whole plugin down
      // with it, so anything that is not a plain object falls back to defaults.
      if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) cfg = {};
      // The in-page delivery options are gone: 1.11.0 removed the overlay as a
      // channel, 1.12.0 the approval card. An old config's `channel` / `overlay`
      // / `toast` / `overlayCorner` keys mean nothing now — dropped here so the
      // next write stores a clean config.
      delete cfg.channel;
      delete cfg.overlay;
      delete cfg.toast;
      delete cfg.overlayCorner;
      // Older builds exposed one boolean switch. A profile that had "also
      // alert while the page is open" turned on maps to "always"; everything
      // else keeps the background rule. Applied before the defaults fill so a
      // migrated value is not overwritten.
      if (typeof cfg.donePolicy !== "string" && cfg.doneHiddenOnly === false) cfg.donePolicy = "always";
      for (var k in DEFAULTS) if (!(k in cfg)) cfg[k] = DEFAULTS[k];
      // The boolean is now derived, never an input: keeping the two in step
      // means anything still reading doneHiddenOnly (a script, the 1.x smoke
      // suite, a downgrade) sees what the policy actually does.
      cfg.doneHiddenOnly = cfg.donePolicy !== "always";
      cfg.mutedSessions = cleanMutedIds(cfg.mutedSessions);
      cfg.mutedWorkspaces = cleanMutedIds(cfg.mutedWorkspaces);
      // Only an explicit boolean hides the hover bell; a hand-edited value of
      // another type falls back to the default instead of disabling the row.
      if (typeof cfg.muteRowButton !== "boolean") cfg.muteRowButton = DEFAULTS.muteRowButton;
      // Same rule for the return-withdraw opt-in: only `true` keeps the toasts.
      if (typeof cfg.keepOnReturn !== "boolean") cfg.keepOnReturn = DEFAULTS.keepOnReturn;
      return cfg;
    }
    function writeConfig(patch) {
      // A failed write leaves the live config as the only copy; rebuilding from
      // storage would drop the setting the user just changed and make the page
      // disagree with itself on the next patch.
      var cfg = configWriteFailed && config ? config : readConfig();
      for (var k in patch) cfg[k] = patch[k];
      // Legacy alias, live in both directions: patching the old boolean still
      // selects the policy, so an existing caller keeps its meaning instead of
      // silently losing the setting to a key nothing reads any more.
      if (!("donePolicy" in patch) && "doneHiddenOnly" in patch) {
        cfg.donePolicy = patch.doneHiddenOnly === false ? "always" : "background";
      }
      cfg.donePolicy = cfg.donePolicy === "smart" || cfg.donePolicy === "always" || cfg.donePolicy === "never" ? cfg.donePolicy : "background";
      cfg.doneHiddenOnly = cfg.donePolicy !== "always";
      cfg.mutedSessions = cleanMutedIds(cfg.mutedSessions);
      cfg.mutedWorkspaces = cleanMutedIds(cfg.mutedWorkspaces);
      try {
        localStorage.setItem(LS_CONFIG, JSON.stringify(cfg));
        configWriteFailed = false;
      } catch (e) {
        // Quota, private-mode storage, a blocked origin: the switch looks saved
        // but dies on reload, so the settings page says so.
        configWriteFailed = true;
      }
      return cfg;
    }
    var configWriteFailed = false;
    var config = readConfig();
    // Persist a patch, swap the live module config and re-apply any active
    // title marker (its prefix follows the notification language).
    function setConfigLocal(patch) {
      config = writeConfig(patch);
      applyTitle();
      // A mute-list or hover-bell change is what the rows and the host half
      // read: tell the mounted rows and beat right away so the host filters on
      // the new list immediately. The bell toggle only repaints rows; the extra
      // beat is harmless.
      var listsChanged = !!(patch && ("mutedSessions" in patch || "mutedWorkspaces" in patch));
      var muteChanged = listsChanged || !!(patch && "muteRowButton" in patch);
      if (muteChanged) notifyMuteChange();
      if (listsChanged) refreshMuteStatus();
      // A forward switch reaches the host the same way and for the same reason:
      // turning 「转发外部通知」 off and then closing the tab must not leave the
      // host still posting to the gateway for up to a whole beat interval. The
      // mute beat above already carries the switches, so this one only fires
      // when nothing else did.
      if (!muteChanged && patch && ("externalEnabled" in patch || "externalAttention" in patch || "externalDone" in patch || "donePolicy" in patch || "doneHiddenOnly" in patch)) hostBridgeBeat();
      // The badge follows the host's rows, not the config, so a switch change
      // needs its own repaint: otherwise turning it off would leave the last
      // number on the taskbar until some conversation happened to move. Mute
      // changes already repaint via refreshMuteStatus. Guarded even though syncDockBadge() no
      // longer throws: this call sits in front of setCfg() on the settings page,
      // and an escaping error there would silently skip the repaint (issue #62).
      if (!listsChanged && patch && ("dockBadge" in patch || "enabled" in patch || "ignoreSubagent" in patch)) {
        try { syncDockBadge(); } catch (e) {}
      }
      return config;
    }

    // ─────────────────── per-session mute (see #23) ──────────────────
    // The list lives in the config JSON on purpose: the sidebar row button has
    // to keep working after a reload, and the page already rewrites this object
    // on every settings change. Its size caps sit above readConfig() so the
    // boot-time prune can use them (see the note there).
    function cleanMutedIds(list) {
      if (!Array.isArray(list)) return [];
      var out = [];
      var seen = Object.create(null);
      for (var i = 0; i < list.length && out.length < MUTED_MAX; i++) {
        var raw = list[i];
        if (typeof raw !== "string") continue;
        var id = raw.trim();
        if (id.length === 0 || id.length > MUTED_ID_MAX || seen[id] === true) continue;
        seen[id] = true;
        out.push(id);
      }
      return out;
    }
    function mutedSessions() {
      return config && Array.isArray(config.mutedSessions) ? config.mutedSessions : [];
    }
    // Bytes, not code units: an id with non-ASCII characters costs more on the
    // wire than its length suggests. Kept inline (no TextEncoder) so the smoke
    // harness's plain `vm` sandbox can run it too.
    function utf8Length(str) {
      var n = 0;
      for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c < 0x80) n += 1;
        else if (c < 0x800) n += 2;
        else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i += 1; }
        else n += 3;
      }
      return n;
    }
    // The subset of the list one heartbeat may carry, head first.
    function mutedForBeat(all, budget) {
      var out = [];
      var used = 0;
      for (var i = 0; i < all.length; i++) {
        var cost = utf8Length(JSON.stringify(all[i])) + 1; // + the separating comma
        if (used + cost > budget) break;
        used += cost;
        out.push(all[i]);
      }
      return out;
    }
    function isSessionMuted(sid) {
      if (typeof sid !== "string" || sid.length === 0) return false;
      return mutedSessions().indexOf(sid) !== -1;
    }
    // The controller publishes immutable snapshots. Workspace titles and paths
    // can collide; only workspaceId and the current sessionIds define a mute.
    function workspaceListStore() {
      try {
        var service = lookupService("workspaces");
        if (service && isStore(service.list)) return service.list;
        var ws = lookupService("uiWorkspace");
        return ws && ws.workspaces && ws.workspaces.list;
      } catch (e) { return null; }
    }
    var workspaceSnapshot = null;
    var workspaceCache = null;
    function workspaceIndex() {
      var snap = null;
      try {
        var list = workspaceListStore();
        if (list && typeof list.getSnapshot === "function") snap = list.getSnapshot();
      } catch (e) {}
      if (snap === workspaceSnapshot && workspaceCache) return workspaceCache;
      var items = snap && Array.isArray(snap.items) ? snap.items : [];
      var archived = Object.create(null);
      var bySession = Object.create(null);
      var titles = Object.create(null);
      var ids = snap && Array.isArray(snap.archivedSessionIds) ? snap.archivedSessionIds : [];
      for (var i = 0; i < ids.length; i++) {
        if (typeof ids[i] === "string" && ids[i]) archived[ids[i]] = true;
      }
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        if (!item || !Array.isArray(item.sessionIds)) continue;
        for (var k = 0; k < item.sessionIds.length; k++) {
          var sid = item.sessionIds[k];
          if (typeof sid !== "string" || !sid) continue;
          bySession[sid] = item.workspaceId;
          titles[sid] = item.title || item.name || "";
        }
      }
      workspaceSnapshot = snap;
      workspaceCache = { items: items, archived: archived, bySession: bySession, titles: titles,
        pending: !!snap && snap.phase === "pending" && snap.state !== "error" };
      return workspaceCache;
    }
    function isArchivedSession(sid) {
      return typeof sid === "string" && sid.length > 0 && !!workspaceIndex().archived[sid];
    }
    function workspaceMutedFor(sid, index) {
      return config.mutedWorkspaces.length > 0 && config.mutedWorkspaces.indexOf((index || workspaceIndex()).bySession[sid]) !== -1;
    }
    // Mnemon 1.0.10 creates standalone silent reviews with randomUUID().
    // A read record can outlive the row, so no origin or title is required.
    var MNEMON_REVIEW = /^mnemon-review-v1-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    function alertMutedFor(sid, currentId) {
      if (MNEMON_REVIEW.test(sid) && sid !== currentId) return true;
      // Reading state may arrive before the workspace baseline. Its subscription
      // re-evaluates ordinary waits and unreads as soon as membership is known.
      var index = workspaceIndex();
      if (config.mutedWorkspaces.length && index.pending) return true;
      return !!index.archived[sid] || isSubagentSession(sid, currentId) || isSessionMuted(sid) || workspaceMutedFor(sid, index);
    }
    function setSessionMuted(sid, muted) {
      if (typeof sid !== "string" || sid.length === 0) return config;
      var next = mutedSessions().filter(function (id) { return id !== sid; });
      if (muted) next.push(sid);
      setConfigLocal({ mutedSessions: next });
      return config;
    }
    // Every row button and marker on screen subscribes: the host re-renders its
    // list on its own schedule, so a component that only read the config at
    // render time would keep showing a stale bell until something else moved.
    var muteListeners = [];
    function subscribeMuteChange(fn) {
      muteListeners.push(fn);
      return function () {
        var i = muteListeners.indexOf(fn);
        if (i !== -1) muteListeners.splice(i, 1);
      };
    }
    function repaintMuteControls() {
      for (var i = 0; i < muteListeners.length; i++) {
        try { muteListeners[i](); } catch (e) { /* one broken row must not stop the rest */ }
      }
    }
    function notifyMuteChange() {
      repaintMuteControls();
      // The host fallback filters on the list it last heard in a heartbeat, so
      // beat right away instead of waiting for the next interval: muting and
      // closing the tab must not leave a window where the host still alerts.
      hostBridgeBeat();
    }

    // Picked cue files live in their own localStorage keys, never inside the
    // config JSON: a data URL is ~1.37x the file size, and the config is parsed
    // on every readConfig() — which happens on every alert.
    var LS_SOUND = { done: "dshNotifyMe.sound.done", attention: "dshNotifyMe.sound.attention" };
    // 1 MiB of source audio is ~1.37 MiB once base64-encoded; localStorage
    // grants ~5 MiB per origin, and the other kind plus the config must fit too.
    var SOUND_MAX_BYTES = 1048576;
    function soundMode(kind) {
      var v = kind === "attention" ? config.soundAttention : config.soundDone;
      return (v === "custom" || v === "system") ? v : "synth";
    }
    // True when the platform, not this plugin, should make the noise: only then
    // is the toast raised un-silenced. The master Sound switch still mutes it.
    function systemCue(kind) { return config.sound && soundMode(kind) === "system"; }
    function readSound(kind) {
      try {
        var raw = localStorage.getItem(LS_SOUND[kind]);
        if (!raw) return null;
        var rec = JSON.parse(raw);
        return (rec && typeof rec.data === "string" && rec.data) ? rec : null;
      } catch (e) { return null; }
    }
    // false = the record did not fit (quota) or storage is unavailable; the
    // caller reports it and the previous record stays in place.
    function writeSound(kind, rec) {
      try {
        if (rec) localStorage.setItem(LS_SOUND[kind], JSON.stringify(rec));
        else localStorage.removeItem(LS_SOUND[kind]);
        return true;
      } catch (e) { return false; }
    }

    // ───────────────────────── copy tables ─────────────────────────
    // Notification copy, keyed by language id. Selected through
    // effectiveLang() so a pinned language stays pinned even while the DSH UI
    // speaks another one. 'zh-TW' is the plugin's own Traditional Chinese set:
    // the host locale catalog only ships zh and en, so it is picked here from
    // the UI language tag rather than from ctx.locale.
    var TXT = {
      zh: {
        kind: { approval: "审批请求", "plan-review": "方案待确认", question: "提问" },
        kindDefault: "需要操作",
        bodyKind: { approval: "有审批待处理", "plan-review": "方案待确认", question: "有提问待回答" },
        bodyDefault: "需要你操作",
        current: "当前对话",
        doneTitle: "DSH · 回复完成",
        doneBody: "回复已完成",
        background: "后台会话",
        marker: "🔔 需要你 · ",
        doneMarker: "✅ 回复完成 · ",
        sep: "：",
        approve: "同意",
        reject: "拒绝",
        dismiss: "关闭这条提醒",
        // Appended to an approval toast that reaches a channel without action
        // buttons (issue #80).
        noActions: "（点开通知回到对话里裁决）",
        details: "详情",
        collapse: "收起",
        testAttention: "这是一条测试提醒：DSH 需要你的操作",
        testDone: "测试提醒 · 回复完成示例",
        testApproval: "这是一条测试审批：点「同意 / 拒绝」试试快捷裁决",
        testApproved: "测试提醒 · 已模拟「同意」（仅测试，未改动任何会话）",
        testRejected: "测试提醒 · 已模拟「拒绝」（仅测试，未改动任何会话）",
        testExternalTitle: "外部通知测试",
        testExternalBody: "这是一条测试消息：外部通知通道工作正常"
      },
      // Traditional Chinese: the sentence shapes follow `zh` so the two pages
      // read as one product, but the wording is Taiwan's own (對話 / 回覆 /
      // 核准 / 資訊), not a character-by-character conversion.
      "zh-TW": {
        kind: { approval: "核准請求", "plan-review": "方案待確認", question: "提問" },
        kindDefault: "需要操作",
        bodyKind: { approval: "有核准待處理", "plan-review": "方案待確認", question: "有提問待回答" },
        bodyDefault: "需要你操作",
        current: "目前對話",
        doneTitle: "DSH · 回覆完成",
        doneBody: "回覆已完成",
        background: "背景對話",
        marker: "🔔 需要你 · ",
        doneMarker: "✅ 回覆完成 · ",
        sep: "：",
        approve: "同意",
        reject: "拒絕",
        dismiss: "關閉這則提醒",
        noActions: "（點開通知回到對話裡裁決）",
        details: "詳情",
        collapse: "收合",
        testAttention: "這是一則測試提醒：DSH 需要你的操作",
        testDone: "測試提醒 · 回覆完成範例",
        testApproval: "這是一則測試核准：點「同意 / 拒絕」試試快速裁決",
        testApproved: "測試提醒 · 已模擬「同意」（僅供測試，未變更任何對話）",
        testRejected: "測試提醒 · 已模擬「拒絕」（僅供測試，未變更任何對話）",
        testExternalTitle: "外部通知測試",
        testExternalBody: "這是一則測試訊息：外部通知通道運作正常"
      },
      en: {
        kind: { approval: "Approval request", "plan-review": "Plan review", question: "Question" },
        kindDefault: "Action needed",
        bodyKind: {
          approval: "An approval is waiting for you",
          "plan-review": "A plan awaits your review",
          question: "A question is waiting for you"
        },
        bodyDefault: "Your input is needed",
        current: "Current conversation",
        doneTitle: "DSH · Reply finished",
        doneBody: "Reply finished",
        background: "Background session",
        marker: "🔔 Action needed · ",
        doneMarker: "✅ Reply finished · ",
        sep: ": ",
        approve: "Approve",
        reject: "Reject",
        dismiss: "Dismiss this alert",
        noActions: "(open the notification to decide in the conversation)",
        details: "Details",
        collapse: "Collapse",
        testAttention: "This is a test alert: DSH is waiting for your input",
        testDone: "Test alert · reply-finished sample",
        testApproval: "This is a test approval: try the Approve / Reject buttons to settle it",
        testApproved: "Test alert · simulated \"Approve\" (test only, nothing changed)",
        testRejected: "Test alert · simulated \"Reject\" (test only, nothing changed)",
        testExternalTitle: "External notification test",
        testExternalBody: "Test message: the external notification channel works"
      },
      ru: {
        kind: { approval: "Запрос на одобрение", "plan-review": "План на рассмотрении", question: "Вопрос" },
        kindDefault: "Нужен ответ",
        bodyKind: {
          approval: "Вас ждёт запрос на одобрение",
          "plan-review": "План ждёт вашего рассмотрения",
          question: "Вас ждёт вопрос"
        },
        bodyDefault: "Нужен ваш ответ",
        current: "Текущий диалог",
        doneTitle: "DSH · Ответ готов",
        doneBody: "Ответ готов",
        background: "Фоновая сессия",
        marker: "🔔 Нужен ответ · ",
        doneMarker: "✅ Ответ готов · ",
        sep: ": ",
        approve: "Одобрить",
        reject: "Отклонить",
        dismiss: "Закрыть уведомление",
        noActions: "(откройте уведомление, чтобы решить в диалоге)",
        details: "Подробнее",
        collapse: "Свернуть",
        testAttention: "Это тестовое уведомление: DSH ждёт вашего ответа",
        testDone: "Тестовое уведомление · образец «ответ готов»",
        testApproval: "Это тестовый запрос на одобрение: проверьте кнопки «Одобрить» / «Отклонить»",
        testApproved: "Тестовое уведомление · имитация «Одобрить» (только проверка, ничего не изменилось)",
        testRejected: "Тестовое уведомление · имитация «Отклонить» (только проверка, ничего не изменилось)",
        testExternalTitle: "Проверка внешних уведомлений",
        testExternalBody: "Тестовое сообщение: внешний канал уведомлений работает"
      }
    };
    // Locale service handle (registered on the client context by dsh-client-locale).
    var localeSvc = null;
    // Current DSH UI language: 'zh' | 'en' | null (unknown). Used by the
    // 'auto' notification-language mode.
    // Current DSH UI language: 'zh' | 'zh-TW' | 'en' | 'ru' | null (unknown). The
    // script matters, not just the language: zh-TW / zh-HK / zh-MO / zh-Hant
    // all read Traditional, and only the host's own tags can tell. Used by the
    // 'auto' mode.
    function isTraditionalTag(tag) {
      return /^zh[-_](TW|HK|MO|Hant)/i.test(String(tag || ""));
    }
    function currentUILang() {
      // A tag the plugin ships no table for (ja / es / de / pt …) reads English
      // — the closest table we have — while a page that carries no tag at all
      // stays null so effectiveLang() keeps its legacy zh default (#61).
      try {
        if (localeSvc && typeof localeSvc.getLocale === "function") {
          var a = localeSvc.getLocale().active;
          if (typeof a === "string" && a) {
            if (a.indexOf("zh") === 0) return isTraditionalTag(a) ? "zh-TW" : "zh";
            if (a.indexOf("en") === 0) return "en";
            if (a.indexOf("ru") === 0) return "ru";
            return "en";
          }
        }
      } catch (e) {}
      try {
        var dl = (document.documentElement && document.documentElement.lang) || "";
        if (!dl) return null;
        if (dl.indexOf("zh") === 0) return isTraditionalTag(dl) ? "zh-TW" : "zh";
        if (dl.indexOf("en") === 0) return "en";
        if (dl.indexOf("ru") === 0) return "ru";
        return "en";
      } catch (e) {}
      return null;
    }
    function effectiveLang() {
      var pref = config.language;
      if (!pref || pref === "auto") return currentUILang() || "zh";
      if (pref === "zh-TW") return "zh-TW";
      if (pref === "ru") return "ru";
      return pref === "en" ? "en" : "zh";
    }
    function texts() { return TXT[effectiveLang()] || TXT.zh; }

    // ─────────────────────── notification plumbing ───────────────────
    var permAsked = false;
    function requestPermission(force) {
      // An explicit "test" click is a fresh intent: after a dismissed prompt
      // (permission stayed "default") the old latch made every later click a
      // no-op until a reload.
      if (!("Notification" in window) || (permAsked && !force)) return;
      permAsked = true;
      try {
        if (Notification.permission === "default") {
          Notification.requestPermission().catch(function () {});
        }
      } catch (e) {}
    }
    function canToast() {
      // Native host channels (macOS helper app, Windows approval toast): the
      // host owns the system notification, so the page's own permission does
      // not matter here.
      if (macNative.enabled || winNative.enabled) return true;
      // System notifications are the only channel left (1.11.0); permission is
      // the single gate. A denied or policy-disabled Notification must not break
      // delivery: the sound and the title marker still fire.
      try {
        return "Notification" in window && Notification.permission === "granted";
      } catch (e) { return false; }
    }
    // True on the packaged desktop shell, where the app page lives under
    // dsh-app://app inside Electron. The desktop needs its own raise path
    // (raiseWindow below) and cannot carry quick-decision buttons at all.
    // Detection is a page-protocol read; the hostEnv setting can override it
    // for hosts where detection comes out wrong.
    function detectedDesktop() {
      try { return location.protocol === "dsh-app:"; } catch (e) { return false; }
    }
    function isDesktopShell() {
      if (config.hostEnv === "desktop") return true;
      if (config.hostEnv === "web") return false;
      return detectedDesktop();
    }
    // Route the host half (lib/index.js) registers to activate the desktop
    // window from the process that owns it.
    var FOCUS_ROUTE = "/__dsh-notify-me/focus-window";
    // Caption lookup for completion alerts whose page snapshot carries no
    // message nodes (issue #91); the host reads the session log for us.
    var REPLY_SNIPPET_ROUTE = "/__dsh-notify-me/reply-snippet";
    // A cross-origin page cannot send a custom header without a CORS preflight
    // this route never answers, so the header is also the CSRF gate.
    var FOCUS_HEADERS = { "x-dsh-notify-me-focus": "focus" };
    // What the last raise attempt did, surfaced through debug() so a failing
    // host path can be diagnosed from the settings page instead of by guesswork.
    var raiseState = { last: null };
    // The desktop is one shell, but the channel that can raise its window is
    // not: Windows has the host route (the deep link is a measured no-op there,
    // see below), macOS / Linux only have the shell's own dsh://open handler.
    // Read from the platform, not from the first click, so debug() can answer
    // what a toast click would do before anything has been clicked.
    function isWindowsPage() {
      try {
        return /Windows/i.test(String((typeof navigator !== "undefined" && navigator.userAgent) || ""));
      } catch (e) { return false; }
    }
    function desktopRaiseChannel() {
      return isWindowsPage() ? "host-route" : "dsh-deeplink";
    }
    // Bring the OS window forward. A browser tab answers to window.focus(); the
    // Electron shell does not — DOM focus() never touches the native window, and
    // Chromium only activates a window the OS already treats as foreground.
    //
    // Two desktop channels exist. Windows keeps the host route — lib/index.js
    // spawns lib/focus-window.ps1 from the process that owns the window, because
    // the deep link below was measured there as three failures (DSH Desktop
    // 0.2.1-rc.2, issue #9: the second instance exited in ~130 ms and IsIconic
    // never changed). Every other desktop uses the shell's own dsh://open
    // handler: the hidden-frame navigation reaches the system protocol
    // registration, whose single-instance owner restores and focuses the
    // window. That was the only channel before 1.14.0 and it still works
    // outside Windows.
    function raiseViaDeepLink() {
      try {
        var f = document.createElement("iframe");
        f.setAttribute("aria-hidden", "true");
        f.setAttribute("tabindex", "-1");
        f.style.cssText = "position:fixed;left:-10px;top:-10px;width:0;height:0;border:0;visibility:hidden";
        f.src = "dsh://open";
        (document.body || document.documentElement).appendChild(f);
        setTimeout(function () {
          try { if (f.parentNode) f.parentNode.removeChild(f); } catch (e) {}
        }, 4000);
        raiseState.last = "deeplink";
      } catch (e) {
        raiseState.last = "error";
      }
    }
    function raiseWindow() {
      try { window.focus(); } catch (e) {}
      if (!isDesktopShell()) { raiseState.last = "browser"; return; }
      if (!isWindowsPage()) { raiseViaDeepLink(); return; }
      try {
        if (typeof fetch !== "function") { raiseState.last = "no-fetch"; return; }
        raiseState.last = "pending";
        fetch(FOCUS_ROUTE, {
          method: "POST",
          headers: FOCUS_HEADERS,
          body: "{}",
          cache: "no-store"
        }).then(function (res) {
          if (!res || !res.ok) { raiseState.last = "http-" + (res ? String(res.status) : "0"); return; }
          if (typeof res.json !== "function") { raiseState.last = "focused"; return; }
          return res.json().then(function (body) {
            raiseState.last = body && body.focused
              ? "focused"
              : "not-focused" + (body && body.detail ? ":" + body.detail : "");
          }, function () {
            raiseState.last = "focused";
          });
        }).catch(function () {
          raiseState.last = "error";
        });
      } catch (e) {
        raiseState.last = "error";
      }
    }
    // ─────────────────── macOS native notifications ───────────────────
    // On a macOS host the host half (lib/mac-notify.js) can post real
    // Notification Center alerts through a small helper app. Probed once at
    // start; when enabled every toast goes there instead of new Notification().
    // A click on such a notification raises DSH via dsh://open and leaves the
    // session id with the host. It is collected on the next page focus — and,
    // while a toast is outstanding, by a short poll below: clicking a banner
    // while DSH is already the frontmost app produces no focus event at all
    // (dsh://open activates nothing), so a focus-only read would sit on the
    // click file until the user happens to leave and come back.
    var MAC_NOTIFY_ROUTE = "/__dsh-notify-me/mac-notify";
    // `reason` is the host's own verdict on the channel (`helper-missing` /
    // `disabled`); `last` is the helper's last line. Both are reported in the
    // settings diagnostics, because on macOS a silent channel used to look
    // exactly like a working one (issue #75).
    var macNative = { enabled: false, last: null, reason: null, probed: false };
    // One probe per second for as long as a native toast could still be
    // clicked; the poll mirrors the Windows startWinPoll() below, which has
    // always handled the "window already focused" case. Two minutes is far
    // beyond the 5 s / 12 s auto-dismiss windows and costs one loopback GET.
    var MAC_POLL_INTERVAL_MS = 1000;
    var MAC_POLL_MAX_TICKS = 120;
    var macPoll = null;
    var macPollTicks = 0;
    // A toast emitted before the first probe settles is queued and replayed
    // through whatever channel the probe chooses. Without this, a wait that
    // already existed at boot was "shown" into a channel that did not exist
    // yet (nothing appeared) while its key was recorded as fired, so it never
    // replayed and the approval went silent (PR #32 review).
    var macProbeSettled = false;
    var macDeferred = [];
    // The Windows approval toast has the same startup race: a wait seeded
    // before its probe answers would take the page channel and lose the
    // buttons, so quick toasts wait here too.
    var winProbeSettled = false;
    var winBootProbe = null;
    function isMacPage() {
      try {
        return /Mac OS X|Macintosh/i.test(String((typeof navigator !== "undefined" && navigator.userAgent) || ""));
      } catch (e) { return false; }
    }
    function probeMacNative() {
      // Only the packaged macOS desktop can own a helper notification; a
      // browser (or a page served through a tunnel) must not switch channels
      // even if it can reach the host's HTTP server.
      if (!isMacPage() || !isDesktopShell() || typeof fetch !== "function") {
        macProbeSettled = true;
        macNative.probed = true;
        return null;
      }
      var p;
      try {
        p = fetch(MAC_NOTIFY_ROUTE, { cache: "no-store" }).then(function (res) {
          return res && res.ok ? res.json() : null;
        }).then(function (body) {
          macNative.enabled = !!(body && body.enabled);
          // The host re-checks the helper on every probe (it can be built while
          // DSH runs), so its answer — not a mount-time assumption — is what
          // the diagnostics show. A probe that answered but said nothing about
          // a reason is treated as "helper present".
          macNative.reason = body && typeof body.reason === "string" ? body.reason : null;
          if (body && body.click && body.click.sessionId) {
            stopMacPoll();
            openClickedSession(body.click.sessionId);
          }
        }).catch(function () {
          // A dead route is not the same story as a missing helper: the page
          // still falls back, but the diagnostics must not claim "not built"
          // when nothing answered at all.
          macNative.reason = "probe-failed";
        });
      } catch (e) { p = null; }
      if (!p || typeof p.then !== "function") { macProbeSettled = true; macNative.probed = true; return null; }
      return p.then(function () {
        macProbeSettled = true;
        macNative.probed = true;
        flushDeferred();
      });
    }
    /**
     * Read the host's pending notification click without waiting for a focus
     * event. A banner clicked while DSH is already frontmost never focuses the
     * window, so the focus-only read in onPageFocus() cannot see it; the poll
     * turns that click into a switch at most one second late.
     *
     * Only the focused page polls: when the window is not in front, clicking
     * the toast activates it and the focus event already collects the click, so
     * an unfocused poll would only add requests. Bounded so an ignored toast
     * cannot keep a timer alive forever.
     */
    function startMacPoll() {
      if (!macNative.enabled || !pageFocused) return;
      macPollTicks = 0;
      if (macPoll) return;
      try {
        macPoll = setInterval(function () {
          macPollTicks++;
          if (!macNative.enabled || !pageFocused) { stopMacPoll(); return; }
          try { probeMacNative(); } catch (e) {}
          if (macPollTicks >= MAC_POLL_MAX_TICKS) stopMacPoll();
        }, MAC_POLL_INTERVAL_MS);
      } catch (e) { macPoll = null; }
    }
    function stopMacPoll() {
      if (macPoll) { try { clearInterval(macPoll); } catch (e) {} macPoll = null; }
      macPollTicks = 0;
    }
    function flushDeferred() {
      if (!macDeferred.length) return;
      var queued = macDeferred;
      macDeferred = [];
      for (var i = 0; i < queued.length; i++) {
        var item = queued[i];
        // A wait settled while the probe was in flight must not pop afterwards.
        if (item.quick && item.quick.key && !pendingActions[item.quick.key]) continue;
        try { showToast(item.kind, item.title, item.body, item.sessionId, item.quick); } catch (e) {}
      }
    }
    function openClickedSession(sessionId) {
      if (config.autoFocus === false) return;
      try {
        var svc = lookupService("sessions");
        if (svc && typeof svc.open === "function") { svc.open(sessionId); return; }
        var ws = lookupService("uiWorkspace");
        if (ws && typeof ws.openSession === "function") ws.openSession(sessionId);
      } catch (e) {}
    }
    function toastPolicy() {
      return config.autoDismiss === "always" || config.autoDismiss === "never" ? config.autoDismiss : "present";
    }
    // Native channels keep their own handles (Notification Center entries), so
    // they need the same auto-dismiss timers the constructor path arms below,
    // just closing through the host instead of a Notification handle.
    function scheduleNativeClose(close, policy, quick) {
      if (typeof close !== "function") return;
      if (quick) {
        setTimeout(function () {
          if (policy === "never") return;
          if (policy !== "always" && hidden()) return;
          try { close(); } catch (e) {}
        }, 12000);
      } else if (policy !== "never") {
        setTimeout(function () { if (policy !== "always" && hidden()) return; try { close(); } catch (e) {} }, 5000);
      }
    }
    function removeMacToast(tag) {
      if (!tag || typeof fetch !== "function") return;
      try {
        fetch(MAC_NOTIFY_ROUTE, {
          method: "POST",
          headers: { "content-type": "application/json", "x-dsh-notify-me-mac": "notify" },
          body: JSON.stringify({ remove: tag }),
          cache: "no-store"
        }).catch(function () {});
      } catch (e) {}
    }
    function showMacToast(kind, title, body, sessionId, tag) {
      // A completion with no assistant snippet arrives as the conversation
      // label alone, and that label is also all a page toast can show (issue
      // #20). Notification Center draws title, subtitle and body as three
      // stacked lines, so the label goes to the subtitle and the body is left
      // empty here — the host fills it with the last reply's text, which only
      // the host can read (`ctx.sessionQuery`); this page has no access to the
      // conversation text on hosts whose snapshot carries sequence numbers
      // instead of message nodes. Anything with a second line is left for the
      // host to split, and an attention alert keeps its single line — it
      // carries both the label and the detail, so lifting the label would only
      // lose the detail.
      var subtitle = "";
      if (kind === "done" && body && body.indexOf("\n") < 0) { subtitle = body; body = ""; }
      var p = fetch(MAC_NOTIFY_ROUTE, {
        method: "POST",
        headers: { "content-type": "application/json", "x-dsh-notify-me-mac": "notify" },
        body: JSON.stringify({ title: title, body: body || "", subtitle: subtitle, kind: kind, sessionId: sessionId || "", id: tag || "", sound: systemCue(kind) }),
        cache: "no-store"
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (r) {
          macNative.last = (res.ok ? "ok" : "http-" + res.status) + (r && r.detail ? ":" + r.detail : "");
          if (!res.ok) throw new Error(macNative.last);
          // Registered only on success: withdrawToasts()/closeNotificationTag()
          // can now close a notification that really is on screen.
          trackToast(tag, function () { removeMacToast(tag); });
          // The toast is clickable now; from here on a click must be read even
          // when the window never loses focus.
          startMacPoll();
        });
      });
      lastToastPending = p;
      p.catch(function (e) { noteToastReject("mac-native", e); });
    }
    // ─────────────────── Windows native approval notifications ───────────────────
    // Electron's renderer notification drops PlatformNotificationData::actions
    // before it reaches the Windows toast platform (issue #33), so an approval
    // alert can only carry 同意 / 拒绝 when the host half posts it through
    // WinRT. The toast carries the plugin's own AUMID and its buttons hand their
    // dsh-notify-me:// argument to that AUMID's COM activator, which the host
    // collects and this side applies through decidePending(), the same path a
    // worker-button click takes.
    var WIN_TOAST_ROUTE = "/__dsh-notify-me/win-toast";
    var winNative = { enabled: false, last: null, poll: null, pollKey: null, pollUntil: 0, sawClick: false };
    function isWindowsDesktopPage() {
      return isDesktopShell() && isWindowsPage();
    }
    function probeWinNative() {
      if (!isWindowsDesktopPage() || typeof fetch !== "function") {
        winProbeSettled = true;
        return;
      }
      try {
        return fetch(WIN_TOAST_ROUTE, { cache: "no-store" }).then(function (res) {
          return res && res.ok ? res.json() : null;
        }).then(function (body) {
          var reason = body && typeof body.reason === "string" ? body.reason : "";
          winNative.enabled = !!(body && body.enabled);
          // Why the helper is off (the setting is off, the scripts are missing, or
          // this is not a packaged desktop host) — shows up in debug().
          if (reason) winNative.last = "off:" + reason;
          var actions = body && body.actions;
          if (!actions || !actions.length) return;
          for (var i = 0; i < actions.length; i++) applyWinAction(actions[i]);
        }).catch(function () {}).then(function () {
          winProbeSettled = true;
          flushDeferred();
        });
      } catch (e) {
        winProbeSettled = true;
        flushDeferred();
      }
    }
    function applyWinAction(action) {
      if (!action || typeof action !== "object") return;
      if (action.action === "approve" && typeof action.key === "string") decidePending(action.key, "allowed-once", true);
      else if (action.action === "reject" && typeof action.key === "string") decidePending(action.key, "rejected", true);
      else if (action.action === "open") {
        // Clicking the toast body is a request to come back to DSH. The helper's
        // dsh://open launch cannot raise a minimized or tray-hidden window on
        // Windows, so the host route is the only path that works; raise first,
        // then switch to the session the click carried (if any). Without this,
        // a native-toast click only switched the session and left the window
        // where it was (issue #40).
        winNative.sawClick = true;
        raiseWindow();
        if (typeof action.sessionId === "string" && action.sessionId) openClickedSession(action.sessionId);
        // A button-less toast carries no token: once its click has been read
        // there is nothing left to wait for, so stop now instead of at the
        // deadline. An approval poll keeps running until its buttons decide it.
        if (!winNative.pollKey) stopWinPoll();
      }
    }
    // Approval buttons and the body click both land through the COM activator;
    // every one of them has to be read back. Polling the host is the only way
    // an activation reaches the page when the window was already focused (or
    // when the helper cannot raise it), so every toast this page posts starts
    // one — for as long as the toast is on screen.
    function stopWinPoll() {
      if (winNative.poll) { try { clearInterval(winNative.poll); } catch (e) {} winNative.poll = null; }
      winNative.pollKey = null;
      winNative.pollUntil = 0;
      winNative.sawClick = false;
    }
    function startWinPoll(key, ms) {
      winNative.pollKey = typeof key === "string" && key ? key : winNative.pollKey;
      var until = Date.now() + (typeof ms === "number" && ms > 0 ? ms : 180000);
      if (!winNative.pollUntil || until > winNative.pollUntil) winNative.pollUntil = until;
      if (winNative.poll) return;
      // The action the activator writes is only seen on the next tick: at 1.5 s
      // a click that already had the window focused still took that long to
      // raise DSH (#77). The probe is a loopback GET answered from memory, so
      // 300 ms costs little while the toast is up and caps the delay at a third
      // of a second; polling stops as soon as a click is seen or the toast
      // expires.
      winNative.poll = setInterval(function () {
        probeWinNative();
        if (winNative.pollKey) {
          // An approval poll lives until its buttons decide it, and one that
          // stopped existing (answered in the page) is done as well.
          if (!pendingActions[winNative.pollKey]) stopWinPoll();
        } else if (winNative.sawClick || Date.now() > winNative.pollUntil) {
          // Nobody clicked: stop at the deadline. A button-less toast is gone
          // from the screen long before it.
          stopWinPoll();
        }
      }, 300);
    }
    function showWinToast(kind, title, body, sessionId, quick, tag, onFail) {
      var key = quick && typeof quick.key === "string" ? quick.key : "";
      var labels;
      try { labels = texts(); } catch (e) { labels = null; }
      var p = fetch(WIN_TOAST_ROUTE, {
        method: "POST",
        headers: { "content-type": "application/json", "x-dsh-notify-me-win": "toast" },
        body: JSON.stringify({
          title: title,
          body: body || "",
          sessionId: sessionId || "",
          sound: systemCue(kind),
          // "Never" asks the toast to stay up until it is withdrawn, exactly
          // what the page channel's requireInteraction did for this policy.
          persist: toastPolicy() === "never",
          tag: tag || "",
          approvalKey: key,
          approveText: labels ? labels.approve : "Approve",
          rejectText: labels ? labels.reject : "Reject"
        }),
        cache: "no-store"
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (r) {
          winNative.last = (res.ok ? "ok" : "http-" + res.status) + (r && r.detail ? ":" + r.detail : "");
          if (!res.ok) throw new Error(winNative.last);
          trackToast(tag, function () { removeWinToast(tag); });
          // No token means no buttons, not no click: the button-less "needs
          // you" and "reply finished" alerts are withdrawn by the platform but
          // their body click still has to reach this page, or it only applied
          // the next time the user touched DSH (issue #64).
          startWinPoll(key, key ? 180000 : 60000);
        });
      });
      lastToastPending = p;
      p.catch(function (e) {
        noteToastReject("win-native", e);
        // The helper answered a moment ago and now refuses — the route is gone,
        // the PowerShell script was removed, or policy blocks it. Dropping the
        // alert here would leave the user with nothing, so hand it back to the
        // page's own channel.
        if (typeof onFail === "function") onFail();
      });
    }
    function removeWinToast(tag) {
      if (!tag || typeof fetch !== "function") return;
      try {
        fetch(WIN_TOAST_ROUTE, {
          method: "POST",
          headers: { "content-type": "application/json", "x-dsh-notify-me-win": "toast" },
          body: JSON.stringify({ remove: tag }),
          cache: "no-store"
        }).catch(function () {});
      } catch (e) {}
    }
    // ─────────────────── host coordination (page lease) ───────────────────
    // The host half (lib/host-fallback.js) can push the same alerts while this
    // page is closed. Both halves pushing at once would hand the user two
    // notifications for one event, so the host holds off while this page is
    // alive — and the only thing that can say so is the page itself. That is
    // what this lease is: a probe for "does the host have a fallback at all",
    // then a heartbeat while the answer is yes, then one alive:false on unload
    // so the host takes over immediately instead of waiting out the lease.
    //
    // Read-only status (the settings page renders it, debug() carries it): the
    // probe runs on page load and every 60 s (page hidden = no probe at all,
    // and coming back probes once right away), and the heartbeat exists only
    // after the host said hostFallback.enabled is true.
    var HOST_BRIDGE_ROUTE = "/__dsh-notify-me/host-bridge";
    // The host's page-bridge route answers POST only to a request carrying this
    // intent header, so a cross-origin page cannot arm or release the lease.
    var HOST_BRIDGE_HEADERS = { "x-dsh-notify-me-page": "bridge" };
    var HOST_BRIDGE_PROBE_MS = 60000;
    // Bounds on the heartbeat interval: a third of the host's lease keeps the
    // page from ever holding a stale lease, the floor keeps a tiny lease from
    // turning into a request storm, the ceiling keeps a huge one from letting
    // the host's takeover lag minutes behind a closed page.
    var HOST_BRIDGE_BEAT_MIN_MS = 5000;
    var HOST_BRIDGE_BEAT_MAX_MS = 20000;
    var HOST_BRIDGE_DEFAULT_LEASE_MS = 60000;
    var hostBridgeState = {
      // 'idle'        the probe has not answered yet
      // 'unavailable' the host is there but offers nothing to coordinate with:
      //               either it answered "no fallback" (hostFallback.enabled
      //               false) or the route is simply not registered — which is
      //               the stock install, because host-bridge only exists while
      //               hostFallback or relay is enabled. A bare 404 is this
      //               state, not a fault.
      // 'active'      the host asked for the lease and the heartbeat is running
      // 'error'       the host did not answer usefully at all, or refused the
      //               page outright: fetch refused, a 5xx, a body that is not
      //               the bridge JSON (a version mismatch or a proxy in
      //               between), or the gate's own 401/403 refusal. The refusal
      //               is the everyday deployment fault — behind a tunnel the
      //               Host is the public domain and the page's origin is not in
      //               allowedOrigins — and it must never read as "not enabled",
      //               or the user never learns which key to fix.
      state: "idle",
      leaseMs: null,
      relayEnabled: false,
      relayPath: null,
      // The gateway host the host-side relay forwards to, as published by the
      // bridge. A direct target naming this host can never be delivered from a
      // browser (Basic auth -> preflight the gateway answers without CORS
      // headers; the opaque no-cors fallback -> a cross-site POST the gateway
      // refuses), so such a target is folded onto the relay route instead.
      relayUpstreamHost: null,
      // The gateway's path as well: one gateway serves several notify keys, and
      // a target pointing at a different key must keep posting to that key
      // instead of being folded onto the relay's own.
      relayUpstreamPath: null,
      // Why the last probe failed, when it did: the gate's own reason
      // ('bad-host' | 'cross-origin' | ...) or 'http-403' when the refusal
      // carried nothing readable. null whenever the last probe was not a fault.
      lastReason: null,
      lastProbeAt: null,
      lastBeaconAt: null
    };
    var bridgeProbeTimer = null;
    var bridgeBeatTimer = null;
    var bridgeProbeDeferred = false;
    // Set by the disposer: a probe whose fetch is still in flight when the
    // plugin is disabled (or hot-reloaded) would otherwise re-arm the heartbeat
    // against a page container that no longer exists, and its lease would keep
    // the host's fallback switched off with nothing left to release it.
    var bridgeStopped = false;
    function hostBridgeIntervalMs(leaseMs) {
      var ms = typeof leaseMs === "number" && isFinite(leaseMs) && leaseMs > 0 ? leaseMs : HOST_BRIDGE_DEFAULT_LEASE_MS;
      return Math.max(HOST_BRIDGE_BEAT_MIN_MS, Math.min(HOST_BRIDGE_BEAT_MAX_MS, Math.round(ms / 3)));
    }
    // Leave the lease unless a pagehide already did it for us.
    function stopHostBridgeBeat() {
      if (bridgeBeatTimer) { try { clearInterval(bridgeBeatTimer); } catch (e) {} bridgeBeatTimer = null; }
    }
    function hostBridgePost(body, keepalive) {
      try {
        if (typeof fetch !== "function") return Promise.resolve(null);
        var headers = {};
        for (var k in HOST_BRIDGE_HEADERS) {
          if (Object.prototype.hasOwnProperty.call(HOST_BRIDGE_HEADERS, k)) headers[k] = HOST_BRIDGE_HEADERS[k];
        }
        headers["Content-Type"] = "application/json";
        return fetch(HOST_BRIDGE_ROUTE, {
          method: "POST",
          // Same-origin is the browser default here; the host's gate rejects a
          // request without the intent header, which is also what keeps a
          // cross-origin page from steering the lease.
          mode: "same-origin",
          cache: "no-store",
          headers: headers,
          body: JSON.stringify(body),
          keepalive: !!keepalive
        }).then(function () { return null; }, function () { return null; });
      } catch (e) {
        return Promise.resolve(null);
      }
    }
    // The heartbeat carries the language, the two mute lists, the reply-finished
    // policy and the external forward switches. The first two keep the host's wording and its silence
    // right, and the switches are what a host push is *about*: with 「转发外部通知」
    // off, the page sends nothing, so a host half that kept sending would deliver
    // exactly the alert the user turned off as soon as the tab closed. The page's
    // delivery heuristics (visibility, idle, current session) still stay out —
    // the host cannot see them, and honouring half of a rule nobody can compute
    // is worse than not honouring it at all. The mute list and these switches are
    // different in kind: the user wrote them into the config, so the host obeying
    // them is the page's own meaning.
    function externalForBeat() {
      return {
        enabled: config.externalEnabled === true,
        attention: config.externalAttention !== false,
        done: config.externalDone !== false
      };
    }
    function hostBridgeBeat() {
      hostBridgeState.lastBeaconAt = Date.now();
      hostBridgePost({ alive: true, language: effectiveLang(), muted: mutedForBeat(mutedSessions(), MUTED_BEAT_BUDGET),
        mutedWorkspaces: mutedForBeat(config.mutedWorkspaces, WORKSPACE_BEAT_BUDGET), donePolicy: donePolicy(), external: externalForBeat() }, false);
    }
    // One probe: ask the host whether it has a fallback, then start or stop the
    // lease to match. Every failure mode is silent — the reminder path must
    // never notice this runs.
    function probeHostBridge() {
      try {
        // The plugin was disposed (or is being hot-reloaded): a beacon or a
        // heartbeat from here would hold a lease nothing can release.
        if (bridgeStopped) return;
        // A hidden page is not a page the user is watching: it probes when it
        // comes back (see the deferred flag below) instead of on every tick.
        if (hidden()) { bridgeProbeDeferred = true; return; }
        if (typeof fetch !== "function") return;
        hostBridgeState.lastProbeAt = Date.now();
        fetch(HOST_BRIDGE_ROUTE, { method: "GET", cache: "no-store" })
          .then(function (res) { return hostBridgeAnswer(res); })
          .then(function (answer) {
            // null = the host is up but serves no bridge: the unavailable
            // branch, which is also what a default install looks like.
            if (!answer) { hostBridgeUnavailable(); return; }
            // The host's gate turned the page away: a real fault, carrying the
            // reason the settings row has to show.
            if (answer.denied) { hostBridgeError(answer.denied); return; }
            applyHostBridgeProbe(answer.body);
          }, function () { hostBridgeError(null); })
          .catch(function () { hostBridgeError(null); });
      } catch (e) {
        hostBridgeError(null);
      }
    }
    // Read the probe reply. Four outcomes, and telling them apart is the whole
    // point: an absent route is the normal state of a default install, a
    // refusal is a deployment fault worth naming, and only the rest is a fault
    // the user cannot act on.
    //   { body }              the bridge answered
    //   { denied: reason }    the gate refused this page (401/403/409)
    //   null                  the host is up but has no bridge (or no body to
    //                         read) -> 'unavailable', never an error
    //   throws                a 5xx or an unreadable body -> 'error'
    function hostBridgeAnswer(res) {
      if (!res) return null;
      var status = typeof res.status === "number" ? res.status : 0;
      // 404: the route is not registered (hostFallback and relay both off, which
      // is the default). 501: this host does not serve the route at all. 204:
      // the route exists but sent nothing to read. None of those is a fault, and
      // reading res.json() on an empty body would turn them into one.
      if (status === 404 || status === 501 || status === 204) return null;
      // The gate's refusals, and the ones the host serves on purpose. A 403 is
      // the most likely thing to go wrong in a real deployment (the tunnel Host
      // or the page origin is missing from allowedOrigins), so it is reported,
      // never folded into "not enabled".
      if (status === 401 || status === 403 || status === 409) return hostBridgeDenied(res, status);
      if (status >= 500) throw new Error("bridge-http-" + status);
      if (res.ok === false) return null;
      if (typeof res.json !== "function") return null;
      // A body that is not JSON rejects this promise (or throws before it is
      // even built): an older host, or something sitting between the page and
      // it. Either way the caller lands on 'error', which is the point.
      return Promise.resolve(res.json()).then(function (body) {
        return body && typeof body === "object" ? { body: body } : null;
      });
    }
    // A refusal reply. The gate answers `{ok:false, reason}` and that reason is
    // the only thing that tells the user which key to fix, so it is read when
    // the reply is readable at all and otherwise replaced by the status. Every
    // way of failing here (no reader, a synchronous throw, a rejection, a body
    // without a reason) ends at the same fallback.
    function hostBridgeDenied(res, status) {
      var fallback = "http-" + status;
      var read = null;
      try { read = typeof res.json === "function" ? res.json() : null; } catch (e) { read = null; }
      if (!read || typeof read.then !== "function") return { denied: fallback };
      return read.then(function (body) {
        var reason = body && typeof body === "object" && typeof body.reason === "string" && body.reason ? body.reason : "";
        return { denied: reason || fallback };
      }, function () { return { denied: fallback }; });
    }
    function applyHostBridgeProbe(body) {
      var hf = body.hostFallback;
      // The relay is its own feature: a user may want the same-origin relay
      // without the closed-page fallback, so its path is read no matter what
      // hostFallback says. relay.path only comes back while the relay is
      // enabled, and its presence is the state; the address the user pastes
      // into a webhook is this page's own origin plus that path.
      var relay = body.relay;
      applyHostBridgeRelay(relay);
      // A usable answer clears any refusal the page was reporting before.
      hostBridgeState.lastReason = null;
      if (hf && hf.enabled === true) {
        hostBridgeState.leaseMs = typeof hf.leaseMs === "number" && hf.leaseMs > 0
          ? hf.leaseMs : HOST_BRIDGE_DEFAULT_LEASE_MS;
        hostBridgeState.state = "active";
        startHostBridgeBeat();
        return;
      }
      // The host answered and has no fallback to hold off: nothing to
      // coordinate with. The relay path (if any) survives — it is a separate
      // feature.
      hostBridgeState.state = "unavailable";
      hostBridgeState.leaseMs = null;
      stopHostBridgeBeat();
    }
    // One trailing slash does not make a different endpoint, so both sides of
    // the upstream-path comparison drop it.
    function trimTailSlash(p) {
      return p.length > 1 && p.charAt(p.length - 1) === "/" ? p.slice(0, -1) : p;
    }
    function applyHostBridgeRelay(relay) {
      // A relay path that does not start with "/" would be resolved relative to
      // the current page instead of the origin, so it is not usable as an
      // absolute address: treat it as "no relay" rather than folding onto a
      // guessed path.
      hostBridgeState.relayPath = relay && relay.enabled === true && typeof relay.path === "string" && relay.path.charAt(0) === "/"
        ? relay.path : null;
      hostBridgeState.relayEnabled = !!hostBridgeState.relayPath;
      // An older host does not publish the upstream host; the fold then stays
      // off rather than guessing a gateway name.
      hostBridgeState.relayUpstreamHost = hostBridgeState.relayEnabled && relay && typeof relay.upstreamHost === "string" && relay.upstreamHost
        ? relay.upstreamHost.toLowerCase() : null;
      hostBridgeState.relayUpstreamPath = hostBridgeState.relayEnabled && relay && typeof relay.upstreamPath === "string" && relay.upstreamPath.charAt(0) === "/"
        ? trimTailSlash(relay.upstreamPath) : null;
    }
    // The host is reachable but has no bridge (an unregistered route, or a reply
    // with nothing in it): nothing to coordinate with, nothing to alarm about.
    function hostBridgeUnavailable() {
      hostBridgeState.state = "unavailable";
      hostBridgeState.leaseMs = null;
      hostBridgeState.lastReason = null;
      applyHostBridgeRelay(null);
      stopHostBridgeBeat();
    }
    // No usable answer from the host (fetch refused, a 5xx, a body that is not
    // the bridge JSON, or the gate's own refusal): the page cannot coordinate —
    // and cannot even tell what the host offers — so it stops beating and
    // reports why through debug() / the settings row. `reason` names the fault
    // when the host or the status did.
    function hostBridgeError(reason) {
      hostBridgeState.state = "error";
      hostBridgeState.leaseMs = null;
      hostBridgeState.relayPath = null;
      hostBridgeState.relayEnabled = false;
      hostBridgeState.relayUpstreamPath = null;
      hostBridgeState.lastReason = typeof reason === "string" && reason ? reason : null;
      stopHostBridgeBeat();
    }
    function startHostBridgeBeat() {
      stopHostBridgeBeat();
      if (bridgeStopped) return;
      hostBridgeBeat();
      // The timer only mirrors a lease the host already granted; there is
      // nothing to release from here, and a beat failure is the host's own
      // expired lease to notice.
      bridgeBeatTimer = setInterval(hostBridgeBeat, hostBridgeIntervalMs(hostBridgeState.leaseMs));
    }
    // The page is going away: release the lease at once so the host takes over
    // within a beat instead of after the lease runs out, then stay quiet.
    function releaseHostBridgeLease() {
      stopHostBridgeBeat();
      // The same fields as a beat, with alive:false — the language still rides
      // along, because the host's next alert (the one this release enables) is
      // worded from it, and so do the reply-finished policy and the external
      // switches, which decide whether the host may send that alert at all.
      var body = { alive: false, language: effectiveLang(), donePolicy: donePolicy(), external: externalForBeat() };
      hostBridgeState.lastBeaconAt = Date.now();
      // keepalive lets the browser finish this POST while the document unloads.
      hostBridgePost(body, true);
    }
    function onHostBridgeHide() {
      if (hidden()) { bridgeProbeDeferred = true; return; }
      if (bridgeProbeDeferred) {
        bridgeProbeDeferred = false;
        probeHostBridge();
      }
    }
    // A pagehide released the lease for good, but the page may come back: a
    // back/forward-cache restore fires no load event (and no fresh boot probe),
    // so without this the page would sit there alive while the host keeps
    // pushing, and every such alert arrives twice until the next 60 s probe
    // corrects it. Only `persisted` needs a probe: an ordinary pageshow always
    // follows a real load, whose initHostBridge() probe just ran — and one
    // happening while the page is hidden defers anyway.
    function onHostBridgeShow(event) {
      if (event && event.persisted) probeHostBridge();
    }
    // Start the coordination loop. Idempotent, and every listener is wrapped:
    // a page container without the event API must simply keep working without
    // host coordination. Returns the disposer the plugin's effect registers:
    // disabling the plugin (or a hot reload) has to stop the probe, drop the
    // listeners and release the lease, or a page that is gone keeps the host's
    // fallback switched off forever.
    function initHostBridge() {
      bridgeStopped = false;
      try {
        probeHostBridge();
        if (!bridgeProbeTimer) {
          bridgeProbeTimer = setInterval(function () {
            if (hidden()) { bridgeProbeDeferred = true; return; }
            probeHostBridge();
          }, HOST_BRIDGE_PROBE_MS);
        }
      } catch (e) {}
      try {
        document.addEventListener("visibilitychange", onHostBridgeHide);
      } catch (e) {}
      try {
        window.addEventListener("pagehide", releaseHostBridgeLease);
      } catch (e) {}
      try {
        window.addEventListener("pageshow", onHostBridgeShow);
      } catch (e) {}
      return function () {
        bridgeStopped = true;
        if (bridgeProbeTimer) { try { clearInterval(bridgeProbeTimer); } catch (e) {} bridgeProbeTimer = null; }
        try { document.removeEventListener("visibilitychange", onHostBridgeHide); } catch (e) {}
        try { window.removeEventListener("pagehide", releaseHostBridgeLease); } catch (e) {}
        try { window.removeEventListener("pageshow", onHostBridgeShow); } catch (e) {}
        // Release rather than just stop: the host reads "no lease" as "push it
        // yourself", which is exactly what a disabled page should hand back.
        releaseHostBridgeLease();
      };
    }

    // Bring the window forward and make the alerted session the current one,
    // so a click on the toast lands on the conversation that needs the user
    // instead of just the app. Navigation moved with the host API: `sessions`
    // exposed open(id) through 0.1.5-rc.3, and 0.1.6+ routes the same action
    // through `uiWorkspace.openSession(id)`. Every failure here is non-fatal: a
    // session that left the list, an older host without either verb, or a
    // cordis service that cannot be resolved must still leave a usable window
    // in front.
    function focusSession(sessionId) {
      raiseWindow();
      if (!sessionId) return;
      if (isArchivedSession(sessionId)) return;
      try {
        var st = listStore && listStore.getSnapshot();
        if (st && st.byId && !st.byId[sessionId] && currentSessionId() !== sessionId) return;
        var svc = lookupService("sessions");
        if (svc && typeof svc.open === "function") { svc.open(sessionId); return; }
        var ws = lookupService("uiWorkspace");
        if (ws && typeof ws.openSession === "function") ws.openSession(sessionId);
      } catch (e) {}
    }
    // ─────────────── approval quick-decision bridge ───────────────
    // Action buttons exist only on persistent notifications
    // (ServiceWorkerRegistration.showNotification); the Notification()
    // constructor throws on an `actions` option. The worker half lives at the
    // bottom of this file's wrapper and only relays clicks back here, where the
    // pending interaction's own answer() settles the request.
    var BRIDGE_CHANNEL = "dsh-notify-me:bridge";
    var swRegistration = null;
    var swState = "idle"; // idle | disabled | registering | active | unsupported:* | failed:*
    var bridgeListening = false;
    var actionChannel = null;
    // Keyed by interaction key: every toast that carries buttons has a record
    // here, so a click can only ever decide the exact request it was raised
    // for. { sessionId, interaction, tag, test }
    var pendingActions = Object.create(null);
    // The single-record combo URL of THIS bundle — the only URL that may be
    // registered as a worker, since a multi-plugin combo would evaluate every
    // other plugin's factory in the worker and fail the registration. The boot
    // graph publishes it per entry ({id, url, rev}).
    function selfBundleUrl() {
      try {
        var boot = window.__DSH_BOOT__;
        var entries = boot && boot.entries;
        if (Array.isArray(entries)) {
          for (var i = 0; i < entries.length; i++) {
            var e = entries[i];
            if (e && e.id === "dsh-notify-me" && typeof e.url === "string" && e.url) return e.url;
          }
        }
      } catch (e) {}
      return null;
    }
    function ensureActionBridge() {
      if (!config.quickActions) { swState = "disabled"; return; }
      if (swState === "active" || swState === "registering") return;
      listenBridge();
      try {
        if (typeof navigator === "undefined" || !navigator.serviceWorker) {
          swState = "unsupported: no service worker";
          return;
        }
        if (window.isSecureContext === false) {
          swState = "unsupported: insecure context";
          return;
        }
        var url = selfBundleUrl();
        if (!url) {
          swState = "unsupported: bundle url unknown";
          return;
        }
        swState = "registering";
        navigator.serviceWorker.register(url).then(function (reg) {
          try {
            swRegistration = reg || null;
            if (!reg) { swState = "failed: no registration"; return; }
            if (reg.active) { swState = "active"; return; }
            var w = reg.installing || reg.waiting;
            if (!w) { swState = "active"; return; }
            var settle = function () {
              try {
                if (reg.active || w.state === "activated") swState = "active";
                else if (w.state === "redundant") swState = "failed: worker redundant";
              } catch (e) {}
            };
            try { w.addEventListener("statechange", settle); } catch (e) {}
            settle();
          } catch (e) {
            swState = "failed: " + ((e && e.message) || e);
          }
        }, function (err) {
          swState = "failed: " + ((err && err.message) || err);
        });
      } catch (e) {
        swState = "failed: " + ((e && e.message) || e);
      }
    }
    function bridgeActive() {
      return !!(swRegistration && swState === "active");
    }
    // A worker registration that failed once at boot used to stay failed for the
    // rest of the window's life: every approval after an installed app's cold
    // start went out button-less while the same approval in a tab had buttons
    // (issue #82). Retry once, on the first approval that needs the bridge — a
    // transient failure then costs one notification, not the whole session.
    var bridgeRetried = false;
    function retryActionBridge() {
      if (bridgeRetried || !config.quickActions) return;
      if (swState === "disabled" || swState === "registering" || swState === "active") return;
      bridgeRetried = true;
      ensureActionBridge();
    }
    // ── plain reminders through the worker (Android, issue #51) ──────────
    // Android Chrome has no usable Notification constructor: `new
    // Notification(...)` throws "Illegal constructor. Use
    // ServiceWorkerRegistration.showNotification() instead.", and only the
    // approval path above ever touched the worker, so every other reminder was
    // rejected there outright. The worker is the only channel left, so it is
    // registered without the quickActions gate and plain toasts go through it
    // (no buttons — Android does not render them anyway).
    //
    // The registration cannot wait on navigator.serviceWorker.ready: the worker
    // scope is the bundle directory under /plugins/, so it never controls the
    // page and ready never resolves. Wait for the worker itself to activate.
    var plainWorker = null; // promise of a registration ready for plain toasts
    var ctorBroken = false; // the constructor refused, so the worker took over
    function notificationCtorUsable() {
      try {
        if (typeof Notification !== "function") return false;
        var ua = "";
        try { ua = (typeof navigator !== "undefined" && navigator.userAgent) || ""; } catch (e) {}
        // Android Chrome keeps the constructor but refuses to let a page call
        // it, so asking is not an option: the platform is decided up front.
        return !/Android/i.test(ua);
      } catch (e) { return false; }
    }
    // A platform refusal, not a permission problem: the constructor exists but
    // may not be called from a page on this platform.
    function isCtorRefusal(e) {
      var msg = (e && (e.message || String(e))) || "";
      return /Illegal constructor|not a constructor/i.test(msg);
    }
    function waitForActiveWorker(reg) {
      if (!reg) return Promise.resolve(null);
      if (reg.active) return Promise.resolve(reg);
      var w = reg.installing || reg.waiting;
      if (!w) return Promise.resolve(null);
      return new Promise(function (resolve) {
        var timer = setTimeout(function () { resolve(reg.active ? reg : null); }, 8000);
        var settle = function () {
          var done = false;
          try {
            done = w.state === "activated" || w.state === "redundant" || !!reg.active;
          } catch (e) { done = true; }
          if (!done) return;
          clearTimeout(timer);
          resolve(reg.active && w.state !== "redundant" ? reg : null);
        };
        try { w.addEventListener("statechange", settle); } catch (e) {}
        settle();
      });
    }
    function plainWorkerReady() {
      if (plainWorker) return plainWorker;
      // The approval bridge may already own the registration; reusing it keeps
      // the bundle registered once per page instead of twice.
      if (swRegistration && swState === "active") {
        plainWorker = Promise.resolve(swRegistration);
        return plainWorker;
      }
      try {
        if (typeof navigator === "undefined" || !navigator.serviceWorker) return Promise.resolve(null);
        var url = selfBundleUrl();
        if (!url) return Promise.resolve(null);
        plainWorker = navigator.serviceWorker.register(url).then(waitForActiveWorker, function () {
          plainWorker = null;
          return null;
        }).then(function (reg) {
          if (!reg) plainWorker = null;
          return reg;
        });
      } catch (e) {
        plainWorker = null;
        return Promise.resolve(null);
      }
      return plainWorker;
    }
    // Closes every notification carrying `tag` through the plain worker. The
    // approval path has closeNotificationTag(), but it goes through the bridge
    // registration, which may not exist when only plain toasts ran.
    function closePlainTag(tag) {
      plainWorkerReady().then(function (reg) {
        if (!reg || typeof reg.getNotifications !== "function") return null;
        return reg.getNotifications();
      }).then(function (list) {
        if (!Array.isArray(list)) return;
        for (var i = 0; i < list.length; i++) {
          try { if (!tag || list[i].tag === tag) list[i].close(); } catch (e) {}
        }
      }).catch(function () {});
    }
    function showPlainWorkerToast(kind, title, body, sessionId, tag) {
      var policy = config.autoDismiss === "always" || config.autoDismiss === "never" ? config.autoDismiss : "present";
      var shown;
      noteToastChannel("worker");
      try {
        shown = plainWorkerReady().then(function (reg) {
          if (!reg) throw new Error("no service worker");
          return reg.showNotification(title, {
            body: body || "",
            tag: tag,
            renotify: true,
            // Same reason as the constructor branch: "never close" must keep
            // the toast on screen, not merely skip our own timer (issue #53).
            requireInteraction: policy === "never",
            silent: !systemCue(kind),
            icon: (location.origin || "") + NOTIFY_ICON_PATH,
            data: { sessionId: sessionId || null, kind: kind, focus: config.autoFocus !== false }
          });
        });
      } catch (e) {
        noteToastReject(tag, e);
        return;
      }
      lastToastPending = shown;
      // Click handling lives in the worker's notificationclick listener, which
      // routes the session back through the bridge message; nothing to bind here.
      trackToast(tag, function () { closePlainTag(tag); });
      shown.then(function () {
        if (policy === "never") return;
        setTimeout(function () {
          if (policy !== "always" && hidden()) return;
          closePlainTag(tag);
        }, 5000);
      }, function (e) {
        // Being unable to show is worth surfacing on the settings page, but it
        // must not break the reminder pipeline (issue #18's lesson).
        noteToastReject(tag, e);
      });
    }
    // Both relay paths end here; the worker's broadcast goes to every
    // same-origin page and the postMessage to every window client, so the
    // handler must be idempotent (decidePending() is a one-shot per key).
    function listenBridge() {
      if (bridgeListening) return;
      bridgeListening = true;
      try {
        if (typeof navigator !== "undefined" && navigator.serviceWorker &&
            typeof navigator.serviceWorker.addEventListener === "function") {
          navigator.serviceWorker.addEventListener("message", function (ev) {
            try { onBridgeMessage(ev && ev.data); } catch (e) {}
          });
        }
      } catch (e) {}
      try {
        if (typeof BroadcastChannel === "function") {
          actionChannel = new BroadcastChannel(BRIDGE_CHANNEL);
          actionChannel.onmessage = function (ev) {
            try { onBridgeMessage(ev && ev.data); } catch (e) {}
          };
        }
      } catch (e) {}
    }
    function onBridgeMessage(msg) {
      if (!msg || msg.source !== "dsh-notify-me" || msg.type !== "notification") return;
      if (msg.action === "approve") { decidePending(msg.key, "allowed-once"); return; }
      if (msg.action === "reject") { decidePending(msg.key, "rejected"); return; }
      // The worker picks the one window a click should land on (see the bridge):
      // its `navigate: false` copies keep every other DSH tab from stealing
      // focus or switching its own conversation. A message from before that
      // flag existed carries none and falls back to the old best-effort route.
      if (msg.navigate === false) return;
      if (config.autoFocus) focusSession(msg.sessionId || null);
    }
    // The live interaction wins over the reference captured at alert time (the
    // wait may have been replaced), and a key with no live record is stale —
    // the notification outlived its request, so the click must decide nothing.
    function findPendingByKey(key) {
      try {
        var svc = lookupService("uiSession");
        var found = interactionStore(svc);
        if (!found) return null;
        var snap = found.store.getSnapshot();
        if (!snap || typeof snap.forEach !== "function") return null;
        var hit = null;
        snap.forEach(function (value) {
          if (hit) return;
          var it = pendingOf(value, found.source);
          if (it && it.key === key) hit = it;
        });
        return hit;
      } catch (e) { return null; }
    }
    function closeNotificationTag(tag) {
      if (!swRegistration || typeof swRegistration.getNotifications !== "function") return;
      try {
        var done = function (list) {
          for (var i = 0; i < (list || []).length; i++) {
            try { list[i].close(); } catch (e) {}
          }
        };
        var r = swRegistration.getNotifications({ tag: tag });
        if (r && typeof r.then === "function") r.then(done, function () {});
        else done(r);
      } catch (e) {}
    }
    // One toast button press. outcome: 'allowed-once' | 'rejected' — exactly
    // the two decisions a manual answer in the conversation makes. fromToast
    // marks the clicks Windows already took out of the Action Center itself;
    // any other answer has to withdraw the native toast too, or it sits there
    // with buttons whose token is spent.
    function decidePending(key, outcome, fromToast) {
      var rec = key ? pendingActions[key] : null;
      if (!rec) return false; // already answered elsewhere, or a stale toast
      delete pendingActions[key];
      if (!rec.test) {
        closeNotificationTag(rec.tag);
        if (!fromToast && isWindowsDesktopPage()) removeWinToast(rec.tag);
      }
      if (rec.test) {
        // Test toasts settle nothing real; the feedback toast IS the proof that
        // the button clicked all the way through the worker bridge.
        deliver("done", texts().doneTitle, outcome === "allowed-once" ? texts().testApproved : texts().testRejected, null, null);
        notifyEvent("decision", { key: key, outcome: outcome, sessionId: rec.sessionId || null, test: true });
        return true;
      }
      var target = findPendingByKey(key) || rec.interaction;
      if (!target || target.key !== key || typeof target.answer !== "function") return false;
      try {
        var p = target.answer(outcome);
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch (e) { return false; }
      unmarkAttention(key);
      notifyEvent("decision", { key: key, outcome: outcome, sessionId: rec.sessionId || null });
      return true;
    }
    // Attach buttons to one alert. Only real approval interactions qualify:
    // they are the only kind whose decision is a plain binary, and the only one
    // whose object answers answer('allowed-once' | 'rejected').
    function quickFor(key, it, sessionId) {
      // The buttons are a rendering concern: a notification needs a live worker
      // bridge for OS actions. The pending record is kept either way, so a click
      // still settles the same decision (and debug().actionKeys stays honest
      // about what is waiting).
      if (!config.quickActions) return null;
      if (!it || it.kind !== "approval" || typeof it.answer !== "function") return null;
      var q = {
        key: key,
        sessionId: sessionId || null,
        interaction: it,
        tag: attentionTag(key),
        test: false
      };
      pendingActions[key] = q;
      return q;
    }
    function quickForTest(key) {
      var q = {
        key: key,
        sessionId: null,
        interaction: null,
        tag: attentionTag(key),
        test: true
      };
      pendingActions[key] = q;
      return q;
    }

    // A plain toast needs a tag unique to that one notification. It used to be
    // "dsh-notify-me-" + kind, which leans on renotify:true to replace the
    // previous banner of the same kind; Electron ignores that flag, so the
    // second toast of a kind silently overwrote the first and never re-alerted
    // (issue #15). A unique tag makes every toast a fresh alert everywhere,
    // while renotify stays meaningful on the web. Date.now() alone collides
    // when two alerts land in the same millisecond, hence the counter; the
    // >>> 0 wrap keeps it from ever going negative.
    //
    // The tag also has a hard length limit: Windows refuses a toast whose tag
    // is longer than 64 characters, and Chromium hands the platform not our
    // string but "n#<origin>#<ours>", so the room left depends on the page
    // origin. The approval test used to build "dsh-notify-me-attention-test:
    // approval:<13-digit ms>" = 51 characters; the desktop page's
    // dsh-app://app origin adds 16 more, 67 in total, and the platform refused
    // the constructor outright (issue #18). showToast() swallowed that throw and
    // the settings page had already printed "sent". Every tag now goes through
    // toastTag(), so the length is a property of one function instead of every
    // caller's arithmetic.
    var TOAST_TAG_LIMIT = 64;
    var TAG_ORIGIN_PREFIX = 3; // the "n#" before the origin and the "#" after it
    var toastSeq = 0;
    function toastTagBudget() {
      var prefix = TAG_ORIGIN_PREFIX;
      try {
        var origin = String((typeof location !== "undefined" && location.origin) || "");
        if (origin && origin !== "null") prefix += origin.length;
      } catch (e) {}
      var room = TOAST_TAG_LIMIT - prefix;
      // A pathological origin must not leave a tag with no room for a key at
      // all; below this the platform limit is the binding constraint anyway.
      return room > 20 ? room : 20;
    }
    // FNV-1a (32-bit) in base36: at most 7 characters, stable for a given
    // string, and cheap enough to run on every toast. Only the tail is hashed:
    // the readable "dsh-notify-me-attention-" prefix survives, so a shortened
    // tag still reads as an approval.
    function tagHash(s) {
      var h = 0x811c9dc5;
      for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
      }
      return h.toString(36);
    }
    function toastTag(raw) {
      var room = toastTagBudget();
      if (raw.length <= room) return raw;
      var h = tagHash(raw);
      var keep = room - h.length - 1;
      return keep > 0 ? raw.slice(0, keep) + "-" + h : h;
    }
    function uniqueToastTag(kind) {
      toastSeq = (toastSeq + 1) >>> 0;
      return toastTag("dsh-notify-me-" + kind + "-" + toastSeq + "-" + Date.now());
    }
    // Approval toasts keep a stable tag: closeNotificationTag() looks them up by
    // the very string the pending record was created with, so a shortened tag is
    // fine as long as it is built in exactly one place.
    function attentionTag(key) {
      return toastTag("dsh-notify-me-attention-" + key);
    }

    // The last toast the platform refused to create. A refusal is invisible by
    // construction — the constructor throws before anything is shown — and the
    // settings button printed "sent" regardless, which is exactly the silent
    // failure issue #18 reported. Keeping the reason here makes it readable from
    // debug() and lets the test buttons stop claiming success.
    var lastToastReject = null;
    // The Service Worker's showNotification() settles asynchronously, so its
    // refusal lands a tick later than the click that raised it. The settings
    // test keeps this promise and reports only after it settles; otherwise the
    // page claimed "sent" for a toast the platform had already dropped (the
    // surviving half of issue #18 on the only path that carries buttons).
    var lastToastPending = null;
    function noteToastReject(tag, err) {
      var message = "unknown";
      try { message = String((err && err.message) || err || "unknown"); } catch (e) {}
      lastToastReject = {
        tag: tag || "",
        length: (tag || "").length,
        message: message,
        at: new Date().toISOString()
      };
      try { console.warn("[dsh-notify-me] toast refused (" + lastToastReject.length + "-char tag): " + message); } catch (e) {}
    }
    // ─────────── withdrawing what is left over when the user comes back ───────
    // A toast raised while the page was away is kept on purpose (see the
    // autoDismiss note in showToast): walking off must never cost an alert.
    // Nothing used to withdraw it once the user was back, though — it hovered
    // over the very conversation it was about, or sat in the Action Center,
    // until its own timer or a click. Getting back to the page always ends in
    // one of three events (window focus, visibility, the first input after an
    // idle stretch) whichever route was used: taskbar, alt-tab, clicking the
    // notification itself, a restored window. All three mean the same thing —
    // the page is in front of the user again — so they all withdraw the
    // leftovers. Closing a toast only removes it from the screen: pendingActions
    // is untouched, so an approval is still answerable in the conversation
    // (and its answer still closes whatever toast a retry raises).
    var liveToasts = []; // constructor-path handles: { tag, close }
    var toastsWithdrawn = 0;
    var lastToastWithdrawAt = null;
    var LIVE_TOASTS_LIMIT = 24; // the platform shows far fewer; this is a leak guard
    function noteToastWithdraw(n) {
      if (!n) return;
      toastsWithdrawn += n;
      lastToastWithdrawAt = new Date().toISOString();
    }
    function trackToast(tag, close) {
      liveToasts.push({ tag: tag, close: close });
      if (liveToasts.length > LIVE_TOASTS_LIMIT) liveToasts.splice(0, liveToasts.length - LIVE_TOASTS_LIMIT);
    }
    // Closes the handle captured when a toast was raised. The native channels
    // (Windows WinRT toast, macOS Notification Center) outlive their own timer
    // on purpose, so the only way to take one down is the handle registered
    // here; closeNotificationTag() only knows service-worker notifications.
    function closeTrackedToast(tag) {
      for (var i = liveToasts.length - 1; i >= 0; i--) {
        if (liveToasts[i].tag !== tag) continue;
        var close = liveToasts[i].close;
        liveToasts.splice(i, 1);
        try { close(); } catch (e) {}
      }
    }
    function withdrawToasts() {
      // Opt-in: with keepOnReturn the user asked for the leftover alerts to
      // stay on screen (or in the notification center) until they dismiss them
      // — coming back to the page is not a dismissal.
      if (config.keepOnReturn) return 0;
      var list = liveToasts;
      liveToasts = [];
      for (var i = 0; i < list.length; i++) {
        try { list[i].close(); } catch (e) {}
      }
      noteToastWithdraw(list.length);
      // The worker path gives no handle back, so ask the registration for its
      // list: every notification under it is the plugin's own, which also
      // covers toasts raised before a page reload (this page instance never
      // held those). Closing is idempotent on both paths.
      if (swRegistration && typeof swRegistration.getNotifications === "function") {
        try {
          var done = function (notes) {
            var n = (notes || []).length;
            for (var j = 0; j < n; j++) {
              try { notes[j].close(); } catch (e) {}
            }
            noteToastWithdraw(n);
          };
          var r = swRegistration.getNotifications();
          if (r && typeof r.then === "function") r.then(done, function () {});
          else done(r);
        } catch (e) {}
      }
      return list.length;
    }
    // Last toast channel that actually posted. A support report about "no
    // buttons on the approval" is otherwise unanswerable: the same toast can
    // go out through the host (Windows desktop), the worker (the only path
    // that can draw buttons), the constructor or the plain worker, and only
    // the last two are button-less by construction (issue #80).
    var lastToastChannel = null;
    function noteToastChannel(name) {
      lastToastChannel = { channel: name, at: new Date().toISOString() };
    }
    // 'standalone' when the page runs as an installed app (PWA window). Kept in
    // debug() so a PWA-only complaint names its own environment (issue #80).
    function pageDisplayMode() {
      try {
        if (typeof matchMedia !== "function") return "browser";
        return matchMedia("(display-mode: standalone)").matches ? "standalone" : "browser";
      } catch (e) { return "browser"; }
    }
    // The body of an approval toast that reaches a channel without action
    // buttons. Without it the toast reads as a broken approval — the user sees
    // a request, no buttons, and no way to act (issue #80).
    function withNoActionsHint(body) {
      var hint = texts().noActions;
      if (!hint) return body || "";
      if (!body) return hint;
      // Full-width brackets already carry their own breathing room; an ASCII
      // opening paren needs a space before it in every language we ship.
      return body + (/^[\x20-\x7e]/.test(hint) ? " " : "") + hint;
    }
    function showToast(kind, title, body, sessionId, quick, forcePage) {
      // On the desktop nothing may leave before the native probe settles: a
      // wait already pending at boot would otherwise be "shown" into a channel
      // that does not exist yet and its key recorded as fired, so it never
      // replayed (macOS, PR #32 review) or it lost the native buttons
      // (Windows, #33). Both probes share the queue and the replay below.
      if ((isMacPage() && isDesktopShell() && !macProbeSettled) || (isWindowsDesktopPage() && !winProbeSettled)) {
        macDeferred.push({ kind: kind, title: title, body: body, sessionId: sessionId, quick: quick });
        return;
      }
      var tag = quick ? quick.tag : uniqueToastTag(kind);
      var policy = toastPolicy();
      // An actionable toast can only carry its buttons on the worker path. Every
      // other page channel draws none at all, and an installed window cannot be
      // trusted to draw them even there (issues #80 and #82) — so those bodies say
      // what to do instead of reading as a broken approval. A registration that
      // failed earlier gets one more try before deciding which shape this is.
      if (quick && !forcePage && !bridgeActive()) retryActionBridge();
      var pageBody = quick && (!bridgeActive() || pageDisplayMode() === "standalone") ? withNoActionsHint(body) : (body || "");
      // Windows desktop: every alert that ends up on screen there goes through
      // the host. Approvals need it for their buttons (issue #33); the
      // button-less "needs you" / "reply finished" alerts need it because a
      // renderer Notification on the packaged shell surfaces nowhere — the
      // shell registers no AppUserModelID of its own (issue #64). Everything
      // below is the page channel: macOS native, the bridge, the plain toast.
      if (!forcePage && winNative.enabled && isWindowsDesktopPage() &&
          (quick || kind === "attention" || kind === "done")) {
        showWinToast(kind, title, body, sessionId, quick, tag, function () {
          // The host refused after its probe said it could do this; nothing has
          // been shown, so let the page channel take the alert instead.
          showToast(kind, title, body, sessionId, quick, true);
        });
        noteToastChannel("win-native");
        // No close timer: an unanswered approval is the one alert that has to
        // outlive the next few seconds, and "a toast disappears while you are
        // walking back to the machine" is exactly the complaint in issue #53.
        // It leaves when the request is settled (decidePending), or when the
        // user is back at the page (withdrawToasts); the native XML carries
        // scenario="reminder" so Windows keeps it on screen instead of folding
        // it into Action Center after its own short duration. The button-less
        // alerts are not reminders: they keep the platform's own duration and
        // are withdrawn the same way unless autoDismiss is "never", which the
        // host state carries as persist.
        return;
      }
      if (!canToast()) {
        // The page channel is the only one left and it cannot post without the
        // platform's permission. Returning silently here made debug() and
        // api.test() claim an alert that never existed (issue #66), so record
        // the reason the same way every other failed channel does. The sound
        // and the title marker still fire on purpose (see canToast).
        var permission = "unavailable";
        try { permission = "Notification" in window ? Notification.permission : "unavailable"; } catch (e) {}
        noteToastReject(tag, new Error("notifications are not permitted (permission=" + permission + ")"));
        noteToastChannel("refused");
        return;
      }
      if (macNative.enabled) {
        showMacToast(kind, title, body, sessionId, tag);
        noteToastChannel("mac-native");
        scheduleNativeClose(function () { removeMacToast(tag); }, toastPolicy(), quick);
        return;
      }
      try {
        if (quick && bridgeActive()) {
          var d = texts();
          try {
            var shown = swRegistration.showNotification(title, {
              body: pageBody,
              tag: tag,
              renotify: true,
              // Same promise as the WinRT reminder scenario: Windows may not
              // fold a wait that is still unanswered into Action Center while
              // the user is elsewhere (issue #53).
              requireInteraction: true,
              // The plugin owns the audio (see showToast's silent note below),
              // except in the 'system' cue mode, which hands the sound back to
              // the platform on purpose.
              silent: !systemCue(kind),
              icon: (location.origin || "") + NOTIFY_ICON_PATH,
              data: { key: quick.key, sessionId: sessionId || null, kind: kind, test: !!quick.test, focus: config.autoFocus !== false },
              actions: [
                // The approval card in DSH renders reject first (left); a toast
                // that renders approve there makes a reflexive left click
                // approve the request (issue #70). Match the card.
                { action: "reject", title: d.reject },
                { action: "approve", title: d.approve }
              ]
            });
            // The worker call can refuse asynchronously for the same platform
            // reason; leaving the rejection unhandled would hide it just like
            // the swallowed constructor throw did (issue #18). The same promise
            // is what runTest() waits on before it reports "sent".
            if (shown && typeof shown.then === "function") {
              lastToastPending = shown;
              shown.catch(function (e) { noteToastReject(tag, e); });
            }
            // No auto-close on purpose: an unanswered approval stays clickable
            // (toast, then Action Center) until the request is settled — the
            // wait-teardown path closes it through closeNotificationTag().
            noteToastChannel("sw-actions");
            return;
          } catch (e) {
            // The worker refused the button-carrying toast after all: whatever
            // posts next has no buttons, so the body has to say so.
            pageBody = withNoActionsHint(body);
          }
        }
        // No constructor on this platform: hand the toast to the worker below.
        // The approval branch above already used the worker, so on Android only
        // the plain reminders ever reached this line (issue #51).
        if (!notificationCtorUsable() || ctorBroken) {
          showPlainWorkerToast(kind, title, pageBody, sessionId, tag);
          return;
        }
        var n = new Notification(title, {
          body: pageBody,
          tag: tag,
          renotify: true,
          // "Never close" has to reach the platform as well: without this the
          // toast still collapses into Action Center on Windows a few seconds
          // in, and the switch would only be cancelling our own timer (issue
          // #53).
          requireInteraction: policy === "never",
          // The plugin owns the audio: its WebAudio cues already differ per
          // kind (attention vs done) and answer the Sound toggle and volume
          // slider. Without this flag the platform plays its own chime on top
          // of the beep — two sounds stacked on one alert. The single exception
          // is the 'system' cue mode, which is precisely "let the platform play
          // it"; the master Sound switch still mutes that too.
          silent: !systemCue(kind),
          icon: (location.origin || "") + NOTIFY_ICON_PATH
        });
        // The handle is the only way to withdraw this one later; withdrawToasts()
        // fires whenever the user is back at the page.
        noteToastChannel("constructor");
        trackToast(tag, function () { n.close(); });
        if (config.autoFocus) {
          n.onclick = function () {
            focusSession(sessionId);
            n.close();
          };
        }
        // Longer for an actionable toast so there is time to click it, shorter
        // for a plain one: a notification that just sits there is noise.
        // close() also withdraws the toast from the notification center, so a
        // timer must not erase an alert the user never got to see. autoDismiss
        // picks between the three behaviours (see DEFAULTS); `policy` is the
        // same value the constructor's requireInteraction was raised with.
        if (quick) {
          // "Never close" means never, approval toast or not.
          setTimeout(function () {
            if (policy === "never") return;
            if (policy !== "always" && hidden()) return;
            n.close();
          }, 12000);
        } else if (policy !== "never") {
          setTimeout(function () { if (policy !== "always" && hidden()) return; n.close(); }, 5000);
        }
      } catch (e) {
        // The constructor exists but this platform refuses to let a page call
        // it (Android). Retry through the worker once, and remember the refusal
        // so later toasts skip the constructor entirely.
        if (isCtorRefusal(e)) {
          ctorBroken = true;
          showPlainWorkerToast(kind, title, pageBody, sessionId, tag);
          return;
        }
        noteToastReject(tag, e);
      }
    }

    // Sound: WebAudio beeps (no asset needed). The context only runs after a
    // user gesture; we unlock it on the first pointer/key event.
    //
    // It also has to let go again. Firefox holds an output device open for every
    // *running* AudioContext, silent or not, so a page that leaves one running
    // pins the sink for as long as the tab lives: with a Bluetooth headset that
    // means the sink never reaches idle. The context is therefore woken only
    // around the cue that needs it and put back to sleep once that cue has rung
    // out. `cueEndTimer` holds the one pending wake-back, so a later cue pushes
    // it out instead of stacking timers.
    var audioCtx = null;
    var audioReady = false; // a wake-up has been confirmed, so the context can play
    var audioWake = null; // the wake-up in flight, shared by everyone asking in one tick
    var cueEndTimer = 0;
    var cueEndAt = -1; // audio-clock instant the queued cue has rung out (-1: none)
    var cueEndTicks = 0;
    function parkAudio() {
      if (!audioCtx || audioCtx.state !== "running") return;
      audioCtx.suspend().catch(function () {});
    }
    // The cue is measured on the audio clock, not the wall clock. A context
    // woken from a cold sleep starts its own clock late — resume() resolves
    // after a round trip the page's timers know nothing about — so a fixed tail
    // could park the context while the last tone was still sounding, and the
    // user heard a note cut in half (issue #67). Poll until the audio clock has
    // actually passed the end of the cue.
    function cueParkTick() {
      cueEndTimer = 0;
      if (!audioCtx || cueEndAt < 0) return;
      if (audioCtx.currentTime >= cueEndAt) {
        cueEndAt = -1;
        cueEndTicks = 0;
        parkAudio();
        return;
      }
      // Nothing is going to move that clock: the wake-up was refused or the
      // platform never resumes a context that has no sticky activation. Stop
      // polling instead of keeping a timer alive for the life of the page.
      if (audioCtx.state !== "running" && !audioWake) {
        cueEndAt = -1;
        cueEndTicks = 0;
        return;
      }
      // Running but frozen for far longer than any cue lasts: hand the device
      // back anyway rather than pin it (#43).
      if (++cueEndTicks > 100) {
        cueEndAt = -1;
        cueEndTicks = 0;
        parkAudio();
        return;
      }
      cueEndTimer = setTimeout(cueParkTick, 120);
    }
    function sleepAfterCue(endAt) {
      if (cueEndTimer) clearTimeout(cueEndTimer);
      cueEndAt = Math.max(cueEndAt, endAt);
      cueEndTicks = 0;
      cueEndTimer = setTimeout(cueParkTick, 120);
    }
    // Wall-clock variant for a cue that is not on the audio graph (the picked
    // <audio> file plays outside it) and for a gesture that plays nothing at all.
    function suspendAfterCue(delayMs) {
      if (cueEndTimer) clearTimeout(cueEndTimer);
      cueEndAt = -1;
      cueEndTicks = 0;
      cueEndTimer = setTimeout(function () {
        cueEndTimer = 0;
        parkAudio();
      }, delayMs);
    }
    // Asks the context to run and resolves when that is confirmed. A refusal
    // resolves too (there is nothing to report — the page may simply not play
    // yet), and clearing `audioWake` lets the next cue try again. Sharing the one
    // promise matters: unlockAudio() and the cue in the same tick would otherwise
    // call resume() twice, and the second caller would see `state` already flipped
    // to "running" and schedule against a clock that had not started.
    function wakeAudio() {
      if (!audioCtx) return null;
      if (audioWake) return audioWake;
      var started;
      try {
        started = audioCtx.resume();
      } catch (e) {
        return null;
      }
      audioWake = started.then(function () {
        audioReady = true;
        audioWake = null;
      }, function () {
        audioWake = null;
      });
      return audioWake;
    }
    function unlockAudio() {
      // Muted means nothing here will ever play, and creating the context anyway
      // is exactly what pinned the device the user switched off.
      if (!config.sound) return;
      try {
        if (!audioCtx) {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          audioCtx = new AC();
          if (audioCtx.state === "running") audioReady = true;
        }
        if (!audioReady) wakeAudio();
        // Activation is one-way, so a context woken by a click that plays nothing
        // has to fall asleep by itself. A cue fired in the same tick re-arms this
        // from tone() before the timer can run, so it never cuts a cue short.
        if (!cueEndTimer) suspendAfterCue(0);
      } catch (e) {}
    }
    // Runs one cue's scheduler against a context that is actually awake. With the
    // page already allowed to play this is synchronous; otherwise the cue waits
    // for the wake-up and is dropped when it is refused — scheduling while the
    // clock is frozen would queue the oscillators, and every cue fired before the
    // first click would burst out at once.
    function withAudio(build) {
      unlockAudio();
      if (!audioCtx) return;
      if (audioReady) { build(); return; }
      var awake = wakeAudio();
      if (!awake) return;
      awake.then(function () {
        // Settled is not the same as confirmed: check again after the refusal path.
        if (audioReady && config.sound) build();
      });
    }
    function tone(freq, startIn, durMs, vol) {
      if (!audioCtx) return;
      // Woken by withAudio() and parked again since: resuming is cheap and the
      // nodes of this cue can be queued in order right away. The wake promise
      // is shared with wakeAudio() so the park timer can tell an in-flight
      // resume from nothing at all (issue #67).
      if (audioCtx.state !== "running") wakeAudio();
      try {
        var t0 = audioCtx.currentTime + startIn;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + durMs / 1000 + 0.05);
        // Sleep once this cue's last oscillator has rung out, plus a little
        // tail, rather than when the cue is queued: the nodes are scheduled
        // ahead of the clock on purpose. `t0` is on the audio clock, so the
        // deadline survives a wake-up that lands late (issue #67).
        sleepAfterCue(t0 + durMs / 1000 + 0.06);
      } catch (e) {}
    }
    // 'custom' plays the file the user picked. Anything short of a started
    // element — no file stored, a browser without the element, a constructor or
    // play() that throws — falls through to the built-in cue, so an alert is
    // never silent merely because a stored file went missing or unreadable.
    // The last failure mode is different in kind: a decode or autoplay refusal
    // rejects play()'s promise instead of throwing, so it gets the built-in cue
    // handed to it as a fallback rather than falling through.
    function playCustomSound(kind, fallback) {
      var rec = readSound(kind);
      if (!rec) return false;
      try {
        var el = new Audio(rec.data);
        el.volume = Math.max(0, Math.min(1, config.volume));
        var started = el.play();
        if (started && typeof started.catch === "function") started.catch(fallback);
        // The media element plays outside the audio graph, so the context is not
        // what makes this audible and can go back to sleep straight away.
        if (audioCtx) suspendAfterCue(250);
        return true;
      } catch (e) { return false; }
    }
    // 'system' returns silently on purpose: showToast raises the toast
    // un-silenced for exactly this mode, so the OS plays its own notification
    // sound and the plugin must not stack a second cue on top of it.
    function playCue(kind, build) {
      if (!config.sound) return;
      var mode = soundMode(kind);
      if (mode === "system") return;
      function synth() {
        // An async rejection can land after the user muted everything.
        if (!config.sound) return;
        withAudio(build);
      }
      if (mode === "custom" && playCustomSound(kind, synth)) return;
      synth();
    }
    function playAttentionSound() {
      playCue("attention", function () {
        tone(880, 0.0, 140, config.volume);
        tone(1174, 0.16, 140, config.volume);
        tone(1568, 0.32, 200, config.volume);
      });
    }
    function playDoneSound() {
      playCue("done", function () {
        tone(659, 0.0, 150, config.volume);
        tone(988, 0.18, 260, config.volume);
      });
    }
    function unlockOnce() {
      unlockAudio();
      requestPermission();
    }
    function onFirstGesture() {
      unlockOnce();
      window.removeEventListener("pointerdown", onFirstGesture, true);
      window.removeEventListener("keydown", onFirstGesture, true);
    }
    window.addEventListener("pointerdown", onFirstGesture, true);
    window.addEventListener("keydown", onFirstGesture, true);

    // ───────────────────── external webhook forwarding ─────────────────────
    // Every alert fire() actually delivers is mirrored to the user's webhook
    // targets (Discord / Bark / Gotify / Feishu / ServerChan / WxPusher /
    // custom), so being away from the machine does not mean missing the "come
    // back" cue. Off by default: nothing leaves the browser until the user
    // fills in an endpoint.
    //
    // CORS reality: a page can only read a response the endpoint allows it to
    // read. Discord webhooks and Feishu bots answer with
    // Access-Control-Allow-Origin: *; ServerChan and WxPusher echo the page
    // origin; a self-hosted endpoint may do neither. So each send tries a plain
    // CORS POST first and, only when the browser itself refuses the exchange (a
    // rejection from fetch — not an HTTP error status, which means the server
    // did see the request), retries as a no-cors POST with a text/plain content
    // type: the request is still delivered, only the reply is unreadable
    // ("unverified"). The opaque body has to be one the server can still
    // parse: a form stays a form, and Bark's opaque fallback is a form too,
    // because a self-hosted bark-server reads no raw JSON body off its V1
    // route. Bark gets a third chance in the classic GET shape
    // `url/<title>/<body>` when even the opaque POST is refused. A transient failure
    // (network error, 5xx, 429) is retried on the configured backoff; anything
    // else stops at once, and a final failure lands in the dead-letter log.
    // ── SHA-256 / HMAC-SHA256 ──────────────────────────────────────────
    // Two signing modes need HMAC-SHA256: Feishu's 签名校验 and the custom
    // target's X-DSH-Notify-Signature header. Web Crypto's
    // crypto.subtle only exists in a secure context, and this plugin also runs
    // crypto.subtle only exists in a secure context, and this plugin also runs
    // on plain-http LAN pages and inside the desktop shell, so the digest is
    // implemented here: no dependency, no secure-context requirement, and the
    // smoke suite cross-checks it against Node's crypto module.
    var SHA256_K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    function utf8Bytes(s) {
      if (typeof TextEncoder === "function") return new TextEncoder().encode(s);
      var out = [];
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c >= 0xd800 && c <= 0xdbff) {
          var cp = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
        } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
      return new Uint8Array(out);
    }
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    function sha256(bytes) {
      var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
      var l = bytes.length;
      var total = (((l + 8) >> 6) + 1) << 6;
      var buf = new Uint8Array(total);
      buf.set(bytes);
      buf[l] = 0x80;
      var dv = new DataView(buf.buffer);
      dv.setUint32(total - 8, Math.floor(l / 0x20000000));
      dv.setUint32(total - 4, (l << 3) >>> 0);
      var w = new Array(64);
      for (var off = 0; off < total; off += 64) {
        var i;
        for (i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
        for (i = 16; i < 64; i++) {
          var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], hh = H[7];
        for (i = 0; i < 64; i++) {
          var t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + SHA256_K[i] + w[i]) | 0;
          var t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
          hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
        }
        H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
        H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + hh) | 0;
      }
      var out = new Uint8Array(32);
      var odv = new DataView(out.buffer);
      for (var j = 0; j < 8; j++) odv.setUint32(j * 4, H[j] >>> 0);
      return out;
    }
    function hmacSha256(keyStr, msgStr) {
      var key = utf8Bytes(keyStr);
      var msg = utf8Bytes(msgStr);
      if (key.length > 64) key = sha256(key);
      var k = new Uint8Array(64);
      k.set(key);
      var inner = new Uint8Array(64 + msg.length);
      var outer = new Uint8Array(64 + 32);
      for (var i = 0; i < 64; i++) {
        inner[i] = k[i] ^ 0x36;
        outer[i] = k[i] ^ 0x5c;
      }
      inner.set(msg, 64);
      outer.set(sha256(inner), 64);
      return sha256(outer);
    }
    function bytesToB64(bytes) {
      // Hand-rolled instead of btoa(): the page container is not guaranteed to
      // expose the legacy Web API global, and the signature is the one thing a
      // user cannot verify by eye.
      var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
      var s = "";
      for (var i = 0; i < bytes.length; i += 3) {
        var b0 = bytes[i];
        var b1 = i + 1 < bytes.length ? bytes[i + 1] : -1;
        var b2 = i + 2 < bytes.length ? bytes[i + 2] : -1;
        s += B64.charAt(b0 >> 2);
        s += B64.charAt(((b0 & 3) << 4) | (b1 < 0 ? 0 : b1 >> 4));
        s += b1 < 0 ? "=" : B64.charAt(((b1 & 15) << 2) | (b2 < 0 ? 0 : b2 >> 6));
        s += b2 < 0 ? "=" : B64.charAt(b2 & 63);
      }
      return s;
    }
    function bytesToHex(bytes) {
      var s = "";
      for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
      return s;
    }

    var externalStat = { sent: 0, unverified: 0, failed: 0, retried: 0, lastAt: null, lastStatus: null };
    var LS_EXTERNAL_DEAD = "dshNotifyMe.external.dead";
    var LS_EXTERNAL_HEALTH = "dshNotifyMe.external.health";
    var EXTERNAL_DEAD_MAX = 10;
    var WXPUSHER_ENDPOINT = "https://wxpusher.zjiecode.com/api/send/message";
    // Unknown / retired type ids degrade to the generic JSON shape instead of
    // dropping the target: an old profile keeps delivering after an upgrade.
    function externalType(t) {
      if (t === "discord" || t === "bark" || t === "gotify" || t === "feishu" ||
          t === "serverchan" || t === "wxpusher" || t === "telegram") return t;
      return "custom";
    }
    // Valid, enabled targets only. A stale entry (bad URL, missing token,
    // unknown type) is skipped rather than breaking the others; the settings
    // page only ever writes well-formed entries.
    function externalTargets() {
      var out = [];
      var list = config.externalTargets;
      if (!Array.isArray(list)) return out;
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        if (!t || typeof t !== "object" || t.enabled === false) continue;
        var type = externalType(t.type);
        var url = typeof t.url === "string" ? t.url.trim() : "";
        var secret = typeof t.secret === "string" ? t.secret.trim() : "";
        var template = typeof t.template === "string" ? t.template : "";
        var id = typeof t.id === "string" ? t.id : "";
        if (type === "wxpusher") {
          // The appToken and the receiver id are the whole configuration; the
          // endpoint itself is fixed, so there is no URL to get wrong.
          var token = typeof t.token === "string" ? t.token.trim() : "";
          var uid = typeof t.uid === "string" ? t.uid.trim() : "";
          if (!token || !uid) continue;
          out.push({ id: id, type: type, url: WXPUSHER_ENDPOINT, secret: "", template: template, token: token, uid: uid });
          continue;
        }
        if (type === "telegram") {
          // A bot token is <bot id>:<secret> and is itself the endpoint, so a
          // token that does not look like one would only produce a 404 with the
          // secret in the URL — skip it here instead.
          var botToken = typeof t.botToken === "string" ? t.botToken.trim() : "";
          var chatId = typeof t.chatId === "string" ? t.chatId.trim() : "";
          if (Number.isSafeInteger(t.chatId)) chatId = String(t.chatId);
          if (!/^[0-9]+:[A-Za-z0-9_-]+$/.test(botToken)) continue;
          if (!/^(?:-?[0-9]+|@[A-Za-z0-9_]+)$/.test(chatId)) continue;
          out.push({ id: id, type: type, url: "https://api.telegram.org/bot" + botToken + "/sendMessage", chatId: chatId, template: template });
          continue;
        }
        if (!/^https?:\/\//i.test(url)) continue;
        out.push({ id: id, type: type, url: url, secret: secret, template: template, token: "", uid: "" });
      }
      return out;
    }
    // The text every chat-style target shows. A target may pin its own template
    // ({{title}} / {{body}} / {{event}} / {{time}} / {{session}}); without one
    // the alert reads "title" then the body, which is what the previous
    // version sent as one string.
    function externalContent(target, ev) {
      if (!target.template) return ev.title + "\n" + ev.body;
      return target.template.replace(/\{\{\s*(title|body|event|time|session)\s*\}\}/g, function (m, key) {
        if (key === "title") return ev.title;
        if (key === "body") return ev.body;
        if (key === "event") return ev.kind;
        if (key === "session") return ev.sessionId || "";
        return ev.time;
      });
    }
    // Per-endpoint request, each shaped by that service's own convention.
    // `noCorsType` is the content type used for the opaque fallback: only the
    // three CORS-safelisted types may be set on a no-cors request, so a JSON
    // payload falls back to text/plain and a form stays a form. `noCorsBody`
    // replaces `body` on the opaque path when the two shapes differ.
    function externalRequest(target, ev) {
      var text = externalContent(target, ev);
      var jsonType = "application/json";
      var plainType = "text/plain;charset=UTF-8";
      var formType = "application/x-www-form-urlencoded;charset=UTF-8";
      var req;
      if (target.type === "discord") {
        req = { url: target.url, contentType: jsonType, noCorsType: plainType, headers: {}, body: JSON.stringify({ username: "DSH", content: text.length > 1900 ? text.slice(0, 1900) + "…" : text }) };
        return { type: "discord", req: req };
      }
      if (target.type === "bark") {
        // api.day.app answers the preflight; a self-hosted bark-server
        // (Finb/bark-server) ships no CORS middleware and no OPTIONS route,
        // so the JSON POST dies in the preflight and the opaque fallback is
        // what actually leaves. bark-server's V1 handler reads query, form,
        // multipart and path — never a raw JSON body — so that fallback is
        // the same fields as a form, the one shape both sides parse.
        var barkFields = { title: ev.title, body: text, group: "dsh-notify-me" };
        var barkForm = "";
        for (var bk in barkFields) {
          if (Object.prototype.hasOwnProperty.call(barkFields, bk)) barkForm += (barkForm ? "&" : "") + bk + "=" + encodeURIComponent(barkFields[bk] == null ? "" : String(barkFields[bk]));
        }
        return { type: "bark", req: { url: target.url, contentType: jsonType, noCorsType: formType, headers: {}, body: JSON.stringify(barkFields), noCorsBody: barkForm } };
      }
      if (target.type === "gotify") {
        return { type: "gotify", req: { url: target.url, contentType: jsonType, noCorsType: plainType, headers: {}, body: JSON.stringify({ title: ev.title, message: text, priority: ev.kind === "attention" ? 8 : 5 }) } };
      }
      if (target.type === "feishu") {
        // Feishu's signature is `base64(HMAC-SHA256(key = timestamp + "\n" +
        // secret, data = ""))` with the timestamp in seconds, carried inside
        // the JSON body (which Feishu's endpoint does expose to the browser).
        var fb = { msg_type: "text", content: { text: text } };
        if (target.secret) {
          var fts = String(Math.floor(Date.now() / 1000));
          fb.timestamp = fts;
          fb.sign = bytesToB64(hmacSha256(fts + "\n" + target.secret, ""));
        }
        return { type: "feishu", req: { url: target.url, contentType: jsonType, noCorsType: plainType, headers: {}, body: JSON.stringify(fb) } };
      }
      if (target.type === "serverchan") {
        // ServerChan (Turbo and ³ share this ABI) takes a form: title + desp,
        // and answers {"code":0}. A form content type is CORS-safelisted, so
        // the opaque fallback carries the same body unchanged. Turbo truncates
        // the title at 32 chars and refuses a newline in it.
        var sctTitle = String(ev.title || "").replace(/\s+/g, " ").slice(0, 32);
        return { type: "serverchan", req: { url: target.url, contentType: formType, noCorsType: formType, headers: {}, body: "title=" + encodeURIComponent(sctTitle) + "&desp=" + encodeURIComponent(text) } };
      }
      if (target.type === "wxpusher") {
        var uids = target.uid.split(/[,;\s]+/).filter(function (s) { return !!s; });
        return { type: "wxpusher", req: { url: target.url, contentType: jsonType, noCorsType: plainType, headers: {}, body: JSON.stringify({ appToken: target.token, content: text, summary: ev.title, contentType: 1, uids: uids }) } };
      }
      if (target.type === "telegram") {
        // Bot API: form-encoded chat_id + text, and the bot token is part of the
        // path, so the endpoint is fixed and the token is the whole secret. A
        // form is CORS-safelisted, so the opaque fallback carries the same body.
        // One message is capped at 4096 characters; cut on a code-unit boundary
        // and drop a half-started surrogate pair rather than sending a broken
        // one, because the API rejects the whole message over it.
        if (text.length > 4096) {
          var tg = text.slice(0, 4095);
          if (/[\uD800-\uDBFF]$/.test(tg)) tg = tg.slice(0, -1);
          text = tg + "…";
        }
        return { type: "telegram", req: { url: target.url, contentType: formType, noCorsType: formType, headers: {}, body: "chat_id=" + encodeURIComponent(target.chatId) + "&text=" + encodeURIComponent(text) } };
      }
      // custom: the generic event plus the rendered text, so a plain endpoint
      // (or a chat relay) can use either the fields or the text.
      req = {
        url: target.url,
        contentType: jsonType,
        noCorsType: plainType,
        headers: {},
        body: JSON.stringify({
          source: "dsh-notify-me",
          version: api.version,
          event: ev.kind,
          title: ev.title,
          body: ev.body,
          text: text,
          sessionId: ev.sessionId || null,
          time: ev.time
        })
      };
      if (target.secret) {
        // Outbound proof that the request came from this browser: the receiver
        // recomputes HMAC-SHA256(secret, raw body) and compares. Custom headers
        // make the request preflighted, so this only works on an endpoint that
        // answers OPTIONS — the opaque fallback cannot carry it.
        req.headers["X-DSH-Notify-Signature"] = "sha256=" + bytesToHex(hmacSha256(target.secret, req.body));
        req.headers["X-DSH-Notify-Timestamp"] = ev.time;
      }
      return { type: "custom", req: req };
    }
    // HTTP status / service code -> {status, retry}. Only transient failures are
    // worth another attempt; a wrong token or a malformed endpoint is not.
    function externalVerdict(type, res, bodyText) {
      if (!res) return { status: "failed (no response)", retry: true };
      if (!res.ok) {
        var retry = res.status >= 500 || res.status === 429;
        return { status: "failed (HTTP " + res.status + ")", retry: retry };
      }
      var parsed = null;
      if (bodyText) { try { parsed = JSON.parse(bodyText); } catch (e) { parsed = null; } }
      if (type === "telegram") {
        // The Bot API always answers JSON and does its own admission in the
        // body: `ok: false` with an `error_code` is a real refusal that arrived
        // with HTTP 200 (a bad chat id, a bot that was never started, a bot
        // removed from the group). `ok` missing or not a boolean means the reply
        // is not the Bot API's — sent, but not confirmed.
        if (!parsed || typeof parsed !== "object" || typeof parsed.ok !== "boolean") {
          return { status: "unverified", retry: false };
        }
        if (parsed.ok) return { status: "sent", retry: false };
        var tgCode = parsed.error_code;
        var tgHasCode = Number.isInteger(tgCode);
        var tgReason = tgHasCode ? "Telegram API " + tgCode : "Telegram API";
        return { status: "failed (" + tgReason + ")", retry: tgHasCode && (tgCode === 429 || tgCode >= 500) };
      }
      if (type === "feishu" || type === "serverchan" || type === "wxpusher") {
        // These answer 200 with a service code; a wrong token shows up there,
        // not in the HTTP status. DingTalk does the same but cannot be reached
        // from a page at all, hence no branch for it. Anything else on a 2xx —
        // an empty body, a proxy or WAF HTML page — cannot confirm delivery,
        // so it is unverified rather than a success the user never got.
        if (!parsed || typeof parsed !== "object") return { status: "unverified", retry: false };
        var code = parsed.code;
        var okCode = type === "wxpusher" ? 1000 : 0;
        if (code === okCode) return { status: "sent", retry: false };
        var msg = parsed.error || parsed.message || parsed.info || parsed.msg || ("code " + code);
        return { status: "failed (" + String(msg).slice(0, 120) + ")", retry: false };
      }
      return { status: "sent", retry: false };
    }
    // One attempt. Resolves to {status, retry}; never rejects.
    function postOnce(spec, plain, type) {
      var headers = {};
      headers["Content-Type"] = plain ? spec.noCorsType : spec.contentType;
      var body = plain && typeof spec.noCorsBody === "string" ? spec.noCorsBody : spec.body;
      if (!plain) {
        for (var k in spec.headers) {
          if (Object.prototype.hasOwnProperty.call(spec.headers, k)) headers[k] = spec.headers[k];
        }
      }
      return fetch(spec.url, {
        method: "POST",
        mode: plain ? "no-cors" : "cors",
        cache: "no-store",
        headers: headers,
        body: body
      }).then(function (res) {
        if (plain) return { status: "unverified", retry: false, reason: "opaque" }; // opaque: the request left, the reply is unreadable — which is not the same as delivered
        // Some hosts (and the smoke harness) hand back a response-like object
        // without a body reader; the HTTP status is then all there is to judge.
        if (typeof res.text !== "function") return externalVerdict(type, res, "");
        return res.text().then(function (text) {
          return externalVerdict(type, res, text);
        }, function () {
          return externalVerdict(type, res, "");
        });
      });
    }
    // Bark's path form: url/<title>/<body>. A plain GET first (readable), then
    // a no-cors GET — which the browser always hands back, so treat it as
    // unverified rather than guaranteed.
    function barkGet(url, ev) {
      var u = url.replace(/\/+$/, "") + "/" + encodeURIComponent(ev.title || "DSH") + "/" + encodeURIComponent(ev.body || "");
      return fetch(u, { method: "GET", cache: "no-store" }).then(function (res) {
        return res && res.ok ? { status: "sent", retry: false } : Promise.reject(new Error("HTTP " + (res ? res.status : "?")));
      }).catch(function () {
        return fetch(u, { method: "GET", mode: "no-cors", cache: "no-store" }).then(function () { return { status: "unverified", retry: false }; });
      });
    }
    // A configured target that names the relay's own upstream gateway cannot be
    // reached from a browser at all: a Basic-auth request becomes a preflight
    // the gateway answers without any Access-Control-Allow-* header, and the
    // opaque no-cors fallback is a *cross-site* POST, which Apprise refuses
    // outright ("Cross-site request rejected"). Both paths end in
    // `unverified` — the page says the alert went out and the phone never
    // rings. The host already runs a same-origin relay to exactly that
    // gateway, so such a target is folded onto the relay route: same origin
    // means no preflight and no cross-site refusal, and the host adds the
    // credential, which is what makes the verdict a real "sent".
    // Only `custom` is folded: every other type posts to a service that is not
    // this gateway, and the relay would forward it to the wrong place.
    // The host *and* the path must name the relay's own endpoint: one gateway
    // usually serves several notify keys, and folding a target that points at a
    // different key would send that alert to the relay's key instead.
    // A target with a signature secret is never folded either: the signature is
    // computed here from the secret, and the relay has no way to carry it, so
    // the endpoint would receive an unsigned request instead.
    function relayFoldPath(target) {
      if (!target || target.type !== "custom") return null;
      if (!hostBridgeState.relayEnabled || !hostBridgeState.relayPath) return null;
      var upstream = hostBridgeState.relayUpstreamHost;
      var upstreamPath = hostBridgeState.relayUpstreamPath;
      if (!upstream || !upstreamPath) return null;
      if (target.secret) return null;
      var m = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)([^?#]*)/i.exec(String(target.url || ""));
      if (!m) return null;
      // An IPv6 literal keeps its brackets in `URL.hostname`, so it is unwrapped
      // on both sides of the comparison below (a bare split on ":" would cut the
      // address down to "[").
      var authority = m[1].split("@").pop();
      var bracketed = /^\[([^\]]+)\]/.exec(authority);
      var host = bracketed ? bracketed[1].toLowerCase() : authority.split(":")[0].toLowerCase();
      if (host !== upstream) return null;
      if (trimTailSlash(m[2].length > 0 ? m[2] : "/") !== upstreamPath) return null;
      var here = "";
      try { here = String(location.hostname || "").toLowerCase().replace(/^\[/, "").replace(/\]$/, ""); } catch (e) { here = ""; }
      // Already same-origin with this page (a relay address the user pasted
      // as-is): the fold would only replace one same-origin POST with another.
      if (here && host === here) return null;
      return hostBridgeState.relayPath;
    }
    function deliverAttempt(target, ev) {
      if (typeof fetch !== "function") return Promise.resolve({ status: "failed (no fetch)", retry: false });
      var built;
      try { built = externalRequest(target, ev); } catch (e) { return Promise.resolve({ status: "failed (payload)", retry: false }); }
      var spec = built.req;
      // Folded onto the same-origin relay: the path is relative, so `fetch`
      // keeps the request on this page's own origin. The payload is the custom
      // one — the relay reads title/body/type out of it and nothing else. The
      // intent header is what the relay requires on POST: a cross-site form post
      // cannot set it without a preflight, so it never reaches the gateway.
      var folded = relayFoldPath(target);
      if (folded) {
        spec = { url: folded, contentType: spec.contentType, noCorsType: spec.noCorsType, headers: { "x-dsh-notify-me-relay": "relay" }, body: spec.body };
      }
      return postOnce(spec, false, built.type).then(function (r) {
        if (!folded || !r) return r;
        // The relay answers with the gateway's real status, so this branch is
        // only reached when the relay itself refused (403 for a page whose
        // origin is missing from allowedOrigins, 5xx for a broken host). Name
        // the route in the verdict: the user is looking at a direct-gateway
        // address and needs to know the relay is what failed.
        r.reason = "via-relay";
        return r;
      }).catch(function (err) {
        // A Telegram endpoint carries the bot token in its path, and a failure
        // message must not become the place that token gets copied to (the
        // failure log keeps the host only for the same reason).
        var msg = built.type === "telegram" ? "failed (network error)"
          : "failed (" + (err && err.message ? err.message : String(err)) + ")";
        // Folded targets travel same-origin, so a refusal here is a real fault
        // (the relay route is gone, or this page's origin/Host is not in
        // allowedOrigins) and not something the opaque fallback can paper over.
        if (folded) return { status: msg, retry: false, reason: "via-relay" };
        // The browser refused the exchange (CORS or the network): the opaque
        // path still gets the request out, only the reply is unreadable.
        return postOnce(spec, true, built.type).catch(function () {
          if (built.type !== "bark") return { status: msg, retry: true };
          return barkGet(target.url, ev).then(null, function () { return { status: msg, retry: true }; });
        });
      });
    }
    function externalRetryDelays() {
      var d = config.externalRetryDelays;
      if (!Array.isArray(d)) return [2000, 6000];
      var out = [];
      for (var i = 0; i < d.length && out.length < 4; i++) {
        var v = d[i];
        if (typeof v === "number" && isFinite(v) && v >= 0) out.push(Math.min(v, 60000));
      }
      return out;
    }
    function readExternalDead() {
      try {
        var raw = localStorage.getItem(LS_EXTERNAL_DEAD);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return []; }
    }
    function addExternalDead(entry) {
      var list = readExternalDead();
      list.unshift(entry);
      if (list.length > EXTERNAL_DEAD_MAX) list = list.slice(0, EXTERNAL_DEAD_MAX);
      try { localStorage.setItem(LS_EXTERNAL_DEAD, JSON.stringify(list)); } catch (e) {}
    }
    function clearExternalDead() {
      try { localStorage.removeItem(LS_EXTERNAL_DEAD); } catch (e) {}
    }
    var externalHealth = (function () {
      try {
        var raw = localStorage.getItem(LS_EXTERNAL_HEALTH);
        var o = raw ? JSON.parse(raw) : null;
        return o && typeof o === "object" ? o : {};
      } catch (e) { return {}; }
    })();
    function recordExternalHealth(id, status, attempts, reason) {
      if (!id) return;
      externalHealth[id] = { status: status, at: new Date().toISOString(), attempts: attempts || 1, reason: reason || "" };
      try {
        var keys = Object.keys(externalHealth);
        if (keys.length > 40) for (var i = 0; i < keys.length - 40; i++) delete externalHealth[keys[i]];
        localStorage.setItem(LS_EXTERNAL_HEALTH, JSON.stringify(externalHealth));
      } catch (e) {}
    }
    function maskExternalUrl(url) {
      // The path of a webhook is usually the secret itself (Discord, Bark,
      // Feishu hook id); the host is enough to recognise the target later.
      // Deliberately not `new URL()`: this also runs in hosts whose page
      // container lacks the URL global.
      var m = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(String(url || ""));
      if (!m) return "";
      return m[1].split("@").pop();
    }
    // At-least-once delivery: transient failures are retried on the configured
    // backoff with jitter (a page full of targets must not come back in
    // lockstep). A final failure is written to the dead-letter log — the alert
    // itself was already shown locally, so this log is the only trace that the
    // phone did not get it.
    // Same target across two externalTargets() reads: the list is rebuilt from
    // the config on every call, so identity cannot be compared.
    function sameExternalTarget(a, b) {
      if (a.id && b.id) return a.id === b.id;
      // Two Telegram targets can share one endpoint URL (same bot, two chats),
      // so the chat is part of the identity here.
      if (a.type === "telegram" || b.type === "telegram") {
        return a.type === b.type && a.url === b.url && a.chatId === b.chatId;
      }
      return a.type === b.type && a.url === b.url;
    }
    function externalTargetStillWanted(target) {
      var list = externalTargets();
      for (var i = 0; i < list.length; i++) if (sameExternalTarget(list[i], target)) return true;
      return false;
    }
    function sendToTarget(target, ev, forced) {
      var delays = externalRetryDelays();
      var attempts = 0;
      // Switching forwarding off (or deleting / disabling the target) has to
      // stop a retry chain that is already asleep on a timer: without this the
      // browser kept posting to an endpoint the user had just turned off, and
      // logged the aborted delivery as a failure (`forced` marks the explicit
      // test button, which posts even while forwarding is off).
      function wanted() {
        if (!forced && !config.externalEnabled) return false;
        return externalTargetStillWanted(target);
      }
      function run() {
        if (!wanted()) return Promise.resolve({ status: "cancelled" });
        attempts++;
        return deliverAttempt(target, ev).then(function (r) {
          if (r.status === "sent" || r.status === "unverified") return r;
          if (!r.retry || attempts > delays.length) return r;
          if (!wanted()) return { status: "cancelled" };
          var wait = Math.round(delays[attempts - 1] * (1 + Math.random() * 0.25));
          return new Promise(function (resolve) { setTimeout(function () { resolve(run()); }, wait); });
        });
      }
      return run().then(function (r) {
        if (r.status === "cancelled") return r.status;
        var failed = r.status.indexOf("failed") === 0;
        // An `unverified` verdict carries its own reason too (an opaque reply,
        // or a folded delivery that went out through the relay): the settings
        // row shows it, because "sent but unconfirmed" with no explanation is
        // exactly the state that made a non-delivery look like a success.
        var reason = failed ? r.status.slice(7) : (r.reason || "");
        recordExternalHealth(target.id, r.status, attempts, reason);
        if (failed) {
          externalStat.failed++;
          addExternalDead({
            at: new Date().toISOString(),
            targetId: target.id || "",
            type: target.type,
            host: maskExternalUrl(target.url),
            title: String(ev.title || "").slice(0, 120),
            body: String(ev.body || "").slice(0, 280),
            status: r.status,
            attempts: attempts
          });
        } else if (r.status === "sent") externalStat.sent++;
        else externalStat.unverified++;
        if (attempts > 1) externalStat.retried++;
        externalStat.lastAt = new Date().toISOString();
        externalStat.lastStatus = r.status;
        return r.status;
      });
    }
    // Mirror one delivered alert to every enabled target. The alert path is
    // fire-and-forget — the toast must never wait on the network; `onDone`
    // exists for the settings test button, which wants the verdict.
    // The per-kind toggles gate real alerts only; the test button posts
    // regardless (that is the point of a channel test).
    function dispatchExternal(kind, title, body, sessionId, onDone) {
      if (!config.externalEnabled) return;
      if (kind === "attention" && !config.externalAttention) return;
      if (kind === "done" && !config.externalDone) return;
      sendExternalToAll(kind, title, body, sessionId, false, onDone);
    }
    function sendExternalToAll(kind, title, body, sessionId, forced, onDone) {
      var targets = externalTargets();
      if (!targets.length) { if (typeof onDone === "function") onDone([]); return; }
      var ev = {
        kind: kind,
        title: title,
        body: body || "",
        sessionId: sessionId || null,
        time: new Date().toISOString()
      };
      var ps = [];
      for (var i = 0; i < targets.length; i++) {
        try { ps.push(sendToTarget(targets[i], ev, !!forced)); } catch (e) { ps.push(Promise.resolve("failed (dispatch)")); }
      }
      if (typeof onDone === "function") Promise.all(ps).then(onDone, function () {});
    }

    // ────────────────────────── title marker ─────────────────────────
    // The host owns document.title (it tracks the session/workspace name), so
    // the base title is re-read on every apply instead of being frozen once —
    // and the exact string we last wrote is remembered, so the host taking the
    // title over (or an earlier load leaving a marker behind) can never make us
    // mistake our own marker for the base title.
    var attentionActive = 0;
    var doneActive = 0; // "完成未读" marks, one per finished-but-unread session
    var hostBase = null; // document.title as the host last left it
    var writtenTitle = null; // exact string this plugin last put into document.title
    // Our own marker prefixes never belong to the base title — strip leftovers
    // (an earlier load that was closed while a mark was up, or a title the host
    // tracked while a marker was up) before storing the base. Both marker kinds
    // can be up at once and either may lead, so strip repeatedly.
    function cleanBase(t) {
      var d = texts();
      var prefixes = [d.marker, TXT.zh.marker, TXT.en.marker, d.doneMarker, TXT.zh.doneMarker, TXT.en.doneMarker];
      var stripped = true;
      while (stripped) {
        stripped = false;
        for (var i = 0; i < prefixes.length; i++) {
          if (prefixes[i] && t.indexOf(prefixes[i]) === 0) {
            t = t.slice(prefixes[i].length);
            stripped = true;
          }
        }
      }
      return t;
    }
    function applyTitle() {
      try {
        var current = String(document.title || "");
        if (current !== writtenTitle) hostBase = cleanBase(current);
        var d = texts();
        var prefix = "";
        if (config.enabled) {
          // "needs you" leads when both kinds are up: it is the one that wants
          // action, the unread mark only says something finished.
          if (attentionActive > 0) prefix += d.marker;
          if (doneActive > 0) prefix += d.doneMarker;
        }
        var next = prefix + hostBase;
        writtenTitle = next;
        if (current !== next) document.title = next;
      } catch (e) {}
    }
    function acquireTitleMark() {
      attentionActive += 1;
      applyTitle();
    }
    function releaseTitleMark() {
      if (attentionActive > 0) attentionActive -= 1;
      applyTitle();
    }
    // Unread-reply marker: one per session id, held exactly while the host
    // still calls the completion unread (sessionStatus.completionUnread on
    // 0.1.6+, the list row's `completed` reminder bit on older hosts) and
    // dropped the moment the session is opened — the tab then reads "something
    // finished, waiting for you" until it is read.
    var doneUnreadMarks = Object.create(null); // sid -> true
    function markDoneUnread(sid) {
      if (!sid || doneUnreadMarks[sid]) return;
      doneUnreadMarks[sid] = true;
      doneActive += 1;
      applyTitle();
    }
    function unmarkDoneUnread(sid) {
      if (!sid || !doneUnreadMarks[sid]) return;
      delete doneUnreadMarks[sid];
      if (doneActive > 0) doneActive -= 1;
      applyTitle();
    }
    // Title marker ownership: on hosts that publish pending interactions
    // (uiSession) that source owns the marker, but whichever source saw the wait
    // first must still mark it (the other one may never report that key at all),
    // so the mark is acquired by the first reporter and released only by its
    // owner. Without this, the two sources would either double-mark or never
    // clear the mark.
    function markAttention(key) {
      if (attentionKeysMarked[key]) return;
      attentionKeysMarked[key] = true;
      acquireTitleMark();
    }
    function unmarkAttention(key, keepPending) {
      delete quietedAttention[key]; // the wait is over; a queued alert dies with it
      // A toast that still carries buttons for this wait dies with it too —
      // otherwise a settled request would leave a clickable (but stale)
      // approval toast behind. A test toast releases its title mark long before
      // its buttons are done being useful, so that call passes keepPending: the
      // record stays until the later unmark(), which closes the toast with it.
      // Without that the buttons went dead while the toast was still on screen.
      var rec = pendingActions[key];
      if (rec && !(keepPending && rec.test)) {
        delete pendingActions[key];
        closeNotificationTag(rec.tag);
        // A wait can also be settled somewhere else (the same approval answered
        // in DSH Go over Remote/Relay): no click ran here, so this teardown is
        // the only thing that can withdraw the toast that announced it.
        closeTrackedToast(rec.tag);
      }
      if (!attentionKeysMarked[key]) return;
      delete attentionKeysMarked[key];
      releaseTitleMark();
    }

    // ─────────────────────── shared alert core ───────────────────────
    var attentionKeysFired = Object.create(null); // dedupe per pending key
    var attentionKeysMarked = Object.create(null); // keys currently holding a title mark
    // Waits silenced because their session is the one on screen, keyed by
    // interaction key so an entry dies with the wait it belongs to (the mark
    // release path deletes it) and is re-delivered once the page is backgrounded.
    var quietedAttention = Object.create(null);
    var lastAttentionAt = 0;
    // One completion can reach this plugin twice: the running edge from the
    // controller snapshots and the completionUnread level flag from
    // sessionStatus are two views of the same host event and land in the same
    // tick (the host publishes both stores from one manager update). A short
    // per-session window collapses them; two genuine completions of one session
    // are never that close — each needs a whole turn in between.
    var doneFiredAt = Object.create(null); // sid -> last done report timestamp
    var DONE_DEDUPE_MS = 250;
    // The dedupe ledger only has to outlive a wait that is still outstanding.
    // Keys are global and monotonic (`approval:<n>`), so an entry older than
    // this many newer ones cannot still be pending: the ledger is capped and
    // the oldest announced key is forgotten, instead of growing for the life of
    // a page that stays open for days.
    var FIRED_KEYS_LIMIT = 4000;
    var attentionKeysOrder = [];

    /** Record `key` as announced; `false` when it already was. */
    function markAttentionFired(key) {
      if (attentionKeysFired[key]) return false;
      attentionKeysFired[key] = true;
      attentionKeysOrder.push(key);
      if (attentionKeysOrder.length > FIRED_KEYS_LIMIT) delete attentionKeysFired[attentionKeysOrder.shift()];
      return true;
    }

    function hidden() { return document.hidden || document.visibilityState === "hidden"; }

    // "Background" is not the same as "hidden": a desktop window sitting behind
    // another app, or a browser tab on a second monitor, still reports itself as
    // visible. Only a minimised or fully occluded window flips document.hidden,
    // so the reminders that are meant to reach a user who walked away stayed
    // silent whenever the window was merely covered. Window focus is the missing
    // half of the signal: an unfocused page counts as away.
    var pageFocused = true;
    try {
      if (typeof document.hasFocus === "function") pageFocused = document.hasFocus() !== false;
    } catch (e) {}
    function onPageFocus() {
      pageFocused = true;
      // A native notification click may have left a session to switch to, and
      // a Windows toast button may have left an approval decision behind.
      if (macNative.enabled) probeMacNative();
      if (winNative.enabled) probeWinNative();
      // Back at the page, whatever brought it forward — the taskbar, alt-tab, a
      // click on the notification itself, or the window being restored. The
      // alerts kept while away have done their job (see withdrawToasts()).
      try { withdrawToasts(); } catch (e) {}
      // The selected conversation is back in front, so it leaves the badge
      // count even when the host status table itself did not change (for
      // example a still-pending approval that is only muted while focused).
      try { syncDockBadge(); } catch (e) {}
    }
    function onPageBlur() {
      pageFocused = false;
      // Walking away is what re-arms the waits kept quiet because they belonged
      // to the conversation on screen; a blur alone never fires visibilitychange.
      try { flushQuieted(); } catch (e) {}
      // A window behind another app still reports itself visible. Once it loses
      // focus its current conversation is no longer being read, so count it.
      try { syncDockBadge(); } catch (e) {}
    }
    // Focus answers "is the window in front", not "is anyone there". A window
    // left in front while its owner walks off still reports focus forever, so
    // track real input and treat a page nobody has touched for `idleMinutes` as
    // away too. Everything that keys on away() benefits without changing shape.
    var lastActivityAt = Date.now();
    function noteActivity() {
      // The other way back, and the one that fires no focus event: the window
      // never lost focus, its owner simply stopped touching it (idleMinutes).
      // The first input after that stretch is a return, so it withdraws the
      // leftovers exactly like onPageFocus() does — read before the clock is
      // reset, otherwise the stretch has already ended.
      var returning = idleExpired();
      lastActivityAt = Date.now();
      if (returning) {
        try { withdrawToasts(); } catch (e) {}
        // Input after an idle stretch puts the current conversation back in view.
        try { syncDockBadge(); } catch (e) {}
      }
      if (!idleTimer) armIdle();
    }
    // Registered from the watchers effect (see apply below) so a client-plugin
    // reload removes the previous set instead of stacking another one.
    var ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
    function idleMinutes() {
      var m = config && config.idleMinutes;
      return (typeof m === "number" && isFinite(m) && m > 0) ? m : 0;
    }
    function idleExpired() {
      var m = idleMinutes();
      return m ? (Date.now() - lastActivityAt) >= m * 60000 : false;
    }
    // Going idle is the one "away" transition that fires no event: the quieted
    // queue is normally flushed by a blur or a visibility change, and neither
    // comes when the user simply stops touching a window that stays in front.
    // The wait queued ten seconds before they walked off would then stay silent
    // until they came back. Re-check exactly when the idle window closes.
    var idleTimer = null;
    function onIdleCheck() {
      idleTimer = null;
      if (!idleExpired()) { armIdle(); return; }
      try { flushQuieted(); } catch (e) {}
      // Going idle is also a visibility change for the badge: a pending wait on
      // the current conversation starts counting once the user is considered away.
      try { syncDockBadge(); } catch (e) {}
    }
    function armIdle() {
      var m = idleMinutes();
      if (!m) return;
      var left = m * 60000 - (Date.now() - lastActivityAt);
      if (left < 0) left = 0;
      try { clearTimeout(idleTimer); } catch (e) {}
      try { idleTimer = setTimeout(onIdleCheck, left); } catch (e) { idleTimer = null; }
    }
    function away() { return hidden() || !pageFocused || idleExpired(); }
    function donePolicy() {
      var p = config && config.donePolicy;
      return p === "smart" || p === "always" || p === "never" ? p : "background";
    }
    // True when this completion must stay silent. "never" always keeps it
    // quiet; "smart" looks at which conversation finished: the one on screen
    // is already being read, but one further down the sidebar is information
    // the user does not have yet.
    function doneSuppressed(isCurrent) {
      var p = donePolicy();
      if (p === "always") return false;
      if (p === "never") return true;
      if (p === "smart") return !!isCurrent && !away();
      return !away();
    }

    // Deliver one alert regardless of visibility rules (used by the test
    // buttons); respects the master switch and permission state. The title
    // marker is NOT touched here — its ownership belongs to the watchers
    // (markAttention / unmarkAttention), which keeps the counter balanced.
    function notifyEvent(kind, payload) {
      try {
        if (window.__dshNotifyMe && window.__dshNotifyMe.onEvent) {
          window.__dshNotifyMe.onEvent(kind, payload);
        }
      } catch (e) {}
    }
    function deliver(kind, title, body, sessionId, quick) {
      if (!config.enabled) return;
      showToast(kind, title, body, sessionId, quick);
      if (kind === "attention") {
        playAttentionSound();
      } else {
        playDoneSound();
      }
      notifyEvent(kind, { title: title, body: body, sessionId: sessionId || null });
    }
    function fire(kind, title, body, isCurrent, sessionId, quick) {
      if (!config.enabled) return false;
      // A session silenced from the sidebar row gets no toast, no sound and no
      // forwarded copy, whatever the other rules say. Queued wait copies are
      // filtered here too, because flushQuieted() calls back into this function.
      if (isSessionMuted(sessionId) || workspaceMutedFor(sessionId) ||
          (MNEMON_REVIEW.test(sessionId) && sessionId !== currentSessionId())) return false;
      if (kind === "attention" && config.attentionHiddenOnly && !away()) return false;
      // The wait belongs to the conversation the user is looking at right now:
      // the request is already on screen. The caller keeps the tab marker, and
      // flushQuieted() re-delivers the alert once the page is away.
      if (kind === "attention" && quietedByVisibleSession(isCurrent)) return false;
      if (kind === "done" && doneSuppressed(isCurrent)) return false;
      deliver(kind, title, body, sessionId, quick);
      // The alert reached the user locally (or would have, had the tab a
      // voice): mirror the same copy to the outside world. Fire-and-forget —
      // a slow endpoint must never delay or break the local alert.
      try { dispatchExternal(kind, title, body, sessionId); } catch (e) {}
      return true;
    }
    // True when this alert must stay silent purely because it is about the
    // session already on screen. Kept separate from fire() so the caller can
    // queue exactly this case and nothing else.
    function quietedByVisibleSession(isCurrent) {
      return !!(isCurrent && config.currentHiddenOnly && !away());
    }
    // Queued copies of the alerts that rule suppressed. Delivered by key so a
    // wait that got answered while the user was still on the page never fires.
    function queueQuieted(key, copy) {
      if (key && copy) {
        quietedAttention[key] = copy;
        armIdle();
      }
    }
    function flushQuieted() {
      if (!config.enabled || !away()) return;
      var keys = Object.keys(quietedAttention);
      for (var i = 0; i < keys.length; i++) {
        var copy = quietedAttention[keys[i]];
        delete quietedAttention[keys[i]];
        fire("attention", copy.title, copy.body, false, copy.sessionId, copy.quick || null);
      }
    }
    // A display label for a session row; an empty label and the legacy
    // "current" sentinel fall back to the localized "当前对话 / Current
    // conversation" placeholder, which now only stands in for a session whose
    // title the list cannot supply yet.
    function sessionLabelText(row) {
      var raw = row && row.label;
      if (!raw || raw === "current") return texts().current;
      return raw;
    }
    // The session's own sidebar title, or "" while the host has not published
    // one (a brand-new session) or the list does not carry the row at all.
    // Read live, so a title the host fills in later reaches the next alert.
    function sessionTitleOf(sid) {
      try {
        var st = listStore && listStore.getSnapshot();
        var sum = st && st.byId && st.byId[sid];
        if (sum) return sum.displayTitle || sum.title || "";
      } catch (e) {}
      return "";
    }
    // The session the user is looking at, or null while the list is not ready.
    // Two host generations own this fact differently:
    //   * <= 0.1.5-rc.3: the list snapshot carried `current`;
    //   * 0.1.6+ (incl. 0.2.0-rc.2): `current` is gone and the main view's
    //     retention count marks the on-screen session — the shipped
    //     DocumentTitle, ui-workspace browser and ui-session isMain() all
    //     derive it exactly this way.
    function currentSessionId() {
      try {
        var st = listStore && listStore.getSnapshot();
        if (!st) return null;
        if (typeof st.current === "string" && st.current) return st.current;
        var byId = st.byId || {};
        for (var id in byId) {
          var row = byId[id];
          if (row && row.retainedBy && (row.retainedBy.mainView || 0) > 0) return id;
        }
      } catch (e) {}
      return null;
    }
    // True while a sidebar page (插件 / 技能 / 自动化任务 / 更多 …) covers the
    // conversation in the main slot. The retention above is not enough there:
    // DSH keeps the conversation's `mainView` count while such a page is up —
    // it tracks "the session the main slot would show", and the navigation
    // controller only releases it when the panel goes back to the conversation
    // or another session replaces it. So with the plugin page open the count
    // still says "s1 is on screen" while s1 is not on screen at all. Every rule
    // that asks "is the user looking at this conversation" therefore consults
    // the layout's own selection (issue #79). A host without that service reads
    // as "no panel", which is exactly the pre-1.28.9 behaviour.
    function activeMainPanelId() {
      try {
        var layout = lookupService("layout");
        var info = layout && layout.panelInfo;
        var snap = info && typeof info.getSnapshot === "function" ? info.getSnapshot() : null;
        var id = snap && snap.activePanelId;
        return id ? String(id) : null;
      } catch (e) { return null; }
    }
    function mainSlotCoversConversation() {
      return !!activeMainPanelId();
    }
    // The session whose conversation the user can actually see: the retained
    // main session only while the conversation itself is the visible panel.
    // This is the flag the alert rules want; currentSessionId() stays the raw
    // host fact (it is also what the sidebar/row mute rules key off).
    function onScreenSessionId() {
      return mainSlotCoversConversation() ? null : currentSessionId();
    }
    // Display label for a session id we only know from the interaction map:
    // the list row's title, the localized "current" placeholder for the selected
    // session, the raw id as a last resort.
    function labelForSessionId(sid) {
      try {
        var st = listStore && listStore.getSnapshot();
        if (st) {
          var sum = st.byId && st.byId[sid];
          if (sum) return sessionLabelText({ label: sum.displayTitle || sum.title || "" });
          if (currentSessionId() === sid) return texts().current;
        }
      } catch (e) {}
      return sid;
    }
    // Should this session's alerts stay muted as a subagent? Every child session
    // a subagent run created is listed as a row carrying `origin: 'subagent'`
    // (plus a parentId), including the rows the host synthesizes from its
    // subagentCatalog. Those alerts describe a step of another conversation's
    // turn, so the ones running in the background are muted by default
    // (config.ignoreSubagent); a forked session has a parentId but no origin and
    // is the user's own conversation, so it keeps alerting. The subagent session
    // the user has open is not background at all: it is on screen like any other
    // conversation, so it alerts by the normal rules (including the
    // current-conversation quiet rule) and is never a mute candidate. Read live
    // rather than cached, so the settings switch and session switches both take
    // effect on the next event without rebinding anything.
    function isSubagentSession(sid, currentId) {
      if (!config.ignoreSubagent || !sid) return false;
      // Reuse the caller's derivation when it has one. Every row walk already
      // knows the on-screen session (onListChanged derives it once and then
      // calls this per row), and deriving it again inside the row rescans the
      // whole list: O(rows x sessions) on 0.1.6+ hosts, where the list snapshot
      // has no `current` and the on-screen row has to be found by walking byId.
      if ((currentId === undefined ? currentSessionId() : currentId) === sid) return false;
      try {
        var st = listStore && listStore.getSnapshot();
        var sum = st && st.byId && st.byId[sid];
        if (sum && sum.origin === "subagent") return true;
      } catch (e) {}
      return false;
    }
    // Returns null once the alert went out, or the copy it would have shown
    // when only the visible-session rule held it back — the caller queues that
    // copy by interaction key so it can still fire from the background (the
    // quick-decision payload rides along with the copy).
    function fireAttention(kind, sessionLabel, detail, isCurrent, sessionId, quick) {
      var d = texts();
      var label = d.kind[kind] || d.kindDefault;
      var content = detail || d.bodyKind[kind] || d.bodyDefault;
      var who = sessionLabel || "";
      var title = "DSH · " + label;
      var body = (who ? who + d.sep : "") + content;
      if (quietedByVisibleSession(isCurrent)) return { title: title, body: body, sessionId: sessionId || null, quick: quick || null };
      fire("attention", title, body, isCurrent, sessionId, quick);
      return null;
    }
    // Ask the host for a completion alert's missing caption. The page snapshot
    // no longer carries message nodes, so only the host can read the session
    // log; any failure settles with empty text and the alert keeps its
    // label-only body.
    function requestReplySnippet(sessionId, done) {
      var finished = false;
      function finish(text) {
        if (finished) return;
        finished = true;
        done(typeof text === "string" ? text : "");
      }
      if (typeof fetch !== "function") { finish(""); return; }
      try {
        fetch(REPLY_SNIPPET_ROUTE, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sessionId: sessionId }),
          cache: "no-store"
        }).then(function (res) {
          if (!res || !res.ok || typeof res.json !== "function") return null;
          return res.json();
        }).then(function (body) {
          finish(body && typeof body.text === "string" ? body.text : "");
        }).catch(function () { finish(""); });
      } catch (e) {
        finish("");
      }
    }
    function fireDone(sessionLabel, snippet, sessionId) {
      var d = texts();
      function send(extra) {
        var body = sessionLabel || d.doneBody;
        if (extra) body = body + "\n" + extra;
        // "Is this completion already being read?" — which the main-slot
        // retention alone cannot answer while a sidebar page covers the
        // conversation (issue #79).
        fire("done", d.doneTitle, body, !!(sessionId && sessionId === onScreenSessionId()), sessionId);
      }
      // macOS native notifications already fill their own caption on the host
      // (issue #49), so the page must not fetch it a second time.
      if (snippet || !sessionId || macNative.enabled) { send(snippet); return; }
      requestReplySnippet(sessionId, send);
    }
    // A Goal turn is one round of a longer job, not an answer: the round driver
    // queues the next round as soon as the agent goes idle, and an intermediate
    // round usually writes no `goal/change` at all (the round prompt tells the
    // model to leave the goal active), so every round ends its own turn. The
    // host's goal projection is the durable truth — it is pushed for sessions
    // this page never opened and it survives a reload — so while it says
    // `active` more work is already on its way and only the round that takes
    // the goal out of `active` is a completion worth a toast.
    function goalStillRunning(sessionId) {
      try {
        var list = listStore && listStore.getSnapshot();
        var entry = list && list.projectionsBySession && list.projectionsBySession[sessionId];
        var goal = entry && entry.values && entry.values.goal;
        return !!goal && !!goal.goal && goal.goal.phase === "active";
      } catch (e) {
        // An unreadable projection is unknown, not idle: alert as before rather
        // than swallow the one notification the user was waiting for.
        return false;
      }
    }
    // A parent can end its turn before its workers return (#101). Only direct
    // subagents count: forks also carry parentId. Muting a worker changes its
    // own alerts, never whether the parent is still waiting for it.
    // Build the index lazily once per list/status pass. Restoring many unread
    // conversations must not walk the whole list once per completion.
    function runningSubagentParents() {
      var parents = Object.create(null);
      var statuses;
      try { if (statusDoneSource()) statuses = uiStore.getSnapshot(); } catch (e) {}
      try {
        var list = listStore && listStore.getSnapshot();
        var rows = list && list.byId;
        for (var id in rows) {
          var child = rows[id];
          if (!child || child.origin !== "subagent" || !child.parentId) continue;
          // A synthesized catalog row can still be idle when the remote
          // running update has already reached sessionStatus.
          var status = statuses && typeof statuses.get === "function" && statuses.get(id);
          if (child.running || (status && status.running)) parents[child.parentId] = true;
        }
      } catch (e) {} // Missing host data must not silence ordinary completions.
      return parents;
    }
    // Every "reply finished" report funnels through here, so the edge path and
    // the completionUnread level flag cannot double-alert one completion. The
    // timestamp is recorded even when the visibility rules suppress the toast:
    // the report was handled (the unread marker is what persists), not queued.
    function reportDone(sessionLabel, snippet, sessionId, batch) {
      if (sessionId && goalStillRunning(sessionId)) return;
      if (sessionId) {
        var now = Date.now();
        if (doneFiredAt[sessionId] && now - doneFiredAt[sessionId] < DONE_DEDUPE_MS) return;
        if (!batch.parents) batch.parents = runningSubagentParents();
        if (batch.parents[sessionId]) return;
        doneFiredAt[sessionId] = now;
      }
      fireDone(sessionLabel, snippet, sessionId);
    }
    // Test alerts deliberately ignore the visibility rules (attentionHiddenOnly
    // / doneHiddenOnly): the whole point of a test button is to prove the
    // channel works while you are looking at the page. Only the master switch
    // (and browser notification permission) can stop them. The attention test
    // also drops its title marker again shortly after, so a test never leaves a
    // standing "waiting on you" mark in the tab.
    var TEST_MARK_RELEASE_MS = 6000;
    var TEST_MARK_KEY = "test:attention";
    function testAlert(kind) {
      var d = texts();
      if (kind === "approval") {
        // End-to-end proof of the quick-decision path: this toast carries the
        // same 同意/拒绝 buttons as a real approval one, and clicking them runs
        // the whole worker-bridge -> decidePending() chain (settling nothing
        // real — the feedback toast says so).
        // Short on purpose: this key ends up inside the toast tag, which the
        // platform caps (see toastTag). "t" + base36(ms) is 10 characters, so
        // the tag lands at 33; "test:approval:<13-digit ms>" made 51 and was
        // refused on the desktop page, where the budget is 48 (issue #18).
        var key = "t" + Date.now().toString(36);
        var quick = quickForTest(key);
        deliver("attention", "DSH · " + d.kind.approval, d.testApproval, null, quick);
        markAttention(key);
        // The title mark drops like every other test's, but the toast outlives
        // it — its buttons are the very thing being tested. It gets the same
        // 12 s a real approval toast has on the constructor path, then the
        // record and the toast go together.
        setTimeout(function () { unmarkAttention(key, true); }, TEST_MARK_RELEASE_MS);
        setTimeout(function () { unmarkAttention(key); }, 12000);
        return;
      }
      if (kind === "attention") {
        deliver("attention", "DSH · " + d.kind.question, d.testAttention);
        markAttention(TEST_MARK_KEY);
        setTimeout(function () { unmarkAttention(TEST_MARK_KEY); }, TEST_MARK_RELEASE_MS);
      } else {
        deliver("done", d.doneTitle, d.testDone);
      }
    }

    // ───────────────────────── state machine ─────────────────────────
    // prevById: per-session-id baseline of what we have already reported.
    //   { running: bool, pendingKeys: string[] , doneArmed: bool, seeded: bool }
    var prevById = Object.create(null);
    // A row absent from this many list updates is gone, not asleep: dropping
    // its baseline bounds the map on long-lived pages (subagent sessions come
    // and go), while a short absence keeps the no-replay guarantee.
    var BASELINE_MISSING_LIMIT = 40;
    var faceSub = null; // current session face unsubscribe
    var currentFaceId = null;
    var listStore = null;
    var rootCtx = null; // client cordis context, captured at apply()
    // uiSession pending-interaction watcher (DSH >= 0.1.2-alpha.2)
    var uiPending = false; // true once the interaction snapshot is readable
    var uiSub = null;
    var uiStore = null; // the interaction store we hold a subscription on
    var uiSource = null; // 'sessionStatus' (0.1.6+) | 'pendingInteractions' (0.1.2-0.1.5)
    var uiBindNote = "not attempted"; // last lookup outcome, read by __dshNotifyMe.debug()
    var uiWarned = false; // one unreachable-service warning per page load
    var uiBaseline = Object.create(null); // sessionId -> { key: string }
    var workspaceSub = null; // workspace membership and archive subscription

    // One-line detail for a pending interaction. Two shapes reach this:
    //   * the pre-0.1.2 controller payload (approval/question requested frames)
    //     — flat, its text under `text`/`question`/…;
    //   * the 0.1.2+ uiSession interaction objects — class instances whose own
    //     fields are the detail (PendingApproval: toolName/reason/callId,
    //     PendingQuestion: questions[]).
    function textFromPayload(payload) {
      if (!payload || typeof payload !== "object") return "";
      function clip(s) {
        s = String(s).replace(/\s+/g, " ").trim();
        if (!s) return "";
        return s.length > 160 ? s.slice(0, 160) + "…" : s;
      }
      // scalar fields (covers the flat pre-0.1.2 payloads and PendingApproval)
      var keys = ["text", "question", "prompt", "title", "summary", "description", "message", "operation", "toolName", "reason", "name", "tool"];
      for (var i = 0; i < keys.length; i++) {
        var v = payload[keys[i]];
        if (typeof v === "string") {
          var s = clip(v);
          if (s) {
            // PendingApproval carries both the tool and the human-readable
            // reason — "pwsh" alone says nothing useful in a toast.
            if (keys[i] === "toolName" && typeof payload.reason === "string" && clip(payload.reason)) {
              return s + " · " + clip(payload.reason);
            }
            return s;
          }
        } else if (v && typeof v === "object" && typeof v.text === "string" && clip(v.text)) {
          return clip(v.text);
        }
      }
      // nested batches (PendingQuestion.questions -> { question, detail, options })
      var qs = payload.questions;
      if (Array.isArray(qs) && qs.length > 0) {
        var q = qs[0];
        if (typeof q === "string") return clip(q);
        if (q && typeof q === "object") {
          var qk = ["question", "title", "text", "detail"];
          for (var j = 0; j < qk.length; j++) {
            if (typeof q[qk[j]] === "string" && clip(q[qk[j]])) return clip(q[qk[j]]);
          }
        }
      }
      return "";
    }
    function snippetOfLastAssistant(snap) {
      try {
        var nodes = snap.nodes || [];
        for (var i = nodes.length - 1; i >= 0; i--) {
          var nd = nodes[i];
          if (nd && nd.kind === "assistant" && nd.blocks) {
            for (var b = nd.blocks.length - 1; b >= 0; b--) {
              if (nd.blocks[b] && nd.blocks[b].kind === "text" && nd.blocks[b].text) {
                var t = nd.blocks[b].text.replace(/\s+/g, " ").trim();
                if (t) return t.length > 80 ? t.slice(0, 80) + "…" : t;
              }
            }
          }
        }
      } catch (e) {}
      return "";
    }
    // Evaluate one row/face observation. row: {id, running, pending:[{key,kind,payload}], completed, label, face:bool, currentId?}
    function evaluateRow(row, batch) {
      var prev = prevById[row.id];
      var runningNow = !!row.running;
      var pendingNow = row.pending || [];
      var prevPendingKeys = prev ? prev.pendingKeys : [];
      var wasRunning = prev ? prev.running : false;
      var muted = alertMutedFor(row.id, row.currentId);
      // The face row is the retained main session, so it is "on screen" only
      // while the conversation is the visible main panel — not while a sidebar
      // page covers it (issue #79).
      var faceOnScreen = !!row.face && !mainSlotCoversConversation();
      var newKeys = [];
      // A muted row still feeds the baseline below, so lifting the mute
      // (turning the switch off, or opening that subagent session) resumes
      // alerting from the next edge on instead of replaying old ones.
      // Its keys are left out of attentionKeysFired on purpose: a wait that was
      // never announced must stay announceable once the mute is lifted.
      if (!muted) {
        for (var i = 0; i < pendingNow.length; i++) {
          var pk = pendingNow[i].key;
          if (prevPendingKeys.indexOf(pk) === -1 && markAttentionFired(pk)) {
            newKeys.push(pendingNow[i]);
          }
        }
      }
      var hasPendingNow = pendingNow.length > 0;

      // 1) a pending interaction just appeared -> the agent is waiting on the user.
      //    First evaluation of a session also lands here (prevPendingKeys empty),
      //    so a wait that already existed when the plugin (or page) mounted still
      //    alerts once.
      //    On hosts that expose uiSession this is the fallback path only: the
      //    interaction snapshot there is the authoritative source, and it drives
      //    the title marker itself (see the uiSession watcher below).
      if (!muted && newKeys.length > 0) {
        var it = newKeys[0];
        var quick = quickFor(it.key, it, row.id);
        var copy = fireAttention(it.kind, sessionLabelText(row), textFromPayload(it.payload), faceOnScreen, row.id, quick);
        if (copy) queueQuieted(it.key, copy);
        lastAttentionAt = Date.now();
        markAttention(it.key);
      }

      // 2) a non-selected session finished while we were away (sidebar "done")
      var notified = false;
      if (!muted && !row.face && row.completed && prev && !prev.completed && prev.seeded) {
        reportDone(sessionLabelText(row), "", row.id, batch);
        notified = true;
      }

      // 3) running true -> false on a session we were watching: a reply finished
      if (!muted && !notified && prev && prev.seeded && wasRunning && !runningNow && !hasPendingNow) {
        // ignore the edge if it happened in the same tick as an attention alert
        if (Date.now() - lastAttentionAt < 300) {
          /* answered by an attention alert above */
        } else {
          reportDone(sessionLabelText(row), row.face ? snippetOfLastAssistant(row.faceSnap) : "", row.id, batch);
        }
      }

      // store the next baseline
      prevById[row.id] = {
        running: runningNow,
        pendingKeys: pendingNow.map(function (p) { return p.key; }),
        completed: !!row.completed,
        seeded: true,
        missing: 0
      };

      // a wait we alerted about has been resolved -> drop the title marker
      if (!uiPending && prev && prevPendingKeys.length > 0 && pendingNow.length === 0) {
        for (var r = 0; r < prevPendingKeys.length; r++) unmarkAttention(prevPendingKeys[r]);
      }

      // Unread-reply marker on hosts whose reminder bit lives in the list row
      // (`completed`: armed when a non-selected session finishes, cleared on
      // select — the manager's completedNotifications). Hosts exposing
      // sessionStatus get their marker from syncDoneFromStatus instead; the
      // two never share a row, so the mark counter stays balanced.
      if (!statusDoneSource()) {
        if (row.completed && !muted) markDoneUnread(row.id);
        else unmarkDoneUnread(row.id);
      }
    }

    // face -> row adapter (selected session, rich data). The label is the
    // session's own sidebar title like any other row, so "needs you" and
    // "reply finished" name the conversation instead of the old placeholder;
    // the placeholder remains the fallback while the title is unknown
    // (issue #20).
    function evalSessionFace(sessionId, snap) {
      if (sessionId !== currentFaceId) return;
      var pend = (snap.pending || []).map(function (p) {
        return { key: p.key || (p.kind + ":" + sessionId), kind: p.kind, payload: p.payload || null };
      });
      evaluateRow({
        id: sessionId,
        running: !!snap.running,
        pending: pend,
        completed: false,
        face: true,
        faceSnap: snap,
        currentId: sessionId,
        label: sessionTitleOf(sessionId) || "current"
      }, {});
    }
    // list row -> adapter (every other listed session)
    function evalListRow(sid, sum, currentId, batch) {
      evaluateRow({
        id: sid,
        running: !!sum.running,
        pending: sum.pendingInteraction ? [{ key: "list:" + sid + ":" + sum.pendingInteraction, kind: sum.pendingInteraction, payload: null }] : [],
        completed: !!sum.completed,
        face: false,
        currentId: currentId,
        label: sum.displayTitle || sum.title || sid
      }, batch);
    }

    // ─────────────────────── subscription wiring ─────────────────────
    function bindCurrentFace() {
      if (!listStore) return;
      try {
        var cur = currentSessionId();
        if (!cur) { detachFace(); return; }
        if (cur === currentFaceId && faceSub) return;
        detachFace();
        currentFaceId = cur;
        var b = rootCtx.sessions.binding(cur);
        if (!b || !b.session || typeof b.session.subscribe !== "function") {
          // binding not minted yet — the retry timer will re-check
          return;
        }
        faceSub = b.session.subscribe(function () {
          try {
            evalSessionFace(cur, b.session.getSnapshot());
          } catch (e) {}
        });
        // First evaluation seeds the baseline (no false completion edges) while
        // still alerting for interactions that were already pending on bind.
        try {
          evalSessionFace(cur, b.session.getSnapshot());
        } catch (e) {}
      } catch (e) {}
    }
    function detachFace() {
      if (faceSub) { try { faceSub(); } catch (e) {} faceSub = null; }
      currentFaceId = null;
    }
    function onListChanged() {
      if (!listStore) return;
      try {
        var st = listStore.getSnapshot();
        var cur = currentSessionId();
        bindCurrentFace();
        bindUiSession();
        // The subagent mute keys on "not the session on screen", and switching
        // sessions only emits on the list store — re-run the status pass so
        // the decision tracks the switch: opening a muted subagent session
        // announces its outstanding wait (under the current-conversation rules),
        // leaving it puts the next edge back in the muted bucket.
        evalUiStatus();
        var byId = (st && st.byId) || {};
        // A vanished row drops its unread-reply mark with it: the host forgets
        // the reminder bit together with the row, and a gone row reports
        // nothing. (Hosts with sessionStatus sweep this in syncDoneFromStatus.)
        if (!statusDoneSource()) {
          for (var mk in doneUnreadMarks) if (!byId[mk]) unmarkDoneUnread(mk);
        }
        var batch = {};
        for (var sid in byId) {
          if (sid === cur) continue; // current handled by the face watcher
          var sum = byId[sid];
          if (!sum) continue;
          evalListRow(sid, sum, cur, batch);
        }
        // Sessions that vanished: keep the baseline for a while (they may
        // reappear), then drop it. Without the sweep one entry outlived every
        // subagent session that ever ran on the page.
        var gone;
        for (gone in prevById) {
          if (byId[gone]) continue;
          var goneEntry = prevById[gone];
          goneEntry.missing = (goneEntry.missing || 0) + 1;
          if (goneEntry.missing > BASELINE_MISSING_LIMIT) {
            delete prevById[gone];
            delete doneFiredAt[gone];
          }
        }
      } catch (e) {}
    }

    // ─────────────── uiSession pending-interaction watcher ───────────
    // DSH >= 0.1.2-alpha.2 moved pending interactions out of the Controller
    // snapshots into their own uiSession store, and that store changed shape
    // once, so both readings share one adapter:
    //   * 0.1.2-alpha.2 .. 0.1.5-rc.3: `pendingInteractions`, a
    //     Map<sessionId, interaction> whose values carry kind + key + sessionId
    //     and the domain's own detail fields;
    //   * 0.1.6-alpha.2 .. 0.2.x: `sessionStatus`, a
    //     Map<sessionId, {running, pendingInteraction, completionUnread}>; the
    //     old store no longer exists, so reading it is what made this channel
    //     dead on every 0.1.6+/0.2 host;
    //   * 0.3.0 and later: the same table, but published by the separate
    //     `dsh-client-ui-session-status` plugin as the `uiSession.sessionStatus`
    //     service in 0.3.x; 0.4.x registers "uiSession:sessionStatus" instead.
    // Either store is the only live "the agent is waiting on you" source on its
    // host generation.
    //
    // The service is looked up lazily rather than declared in `inject`:
    // a cordis `inject` entry is a hard gate (the entry never activates while
    // the service is missing, and a never-activated entry makes the whole web
    // boot audit fail), while hosts older than 0.1.2-alpha.2 have no uiSession
    // at all and must keep working through the controller path above.
    //
    // ⚠️ Reading `ctx.uiSession` directly does NOT work here, and failing to
    // notice that is exactly how this watcher stayed dead on every 0.1.2+ host:
    // cordis resolves a service property only for names declared in the plugin's
    // `inject` map and throws `cannot get property "uiSession" without inject`
    // for every other name — sibling loader entries never leak their service
    // into an ancestor store, so the old try/catch around that read silently
    // produced `null` forever. ctx.get() reads the reflector store with no
    // inject requirement, which is the only lazy lookup that actually resolves
    // the service; ctx.reflect.get() and a plain property read stay as
    // fallbacks for contexts that predate that API.
    function lookupService(name) {
      var svc = null;
      try {
        if (rootCtx && typeof rootCtx.get === "function") svc = rootCtx.get(name) || null;
      } catch (e) { svc = null; }
      if (svc) return svc;
      try {
        if (rootCtx && rootCtx.reflect && typeof rootCtx.reflect.get === "function") svc = rootCtx.reflect.get(name) || null;
      } catch (e) { svc = null; }
      if (svc) return svc;
      try { if (rootCtx && name in rootCtx) svc = rootCtx[name] || null; } catch (e) { svc = null; }
      return svc;
    }
    // Is this an observable snapshot store (getSnapshot + subscribe)?
    function isStore(s) {
      return !!s && typeof s.getSnapshot === "function" && typeof s.subscribe === "function";
    }
    // Pick the host's pending-interaction store: sessionStatus wherever it
    // exists (0.1.6+), else the legacy pendingInteractions map (0.1.2-0.1.5).
    function interactionStore(svc) {
      if (!svc) return null;
      // Some hosts hand `uiSession` back through a scoped proxy: `sessionStatus`
      // is a nested service, so reading it throws
      // `cannot get property "uiSession.sessionStatus" without inject` even
      // though `ctx.get("uiSession")` itself resolved. That throw used to escape
      // and abort the whole watcher at boot (see the guarded call site in apply),
      // leaving the plugin unable to detect any interaction. Read each store
      // behind its own guard and fall through to the next shape instead.
      var status = null;
      try { status = svc && svc.sessionStatus; } catch (e) { status = null; }
      if (!isStore(status)) {
        // DSH 0.3.0 moved the status table out of the ui-session plugin into
        // `dsh-client-ui-session-status`, which still registers the same
        // `uiSession.sessionStatus` service. A plugin that does not declare it
        // in `inject` may not read it off the uiSession instance (cordis throws
        // "cannot get property"), so ask the registry for the dotted name.
        var nested = null;
        try { nested = lookupService("uiSession:sessionStatus"); } catch (e) { nested = null; }
        if (!isStore(nested)) {
          try { nested = lookupService("uiSession.sessionStatus"); } catch (e) { nested = null; }
        }
        if (isStore(nested)) status = nested;
      }
      if (isStore(status)) return { store: status, source: "sessionStatus" };
      var pending = null;
      try { pending = svc.pendingInteractions; } catch (e) { pending = null; }
      if (isStore(pending)) return { store: pending, source: "pendingInteractions" };
      return null;
    }
    // One pending interaction out of one store value; null when this session
    // currently has none.
    function pendingOf(value, source) {
      if (!value) return null;
      if (source === "sessionStatus") return value.pendingInteraction || null;
      return value;
    }
    // Record the last lookup outcome for debug() and warn once on the only
    // outcome that is a defect rather than a host generation.
    function noteUiBind(note) {
      if (uiBindNote === note) return;
      uiBindNote = note;
      // Two notes are normal and stay silent: "not visible" is either a
      // pre-0.1.2 host or the ordinary boot race (this entry may apply before
      // the uiSession entry activates; the 1.5s retry timer binds it a moment
      // later), and "bound" is success. A service instance we can hold but
      // whose shape we do not recognize is the case worth one warning.
      if (note === "bound" || uiWarned || note === "uiSession not visible") return;
      uiWarned = true;
      try {
        console.warn("[dsh-notify-me] uiSession is reachable but exposes no pending-interaction source (" + note + ") — approval alerts are silent; please report this against DSH with window.__dshNotifyMe.debug()");
      } catch (e) {}
    }
    function bindUiSession() {
      var svc = lookupService("uiSession");
      var found = interactionStore(svc);
      if (!found) {
        noteUiBind(svc ? "uiSession has neither sessionStatus nor pendingInteractions" : "uiSession not visible");
        return;
      }
      var store = found.store;
      // Real cordis (4.x) returns a NEW traceable proxy from every ctx.get()
      // call, so the same live table never compares equal by identity. Treating
      // that as "the store was swapped" re-bound once per 1.5 s retry, and the
      // detach dropped the unseen-completion ledger with the old subscription —
      // so every retry re-announced the completions already reported. The
      // source kind is the stable fact (a generation change is what should
      // rebind); a replaced store of the same kind still forwards to whatever
      // the host publishes now.
      if (uiSub && (uiStore === store || uiSource === found.source)) {
        uiStore = store; // keep the newest proxy for the next eval seed
        noteUiBind("bound");
        return;
      }
      // the service instance (or its store) was swapped (plugin HMR): drop the
      // stale subscription and its marks, then bind the live store
      if (uiSub) detachUiSession();
      uiStore = store;
      uiSource = found.source;
      uiPending = true; // this watcher now owns the title marker
      uiSub = store.subscribe(function () { try { evalUiStatus(); } catch (e) {} });
      noteUiBind("bound");
      evalUiStatus(); // seed: a wait that predates this plugin still alerts once
    }
    function refreshMuteStatus() {
      try {
        evalUiStatus();
        // Older controllers own their own title marks and queued waits.
        if (statusDoneSource()) return;
        var cur = currentSessionId();
        for (var sid in prevById) {
          if (!alertMutedFor(sid, cur)) continue;
          unmarkDoneUnread(sid);
          if (!uiPending) prevById[sid].pendingKeys.forEach(function (key) { unmarkAttention(key); });
        }
      } catch (e) {}
    }
    function bindWorkspaceSource() {
      if (workspaceSub) return;
      try {
        var list = workspaceListStore();
        if (!list || typeof list.subscribe !== "function") return;
        workspaceSub = list.subscribe(function () {
          repaintMuteControls();
          refreshMuteStatus();
        });
        if (uiPending) { repaintMuteControls(); refreshMuteStatus(); }
      } catch (e) {
        workspaceSub = null;
      }
    }
    // True once the sessionStatus store is the live uiSession source (0.1.6+):
    // its rows then also own the completion-unread level flag and its marker.
    function statusDoneSource() {
      return !!(uiPending && uiSource === "sessionStatus");
    }
    function evalUiStatus() {
      var svc = lookupService("uiSession");
      var found = interactionStore(svc);
      if (!found || typeof found.store.getSnapshot !== "function") { paintBadge(0); return; }
      var snap = found.store.getSnapshot(); // Map<sessionId, interaction|status>
      if (!snap || typeof snap.forEach !== "function") { paintBadge(0); return; }
      if (found.source === "sessionStatus") syncDoneFromStatus(snap);
      // The badge follows the same snapshot the alerts read (issue #55); it is
      // painted even when this snapshot raises nothing, since opening or
      // answering is exactly what has to make the number fall.
      paintBadge(badgeCount(snap));
      var seen = Object.create(null);
      var cur = currentSessionId();
      var onScreen = mainSlotCoversConversation() ? null : cur;
      snap.forEach(function (value, sid) {
        var it = pendingOf(value, found.source);
        // A session with no pending interaction is not "seen": leaving it out
        // lets the teardown pass below release any mark its answer replaced.
        if (!it) return;
        // A background subagent wait is muted and deliberately leaves no
        // baseline: the row is what isSubagentSession reads, and skipping the
        // record here also lets the teardown pass drop a mark whose wait was
        // announced before the mute was switched on (or before the user
        // switched away from that subagent session). Opening the session later
        // announces the outstanding wait then, like any first sighting.
        if (alertMutedFor(sid, cur)) return;
        seen[sid] = true;
        var key = it.key || (it.kind + ":" + sid);
        var prev = uiBaseline[sid];
        // new interactions alert once; a wait that already existed on bind
        // (no baseline yet for that session) alerts here too.
        if (prev && prev.key === key) return;
        uiBaseline[sid] = { key: key };
        // a wait replaced by a newer one in the same session: the old mark goes
        // with it, otherwise the tab would keep one stale marker per replacement
        if (prev) unmarkAttention(prev.key);
        if (!markAttentionFired(key)) { markAttention(key); return; } // already alerted, still needs its mark
        var quick = quickFor(key, it, sid);
        var copy = fireAttention(it.kind, labelForSessionId(sid), textFromPayload(it), onScreen === sid, sid, quick);
        if (copy) queueQuieted(key, copy);
        lastAttentionAt = Date.now();
        markAttention(key);
      });
      for (var sid2 in uiBaseline) {
        if (seen[sid2]) continue;
        // interaction answered, cancelled, or its session went away
        unmarkAttention(uiBaseline[sid2].key);
        delete uiBaseline[sid2];
      }
    }
    // Reading a sidechat in the sidebar never acknowledges its completion
    // (#106). Ignore only that sticky flag, not pending requests or live
    // running -> idle edges. Reading state can precede the initial list pull;
    // onListChanged rechecks those unknown rows once their origin is known.
    function hasUnreadCompletion(sid, value) {
      if (!value.completionUnread) return false;
      try {
        var list = listStore && listStore.getSnapshot();
        var row = list && list.byId && list.byId[sid];
        if (row) return row.origin !== "side";
        if (list && list.phase === "pending") return false;
      } catch (e) {}
      return true;
    }
    // The sessionStatus rows also carry the reply-finished channel's level
    // flag (0.1.6-alpha.2+): `completionUnread` lights when a session that is
    // not on screen finishes and clears when the session is opened, starts
    // running again, or disappears. Two jobs live here:
    //   * the "完成未读" title marker, held exactly while a background session
    //     is finished-but-unread — open the session and the tab goes quiet;
    //   * one done alert for completions whose running edge this page never saw
    //     (coalesced list snapshots, a plugin remount mid-turn, a completion
    //     that predates this bind). The latch reports each unread instance once;
    //     reportDone's window collapses the double view when the edge did fire.
    // The edge path stays the reporter for the on-screen session (its snippet
    // comes from the face snapshot) and for hosts without this store.
    var uiDoneBaseline = Object.create(null); // sid -> true once this unread reported
    function syncDoneFromStatus(snap) {
      var want = Object.create(null);
      var batch = {};
      try {
        var cur = currentSessionId();
        // "On screen" is narrower than "retained by the main slot": a sidebar
        // page covering the conversation leaves the retention in place
        // (issue #79), so this rule still speaks up for the session behind it.
        var onScreen = mainSlotCoversConversation() ? null : cur;
        snap.forEach(function (value, sid) {
          if (!value) return;
          // A stop that awaits input (plan-review / question end the turn with
          // a pending interaction) is a wait, not a completion — the same rule
          // as the edge path's !hasPendingNow guard. The on-screen session is
          // never "unread" (the host clears the flag for it; its completion is
          // the face edge's job), and a background subagent step is muted.
          if (value.pendingInteraction || onScreen === sid || !hasUnreadCompletion(sid, value) || alertMutedFor(sid, cur)) return;
          want[sid] = true;
          markDoneUnread(sid);
          if (uiDoneBaseline[sid]) return; // this unread instance already reported
          uiDoneBaseline[sid] = true;
          if (Date.now() - lastAttentionAt < 300) return; // same-tick attention owns the moment
          reportDone(labelForSessionId(sid), "", sid, batch);
        });
      } catch (e) {}
      // answered / re-run / gone / muted: latch and mark go with the flag
      for (var s in uiDoneBaseline) if (!want[s]) delete uiDoneBaseline[s];
      for (var m in doneUnreadMarks) if (!want[m]) unmarkDoneUnread(m);
    }
    // ──────────────────── app-icon badge (issue #55) ───────────────────
    // The number is derived from the host's own status rows, not from the toasts
    // this page happened to deliver: "three conversations need you" has to fall
    // the moment one is opened, and a page that reloaded — or a conversation the
    // alert rules mute — would otherwise report a number the sidebar does not
    // show. A session counts once, never twice, even when it is both waiting and
    // unread. Opening it, answering the wait or muting the row all reach the
    // same repaint through the next status snapshot.
    var badgeOn = -1; // last number handed to the platform (-1 = never painted)
    var badgeError = null;
    var badgeWarned = false; // the one warning a wedged store is worth
    function badgeSupported() {
      try { return typeof navigator !== "undefined" && typeof navigator.setAppBadge === "function"; } catch (e) { return false; }
    }
    function badgeCount(snap) {
      if (!snap || typeof snap.forEach !== "function") return 0;
      var n = 0;
      var cur = currentSessionId();
      // Only a visible, focused conversation is actually being read. A session
      // hidden behind a sidebar page belongs on the icon (issue #79), and so does
      // the selected conversation once the window is hidden, minimized, covered by
      // another app, or idle. DSH keeps that session completion-unread while it
      // is not visible+focused; excluding it unconditionally left a single active
      // conversation with no badge at all until the user returned.
      var onScreen = (!mainSlotCoversConversation() && !away()) ? cur : null;
      snap.forEach(function (value, sid) {
        if (!value || sid === onScreen) return; // the conversation on screen is already in view
        if (!value.pendingInteraction && !hasUnreadCompletion(sid, value)) return;
        if (alertMutedFor(sid, cur)) return; // muted rows and background subagents
        n++;
      });
      return n;
    }
    // Hand one number to the platform; 0 clears. Deduped, because a burst of
    // status snapshots would otherwise repaint the same count every time. A
    // refusal is recorded, not thrown: the badge is decoration next to the
    // alert itself and must never break the reminder path.
    // Electron builds exist with setAppBadge but no clearAppBadge (issue #62,
    // Windows 11): calling the missing half threw, was recorded — and left the
    // last number on the icon forever. setAppBadge(0) is the spec'd clear
    // anyway, so go through whichever half the host actually ships.
    function clearBadge() {
      try {
        if (typeof navigator.clearAppBadge === "function") return navigator.clearAppBadge();
        if (typeof navigator.setAppBadge === "function") return navigator.setAppBadge(0);
      } catch (e) { badgeError = String((e && e.message) || e); }
      return null;
    }
    function paintBadge(n) {
      if (!badgeSupported()) return;
      var want = config.dockBadge === false || !config.enabled ? 0 : n;
      if (want === badgeOn) return;
      badgeOn = want;
      try {
        var p = want > 0 ? navigator.setAppBadge(want) : clearBadge();
        if (p && typeof p.then === "function") p.catch(function (e) { badgeError = String((e && e.message) || e); });
      } catch (e) { badgeError = String((e && e.message) || e); }
    }
    // Never throw out of here: setConfigLocal() runs this *before* the settings
    // page swaps in the new config, so an escaping error left the switch on its
    // old value while localStorage already held the new one, and the four-second
    // test restore never ran either (issue #62). Returns whether the count was
    // readable, so callers can fall back to clearing.
    function syncDockBadge() {
      if (!badgeSupported()) return true;
      try {
        var svc = lookupService("uiSession");
        var found = interactionStore(svc);
        var snap = found && found.store && typeof found.store.getSnapshot === "function" ? found.store.getSnapshot() : null;
        paintBadge(badgeCount(snap));
        badgeError = null;
        return true;
      } catch (e) {
        badgeError = String((e && e.message) || e);
        if (!badgeWarned) {
          badgeWarned = true;
          try {
            console.warn("[dsh-notify-me] the host's sessionStatus store refused a snapshot (" + badgeError + ") — the app badge keeps its last number until the next readable snapshot; please report this against DSH with window.__dshNotifyMe.debug()");
          } catch (e2) {}
        }
        return false;
      }
    }
    function detachUiSession() {
      if (uiSub) { try { uiSub(); } catch (e) {} uiSub = null; }
      uiStore = null;
      uiSource = null;
      // drop every mark this watcher holds; hosts without the interaction store
      // go back to the controller marker path
      for (var s in uiBaseline) unmarkAttention(uiBaseline[s].key);
      uiBaseline = Object.create(null);
      for (var dm in doneUnreadMarks) unmarkDoneUnread(dm);
      uiDoneBaseline = Object.create(null);
      uiPending = false;
      // No store means no conversation is known to be waiting any more: clear
      // the icon rather than leave the last number standing.
      paintBadge(0);
    }

    // ──────────────────────── global control API ─────────────────────
    // Expose the control API. Merge instead of replace: a consumer (or a test
    // harness) may have registered onEvent before the plugin applied, and that
    // hook must survive — binding the interaction store can deliver an alert
    // synchronously, in the middle of apply().
    var api = window.__dshNotifyMe;
    if (!api || typeof api !== "object") api = {};
    try {
      Object.defineProperty(api, "config", {
        get: function () { return readConfig(); },
        configurable: true
      });
    } catch (e) {}
    // keep in sync with package.json "version" on every release
    api.version = "1.28.23";
    api.setConfig = function (patch) { return setConfigLocal(patch); };
    api.resetConfig = function () {
      var hadMutes = config.mutedSessions.length || config.mutedWorkspaces.length;
      try {
        localStorage.removeItem(LS_CONFIG);
        // The picked cue files are per-kind keys of their own; dropping the
        // config alone would leave them orphaned, still eating the origin's
        // quota with no UI left to remove them from.
        localStorage.removeItem(LS_SOUND.done);
        localStorage.removeItem(LS_SOUND.attention);
        // Delivery bookkeeping is user-visible state too: a reset should not
        // leave a dead-letter log (or stale per-target verdicts) behind.
        localStorage.removeItem(LS_EXTERNAL_DEAD);
        localStorage.removeItem(LS_EXTERNAL_HEALTH);
        externalHealth = {};
        configWriteFailed = false;
      } catch (e) {
        // Same silent failure as a refused save: the reset only lives in
        // memory and the next reload brings the old profile back.
        configWriteFailed = true;
      }
      config = readConfig();
      if (hadMutes) { notifyMuteChange(); refreshMuteStatus(); }
      return config;
    };
    // manual test; run it after clicking anywhere so permission can be granted.
    // Test alerts fire regardless of the page-open visibility rules.
    api.test = function (kind) {
      kind = (kind === "attention" || kind === "approval") ? kind : "done";
      unlockOnce();
      var before = lastToastReject;
      testAlert(kind);
      var refused = lastToastReject && lastToastReject !== before ? ", refused=" + lastToastReject.message : "";
      return "sent " + kind + " (lang=" + effectiveLang() + ", permission=" + ("Notification" in window ? Notification.permission : "n/a") + ", bridge=" + swState + refused + ")";
    };
    // Programmatic twin of a toast button press: settles the pending approval
    // behind `key` the same way the 同意/拒绝 buttons do.
    api.decide = function (key, outcome) {
      return decidePending(key, outcome === "rejected" ? "rejected" : "allowed-once");
    };
    // Channel test for the external webhooks: posts a synthetic event to every
    // configured target. An explicit console call counts as consent, so it runs
    // regardless of the master / per-kind toggles (those gate real alerts);
    // it still only ever talks to endpoints the user filled in themselves.
    api.testExternal = function () {
      return new Promise(function (resolve) {
        var targets = externalTargets();
        if (!targets.length) { resolve({ sent: 0, unverified: 0, failed: 0, statuses: [] }); return; }
        var d = texts();
        sendExternalToAll("attention", d.testExternalTitle, d.testExternalBody, currentSessionId(), true, function (statuses) {
          var out = { sent: 0, unverified: 0, failed: 0, statuses: statuses };
          for (var i = 0; i < statuses.length; i++) {
            if (statuses[i] === "sent") out.sent++;
            else if (statuses[i] === "unverified") out.unverified++;
            else out.failed++;
          }
          resolve(out);
        });
      });
    };
    // Paint a sample number on the icon so the switch can be checked without
    // waiting for a conversation to finish; the live count comes back after a
    // few seconds. Like every other test button this is the user's own click,
    // and it paints even with the switch off — that is how you find out whether
    // the platform supports badges before deciding to keep it on.
    api.testBadge = function (n) {
      n = typeof n === "number" && isFinite(n) ? Math.max(0, Math.round(n)) : 3;
      if (!badgeSupported()) return "unsupported: this platform exposes no navigator.setAppBadge";
      try {
        var p = n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge();
        if (p && typeof p.then === "function") p.catch(function (e) { badgeError = String((e && e.message) || e); });
      } catch (e) { badgeError = String((e && e.message) || e); }
      badgeOn = n;
      // The number the user was shown for four seconds must come off even when
      // the live count cannot be read: a hosted store that throws would
      // otherwise leave the test number on the icon until DSH restarts (#62).
      setTimeout(function () {
        badgeOn = -1;
        if (!syncDockBadge()) paintBadge(0);
      }, 4000);
      return "badge " + n + " for 4s";
    };
    // Live diagnostics for the "why did nothing pop" case. The needs-input
    // channel has three possible owners on current hosts (uiSession.sessionStatus
    // on 0.1.6+, uiSession.pendingInteractions on 0.1.2-0.1.5, the controller
    // snapshots before that) and each one failed silently in turn, so both the
    // binding state and which store answered have to be readable from the page.
    api.debug = function () {
      return {
        version: api.version,
        enabled: config.enabled,
        language: effectiveLang(),
        attentionHiddenOnly: config.attentionHiddenOnly,
        currentHiddenOnly: config.currentHiddenOnly,
        donePolicy: donePolicy(),
        idleMinutes: idleMinutes(),
        autoDismiss: config.autoDismiss,
        ignoreSubagent: config.ignoreSubagent,
        sound: config.sound,
        soundDone: soundMode("done"),
        soundAttention: soundMode("attention"),
        customSoundDone: !!readSound("done"),
        customSoundAttention: !!readSound("attention"),
        quickActions: config.quickActions,
        // app-icon badge (issue #55): the switch, the number currently painted,
        // and whether this platform exposes the Badging API at all. The error is
        // the platform's own refusal, kept instead of thrown.
        dockBadge: config.dockBadge !== false,
        dockBadgeCount: badgeOn > 0 ? badgeOn : 0,
        dockBadgeSupported: badgeSupported(),
        dockBadgeError: badgeError,
        // external webhook forwarding: counts come from externalStat (tallied
        // on every send), targets is the raw vs validated count. `deadLetters`
        // is the persisted "never made it" log; `health` is the last verdict
        // per target id, which the settings page renders next to each row.
        external: {
          enabled: config.externalEnabled,
          forwardAttention: config.externalAttention,
          forwardDone: config.externalDone,
          targets: Array.isArray(config.externalTargets) ? config.externalTargets.length : 0,
          activeTargets: externalTargets().length,
          retryDelays: externalRetryDelays(),
          sent: externalStat.sent,
          unverified: externalStat.unverified,
          failed: externalStat.failed,
          retried: externalStat.retried,
          lastAt: externalStat.lastAt,
          lastStatus: externalStat.lastStatus,
          deadLetters: readExternalDead().length,
          deadLettersLog: readExternalDead(),
          health: externalHealth
        },
        // quick-decision bridge: 'active' is the only state in which approval
        // toasts carry working 同意/拒绝 buttons.
        bridge: swState,
        // host-side fallback coordination: which lease this page holds, and
        // what the host said the relay route is. 'active' means the host has a
        // fallback and this page is holding it off with a heartbeat.
        hostBridge: {
          state: hostBridgeState.state,
          leaseMs: hostBridgeState.leaseMs,
          relayEnabled: hostBridgeState.relayEnabled,
          relayPath: hostBridgeState.relayPath,
          relayUpstreamHost: hostBridgeState.relayUpstreamHost,
          // the upstream endpoint the fold has to match exactly, so a support
          // question about "why was my target not folded" is answerable here
          relayUpstreamPath: hostBridgeState.relayUpstreamPath,
          // the fault's own name ('bad-host' / 'cross-origin' / 'http-403') so
          // a support question can be answered without a screenshot
          lastReason: hostBridgeState.lastReason,
          lastProbeAt: hostBridgeState.lastProbeAt ? new Date(hostBridgeState.lastProbeAt).toISOString() : null,
          lastBeaconAt: hostBridgeState.lastBeaconAt ? new Date(hostBridgeState.lastBeaconAt).toISOString() : null
        },
        // how a toast click gets the OS window forward on this host
        hostEnv: config.hostEnv,
        hostEnvDetected: detectedDesktop() ? "desktop" : "web",
        desktop: isDesktopShell(),
        raiseChannel: isDesktopShell() ? desktopRaiseChannel() : "window-focus",
        raiseLast: raiseState.last,
        macNative: macNative.enabled,
        macNativeLast: macNative.last,
        winNative: winNative.enabled,
        winNativeLast: winNative.last,
        configStored: !configWriteFailed,
        actionKeys: Object.keys(pendingActions),
        permission: ("Notification" in window) ? Notification.permission : "n/a",
        visibility: hidden() ? "hidden" : "visible",
        focused: pageFocused,
        away: away(),
        uiSession: uiPending ? "bound" : "unbound",
        uiSessionNote: uiBindNote,
        uiSessionSource: uiSource,
        currentSession: currentSessionId(),
        // What the alert rules actually treat as "in view" (issue #79): with a
        // sidebar page open the retained main session is behind that page, so
        // this reads null and the conversation's own alerts stop being muted.
        onScreenSession: onScreenSessionId(),
        mainPanel: activeMainPanelId(),
        sessionBaselines: Object.keys(prevById).length,
        pendingBaselines: Object.keys(uiBaseline).length,
        firedKeys: Object.keys(attentionKeysFired),
        markedKeys: Object.keys(attentionKeysMarked),
        doneUnreadMarked: Object.keys(doneUnreadMarks),
        quietedKeys: Object.keys(quietedAttention),
        lastAttentionAt: lastAttentionAt ? new Date(lastAttentionAt).toISOString() : null,
        // Toast tag room on this page and the last platform refusal: Windows
        // caps the platform-facing "n#<origin>#<tag>" at 64 characters, which is
        // what made the "测试「审批按钮」" test vanish without a trace (issue
        // #18).
        notifyTagBudget: toastTagBudget(),
        notifyTagLimit: TOAST_TAG_LIMIT,
        lastToastReject: lastToastReject,
        // Which channel posted the last toast and whether this page runs as an
        // installed app: the two facts a "no buttons in the PWA" report needs
        // (issue #80).
        lastToastChannel: lastToastChannel,
        displayMode: pageDisplayMode(),
        bridgeRetried: bridgeRetried,
        // Coming back to the page withdraws the toasts that were kept while
        // away. Count + timestamp, so "did it close by itself or did I never see
        // it" is answerable from the page instead of guessed from a screenshot.
        toastsLive: liveToasts.length,
        toastsWithdrawn: toastsWithdrawn,
        lastToastWithdrawAt: lastToastWithdrawAt
      };
    };
    window.__dshNotifyMe = api;

    // ────────────────── Settings page (react only, optional) ─────────
    // Registered when the web profile provides react + slots + locale; the
    // reminder core above never depends on any of it.
    var NS = "dsh-notify-me";
    var UI_zh = {
      nav: "通知提醒",
      blurb: "模型停下来需要你操作，或回复在后台完成时提醒你。",
      secWays: "提醒方式",
      secWhen: "什么时候提醒",
      secTest: "试一试",
      advanced: "高级设置",
      advancedHint: "音效来源 · 外部通知 · 运行环境",
      secDiag: "运行环境与诊断",
      expand: "展开",
      collapse: "收起",
      permHintInline: "尚未授权，允许一次即可。",
      resetHint: "把上面所有选项还原成默认值（含已选的自定义音效）。",
      enable: "启用提醒",
      enableHint: "关闭后不弹通知、不响提示音，也不改标签页标题。",
      hostEnv: "运行环境",
      hostEnvHint: "默认自动识别：页面协议是 dsh-app:// 即桌面端（DSH Desktop），其余为 Web 端。识别不准时手动指定：桌面端走 dsh:// 深链调窗（效果不稳定），系统通知不带「同意 / 拒绝」按钮；Web 端走 window.focus() 与 Service Worker 桥。",
      hostEnvAuto: "自动识别（推荐）",
      hostEnvDesktop: "桌面端（DSH Desktop）",
      hostEnvWeb: "Web 端（浏览器）",
      hostEnvMismatch: "（自动识别结果是「",
      hostEnvMismatchTail: "」，手动选择会覆盖它）",
      hostEnvDesktopForcedNote: "（当前页面不是 dsh-app://：点通知会尝试唤起 dsh:// 协议，浏览器可能弹「打开应用」确认框）",
      toastHint: "走系统通知中心，需要通知权限；桌面端这类通知没有「同意 / 拒绝」按钮。",
      sound: "提示音",
      soundHint: "提示音总开关；播什么由「高级设置 → 音效来源」决定。",
      soundSource: "音效来源",
      soundSourceHint: "两类提醒各自选声音来源，互不影响；默认是插件内置合成音。",
      soundDoneLabel: "「回复完成」的声音",
      soundAttentionLabel: "「需要你」的声音",
      soundSynth: "内置合成音（默认）",
      soundCustom: "自定义音频文件",
      soundSystem: "系统通知音（系统播放）",
      soundSynthNote: "插件合成音，「需要你」与「回复完成」音型不同。",
      soundSystemNote: "不播插件音效：通知照发，声音交给操作系统——音色跟着系统通知设置走，开关仍听这里的「提示音」。",
      soundNone: "尚未选择文件",
      soundPick: "选择音频文件",
      soundPreview: "试听",
      soundClear: "移除",
      soundTooBig: "文件太大，上限 ",
      soundNotAudio: "这不是浏览器能播放的音频文件。",
      soundSaved: "已保存自定义音效：",
      soundCleared: "已移除自定义音效，该提醒回落到内置合成音。",
      soundReadFail: "读取文件失败。",
      soundQuota: "浏览器存储空间不足，存不下这个文件——先移除另一类提醒的自定义音效，或换一个更小的文件。",
      soundPreviewDone: "试听「回复完成」音效",
      soundPreviewAttention: "试听「需要你」音效",
      soundOffHint: "「提示音」开关是关的：先打开它才能试听（关掉时提醒本身也确实不出声）。",
      soundPreviewSystem: "「系统通知音」是随通知由系统播放的，插件这边没有可播的音；已发一条测试提醒，声音就是它。",
      external: "外部通知",
      externalHint: "把提醒同时推到 Discord / Bark / Gotify / 飞书 / Server酱 / WxPusher / Telegram / 自定义 Webhook，人不在电脑前也能收到。与本地提醒同一套触发规则；投递失败会按 2 秒 / 6 秒自动重试，仍失败则记进失败记录。",
      externalEnable: "转发外部通知",
      externalEnableHint: "总开关：关闭后不向任何外部端点发送，页面关闭后的宿主兜底也一样。",
      externalAttentionLabel: "转发「需要你」",
      externalAttentionHint: "审批 / 方案待确认 / 提问时一并推送到外部端点。",
      externalDoneLabel: "转发「回复完成」",
      externalDoneHint: "回复跑完时一并推送到外部端点。",
      externalTargetsLabel: "推送目标",
      externalTargetsHint: "可加多个，每个目标可单独停用。飞书填群机器人 Webhook；Server酱 填 …/send/<SendKey>.send 完整地址（Turbo 与 Server酱³ 都行）；WxPusher 填 appToken 与接收者 UID；Telegram 填 @BotFather 给的机器人令牌，聊天 ID 可以填数字或公开频道的 @用户名（私聊要先给机器人发 /start）；Discord 填 Webhook URL；Bark 填 https://api.day.app/<设备密钥>（自建填 http://<服务器>/<密钥>）；Gotify 填 https://<服务器>/message?token=<应用令牌>；自定义填任意收 JSON 的地址（POST：source / event / title / body / text / sessionId / time）。钉钉群机器人不在此列：它的接口不回 CORS 头、又只收 application/json，浏览器页面发不出去；要发钉钉请自建一个中转，用「自定义」指向它。",
      externalPrivacy: "提醒标题与正文（含会话名与摘要）会原样发到你填写的地址——只填你自己信任的端点。自定义目标填了签名密钥时，请求会带 X-DSH-Notify-Signature（对请求体做 HMAC-SHA256）；该头会触发 CORS 预检，只对支持预检的接收端有效。飞书填了签名密钥时按官方算法在请求体里带 timestamp/sign。",
      externalTypeDiscord: "Discord Webhook",
      externalTypeBark: "Bark",
      externalTypeGotify: "Gotify",
      externalTypeFeishu: "飞书群机器人",
      externalTypeServerchan: "Server酱",
      externalTypeWxpusher: "WxPusher",
      externalTypeTelegram: "Telegram",
      externalTypeCustom: "自定义 Webhook",
      externalUrlPlaceholder: "https://…",
      externalAdd: "添加目标",
      externalRemove: "删除这个目标",
      externalTypeField: "推送类型",
      externalUrlField: "推送地址",
      externalTargetToggle: "启用或停用这个目标",
      externalSecretField: "签名密钥",
      externalSecretPlaceholderFeishu: "签名校验密钥（可选）",
      externalSecretPlaceholderCustom: "HMAC 签名密钥（可选，留空不签名）",
      externalTokenField: "appToken",
      externalTokenPlaceholder: "AT_…",
      externalUidField: "接收者 UID",
      externalUidPlaceholder: "UID_…（多个用逗号分隔）",
      externalTelegramTokenField: "机器人令牌",
      externalTelegramTokenPlaceholder: "123456:…（@BotFather 给的）",
      externalTelegramChatIdField: "聊天 ID",
      externalTelegramChatIdPlaceholder: "数字 ID 或 @频道用户名",
      externalTemplateField: "消息模板",
      externalTemplatePlaceholder: "留空用默认：{{title}} 换行 {{body}}",
      externalStatusNever: "尚未投递",
      externalStatusSent: "上次成功",
      externalStatusUnverified: "上次已发出（未确认送达）",
      externalStatusFailed: "上次失败",
      externalReasonOpaque: "跨域端点读不到回执，是否送达无法确认",
      externalReasonViaRelay: "经同源中继",
      externalRelayFoldNote: "这个地址是宿主中继的上游网关：浏览器直连不了（无 CORS、且网关拒跨站），发送时会自动改走同源中继，凭据留在宿主。",
      externalDeadLabel: "失败记录",
      externalDeadNone: "没有投递失败的记录。",
      externalDeadHint: "彻底失败 ",
      externalDeadUnit: " 条（最多保留 10 条，只记标题与正文摘要）",
      externalDeadLast: "最后一条：",
      externalDeadClear: "清空失败记录",
      externalDeadCleared: "失败记录已清空。",
      externalEmpty: "还没有推送目标，点「添加目标」加一个。",
      externalTestLabel: "测一测外部通知",
      externalTestHint: "向上面所有推送目标各发一条测试消息（不受「转发」分类开关限制）。",
      externalTestBtn: "发送测试通知",
      externalSending: "发送中…",
      externalTestDone: "测试通知：",
      externalCountSent: "成功 ",
      externalCountUnverified: "未确认送达 ",
      externalCountFailed: "失败 ",
      externalNoTargets: "先添加至少一个推送目标。",
      externalOffHint: "先打开「转发外部通知」。",
      externalHostBridgeLabel: "宿主侧兜底",
      externalHostBridgeHint: "页面关闭后还能不能推送，取决于宿主侧兜底：插件启动时向宿主探测一次，宿主回「已启用」后页面用心跳占住租约，关页面时立刻释放，两边不会重复推送。",
      externalRelayLabel: "同源中继",
      externalRelayHint: "宿主的同源中继路由：页面把提醒 POST 到这里，由宿主补上凭据再转发给网关，凭据不落在浏览器里。",
      externalHostFallbackOn: "已启用 · 页面关闭后仍会推送",
      externalHostFallbackOff: "未启用",
      externalHostFallbackError: "宿主未响应",
      externalHostBridgeErrorNote: "宿主侧通道没有回应（插件与宿主版本不一致，或宿主侧插件没加载）：提醒仍按页面在时的规则工作。",
      externalHostBridgeDeniedNote: "宿主拒绝了页面的协调请求（本页面的来源 / Host 不在白名单）：在 profile 里 `- id: notify-me` 那一条的顶层 allowedOrigins 补上本页面来源。",
      externalRelayOn: "已启用",
      externalRelayOff: "未启用",
      externalRelayAddress: "地址：",
      attentionVisible: "窗口在前台时也提醒「需要你」",
      attentionVisibleHint: "窗口在前台也提醒。关掉后只在窗口转到后台（切走、被遮挡或最小化）时提醒。",
      currentQuiet: "当前对话不弹通知",
      currentQuietHint: "等待就发生在你正看着的对话里时只留标签页标记，免得打断眼前的操作；人离开（窗口转到后台或一段时间没动）后照常提醒。",
      donePolicy: "「回复完成」什么时候提醒",
      donePolicyHint: "「仅后台」＝窗口不在前台、页面隐藏或超过「离开判定」时间才提醒；窗口在前台且你在操作页面时（包括打开右侧面板或插件页）不弹。「仅当前对话静默」＝你在看的那条完成了不弹，别的对话照常提醒，多开对话时有用；「总是提醒」＝从不静默；「从不提醒」＝永远不弹。「需要你」的提醒不受影响。",
      dpBackground: "仅后台",
      dpSmart: "仅当前对话静默",
      dpAlways: "总是提醒",
      dpNever: "从不提醒",
      autoDismiss: "通知自动消失",
      autoDismissHint: "离开电脑时收到的那条会留到你回来。三种设置管的都只是「时间到点」那次关闭；一旦你切回页面（点任务栏、Alt+Tab、点通知都算），残留的通知一律收起。",
      adPresent: "离开时保留",
      adAlways: "总是关闭",
      adNever: "从不关闭",
      dockBadge: "图标上显示待处理数",
      dockBadgeHint: "在任务栏 / 程序坞图标上标出还有几个对话在等你（等待回答，或有回复完成未读）。打开那个对话、作答或把它静音之后数字自己减少；你正在看的对话不算，静音的会话与后台子代理也不算。平台没有角标接口时这一项静默失效。",
      dockBadgeTest: "测试角标",
      dockBadgeTested: "角标已显示 4 秒，随后恢复真实数字",
      dockBadgeUnsupported: "这个平台没有角标接口（navigator.setAppBadge），开关留着也不会显示任何东西。",
      keepOnReturn: "回到页面也保留提醒",
      keepOnReturnHint: "默认关闭：回到 DSH 页面时收起之前留下的通知。打开后，这些通知会一直留到你点掉或点「关闭」——适合把系统通知样式设成「持续」、希望提醒常驻屏幕的场景。",
      foregroundPreset: "前台也提醒（一键）",
      foregroundPresetHint: "打开它等价于把下面三项一起改好：前台也提醒「需要你」打开、当前对话不弹通知关闭、「回复完成」选「总是提醒」。关掉恢复默认的只在后台提醒。",
      subagentQuiet: "子代理会话不提醒",
      subagentQuietHint: "跳过后台子代理会话（结果由所属主对话的提醒覆盖）；你正打开的那个照常提醒。",
      autoFocus: "点击通知回到对应对话",
      autoFocusHint: "点通知会切到这条提醒所属的对话；关掉后点击不做任何事。",
      quickActions: "审批通知上直接裁决",
      quickActionsHint: "审批通知上带「同意 / 拒绝」，点一下即完成裁决，不用切回页面。Web 端需要 Service Worker（http://127.0.0.1 或 https）；Windows 桌面端由宿主发带按钮的原生通知补上（按钮和正文点击都由 Toast 挂的 COM 激活器接住）；macOS 桌面端的系统通知仍不带按钮，点通知回到对话里裁决。",
      quickApprovalNote: "「同意」等价于对话里审批的「允许一次」，只放行这一次。",
      bridgeOff: "快捷裁决按钮暂不可用（",
      bridgeOffTail: "）：这条通知不带按钮，点它回到对话里裁决。",
      bridgeOffDesktop: "当前桌面通知没有「同意 / 拒绝」按钮。点通知回到对话里裁决。",
      testApprovalNoBridge: "这条测试通知不带快捷裁决按钮。",
      testNeedsQuick: "先打开上面的「审批通知上直接裁决」才能测按钮。",
      volume: "音量",
      language: "界面与通知语言",
      langAuto: "跟随界面",
      langZh: "简体中文",
      langZhTW: "繁體中文",
      langEn: "English",
      langRu: "Русский",
      langAutoNote: "（跟随界面）",
      current: "界面当前语言",
      testTitle: "快速测试",
      testHint: "用当前设置各发一条，不受「什么时候提醒」里的开关限制。",
      testAttention: "测试「需要你」",
      testDone: "测试「回复完成」",
      testApprovalBtn: "测试「审批按钮」",
      reset: "恢复默认设置",
      resetDone: "已恢复默认设置。",
      sent: "已发送测试提醒 · 通知语言：",
      testRefused: "系统拒收了这条通知：",
      testNoPermission: "通知权限还没给：先在页面上允许一次，再点测试。",
      testMacNoHelper: "没找到 macOS 通知助手，这条通知弹不出来：跑 bash macos/build.sh 重建或重装插件后再点一次。",
      macHelper: "macOS 通知助手",
      macHelperHint: "桌面端真正弹通知的是宿主拉起的小助手（macos/DSH Notify.app），npm 包自带编好的通用版；页面那条 new Notification() 在这个壳里不会显示，所以下面写「助手缺失」就等于桌面端一条都弹不出来。缺失时重装插件即可补回，或跑 bash macos/build.sh 重建；补回不用重启宿主，宿主每次探测都会重新检查。系统设置 → 通知 → 通知中心 →「当镜像或共享屏幕时」关着时，macOS 会静音全部通知，插件这一侧看不出来。",
      macHelperReady: "已就绪",
      macHelperLast: "最近一次：",
      macHelperMissing: "助手缺失（bash macos/build.sh）",
      macHelperDisabled: "已关闭（macNotify.enabled: false）",
      macHelperProbeFailed: "探测失败（宿主没应答）",
      macHelperUnknown: "尚未探测",
      macHelperNotAuthorized: "系统未授予通知权限：到「系统设置 → 通知 → DSH Notify」里允许；若列表里没有这一项，见 README 的已知限制。",
      permHint: "通知权限尚未授予：先在页面上点击一次并允许通知，系统通知才能弹出（提示音不受影响）。",
      offHint: "已关闭提醒：先打开「启用提醒」再测试。",
      storageFailed: "设置没能保存：浏览器拒绝了这次本地存储写入（空间不足或存储被禁用），改动只在当前页面有效，刷新即还原。",
      secMute: "会话静音",
      workspaceMute: "工作区静音",
      workspaceMuteHint: "开启后，这个工作区内已有和新加入的会话都不提醒，也不计入角标和待处理。关闭后，单独静音的会话仍保持静音。",
      workspaceMuted: "工作区已静音，请在通知提醒设置中恢复",
      muteHint: "把鼠标移到侧边栏的会话上点铃铛，或者右键点会话、在菜单里选「静音此会话的提醒」，就只关掉这一条会话的提醒：被静音的会话在标题前显示划掉的铃铛，正在运行的会话那里被状态点占着，此时看行尾铃铛的按下状态；其它会话照旧提醒。",
      muteRow: "悬停时显示静音按钮",
      muteRowHint: "关掉后悬停不再显示铃铛，未静音的会话请用右键菜单；已被静音的会话会保留这枚铃铛（提示状态、点一下取消静音），标题前的划掉铃铛也照常显示。",
      muteNone: "还没有静音的会话。",
      muteMuted: "已静音会话数：",
      muteClear: "全部取消静音",
      muteSession: "静音此会话的提醒",
      unmuteSession: "取消静音，恢复此会话的提醒",
      muteMark: "此会话已静音",
      pendingPanel: "待处理",
      pendingHint: "等待你操作或回复已完成但未读的对话，点一下打开。",
      pendingApproval: "待审批",
      pendingPlan: "方案待确认",
      pendingQuestion: "待回答",
      pendingDefault: "需要操作",
      pendingDone: "回复已完成 · 未读",
      pendingNext: "打开下一个",
      pendingEmpty: "现在没有待处理的对话。",
      versionLine: "插件版本：dsh-notify-me v"
    };
    var UI_zhTW = {
      nav: "通知提醒",
      blurb: "模型停下來需要你操作，或回覆在後台完成時提醒你。",
      secWays: "提醒方式",
      secWhen: "什麼時候提醒",
      secTest: "試一試",
      advanced: "進階設定",
      advancedHint: "音效來源 · 外部通知 · 執行環境",
      secDiag: "執行環境與診斷",
      expand: "展開",
      collapse: "收起",
      permHintInline: "尚未授權，允許一次即可。",
      resetHint: "把上面所有選項還原成預設值（含已選的自訂音效）。",
      enable: "啟用提醒",
      enableHint: "關閉後不彈通知、不響提示音，也不改標籤頁標題。",
      hostEnv: "執行環境",
      hostEnvHint: "預設自動識別：頁面協定是 dsh-app:// 即桌面端（DSH Desktop），其餘為 Web 端。識別不準時手動指定：桌面端透過 dsh:// 深層連結喚起視窗（效果不穩定），系統通知不帶「同意 / 拒絕」按鈕；Web 端走 window.focus() 與 Service Worker 橋。",
      hostEnvAuto: "自動識別（推薦）",
      hostEnvDesktop: "桌面端（DSH Desktop）",
      hostEnvWeb: "Web 端（瀏覽器）",
      hostEnvMismatch: "（自動識別結果是「",
      hostEnvMismatchTail: "」，手動選擇會覆蓋它）",
      hostEnvDesktopForcedNote: "（目前頁面不是 dsh-app://：點通知會嘗試喚起 dsh:// 通訊協定，瀏覽器可能跳出「開啟應用程式」確認視窗）",
      toastHint: "走系統通知中心，需要通知權限；桌面端這類通知沒有「同意 / 拒絕」按鈕。",
      sound: "提示音",
      soundHint: "提示音總開關；播什麼由「進階設定 → 音效來源」決定。",
      soundSource: "音效來源",
      soundSourceHint: "兩類提醒各自選聲音來源，互不影響；預設是插件內建合成音。",
      soundDoneLabel: "「回覆完成」的聲音",
      soundAttentionLabel: "「需要你」的聲音",
      soundSynth: "內建合成音（預設）",
      soundCustom: "自訂音訊檔案",
      soundSystem: "系統通知音（系統播放）",
      soundSynthNote: "插件合成音，「需要你」與「回覆完成」音型不同。",
      soundSystemNote: "不播插件音效：通知照發，聲音交給作業系統——音色跟著系統通知設定走，開關仍聽這裡的「提示音」。",
      soundNone: "尚未選擇檔案",
      soundPick: "選擇音訊檔案",
      soundPreview: "試聽",
      soundClear: "移除",
      soundTooBig: "檔案太大，上限 ",
      soundNotAudio: "這不是瀏覽器能播放的音訊檔案。",
      soundSaved: "已儲存自訂音效：",
      soundCleared: "已移除自訂音效，該提醒回落到內建合成音。",
      soundReadFail: "讀取檔案失敗。",
      soundQuota: "瀏覽器儲存空間不足，存不下這個檔案——先移除另一類提醒的自訂音效，或換一個更小的檔案。",
      soundPreviewDone: "試聽「回覆完成」音效",
      soundPreviewAttention: "試聽「需要你」音效",
      soundOffHint: "「提示音」開關是關的：先開啟它才能試聽（關掉時提醒本身也確實不出聲）。",
      soundPreviewSystem: "「系統通知音」是隨通知由系統播放的，插件這邊沒有可播的音；已發一條測試提醒，聲音就是它。",
      external: "外部通知",
      externalHint: "把提醒同時推到 Discord / Bark / Gotify / 飛書 / Server醬 / WxPusher / Telegram / 自訂 Webhook，人不在電腦前也能收到。與本地提醒同一套觸發規則；投遞失敗會按 2 秒 / 6 秒自動重試，仍失敗則記進失敗記錄。",
      externalEnable: "轉發外部通知",
      externalEnableHint: "總開關：關閉後不向任何外部端點發送，頁面關閉後的宿主兜底也一樣。",
      externalAttentionLabel: "轉發「需要你」",
      externalAttentionHint: "核准 / 方案待確認 / 提問時一併推送到外部端點。",
      externalDoneLabel: "轉發「回覆完成」",
      externalDoneHint: "回覆跑完時一併推送到外部端點。",
      externalTargetsLabel: "推送目標",
      externalTargetsHint: "可加多個，每個目標可單獨停用。飛書填群機器人 Webhook；Server醬 填 …/send/<SendKey>.send 完整位址（Turbo 與 Server醬³ 都行）；WxPusher 填 appToken 與接收者 UID；Telegram 填 @BotFather 給的機器人權杖，聊天 ID 可以填數字或公開頻道的 @使用者名稱（私聊要先給機器人發 /start）；Discord 填 Webhook URL；Bark 填 https://api.day.app/<裝置金鑰>（自建填 http://<伺服器>/<金鑰>）；Gotify 填 https://<伺服器>/message?token=<應用權杖>；自訂填任意能接收 JSON 的位址（POST：source / event / title / body / text / sessionId / time）。釘釘群機器人不在此列：它的介面不回 CORS 頭、又只收 application/json，瀏覽器頁面發不出去；要發釘釘請自建一個中轉，用「自訂」指向它。",
      externalPrivacy: "提醒標題與正文（含對話名與摘要）會原樣發到你填寫的位址——只填你自己信任的端點。自訂目標填了簽名金鑰時，請求會帶 X-DSH-Notify-Signature（對請求體做 HMAC-SHA256）；這個標頭會觸發 CORS 預檢，只對支援預檢的接收端有效。飛書填了簽名金鑰時按官方演算法在請求體裡帶 timestamp/sign。",
      externalTypeDiscord: "Discord Webhook",
      externalTypeBark: "Bark",
      externalTypeGotify: "Gotify",
      externalTypeFeishu: "飛書群機器人",
      externalTypeServerchan: "Server醬",
      externalTypeWxpusher: "WxPusher",
      externalTypeTelegram: "Telegram",
      externalTypeCustom: "自訂 Webhook",
      externalUrlPlaceholder: "https://…",
      externalAdd: "新增目標",
      externalRemove: "刪除這個目標",
      externalTypeField: "推送型別",
      externalUrlField: "推送位址",
      externalTargetToggle: "啟用或停用這個目標",
      externalSecretField: "簽名金鑰",
      externalSecretPlaceholderFeishu: "簽名校驗金鑰（可選）",
      externalSecretPlaceholderCustom: "HMAC 簽名金鑰（可選，留空不簽名）",
      externalTokenField: "appToken",
      externalTokenPlaceholder: "AT_…",
      externalUidField: "接收者 UID",
      externalUidPlaceholder: "UID_…（多個用逗號分隔）",
      externalTelegramTokenField: "機器人權杖",
      externalTelegramTokenPlaceholder: "123456:…（@BotFather 給的）",
      externalTelegramChatIdField: "聊天 ID",
      externalTelegramChatIdPlaceholder: "數字 ID 或 @頻道使用者名稱",
      externalTemplateField: "訊息範本",
      externalTemplatePlaceholder: "留空用預設：{{title}} 換行 {{body}}",
      externalStatusNever: "尚未投遞",
      externalStatusSent: "上次成功",
      externalStatusUnverified: "上次已發出（未確認送達）",
      externalStatusFailed: "上次失敗",
      externalReasonOpaque: "跨網域端點讀不到回應，是否送達無法確認",
      externalReasonViaRelay: "經同源中繼",
      externalRelayFoldNote: "這個位址是宿主中繼的上游閘道器：瀏覽器直連不了（無 CORS、且閘道器拒跨站），傳送時會自動改走同源中繼，憑證留在宿主。",
      externalDeadLabel: "失敗記錄",
      externalDeadNone: "沒有投遞失敗的記錄。",
      externalDeadHint: "徹底失敗 ",
      externalDeadUnit: " 條（最多保留 10 條，只記標題與正文摘要）",
      externalDeadLast: "最後一條：",
      externalDeadClear: "清空失敗記錄",
      externalDeadCleared: "失敗記錄已清空。",
      externalEmpty: "還沒有推送目標，點「新增目標」加一個。",
      externalTestLabel: "測一測外部通知",
      externalTestHint: "向上面所有推送目標各發一條測試訊息（不受「轉發」分類開關限制）。",
      externalTestBtn: "傳送測試通知",
      externalSending: "傳送中…",
      externalTestDone: "測試通知：",
      externalCountSent: "成功 ",
      externalCountUnverified: "未確認送達 ",
      externalCountFailed: "失敗 ",
      externalNoTargets: "先新增至少一個推送目標。",
      externalOffHint: "先開啟「轉發外部通知」。",
      externalHostBridgeLabel: "宿主側兜底",
      externalHostBridgeHint: "頁面關閉後還能不能推送，取決於宿主側兜底：插件啟動時向宿主探測一次，宿主回「已啟用」後頁面用心跳佔住租約，關頁面時立刻釋放，兩邊不會重複推送。",
      externalRelayLabel: "同源中繼",
      externalRelayHint: "宿主的同源中繼路由：頁面把提醒 POST 到這裡，由宿主補上憑證再轉發給閘道器，憑證不落在瀏覽器裡。",
      externalHostFallbackOn: "已啟用 · 頁面關閉後仍會推送",
      externalHostFallbackOff: "未啟用",
      externalHostFallbackError: "宿主未響應",
      externalHostBridgeErrorNote: "宿主側通道沒有回應（插件與宿主版本不一致，或宿主側插件沒載入）：提醒仍按頁面在時的規則工作。",
      externalHostBridgeDeniedNote: "宿主拒絕了頁面的協調請求（本頁面的來源 / Host 不在白名單）：在 profile 裡 `- id: notify-me` 那一條的頂層 allowedOrigins 補上本頁面來源。",
      externalRelayOn: "已啟用",
      externalRelayOff: "未啟用",
      externalRelayAddress: "位址：",
      attentionVisible: "視窗在前臺時也提醒「需要你」",
      attentionVisibleHint: "視窗在前臺也提醒。關掉後只在視窗轉到後台（切走、被遮擋或最小化）時提醒。",
      currentQuiet: "目前對話不彈通知",
      currentQuietHint: "等待就發生在你正看著的對話裡時只留標籤頁標記，免得打斷眼前的操作；人離開（視窗轉到後台或一段時間沒動）後照常提醒。",
      donePolicy: "「回覆完成」什麼時候提醒",
      donePolicyHint: "「僅後台」＝視窗不在前台、頁面隱藏或超過「離開判定」時間才提醒；視窗在前台且你在操作頁面時（包括開啟右側面板或外掛頁面）不彈。「僅目前對話靜默」＝你在看的那條完成了不彈，別的對話照常提醒，多開對話時有用；「總是提醒」＝從不靜默；「從不提醒」＝永遠不彈。「需要你」的提醒不受影響。",
      dpBackground: "僅後台",
      dpSmart: "僅目前對話靜默",
      dpAlways: "總是提醒",
      dpNever: "從不提醒",
      autoDismiss: "通知自動消失",
      autoDismissHint: "離開電腦時收到的那條會留到你回來。三種設定管的都只是「時間到點」那次關閉；一旦你切回頁面（點工作列、Alt+Tab、點通知都算），殘留的通知一律收起。",
      adPresent: "離開時保留",
      adAlways: "總是關閉",
      adNever: "從不關閉",
      dockBadge: "圖示上顯示待處理數",
      dockBadgeHint: "在工作列 / 程式塢圖示上標出還有幾個對話在等你（等待回答，或有回覆完成未讀）。打開該對話、作答或把它靜音之後數字自己減少；你正在看的對話不算，靜音的對話與背景子代理也不算。平台沒有角標介面時這一項靜默失效。",
      dockBadgeTest: "測試角標",
      dockBadgeTested: "角標已顯示 4 秒，隨後恢復真實數字",
      dockBadgeUnsupported: "這個平台沒有角標介面（navigator.setAppBadge），開關留著也不會顯示任何東西。",
      keepOnReturn: "回到頁面也保留提醒",
      keepOnReturnHint: "預設關閉：回到 DSH 頁面時收起之前留下的通知。開啟後，這些通知會一直留到你點掉或點「關閉」——適合把系統通知樣式設成「持續」、希望提醒常駐螢幕的場景。",
      foregroundPreset: "前臺也提醒（一鍵）",
      foregroundPresetHint: "開啟它等價於把下面三項一起改好：前臺也提醒「需要你」開啟、目前對話不彈通知關閉、「回覆完成」選「總是提醒」。關掉恢復預設的只在後台提醒。",
      subagentQuiet: "子代理對話不提醒",
      subagentQuietHint: "跳過後台子代理對話（結果由所屬主對話的提醒覆蓋）；你正開啟的那個照常提醒。",
      autoFocus: "點選通知回到對應對話",
      autoFocusHint: "點通知會切到這條提醒所屬的對話；關掉後點一下不做任何事。",
      quickActions: "在核准通知上直接作答",
      quickActionsHint: "核准通知上帶「同意 / 拒絕」，點一下即完成，不用切回頁面。Web 端需要 Service Worker（http://127.0.0.1 或 https）；Windows 桌面端由宿主補上帶按鈕的原生通知（按鈕和正文點選都由 Toast 掛的 COM 啟用器接住）；macOS 桌面端的系統通知仍不帶按鈕，點通知回到對話裡作答。",
      quickApprovalNote: "「同意」等價於對話裡核准的「允許一次」，只放行這一次。",
      bridgeOff: "快捷核准按鈕暫不可用（",
      bridgeOffTail: "）：這則通知不帶按鈕，點它回到對話裡作答。",
      bridgeOffDesktop: "目前的桌面通知沒有「同意 / 拒絕」按鈕。點通知回到對話裡作答。",
      testApprovalNoBridge: "這則測試通知不帶快捷核准按鈕。",
      testNeedsQuick: "先開啟上面的「在核准通知上直接作答」才能測按鈕。",
      volume: "音量",
      language: "介面與通知語言",
      langAuto: "跟隨介面",
      langZh: "簡體中文",
      langZhTW: "繁體中文",
      langEn: "English",
      langRu: "Русский",
      langAutoNote: "（跟隨介面）",
      current: "介面目前語言",
      testTitle: "快速測試",
      testHint: "用目前設定各發一條，不受「什麼時候提醒」裡的開關限制。",
      testAttention: "測試「需要你」",
      testDone: "測試「回覆完成」",
      testApprovalBtn: "測試「核准按鈕」",
      reset: "恢復預設設定",
      resetDone: "已恢復預設設定。",
      sent: "已傳送測試提醒 · 通知語言：",
      testRefused: "系統拒收了這條通知：",
      testNoPermission: "通知權限還沒給：先在頁面上允許一次，再點測試。",
      testMacNoHelper: "找不到 macOS 通知小幫手，這則通知彈不出來：跑 bash macos/build.sh 重建或重新安裝外掛後再點一次。",
      macHelper: "macOS 通知小幫手",
      macHelperHint: "桌面端真正彈通知的是宿主拉起的小幫手（macos/DSH Notify.app），npm 包自帶編好的通用版；頁面那條 new Notification() 在這個殼裡不會顯示，所以下面寫「小幫手缺失」就等於桌面端一則都彈不出來。缺失時重新安裝外掛即可補回，或跑 bash macos/build.sh 重建；補回不用重啟宿主，宿主每次探測都會重新檢查。系統設定 → 通知 → 通知中心 →「當鏡像或共享螢幕時」關著時，macOS 會靜音全部通知，外掛這一側看不出來。",
      macHelperReady: "已就緒",
      macHelperLast: "最近一次：",
      macHelperMissing: "小幫手缺失（bash macos/build.sh）",
      macHelperDisabled: "已關閉（macNotify.enabled: false）",
      macHelperProbeFailed: "探測失敗（宿主沒有回應）",
      macHelperUnknown: "尚未探測",
      macHelperNotAuthorized: "系統未授予通知權限：到「系統設定 → 通知 → DSH Notify」裡允許；若清單裡沒有這一項，請見 README 的已知限制。",
      permHint: "通知權限尚未授予：先在頁面上點選一次並允許通知，系統通知才能彈出（提示音不受影響）。",
      offHint: "已關閉提醒：先開啟「啟用提醒」再測試。",
      storageFailed: "設定沒能儲存：瀏覽器拒絕了這次本地儲存寫入（空間不足或儲存被停用），改動只在目前頁面有效，重新整理即還原。",
      secMute: "對話靜音",
      workspaceMute: "工作區靜音",
      workspaceMuteHint: "開啟後，這個工作區內現有與新加入的對話都不提醒，也不計入角標和待處理。關閉後，個別靜音的對話仍保持靜音。",
      workspaceMuted: "工作區已靜音，請在通知提醒設定中恢復",
      muteHint: "把滑鼠移到側邊欄的對話上點鈴鐺，或者右鍵點對話、在選單裡選「靜音此對話的提醒」，就只關掉這一條對話的提醒：被靜音的對話在標題前顯示劃掉的鈴鐺，正在執行的對話那裡被狀態點佔著，此時看行尾鈴鐺的按下狀態；其它對話照舊提醒。",
      muteRow: "滑鼠移上時顯示靜音按鈕",
      muteRowHint: "關掉後滑鼠移上不再顯示鈴鐺，未靜音的對話請用右鍵選單；已被靜音的對話會保留這枚鈴鐺（提示狀態、點一下取消靜音），標題前劃掉的鈴鐺也照常顯示。",
      muteNone: "還沒有靜音的對話。",
      muteMuted: "已靜音對話數：",
      muteClear: "全部取消靜音",
      muteSession: "靜音此對話的提醒",
      unmuteSession: "取消靜音，恢復此對話的提醒",
      muteMark: "此對話已靜音",
      pendingPanel: "待處理",
      pendingHint: "等待你操作或回覆已完成但未讀的對話，點一下開啟。",
      pendingApproval: "待核准",
      pendingPlan: "方案待確認",
      pendingQuestion: "待回答",
      pendingDefault: "需要操作",
      pendingDone: "回覆已完成 · 未讀",
      pendingNext: "開啟下一個",
      pendingEmpty: "現在沒有待處理的對話。",
      versionLine: "插件版本：dsh-notify-me v"
    };
    var UI_en = {
      nav: "Notify me",
      blurb: "Get told when the agent needs your input, or when a reply finishes in the background.",
      secWays: "How you get told",
      secWhen: "When to alert",
      secTest: "Try it",
      advanced: "Advanced",
      advancedHint: "Alert sounds · External forwarding · Runtime",
      secDiag: "Runtime & diagnostics",
      expand: "Show",
      collapse: "Hide",
      permHintInline: "Not granted yet — allow it once from the page.",
      resetHint: "Put every option above back to its default (picked sound files included).",
      enable: "Enable reminders",
      enableHint: "When off: no toasts, no sounds, and the tab title is left alone.",
      hostEnv: "Environment",
      hostEnvHint: "Auto-detect by default: a dsh-app:// page is the Desktop (DSH Desktop) shell, anything else is the Web. Override it if detection comes out wrong: on the Desktop a toast click fires the dsh:// deep link (the effect is unreliable) and system notifications carry no Approve / Reject buttons; on the Web it is window.focus() plus the Service Worker bridge.",
      hostEnvAuto: "Auto-detect (recommended)",
      hostEnvDesktop: "Desktop (DSH Desktop)",
      hostEnvWeb: "Web (browser)",
      hostEnvMismatch: " (auto-detection sees \"",
      hostEnvMismatchTail: "\"; the manual choice overrides it)",
      hostEnvDesktopForcedNote: " (this page is not dsh-app://: a toast click will try to launch the dsh:// protocol and the browser may show an \"open app?\" prompt)",
      toastHint: "Through the system notification center; needs notification permission, and on the Desktop these carry no Approve / Reject buttons.",
      sound: "Sound",
      soundHint: "Master cue switch; what it plays comes from Advanced → Alert sound.",
      soundSource: "Alert sound",
      soundSourceHint: "Each alert kind picks its own source; the two never affect each other. Default is the built-in cue.",
      soundDoneLabel: "\"Reply finished\" sound",
      soundAttentionLabel: "\"Needs you\" sound",
      soundSynth: "Built-in cue (default)",
      soundCustom: "Custom audio file",
      soundSystem: "System notification sound (OS plays it)",
      soundSynthNote: "The plugin's synthesized cue — \"needs you\" and \"reply finished\" use different patterns.",
      soundSystemNote: "No plugin cue: the toast still appears, but the sound is left to the operating system, so its timbre follows your system notification settings. The Sound switch above still mutes it.",
      soundNone: "No file chosen yet",
      soundPick: "Choose an audio file",
      soundPreview: "Preview",
      soundClear: "Remove",
      soundTooBig: "File is too large; the limit is ",
      soundNotAudio: "That is not an audio file this browser can play.",
      soundSaved: "Custom sound saved: ",
      soundCleared: "Custom sound removed; this alert falls back to the built-in cue.",
      soundReadFail: "Could not read the file.",
      soundQuota: "Not enough browser storage for this file — remove the other kind's custom sound first, or pick a smaller file.",
      soundPreviewDone: "Preview the \"reply finished\" sound",
      soundPreviewAttention: "Preview the \"needs you\" sound",
      soundOffHint: "The Sound switch is off: turn it on to preview (with it off the alerts themselves stay silent too).",
      soundPreviewSystem: "The system sound plays with a toast, not from the plugin — a test alert was sent instead; that sound is it.",
      external: "External notifications",
      externalHint: "Also push alerts to Discord / Bark / Gotify / Feishu / ServerChan / WxPusher / Telegram / custom webhooks, so you hear about it away from the machine. Same trigger rules as local alerts; a failed delivery is retried after 2 s and 6 s and, if it still fails, recorded in the failure log.",
      externalEnable: "Forward to external targets",
      externalEnableHint: "Master switch: when off, nothing is sent to any external endpoint — the host-side fallback after a closed page included.",
      externalAttentionLabel: "Forward \"needs you\"",
      externalAttentionHint: "Push approval / plan review / question alerts to the external endpoints too.",
      externalDoneLabel: "Forward \"reply finished\"",
      externalDoneHint: "Push reply-finished alerts to the external endpoints too.",
      externalTargetsLabel: "Push targets",
      externalTargetsHint: "Add as many as you like; each one can be disabled on its own. Feishu: the group-bot webhook; ServerChan: the full .../send/<SendKey>.send URL (Turbo and ServerChan³ both work); WxPusher: the appToken and the receiver UID; Telegram: the bot token from @BotFather and a numeric chat ID or a public channel's @username (send the bot /start first for a private chat); Discord: the webhook URL; Bark: https://api.day.app/<device key> (self-hosted: http://<server>/<key>); Gotify: https://<server>/message?token=<app token>; custom: any endpoint accepting JSON (POST: source / event / title / body / text / sessionId / time). DingTalk is not on the list: its robot endpoint sends no CORS headers and only accepts application/json, so a page cannot post to it — relay it through your own box and point a custom target at that.",
      externalPrivacy: "The alert title and body (including the session name and snippet) are sent as-is to the address you enter — only use endpoints you trust. When a custom target has a signing secret, the request carries X-DSH-Notify-Signature (HMAC-SHA256 over the body); that header triggers a CORS preflight, so it only works on a receiver that answers it. A Feishu target with a secret carries timestamp/sign in the body, per Feishu's own algorithm.",
      externalTypeDiscord: "Discord webhook",
      externalTypeBark: "Bark",
      externalTypeGotify: "Gotify",
      externalTypeFeishu: "Feishu group bot",
      externalTypeServerchan: "ServerChan",
      externalTypeWxpusher: "WxPusher",
      externalTypeTelegram: "Telegram",
      externalTypeCustom: "Custom webhook",
      externalUrlPlaceholder: "https://…",
      externalAdd: "Add target",
      externalRemove: "Remove this target",
      externalTypeField: "Target type",
      externalUrlField: "Endpoint URL",
      externalTargetToggle: "Enable or disable this target",
      externalSecretField: "Signing secret",
      externalSecretPlaceholderFeishu: "Verification secret (optional)",
      externalSecretPlaceholderCustom: "HMAC signing secret (optional; empty = unsigned)",
      externalTokenField: "appToken",
      externalTokenPlaceholder: "AT_…",
      externalUidField: "Receiver UID",
      externalUidPlaceholder: "UID_… (comma-separated for several)",
      externalTelegramTokenField: "Bot token",
      externalTelegramTokenPlaceholder: "123456:… (from @BotFather)",
      externalTelegramChatIdField: "Chat ID",
      externalTelegramChatIdPlaceholder: "Numeric ID or @channelusername",
      externalTemplateField: "Message template",
      externalTemplatePlaceholder: "Empty = default: {{title}} then {{body}}",
      externalStatusNever: "not sent yet",
      externalStatusSent: "last delivery ok",
      externalStatusUnverified: "last delivery unconfirmable",
      externalStatusFailed: "last delivery failed",
      externalReasonOpaque: "cross-origin endpoint returns no readable receipt, so delivery cannot be confirmed",
      externalReasonViaRelay: "via same-origin relay",
      externalRelayFoldNote: "This address is the host relay's upstream gateway: a browser cannot post to it (no CORS, and the gateway refuses cross-site POSTs), so sending automatically goes through the same-origin relay with the credential staying on the host.",
      externalDeadLabel: "Failure log",
      externalDeadNone: "No failed deliveries.",
      externalDeadHint: "Failed ",
      externalDeadUnit: " time(s) (10 kept at most; title and body snippet only)",
      externalDeadLast: "Latest: ",
      externalDeadClear: "Clear the failure log",
      externalDeadCleared: "Failure log cleared.",
      externalEmpty: "No push targets yet — press \"Add target\" to create one.",
      externalTestLabel: "Test the external channel",
      externalTestHint: "Send one test message to every push target above (the per-kind forward toggles do not apply to this button).",
      externalTestBtn: "Send test notification",
      externalSending: "Sending…",
      externalTestDone: "Test notification: ",
      externalCountSent: "ok ",
      externalCountUnverified: "unconfirmed ",
      externalCountFailed: "failed ",
      externalNoTargets: "Add at least one push target first.",
      externalOffHint: "Turn on \"Forward to external targets\" first.",
      externalHostBridgeLabel: "Host-side fallback",
      externalHostBridgeHint: "Whether an alert still goes out once this page is closed depends on the host-side fallback: the plugin probes the host at start-up, and once the host answers \"enabled\" the page holds its lease with a heartbeat and releases it on unload, so the two never push the same alert twice.",
      externalRelayLabel: "Same-origin relay",
      externalRelayHint: "The host's same-origin relay route: the page POSTs an alert here and the host adds the credentials before forwarding it to the gateway, so they never live in the browser.",
      externalHostFallbackOn: "Enabled · still pushed after the page closes",
      externalHostFallbackOff: "Disabled",
      externalHostFallbackError: "Host did not answer",
      externalHostBridgeErrorNote: "The host-side channel did not answer (the plugin and host builds differ, or the host-side plugin is not loaded); alerts still follow the page-is-open rules.",
      externalHostBridgeDeniedNote: "The host refused this page's coordination request (this page's origin / Host is not on the allowlist): add this page's origin to the top-level allowedOrigins of the `- id: notify-me` entry in your profile.",
      externalRelayOn: "Enabled",
      externalRelayOff: "Disabled",
      externalRelayAddress: "address: ",
      attentionVisible: "Also alert \"needs you\" while the window is in front",
      attentionVisibleHint: "Alert even while the window has focus. Turn off to hear only once the window goes to the background (another app, covered, or minimised).",
      currentQuiet: "Stay quiet for the conversation on screen",
      currentQuietHint: "A wait belonging to the conversation on screen keeps only the tab marker, so the page is not covered; moving the window to the background or stepping away from it restores alerts.",
      donePolicy: "When \"reply finished\" alerts",
      donePolicyHint: "\"Background only\" alerts only when the window is not in front, the page is hidden, or you have been idle past the away delay; while the window is focused and you are using the page — including with a right-side panel or a plugin page open — reply-finished alerts stay silent. \"Quiet for the open one\" means the conversation you are reading finishes silently while any other conversation still alerts — useful with several conversations open. \"Always\" never silences reply-finished alerts; \"Never\" silences them altogether. \"Needs you\" alerts are unaffected.",
      dpBackground: "Background only",
      dpSmart: "Quiet for the open one",
      dpAlways: "Always",
      dpNever: "Never",
      autoDismiss: "Dismiss the toast automatically",
      autoDismissHint: "An alert that arrived while you were away waits for you here. All three options cover the timer only — once you are back at the page (taskbar, Alt-Tab or the notification itself), any leftover toast is withdrawn.",
      adPresent: "Keep while away",
      adAlways: "Always close",
      adNever: "Never close",
      dockBadge: "Count waiting conversations on the icon",
      dockBadgeHint: "Marks the taskbar / dock icon with how many conversations are waiting for you (a pending answer, or a reply that finished unread). Opening the conversation, answering or muting it lowers the number by itself; the one on screen never counts, and neither do muted sessions or background subagents. Silent on platforms without a badge API.",
      dockBadgeTest: "Test badge",
      dockBadgeTested: "Badge painted for four seconds, then the real count returns",
      dockBadgeUnsupported: "This platform exposes no badge API (navigator.setAppBadge), so the switch has nothing to paint on.",
      keepOnReturn: "Keep alerts when you come back",
      keepOnReturnHint: "Off by default: returning to the page withdraws the leftover alerts. On, they stay until you dismiss them or click Close — for an OS whose notification style keeps alerts on screen and a user who wants the reminder to wait there.",
      foregroundPreset: "Alert in the foreground too (one switch)",
      foregroundPresetHint: "Same as flipping the three rows below together: alert for needs-you while in front on, stay quiet for the open conversation off, and completion alerts set to always. Off restores the background-only default.",
      subagentQuiet: "Ignore subagent sessions",
      subagentQuietHint: "Skip sessions spawned by a subagent (the parent conversation covers them); the one you have open still alerts.",
      autoFocus: "Click a toast to open that conversation",
      autoFocusHint: "A click switches to the conversation the alert came from; off means a click does nothing.",
      quickActions: "Decide approvals from the toast",
      quickActionsHint: "Approval notifications carry Approve / Reject; one click settles the request without switching back. Needs a Service Worker browser (http://127.0.0.1 or https); on Windows desktop the host posts a native toast to supply the buttons (both the buttons and the body click go through the toast's COM activator); on the macOS desktop native alerts still carry none — click one to open the conversation and decide.",
      quickApprovalNote: "\"Approve\" equals \"Allow once\" in the conversation — it allows that one call only.",
      bridgeOff: "Quick-decision buttons are unavailable right now (",
      bridgeOffTail: "); this notification carries no buttons — click it to open the conversation and decide.",
      bridgeOffDesktop: "Desktop notifications currently have no Approve or Reject buttons. Click the notification to decide in the conversation.",
      testApprovalNoBridge: "This test notification has no approval buttons.",
      testNeedsQuick: "Turn on \"Decide approvals from the toast\" above to test the buttons.",
      volume: "Volume",
      language: "Interface and notification language",
      langAuto: "Follow the interface",
      langZh: "简体中文",
      langZhTW: "繁體中文",
      langEn: "English",
      langRu: "Русский",
      langAutoNote: " (follows the interface)",
      current: "Current interface language",
      testTitle: "Quick test",
      testHint: "Send one of each with the current settings; the \"When to alert\" switches are bypassed.",
      testAttention: "Test \"needs you\"",
      testDone: "Test \"reply finished\"",
      testApprovalBtn: "Test approval buttons",
      reset: "Restore defaults",
      resetDone: "Defaults restored.",
      sent: "Test alert sent · notification language: ",
      testRefused: "The platform refused this toast: ",
      testNoPermission: "Notification permission is not granted: allow it once from the page, then test again.",
      testMacNoHelper: "The macOS helper is missing, so this alert cannot appear: rebuild it with bash macos/build.sh (or reinstall the plugin), then test again.",
      macHelper: "macOS notification helper",
      macHelperHint: "On the desktop the system notification is posted by the helper the host spawns (macos/DSH Notify.app), which the npm package ships prebuilt as a universal binary. Without it the page falls back to new Notification(), which this shell drops, so \"helper missing\" below means nothing appears at all. Reinstalling the plugin restores it, or rebuild it with bash macos/build.sh; no host restart is needed, the host re-checks on every probe. With System Settings → Notifications → Notification Center → \"When mirroring or sharing display\" turned off, macOS silences every notification and nothing here can see it.",
      macHelperReady: "ready",
      macHelperLast: "last run: ",
      macHelperMissing: "helper missing (bash macos/build.sh)",
      macHelperDisabled: "disabled (macNotify.enabled: false)",
      macHelperProbeFailed: "probe failed (the host did not answer)",
      macHelperUnknown: "not probed yet",
      macHelperNotAuthorized: "Notification permission was not granted: allow DSH Notify in System Settings → Notifications; if it is not listed, see the known limitations in the README.",
      permHint: "Notification permission is not granted yet — click once on the page and allow notifications so toasts can appear (sound is unaffected).",
      offHint: "Reminders are off: enable them first, then test.",
      storageFailed: "Settings were not saved: the browser refused this local-storage write (quota or storage disabled), so the change lasts only for this page and is gone on reload.",
      secMute: "Muted sessions",
      workspaceMute: "Muted workspaces",
      workspaceMuteHint: "Mute all existing and future sessions in this workspace and hide them from the badge and Pending. Individual mutes stay in effect when you turn this off.",
      workspaceMuted: "Workspace muted. Unmute it in notification settings.",
      muteHint: "Hover a session in the sidebar and click the bell — or right-click the session and pick \"Mute alerts for this session\" — to silence just that conversation: a muted session shows a crossed bell before its title — while a session is running that spot holds the status dots, so the hover bell (pressed, struck through) is where the state shows then; other sessions keep alerting.",
      muteRow: "Show the mute bell on hover",
      muteRowHint: "Off hides the bell from the hover strip; mute from the right-click menu instead. A muted session keeps its bell (state, plus one click to unmute), and the crossed bell before its title stays either way.",
      muteNone: "No session is muted.",
      muteMuted: "Muted sessions: ",
      muteClear: "Unmute all",
      muteSession: "Mute alerts for this session",
      unmuteSession: "Unmute: resume alerts for this session",
      muteMark: "Alerts muted for this session",
      pendingPanel: "Pending",
      pendingHint: "Conversations waiting for your input or finished but unread — click one to open it.",
      pendingApproval: "Awaiting approval",
      pendingPlan: "Plan awaiting review",
      pendingQuestion: "Awaiting answer",
      pendingDefault: "Action needed",
      pendingDone: "Reply finished · unread",
      pendingNext: "Open next",
      pendingEmpty: "Nothing is waiting right now.",
      versionLine: "Plugin version: dsh-notify-me v"
    };
    var UI_ru = {
      nav: "Уведомления",
      blurb: "Сообщим, когда агенту нужен ваш ответ или когда ответ готов в фоне.",
      secWays: "Как вас уведомлять",
      secWhen: "Когда уведомлять",
      secTest: "Проверить",
      advanced: "Дополнительно",
      advancedHint: "Звуки уведомлений · Внешняя отправка · Среда выполнения",
      secDiag: "Среда выполнения и диагностика",
      expand: "Показать",
      collapse: "Скрыть",
      permHintInline: "Разрешение ещё не выдано — разрешите один раз со страницы.",
      resetHint: "Вернуть все параметры выше к значениям по умолчанию (включая выбранные звуковые файлы).",
      enable: "Включить напоминания",
      enableHint: "Когда выключено: без всплывающих уведомлений, звуков и метки в заголовке вкладки.",
      hostEnv: "Окружение",
      hostEnvHint: "По умолчанию определяется автоматически: страница dsh-app:// — это оболочка Desktop (DSH Desktop), всё остальное — веб. Укажите вручную, если определение ошибочно: в Desktop клик по уведомлению открывает dsh:// (работает нестабильно), а системные уведомления не несут кнопок «Одобрить» / «Отклонить»; в вебе это window.focus() и мост через Service Worker.",
      hostEnvAuto: "Автоопределение (рекомендуется)",
      hostEnvDesktop: "Desktop (DSH Desktop)",
      hostEnvWeb: "Веб (браузер)",
      hostEnvMismatch: " (автоопределение считает, что это «",
      hostEnvMismatchTail: "»; ручной выбор имеет приоритет)",
      hostEnvDesktopForcedNote: " (эта страница не dsh-app://: клик по уведомлению попытается запустить протокол dsh://, и браузер может спросить «открыть приложение?»)",
      toastHint: "Через системный центр уведомлений; нужно разрешение на уведомления, а в Desktop такие уведомления не несут кнопок «Одобрить» / «Отклонить».",
      sound: "Звук",
      soundHint: "Общий выключатель звука; что именно играет — задаётся в «Дополнительно → Звук уведомления».",
      soundSource: "Звук уведомления",
      soundSourceHint: "Каждый вид уведомления выбирает свой источник; они не влияют друг на друга. По умолчанию — встроенный сигнал.",
      soundDoneLabel: "Звук «Ответ готов»",
      soundAttentionLabel: "Звук «Нужен ответ»",
      soundSynth: "Встроенный сигнал (по умолчанию)",
      soundCustom: "Свой аудиофайл",
      soundSystem: "Системный звук уведомления (играет ОС)",
      soundSynthNote: "Синтезированный сигнал плагина — «нужен ответ» и «ответ готов» звучат по-разному.",
      soundSystemNote: "Без сигнала плагина: уведомление всё равно появится, но звук остаётся операционной системе, так что его тембр зависит от системных настроек уведомлений. Переключатель «Звук» выше всё равно его отключает.",
      soundNone: "Файл ещё не выбран",
      soundPick: "Выбрать аудиофайл",
      soundPreview: "Прослушать",
      soundClear: "Удалить",
      soundTooBig: "Файл слишком большой; предел — ",
      soundNotAudio: "Это не аудиофайл, который может воспроизвести браузер.",
      soundSaved: "Свой звук сохранён: ",
      soundCleared: "Свой звук удалён; это уведомление вернётся к встроенному сигналу.",
      soundReadFail: "Не удалось прочитать файл.",
      soundQuota: "Не хватает хранилища браузера для этого файла — сначала удалите свой звук для другого вида или выберите файл поменьше.",
      soundPreviewDone: "Прослушать звук «ответ готов»",
      soundPreviewAttention: "Прослушать звук «нужен ответ»",
      soundOffHint: "Переключатель «Звук» выключен: включите его, чтобы прослушать (пока он выключен, сами уведомления тоже беззвучны).",
      soundPreviewSystem: "Системный звук играет вместе с уведомлением, а не из плагина — вместо прослушивания отправлено тестовое уведомление; вот этот звук вы и услышите.",
      external: "Внешние уведомления",
      externalHint: "Дополнительно отправлять уведомления в Discord / Bark / Gotify / Feishu / ServerChan / WxPusher / Telegram / свои вебхуки, чтобы узнавать о событиях вне этой машины. Правила срабатывания те же, что у локальных уведомлений; неудачная доставка повторяется через 2 с и 6 с, а если снова не вышло — попадает в журнал сбоев.",
      externalEnable: "Отправлять на внешние адреса",
      externalEnableHint: "Общий выключатель: когда выключен, ничего не уходит ни на один внешний адрес — включая резервную отправку с хоста после закрытия страницы.",
      externalAttentionLabel: "Отправлять «нужен ответ»",
      externalAttentionHint: "Отправлять на внешние адреса уведомления об одобрениях, планах и вопросах.",
      externalDoneLabel: "Отправлять «ответ готов»",
      externalDoneHint: "Отправлять на внешние адреса уведомления о завершении ответа.",
      externalTargetsLabel: "Адреса отправки",
      externalTargetsHint: "Можно добавить сколько угодно; каждый адрес отключается отдельно. Feishu: вебхук группового бота; ServerChan: полный URL .../send/<SendKey>.send (подходят и Turbo, и ServerChan³); WxPusher: appToken и UID получателя; Telegram: токен бота от @BotFather и числовой chat ID или @username публичного канала (для личного чата сначала отправьте боту /start); Discord: URL вебхука; Bark: https://api.day.app/<ключ устройства> (свой сервер: http://<сервер>/<ключ>); Gotify: https://<сервер>/message?token=<токен приложения>; свой: любой адрес, принимающий JSON (POST: source / event / title / body / text / sessionId / time). DingTalk в списке нет: его робот не отдаёт заголовков CORS и принимает только application/json, поэтому страница не может туда отправиться — пропустите через свой сервер и укажите его как свой адрес.",
      externalPrivacy: "Заголовок и текст уведомления (включая имя сессии и фрагмент) отправляются как есть на указанный вами адрес — используйте только доверенные адреса. Если у своего адреса задан секрет подписи, запрос несёт X-DSH-Notify-Signature (HMAC-SHA256 по телу); этот заголовок вызывает preflight CORS, поэтому работает только на приёмнике, который на него отвечает. У адреса Feishu с секретом в теле передаются timestamp/sign по собственному алгоритму Feishu.",
      externalTypeDiscord: "Вебхук Discord",
      externalTypeBark: "Bark",
      externalTypeGotify: "Gotify",
      externalTypeFeishu: "Бот группы Feishu",
      externalTypeServerchan: "ServerChan",
      externalTypeWxpusher: "WxPusher",
      externalTypeTelegram: "Telegram",
      externalTypeCustom: "Свой вебхук",
      externalUrlPlaceholder: "https://…",
      externalAdd: "Добавить адрес",
      externalRemove: "Удалить этот адрес",
      externalTypeField: "Тип адреса",
      externalUrlField: "Адрес (URL)",
      externalTargetToggle: "Включить или отключить этот адрес",
      externalSecretField: "Секрет подписи",
      externalSecretPlaceholderFeishu: "Секрет проверки (необязательно)",
      externalSecretPlaceholderCustom: "Секрет подписи HMAC (необязательно; пусто = без подписи)",
      externalTokenField: "appToken",
      externalTokenPlaceholder: "AT_…",
      externalUidField: "UID получателя",
      externalUidPlaceholder: "UID_… (через запятую для нескольких)",
      externalTelegramTokenField: "Токен бота",
      externalTelegramTokenPlaceholder: "123456:… (от @BotFather)",
      externalTelegramChatIdField: "Chat ID",
      externalTelegramChatIdPlaceholder: "Числовой ID или @username канала",
      externalTemplateField: "Шаблон сообщения",
      externalTemplatePlaceholder: "Пусто = по умолчанию: {{title}}, затем {{body}}",
      externalStatusNever: "ещё не отправлялось",
      externalStatusSent: "последняя доставка успешна",
      externalStatusUnverified: "последняя доставка не подтверждена",
      externalStatusFailed: "последняя доставка не удалась",
      externalReasonOpaque: "внешний адрес не отдаёт читаемой квитанции, поэтому доставку не подтвердить",
      externalReasonViaRelay: "через ретранслятор того же origin",
      externalRelayFoldNote: "Этот адрес — вышестоящий шлюз хоста: браузер не может туда отправить (нет CORS, и шлюз отвергает межсайтовые POST), поэтому отправка автоматически идёт через ретранслятор того же origin, а учётные данные остаются на хосте.",
      externalDeadLabel: "Журнал сбоев",
      externalDeadNone: "Неудачных доставок нет.",
      externalDeadHint: "Не удалось ",
      externalDeadUnit: " раз(а) (хранится не больше 10; только заголовок и фрагмент текста)",
      externalDeadLast: "Последняя: ",
      externalDeadClear: "Очистить журнал сбоев",
      externalDeadCleared: "Журнал сбоев очищен.",
      externalEmpty: "Адресов отправки пока нет — нажмите «Добавить адрес», чтобы создать.",
      externalTestLabel: "Проверить внешний канал",
      externalTestHint: "Отправить одно тестовое сообщение на все адреса выше (переключатели по видам на эту кнопку не влияют).",
      externalTestBtn: "Отправить тестовое уведомление",
      externalSending: "Отправка…",
      externalTestDone: "Тестовое уведомление: ",
      externalCountSent: "успешно ",
      externalCountUnverified: "не подтверждено ",
      externalCountFailed: "со сбоем ",
      externalNoTargets: "Сначала добавьте хотя бы один адрес отправки.",
      externalOffHint: "Сначала включите «Отправлять на внешние адреса».",
      externalHostBridgeLabel: "Резервная отправка с хоста",
      externalHostBridgeHint: "Уйдёт ли уведомление после закрытия этой страницы, зависит от резервной отправки с хоста: плагин проверяет хост при запуске, и как только хост отвечает «включено», страница удерживает аренду (lease), посылая heartbeat, и отпускает её при выгрузке — так двойной отправки не бывает.",
      externalRelayLabel: "Ретранслятор того же origin",
      externalRelayHint: "Маршрут ретранслятора на хосте: страница отправляет уведомление сюда, а хост добавляет учётные данные и передаёт его на шлюз, так что они не попадают в браузер.",
      externalHostFallbackOn: "Включено · отправится и после закрытия страницы",
      externalHostFallbackOff: "Выключено",
      externalHostFallbackError: "Хост не ответил",
      externalHostBridgeErrorNote: "Хостовый канал не ответил (версии плагина и хоста различаются или хостовый плагин не загружен); уведомления по-прежнему следуют правилам открытой страницы.",
      externalHostBridgeDeniedNote: "Хост отклонил запрос координации этой страницы (origin / Host страницы нет в списке разрешённых): добавьте origin этой страницы в allowedOrigins верхнего уровня записи `- id: notify-me` в профиле.",
      externalRelayOn: "Включено",
      externalRelayOff: "Выключено",
      externalRelayAddress: "адрес: ",
      attentionVisible: "Также уведомлять о „нужен ответ“, пока окно на переднем плане",
      attentionVisibleHint: "Уведомлять, даже когда окно в фокусе. Выключите, чтобы слышать только когда окно ушло в фон (другое приложение, перекрыто или свёрнуто).",
      currentQuiet: "Молчать для диалога на экране",
      currentQuietHint: "Ожидание, относящееся к диалогу на экране, оставляет только метку во вкладке, чтобы не перекрывать страницу; уход окна в фон или отход от него возвращает уведомления.",
      donePolicy: "Когда уведомлять об „ответ готов“",
      donePolicyHint: "«Только в фоне» — уведомлять, только когда окно не на переднем плане, страница скрыта или истекло время бездействия; пока окно в фокусе и вы работаете на странице (в том числе с открытой правой панелью или страницей плагина), уведомления об „ответ готов“ молчат. «Всё, кроме открытого» — диалог, который вы читаете, завершается молча, а любой другой всё равно уведомляет — удобно при нескольких открытых диалогах. «Всегда» — никогда не заглушать уведомления об „ответ готов“; «Никогда» — заглушать их полностью. Уведомления „нужны вы“ не затрагиваются.",
      dpBackground: "Только в фоне",
      dpSmart: "Всё, кроме открытого",
      dpAlways: "Всегда",
      dpNever: "Никогда",
      autoDismiss: "Закрывать уведомление автоматически",
      autoDismissHint: "Уведомление, пришедшее пока вас не было, ждёт вас здесь. Все три варианта касаются только таймера — когда вы вернётесь на страницу (панель задач, Alt-Tab или само уведомление), оставшееся уведомление снимается.",
      adPresent: "Оставлять, пока вас нет",
      adAlways: "Всегда закрывать",
      adNever: "Никогда не закрывать",
      keepOnReturn: "Оставлять уведомления при возврате",
      keepOnReturnHint: "По умолчанию выключено: возврат на страницу снимает оставшиеся уведомления. Включено — они остаются, пока вы их не закроете или не нажмёте «Закрыть» — для ОС, где уведомления остаются на экране, и для тех, кому нужно напоминание перед глазами.",
      foregroundPreset: "Уведомлять и на переднем плане (один переключатель)",
      foregroundPresetHint: "То же, что включить три строки ниже вместе: уведомлять о «нужен ответ» на переднем плане, не молчать для открытого диалога и ставить уведомления о завершении на «всегда». Выключение возвращает режим «только в фоне».",
      subagentQuiet: "Игнорировать сессии субагентов",
      subagentQuietHint: "Пропускать сессии, запущенные субагентом (их покрывает родительский диалог); диалог, открытый у вас, всё равно уведомляет.",
      autoFocus: "Клик по уведомлению открывает этот диалог",
      autoFocusHint: "Клик переключает на диалог, из которого пришло уведомление; выключено — клик ничего не делает.",
      quickActions: "Решать одобрения из уведомления",
      quickActionsHint: "Уведомления об одобрениях несут кнопки «Одобрить» / «Отклонить»; один клик решает запрос без переключения. Нужен браузер с Service Worker (http://127.0.0.1 или https); в Windows Desktop хост подставляет нативное уведомление, чтобы дать кнопки (и кнопки, и клик по телу уведомления перехватывает COM-активатор уведомления); в macOS Desktop нативные уведомления кнопок по-прежнему не несут — кликните по нему, чтобы открыть диалог и решить.",
      quickApprovalNote: "«Одобрить» равно «Разрешить один раз» в диалоге — разрешается только этот один вызов.",
      bridgeOff: "Быстрые кнопки сейчас недоступны (",
      bridgeOffTail: "); в этом уведомлении нет кнопок — кликните по нему, чтобы открыть диалог и решить.",
      bridgeOffDesktop: "В текущих уведомлениях нет кнопок «Одобрить» и «Отклонить». Нажмите на уведомление, чтобы принять решение в диалоге.",
      testApprovalNoBridge: "В этом тестовом уведомлении нет кнопок одобрения.",
      testNeedsQuick: "Включите «Решать одобрения из уведомления» выше, чтобы проверить кнопки.",
      volume: "Громкость",
      language: "Язык интерфейса и уведомлений",
      langAuto: "Как в интерфейсе",
      langZh: "简体中文",
      langZhTW: "繁體中文",
      langEn: "English",
      langRu: "Русский",
      langAutoNote: " (как в интерфейсе)",
      current: "Текущий язык интерфейса",
      testTitle: "Быстрая проверка",
      testHint: "Отправить по одному с текущими настройками; переключатели «Когда уведомлять» при этом не действуют.",
      testAttention: "Проверить «нужен ответ»",
      testDone: "Проверить «ответ готов»",
      testApprovalBtn: "Проверить кнопки одобрения",
      reset: "Вернуть по умолчанию",
      resetDone: "Значения по умолчанию восстановлены.",
      sent: "Тестовое уведомление отправлено · язык уведомлений: ",
      testRefused: "Платформа отклонила уведомление: ",
      testNoPermission: "Разрешение на уведомления не выдано: разрешите его один раз со страницы и повторите проверку.",
      testMacNoHelper: "Помощник macOS не найден, поэтому это уведомление не появится: пересоберите его через bash macos/build.sh (или переустановите плагин) и проверьте снова.",
      macHelper: "помощник уведомлений macOS",
      macHelperHint: "Системное уведомление на десктопе публикует помощник, который запускает хост (macos/DSH Notify.app); npm-пакет поставляет его уже собранным универсальным бинарником. Без него страница откатывается к new Notification(), а эта оболочка такое не показывает, поэтому «помощник отсутствует» ниже означает, что не появится ничего. Переустановка плагина вернёт его, либо пересоберите его через bash macos/build.sh; перезапускать DSH не нужно, хост проверяет его при каждом опросе. Если в «Системные настройки → Уведомления → Центр уведомлений → При зеркалировании или совместном использовании экрана» выключено, macOS заглушает все уведомления, и плагин этого не видит.",
      macHelperReady: "готов",
      macHelperLast: "последний запуск: ",
      macHelperMissing: "помощник отсутствует (bash macos/build.sh)",
      macHelperDisabled: "отключён (macNotify.enabled: false)",
      macHelperProbeFailed: "опрос не удался (хост не ответил)",
      macHelperUnknown: "ещё не опрашивался",
      macHelperNotAuthorized: "Разрешение на уведомления не выдано: разрешите DSH Notify в «Системных настройках → Уведомления»; если его нет в списке, см. ограничения в README.",
      permHint: "Разрешение на уведомления ещё не выдано — нажмите один раз на странице и разрешите уведомления, чтобы они появлялись (звук это не затрагивает).",
      offHint: "Напоминания выключены: сначала включите их, потом проверяйте.",
      storageFailed: "Настройки не сохранены: браузер отклонил запись в локальное хранилище (квота или хранилище отключено), поэтому изменение живёт только на этой странице и исчезнет при перезагрузке.",
      secMute: "Без уведомлений",
      workspaceMute: "Без уведомлений для рабочих пространств",
      workspaceMuteHint: "Отключает уведомления для всех текущих и новых сессий рабочего пространства. Они не попадают в счётчик и список ожидающих. При отключении сохраняются настройки отдельных сессий.",
      workspaceMuted: "Уведомления для рабочего пространства отключены. Включите их в настройках уведомлений.",
      muteHint: "Наведите на сессию в боковой панели и нажмите колокольчик — или щёлкните сессию правой кнопкой и выберите «Без уведомлений для этой сессии» — чтобы заглушить только этот диалог: у заглушённой сессии перед названием показывается перечёркнутый колокольчик — пока сессия работает, на этом месте индикатор состояния, и тогда состояние видно на колокольчике при наведении (нажат, перечёркнут); остальные сессии продолжают уведомлять.",
      muteRow: "Показывать колокольчик при наведении",
      muteRowHint: "Выключено — колокольчик скрыт из панели при наведении; заглушайте через контекстное меню. У заглушённой сессии колокольчик остаётся (состояние и клик для снятия), а перечёркнутый колокольчик перед названием остаётся в любом случае.",
      muteNone: "Ни одна сессия не заглушена.",
      muteMuted: "Заглушённые сессии: ",
      muteClear: "Снять заглушение со всех",
      muteSession: "Без уведомлений для этой сессии",
      unmuteSession: "Снять заглушение: вернуть уведомления для этой сессии",
      muteMark: "Уведомления для этой сессии отключены",
      dockBadge: "Показывать счётчик диалогов на иконке",
      dockBadgeHint: "Ставит на иконку панели задач / дока число диалогов, которые вас ждут (незакрытый запрос или готовый, но непрочитанный ответ). Открытие диалога, ответ или отключение уведомлений сами уменьшают число; диалог на экране не считается, как и заглушённые сессии и фоновые субагенты. На платформах без API меток переключатель ничего не показывает.",
      dockBadgeTest: "Проверить метку",
      dockBadgeTested: "Метка показана на четыре секунды, затем возвращается настоящее число",
      dockBadgeUnsupported: "Эта платформа не предоставляет API меток (navigator.setAppBadge), поэтому переключателю нечего показывать.",
      pendingPanel: "Ожидают",
      pendingHint: "Диалоги, где нужен ваш ответ, или готовые, но непрочитанные ответы — нажмите, чтобы открыть.",
      pendingApproval: "Ждёт одобрения",
      pendingPlan: "План ждёт проверки",
      pendingQuestion: "Ждёт ответа",
      pendingDefault: "Нужен ответ",
      pendingDone: "Ответ готов · не прочитан",
      pendingNext: "Открыть следующий",
      pendingEmpty: "Сейчас ничего не ждёт.",
      versionLine: "Версия плагина: dsh-notify-me v"
    };

    // The host's locale catalog only ships zh and en, so zh-TW and ru cannot
    // come from the host dictionaries. UI_DICTS keeps the plugin's own copy
    // for every language it offers, and pageText() falls back to the
    // host-bound t() for anything a dictionary does not cover.
    var UI_DICTS = { zh: UI_zh, "zh-TW": UI_zhTW, en: UI_en, ru: UI_ru };
    function pageText(base, key) {
      var dict = UI_DICTS[effectiveLang()];
      return dict && dict[key] !== undefined ? dict[key] : base(key);
    }
    // Label of a notification language id, for the language readouts.
    function langLabel(t, id) {
      if (id === "en") return t("langEn");
      if (id === "zh-TW") return t("langZhTW");
      if (id === "ru") return t("langRu");
      return t("langZh");
    }
    // ─────────────────── sidebar row glyph ───────────────────────────
    // The settings shell picks the nav glyph from a table keyed by section id
    // (account / models / agent-presets / plugins / archived-sessions) and hands
    // every other section the settings gear; settings.section carries no icon
    // field, so there is no supported way to give our row the bell. Patch the
    // rendered cell instead: find the nav button whose label is ours and swap
    // its <svg> for the brand bell. The panel is portaled fresh on every open,
    // so this re-applies itself; if a host updates its markup the label lookup
    // simply finds nothing and the gear stays.
    function bellNavSvg() {
      var NS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(NS, "svg");
      var attrs = {
        viewBox: "0 0 24 24", width: "16", height: "16", fill: "none",
        stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round",
        "stroke-linejoin": "round", "aria-hidden": "true", "data-dnm-nav": "1"
      };
      for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) svg.setAttribute(k, attrs[k]);
      var shapes = [
        ["path", { d: "M12 3.4a5.1 5.1 0 0 0-5.1 5.1v3.1c0 .9-.3 1.7-.9 2.4l-1.1 1.3c-.5.6-.1 1.5.7 1.5h12.8c.8 0 1.2-.9.7-1.5l-1.1-1.3a3.8 3.8 0 0 1-.9-2.4V8.5A5.1 5.1 0 0 0 12 3.4Z" }],
        ["path", { d: "M9.8 19.2a2.4 2.4 0 0 0 4.4 0" }],
        ["circle", { cx: "18.3", cy: "5.3", r: "2.35", fill: "currentColor", stroke: "none" }]
      ];
      for (var i = 0; i < shapes.length; i++) {
        var el = document.createElementNS(NS, shapes[i][0]);
        for (var a in shapes[i][1]) if (Object.prototype.hasOwnProperty.call(shapes[i][1], a)) el.setAttribute(a, shapes[i][1][a]);
        svg.appendChild(el);
      }
      return svg;
    }

    function installNavBell(labelOf) {
      if (typeof document === "undefined" || !document.body || typeof MutationObserver !== "function") {
        return function () {};
      }
      var PANEL = '[data-shortcut-modal="settings"]';
      var observed = null;
      var watching = null;

      function patchPanel(panel) {
        try {
          var label = String(labelOf() || "").trim();
          if (!label || !panel) return;
          var cells = panel.querySelectorAll("button");
          for (var i = 0; i < cells.length; i++) {
            var cell = cells[i];
            var spans = cell.querySelectorAll("span");
            var hit = false;
            for (var s = 0; s < spans.length; s++) {
              if (String(spans[s].textContent || "").trim() === label) { hit = true; break; }
            }
            if (!hit) continue;
            var svg = cell.querySelector("svg");
            if (!svg || svg.getAttribute("data-dnm-nav") === "1") continue;
            var bell = bellNavSvg();
            // Keep the shell's own icon class so the box size and color match.
            var cls = svg.getAttribute("class");
            if (cls) bell.setAttribute("class", cls);
            if (svg.parentNode) svg.parentNode.replaceChild(bell, svg);
          }
        } catch (e) {}
      }

      function watchPanel(panel) {
        if (!panel || panel === observed) return;
        observed = panel;
        patchPanel(panel);
        if (watching) { try { watching.disconnect(); } catch (e) {} }
        watching = new MutationObserver(function () { patchPanel(observed); });
        watching.observe(panel, { childList: true, subtree: true });
      }

      // The panel is portaled onto <body>, so a body-level childList observer is
      // enough to notice it opening without watching the whole page.
      var opener = new MutationObserver(function () {
        var panel = document.querySelector(PANEL);
        if (panel) watchPanel(panel);
        else if (watching) { try { watching.disconnect(); } catch (e) {} watching = null; observed = null; }
      });
      opener.observe(document.body, { childList: true });
      var existing = document.querySelector(PANEL);
      if (existing) watchPanel(existing);
      return function () {
        try { opener.disconnect(); } catch (e) {}
        if (watching) { try { watching.disconnect(); } catch (e) {} }
      };
    }

    // Small element helper to keep the hand-written page readable.
    function h(tag, props) {
      var args = [tag, props || null];
      for (var i = 2; i < arguments.length; i++) args.push(arguments[i]);
      return React.createElement.apply(React, args);
    }
    // css classes (namespaced to avoid collisions)
    var UI_CSS = "" +
      ".dnm-wrap{width:100%;max-width:720px;display:flex;flex-direction:column;gap:14px;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9))}" +
      ".dnm-blurb{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-card{border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35));background:var(--dsw-alias-bg-layer-3,rgba(128,128,128,.05));border-radius:10px;overflow:hidden}" +
      ".dnm-workspaces>summary{cursor:pointer;padding:12px 14px}.dnm-workspaces .dnm-rowLabel{overflow-wrap:anywhere}" +
      ".dnm-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 14px;min-height:46px;box-sizing:border-box}" +
      ".dnm-row+.dnm-row{border-top:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35))}" +
      ".dnm-rowText{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}" +
      ".dnm-rowLabel{font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9))}" +
      ".dnm-rowHint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-switch{flex:none;position:relative;width:34px;height:20px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.45));background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.2));cursor:pointer;padding:0;transition:background .15s ease}" +
      ".dnm-switch.on{background:var(--dsw-alias-state-business-primary,#3b82f6);border-color:transparent}" +
      ".dnm-knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .15s ease}" +
      ".dnm-switch.on .dnm-knob{left:16px}" +
      ".dnm-radio{flex:none;width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-state-business-primary,#3b82f6);cursor:pointer}" +
      ".dnm-range{width:150px;accent-color:var(--dsw-alias-state-business-primary,#3b82f6)}" +
      ".dnm-select{border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.4));background:var(--dsw-alias-bg-layer-1,rgba(255,255,255,.03));color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));border-radius:8px;padding:5px 8px;font-size:13px;font-family:inherit}" +
      ".dnm-btn{border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.4));background:transparent;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));border-radius:8px;padding:5px 12px;font-size:13px;cursor:pointer;font-family:inherit}" +
      ".dnm-btn:hover{background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.1))}" +
      ".dnm-btn[disabled]{opacity:.45;cursor:default}" +
      ".dnm-btnRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}" +
      ".dnm-file{font-size:12px;font-family:inherit;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));max-width:200px}" +
      ".dnm-targetRow{display:flex;align-items:center;gap:8px;padding:10px 14px;min-height:46px;box-sizing:border-box;flex-wrap:wrap}" +
      ".dnm-targetRow+.dnm-targetRow{border-top:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35))}" +
      // A target's secondary fields (signing secret, receiver id, template)
      // hang under their row, same as dnm-rowSub does for the sound rows.
      ".dnm-targetRowSub{padding-left:26px;background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.04))}" +
      ".dnm-targetStatus{flex:none;max-width:230px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-targetStatus.ok{color:var(--dsw-alias-state-business-primary,#3b82f6)}" +
      ".dnm-targetStatus.off{opacity:.55}" +
      ".dnm-input{flex:1;min-width:180px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.4));background:var(--dsw-alias-bg-layer-1,rgba(255,255,255,.03));color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));border-radius:8px;padding:5px 8px;font-size:12px;font-family:inherit}" +
      ".dnm-template{width:100%;min-width:0;box-sizing:border-box;resize:vertical}" +
      ".dnm-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-feedback{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9));min-height:18px}" +
      // Page header: mark + title + one-line purpose. The section titles below
      // carry the grouping, so the header stays small.
      ".dnm-head{display:flex;align-items:flex-start;gap:12px}" +
      ".dnm-headIcon{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:var(--dsw-alias-state-business-primary,#3b82f6);background:rgba(59,130,246,.12);border:1px solid rgba(59,130,246,.24)}" +
      ".dnm-headText{min-width:0;display:flex;flex-direction:column;gap:3px;padding-top:1px}" +
      ".dnm-headTitle{font-size:15px;font-weight:600;line-height:21px;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9))}" +
      ".dnm-headSub{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-secTitle{margin:2px 0 -6px;padding:0 2px;font-size:12px;font-weight:600;line-height:18px;color:var(--dsw-alias-label-secondary,rgba(90,90,90,.9));letter-spacing:.02em}" +
      // Sub-rows hang under the row they belong to (volume under Sound)
      // instead of reading as siblings.
      ".dnm-rowSub{padding-left:26px;background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.04))}" +
      ".dnm-rowSub .dnm-rowLabel{font-weight:500}" +
      ".dnm-rowStack{flex-direction:column;align-items:stretch;gap:10px}" +
      ".dnm-rowStack .dnm-btnRow{justify-content:flex-start;flex-wrap:wrap}" +
      ".dnm-advToggle{width:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35));background:transparent;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));border-radius:10px;padding:10px 14px;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;text-align:left}" +
      ".dnm-advToggle:hover{background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.08))}" +
      ".dnm-advToggle:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b82f6);outline-offset:2px}" +
      ".dnm-advRight{display:flex;align-items:center;gap:8px;flex:none;font-weight:400;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-advChev{font-size:10px;translate:0 1px;transition:transform .15s ease}" +
      // A flex item is blockified, so display:inline-block would still stretch to the
      // column width; fit-content is what actually hugs the glyphs.
      ".dnm-rowLabel.dnm-rowTip{width:fit-content;max-width:100%;cursor:help}" +
      ".dnm-rowLabelBtn{cursor:pointer}" +
      ".dnm-rowLabelBtn.dnm-rowTip{display:inline-flex;align-items:center;gap:6px;width:fit-content;cursor:pointer}" +
      ".dnm-chev{font-size:10px;line-height:1;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-rowValue{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      // The long explanation lives in a tooltip next to the pointer, so a
      // row is one line tall. Screen readers still get the text.
      ".dnm-srOnly{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}" +
      ".dnm-tip{position:fixed;left:-9999px;top:-9999px;z-index:2147483001;max-width:270px;box-sizing:border-box;padding:7px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35));background:var(--dsw-alias-bg-layer-3,#26282c);color:var(--dsw-alias-label-secondary,rgba(90,90,90,.9));font-size:12px;line-height:17px;box-shadow:0 6px 18px rgba(0,0,0,.35);pointer-events:none;opacity:0;transition:opacity .12s ease}" +
      ".dnm-tip.on{opacity:1}" +
      ".dnm-advChev.open{transform:rotate(180deg)}" +
      // Sidebar-row mute affordances (issue #23): a hover button in the row's
      // action slot and a marker in its leading slot. They live in the host's
      // own row layout, so everything is sized in em-free pixels and coloured
      // through the alias tokens to survive light and dark themes.
      ".dnm-rowIcon{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:0;border-radius:4px;background:none;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9));cursor:pointer;line-height:0}" +
      ".dnm-rowIcon:hover{color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.14))}" +
      ".dnm-rowIcon.on{color:var(--dsw-alias-label-secondary,rgba(90,90,90,.9))}" +
      ".dnm-rowMark{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:none;line-height:0;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      // Fallback Session-menu rows (issue #26) for hosts whose platform bundle
      // does not seed MenuItemButton; a normal host renders the shipped menu
      // primitive instead and these two classes stay unused. Sized and coloured
      // to read like the neighbouring rows inside the host's menu surface.
      ".dnm-menuItem{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:6px 10px;border:0;border-radius:6px;background:none;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));font-family:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}" +
      ".dnm-menuItem:hover{background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.14))}" +
      ".dnm-menuIcon{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:none;line-height:0;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      // Issue #93: the pending-conversations page lives in the host's main
      // slot, so it needs to fill the pane and own its scrolling.
      ".dnm-pending{width:100%;height:100%;min-width:0;min-height:0;overflow:auto;box-sizing:border-box;background:var(--dsw-alias-bg-base,transparent);color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));font-size:14px;line-height:1.6}" +
      ".dnm-pendingInner{max-width:760px;margin:0 auto;padding:28px clamp(20px,4vw,48px) 48px}" +
      ".dnm-pendingHead{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:18px}" +
      ".dnm-pendingTitle{margin:0;font-size:20px;font-weight:500;line-height:28px}" +
      ".dnm-pendingHint{margin:6px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-pendingNext{flex:none;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.4));background:transparent;color:var(--dsw-alias-label-primary,rgba(20,20,20,.9));border-radius:8px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}" +
      ".dnm-pendingNext:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12))}" +
      ".dnm-pendingNext:focus-visible,.dnm-pendingItem:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b82f6);outline-offset:2px}" +
      ".dnm-pendingList{display:flex;flex-direction:column;gap:8px}" +
      ".dnm-pendingItem{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.3));border-radius:10px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}" +
      ".dnm-pendingItem:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12))}" +
      ".dnm-pendingMain{min-width:0;flex:1;display:flex;flex-direction:column;gap:4px}" +
      ".dnm-pendingName{font-size:14px;font-weight:500;line-height:22px;overflow-wrap:anywhere}" +
      ".dnm-pendingMeta{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-pendingReason{color:var(--dsw-alias-label-secondary,rgba(90,90,90,.9))}" +
      ".dnm-pendingArrow{flex:none;font-size:14px;line-height:1;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9))}" +
      ".dnm-pendingEmpty{margin:0;padding:23px 16px;border:1px dashed var(--dsw-alias-border-l2,rgba(128,128,128,.35));border-radius:10px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary,rgba(120,120,120,.9));text-align:center}";
    (function injectStyle() {
      try {
        if (typeof document === "undefined" || typeof document.createElement !== "function") return;
        var tagId = "dsh-notify-me/settings";
        if (document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]")) return;
        var s = document.createElement("style");
        s.dataset.plugin = "dsh-notify-me";
        s.dataset.pluginCss = tagId;
        s.textContent = UI_CSS;
        (document.head || document.documentElement).appendChild(s);
      } catch (e) {}
    })();

    // Hover hints: a row keeps one line of text; its explanation shows up in a
    // small box beside the pointer after a short delay. One shared node, so
    // nothing has to be cleaned up per row.
    var TIP_ID = "dsh-notify-me-tip";
    var tipEl = null;
    var tipTimer = null;
    var tipShown = false;
    var tipX = 0;
    var tipY = 0;
    function tipNode() {
      try {
        if (tipEl && tipEl.parentNode) return tipEl;
        if (typeof document === "undefined" || !document.body) return null;
        var node = document.createElement("div");
        node.id = TIP_ID;
        node.className = "dnm-tip";
        node.setAttribute("role", "tooltip");
        document.body.appendChild(node);
        tipEl = node;
        return node;
      } catch (e) { return null; }
    }
    function hideTip() {
      if (tipTimer) { clearTimeout(tipTimer); tipTimer = null; }
      if (!tipShown) return;
      tipShown = false;
      if (tipEl) tipEl.className = "dnm-tip";
    }
    // Keep the box on screen: flip left of the pointer near the right edge,
    // flip above it near the bottom.
    function placeTip() {
      var node = tipEl;
      if (!node || !tipShown) return;
      var pad = 12;
      var rect = node.getBoundingClientRect();
      var vw = window.innerWidth || 0;
      var vh = window.innerHeight || 0;
      var x = tipX + 14;
      if (x + rect.width + pad > vw) x = tipX - rect.width - 14;
      if (x < pad) x = pad;
      var y = tipY + 18;
      if (y + rect.height + pad > vh) y = tipY - rect.height - 12;
      if (y < pad) y = pad;
      node.style.left = Math.round(x) + "px";
      node.style.top = Math.round(y) + "px";
    }
    function showTip(text) {
      var node = tipNode();
      if (!node) return;
      node.textContent = text;
      tipShown = true;
      node.className = "dnm-tip on";
      placeTip();
    }
    function tipHandlers(text) {
      return {
        onMouseEnter: function (e) {
          tipX = e.clientX;
          tipY = e.clientY;
          if (tipTimer) clearTimeout(tipTimer);
          tipTimer = setTimeout(function () { tipTimer = null; showTip(text); }, 320);
        },
        onMouseMove: function (e) {
          tipX = e.clientX;
          tipY = e.clientY;
          if (tipShown) placeTip();
        },
        onMouseLeave: hideTip
      };
    }
    // Attach the tooltip to the label text only. Hovering the switch or the
    // slider on the right of a row should not pop an explanation.
    function tipTarget(node, hintText) {
      if (!node || typeof node !== "object") return node;
      var props = node.props || {};
      var className = String(props.className || "");
      // React keeps children in props.children; the smoke harness keeps them on
      // the node itself, so look in both places.
      var kids = props.children;
      if (kids === undefined && node.children) kids = node.children.length === 1 ? node.children[0] : node.children;
      if (className.indexOf("dnm-rowLabel") >= 0) {
        var handlers = tipHandlers(hintText);
        var merged = {};
        for (var k in props) merged[k] = props[k];
        merged.className = className + " dnm-rowTip";
        merged["data-dnm-tip"] = hintText;
        merged.onMouseEnter = handlers.onMouseEnter;
        merged.onMouseMove = handlers.onMouseMove;
        merged.onMouseLeave = handlers.onMouseLeave;
        return h(node.type, merged, kids);
      }
      if (Array.isArray(kids)) {
        var changed = false;
        var next = [];
        for (var i = 0; i < kids.length; i++) {
          var mapped = tipTarget(kids[i], hintText);
          if (mapped !== kids[i]) changed = true;
          next.push(mapped);
        }
        return changed ? h(node.type, props, next) : node;
      }
      var single = tipTarget(kids, hintText);
      return single === kids ? node : h(node.type, props, single);
    }
    // A row that has an explanation: single-line label, text in the tooltip.
    function tipRow(className, hintText, children, key) {
      if (!hintText) return h("div", { className: className }, children);
      var kids = Array.isArray(children)
        ? children.map(function (child) { return tipTarget(child, hintText); })
        : tipTarget(children, hintText);
      return h("div", { className: className, key: key }, kids);
    }
    // Read-screen-only copy of the tooltip text.
    function srOnly(text) {
      return text ? h("span", { className: "dnm-srOnly" }, text) : null;
    }
    (function tipDismissOnScroll() {
      try { window.addEventListener("scroll", hideTip, true); } catch (e) {}
    })();

    // A labelled <select> row, for settings that pick one of three behaviours
    // rather than switching something on.
    function rowSelect(key, labelText, hintText, current, options, onPick) {
      return tipRow("dnm-row", hintText, [
        h("div", { className: "dnm-rowText" }, [
          h("div", { className: "dnm-rowLabel" }, labelText),
          srOnly(hintText)
        ]),
        h("select", {
          className: "dnm-select",
          value: current,
          "aria-label": labelText,
          onChange: function (e) { onPick(e.currentTarget.value); }
        }, options.map(function (o) { return h("option", { value: o.value }, o.label); }))
      ]);
    }
    function rowSwitch(key, labelText, hintText, checked, onChange) {
      return tipRow("dnm-row", hintText, [
        h("div", { className: "dnm-rowText" }, [
          h("div", { className: "dnm-rowLabel" }, labelText),
          srOnly(hintText)
        ]),
        h("button", {
          type: "button",
          role: "switch",
          "aria-checked": checked ? "true" : "false",
          // the knob span carries no text of its own, so the row label has to
          // name the button (and the test presser can find it)
          "aria-label": labelText,
          className: "dnm-switch" + (checked ? " on" : ""),
          onClick: function () { onChange(!checked); }
        }, h("span", { className: "dnm-knob" }))
      ], key);
    }
    function card(children) {
      return h("div", { className: "dnm-card" }, children);
    }

    // ──────────────── per-session mute: sidebar row UI ─────────────────
    // The host ships no "silence this row" API, so the switch rides the row's
    // own action slot (visible on hover) and leaves a mark in its leading slot
    // while the session is muted — the two slots the schedule plugin already
    // injects into, i.e. the cheapest stable place to hang this off (issue #23).
    function sessionMuteIcon(kind, size) {
      // 14px matches the built-in row-action glyphs; menu rows use the host's
      // 16px icon box instead (see SessionMuteMenuItem).
      var px = String(size || 14);
      var base = {
        viewBox: "0 0 16 16",
        width: px,
        height: px,
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.4",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        focusable: "false",
        "aria-hidden": "true"
      };
      if (kind === "off") {
        // A bell with a slash: "silenced".
        return h("svg", base, [
          h("path", { d: "M5.9 3.4a4.7 4.7 0 0 1 6.8 4.1v2.2l1.1 1.9H4.6" }),
          h("path", { d: "M6.7 13.3a1.5 1.5 0 0 0 2.6 0" }),
          h("path", { d: "M2.3 2.3l11.4 11.4" })
        ]);
      }
      return h("svg", base, [
        h("path", { d: "M3.3 11.2V6.9a4.7 4.7 0 0 1 9.4 0v4.3l1.1 1.9H2.2l1.1-1.9Z" }),
        h("path", { d: "M6.7 13.3a1.5 1.5 0 0 0 2.6 0" })
      ]);
    }
    // Both slots re-render themselves: the host repaints a row only when its own
    // state moves, so a bell that read the config once at mount would keep
    // showing the old state after the settings page or a sibling row changed it.
    function useSessionMuted(sessionId) {
      var bumpState = React.useState(0);
      var bump = bumpState[1];
      React.useEffect(function () {
        return subscribeMuteChange(function () { bump(function (n) { return n + 1; }); });
      }, []);
      return isSessionMuted(sessionId) || workspaceMutedFor(sessionId);
    }
    function muteRowButtonEnabled() {
      return !config || config.muteRowButton !== false;
    }
    function SessionMuteButton(props) {
      var sid = typeof props.sessionId === "string" ? props.sessionId : "";
      var muted = useSessionMuted(sid);
      // Issue #26: with the hover bell turned off, only a muted row keeps it —
      // there it is the state indicator while the session runs (the leading
      // slot then holds the status dots) and clicking it unmutes.
      if (!muted && !muteRowButtonEnabled()) return null;
      var inherited = workspaceMutedFor(sid);
      var labelText = inherited ? props.t("workspaceMuted") : muted ? props.t("unmuteSession") : props.t("muteSession");
      return h("button", {
        type: "button",
        className: "dnm-rowIcon" + (muted ? " on" : ""),
        title: labelText,
        "aria-label": labelText,
        "aria-pressed": muted ? "true" : "false",
        disabled: inherited,
        "data-dnm-mute": sid,
        onClick: function (e) {
          // The row opens the session on click and its action cell stops
          // propagation; stop here too so a host change cannot turn the bell
          // into "open this session".
          e.preventDefault();
          e.stopPropagation();
          if (!sid || workspaceMutedFor(sid)) return;
          setSessionMuted(sid, !isSessionMuted(sid));
        }
      }, sessionMuteIcon(muted ? "off" : "on"));
    }
    function SessionMuteMark(props) {
      var sid = typeof props.sessionId === "string" ? props.sessionId : "";
      var muted = useSessionMuted(sid);
      if (!muted) return null;
      return h("span", {
        className: "dnm-rowMark",
        role: "img",
        title: props.t("muteMark"),
        "aria-label": props.t("muteMark"),
        "data-dnm-mute-mark": sid
      }, sessionMuteIcon("off"));
    }
    // Issue #26: the same switch in the Session context menu, so the hover strip
    // can stay quiet and touch devices — which never show that strip — still get
    // the action. The host exposes this as the legacy React menu-row slot; the
    // shipped MenuItemButton keeps the row looking like its neighbours, and a
    // plain role="menuitem" button stands in when the primitive is unavailable.
    function SessionMuteMenuItem(props) {
      var sid = typeof props.sessionId === "string" ? props.sessionId : "";
      var muted = useSessionMuted(sid);
      // The host hands over the shared menu's [open, setOpen] pair as this hook;
      // closing the menu after acting is what returns focus to the trigger.
      var openState = null;
      try {
        openState = typeof props.useMenuOpenState === "function" ? props.useMenuOpenState() : null;
      } catch (e) { openState = null; }
      if (workspaceMutedFor(sid)) return null;
      function closeMenu() {
        try {
          if (openState && typeof openState[1] === "function") openState[1](false);
        } catch (e2) {}
      }
      function onSelect(e) {
        if (e && typeof e.preventDefault === "function") e.preventDefault();
        if (sid) setSessionMuted(sid, !isSessionMuted(sid));
        closeMenu();
      }
      var labelText = muted ? props.t("unmuteSession") : props.t("muteSession");
      var iconEl = sessionMuteIcon(muted ? "off" : "on", 16);
      var MenuItemButton = UI_PRIMITIVES && typeof UI_PRIMITIVES.MenuItemButton === "function"
        ? UI_PRIMITIVES.MenuItemButton
        : null;
      if (MenuItemButton) {
        return h(MenuItemButton, { separatorBefore: true, icon: iconEl, onSelect: onSelect }, labelText);
      }
      return h("button", {
        type: "button",
        role: "menuitem",
        className: "dnm-menuItem",
        "data-dnm-mute-menu": sid,
        onClick: onSelect
      }, h("span", { className: "dnm-menuIcon" }, iconEl), h("span", null, labelText));
    }

    function pendingKindLabel(kind, t) {
      if (kind === "approval") return t("pendingApproval");
      if (kind === "plan-review") return t("pendingPlan");
      if (kind === "question") return t("pendingQuestion");
      return t("pendingDefault");
    }
    function PendingPanelIcon(props) {
      var size = props && typeof props.size === "number" ? props.size : 16;
      return h("svg", {
        width: size,
        height: size,
        viewBox: "0 0 16 16",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.4",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true"
      }, [
        h("path", { d: "M2.5 8.5 4.4 3.2h7.2l1.9 5.3V12a1.3 1.3 0 0 1-1.3 1.3H3.8A1.3 1.3 0 0 1 2.5 12V8.5Z" }),
        h("path", { d: "M2.5 8.5h3.1l.7 1.6h3.4l.7-1.6h3.1" })
      ]);
    }
    // Issue #93: one page listing every conversation the alert rules consider
    // waiting (a pending interaction or a finished, unread reply). The list is
    // the same snapshot that feeds the taskbar badge and the alerts, filtered
    // the same way (muted sessions and background subagents stay out), so the
    // page, the badge and the toasts cannot disagree about who is waiting.
    function NotifyPendingPanel(props) {
      var ctx = props.ctx;
      var t = props.t;
      React.useSyncExternalStore(
        function (cb) { return ctx.locale.subscribe(cb); },
        function () { return ctx.locale.getSnapshot(); }
      );
      var bumpState = React.useState(0);
      var bump = bumpState[1];
      React.useEffect(function () {
        var unsubs = [];
        function repaint() {
          try { bump(function (n) { return n + 1; }); } catch (e) {}
        }
        try {
          var found = interactionStore(lookupService("uiSession"));
          if (found && found.store && typeof found.store.subscribe === "function") unsubs.push(found.store.subscribe(repaint));
        } catch (e) {}
        try {
          var sessions = listStore || lookupService("sessions") && lookupService("sessions").list;
          if (sessions && typeof sessions.subscribe === "function") unsubs.push(sessions.subscribe(repaint));
        } catch (e) {}
        try { unsubs.push(subscribeMuteChange(repaint)); } catch (e) {}
        return function () {
          for (var i = 0; i < unsubs.length; i++) {
            try { unsubs[i](); } catch (e) {}
          }
        };
      }, []);
      var curId = currentSessionId();
      var found = null;
      try { found = interactionStore(lookupService("uiSession")); } catch (e) { found = null; }
      var snap = found && found.store && typeof found.store.getSnapshot === "function" ? found.store.getSnapshot() : null;
      var rows = [];
      if (snap && typeof snap.forEach === "function") {
        var order = 0;
        snap.forEach(function (value, sid) {
          if (!value || typeof sid !== "string" || !sid) return;
          if (alertMutedFor(sid, curId)) return;
          var pending = pendingOf(value, found.source);
          var unread = found.source === "sessionStatus" && hasUnreadCompletion(sid, value);
          if (!pending && !unread) return;
          rows.push({ sid: sid, pending: pending || null, unread: unread, order: order++ });
        });
      }
      // A conversation that needs input comes before one whose reply simply
      // finished; within a kind, keep the host snapshot's own order.
      rows.sort(function (a, b) {
        var wa = a.pending ? 2 : 1;
        var wb = b.pending ? 2 : 1;
        return wa !== wb ? wb - wa : a.order - b.order;
      });
      var titles = workspaceIndex().titles;
      function openRow(sid) {
        if (!sid) return;
        try { focusSession(sid); } catch (e) {}
      }
      var rowEls = rows.map(function (row) {
        var title = labelForSessionId(row.sid);
        var reason = row.pending ? pendingKindLabel(row.pending.kind, t) : t("pendingDone");
        var wsTitle = titles[row.sid] || "";
        return h("button", {
          key: row.sid,
          type: "button",
          className: "dnm-pendingItem",
          "data-dnm-pending-session": row.sid,
          onClick: function (e) {
            if (e && typeof e.preventDefault === "function") e.preventDefault();
            openRow(row.sid);
          }
        }, [
          h("span", { className: "dnm-pendingMain" }, [
            h("span", { className: "dnm-pendingName" }, title),
            h("span", { className: "dnm-pendingMeta" }, [
              h("span", { className: "dnm-pendingReason" }, reason),
              wsTitle ? h("span", { className: "dnm-pendingWs" }, wsTitle) : null
            ])
          ]),
          h("span", { className: "dnm-pendingArrow", "aria-hidden": "true" }, "→")
        ]);
      });
      var nextSid = rows.length ? rows[0].sid : "";
      return h("section", {
        className: "dnm-pending",
        role: "region",
        "aria-label": t("pendingPanel"),
        "data-dnm-pending": "page"
      }, h("div", { className: "dnm-pendingInner" }, [
        h("div", { className: "dnm-pendingHead" }, [
          h("div", { className: "dnm-pendingHeadText" }, [
            h("h1", { className: "dnm-pendingTitle" }, t("pendingPanel")),
            h("p", { className: "dnm-pendingHint" }, t("pendingHint"))
          ]),
          nextSid ? h("button", {
            type: "button",
            className: "dnm-pendingNext",
            "data-dnm-pending-next": nextSid,
            onClick: function (e) {
              if (e && typeof e.preventDefault === "function") e.preventDefault();
              openRow(nextSid);
            }
          }, t("pendingNext")) : null
        ]),
        rows.length ? h("div", { className: "dnm-pendingList" }, rowEls) : h("p", { className: "dnm-pendingEmpty" }, t("pendingEmpty"))
      ]));
    }

    function workspaceMuteSettings(cfg, patch, t) {
      var items = workspaceIndex().items;
      var names = Object.create(null);
      var ids = cfg.mutedWorkspaces;
      var counts = Object.create(null);
      var rows = [];
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var id = item && item.workspaceId;
        if (typeof id !== "string" || !id || names[id]) continue;
        var title = item.title || item.name || id;
        names[id] = title;
        counts[title] = (counts[title] || 0) + 1;
        rows.push(id);
      }
      // Keep unavailable/deleted workspaces removable by their stored ID.
      ids.forEach(function (id) { if (!names[id]) rows.push(id); });
      if (!rows.length) return null;
      return h("details", { className: "dnm-card dnm-workspaces" }, [
        h("summary", { className: "dnm-rowLabel" }, t("workspaceMute") + " (" + ids.length + ")"),
        h("div", { className: "dnm-row dnm-hint" }, t("workspaceMuteHint")),
        rows.map(function (id) {
          var label = names[id] || id;
          if (counts[label] > 1) label += " · " + id;
          return rowSwitch(id, label, t("workspaceMuteHint"), ids.indexOf(id) !== -1, function (checked) {
            var next = config.mutedWorkspaces.filter(function (v) { return v !== id; });
            if (checked) next.push(id);
            patch({ mutedWorkspaces: next });
          });
        })
      ]);
    }
    function NotifySettingsView(props) {
      var ctx = props.ctx;
      var t = props.t;
      // Keep the page copy in sync with the active DSH UI language.
      React.useSyncExternalStore(function (cb) { return ctx.locale.subscribe(cb); }, function () { return ctx.locale.getSnapshot(); });
      var cfgState = React.useState(function () { return readConfig(); });
      var cfg = cfgState[0];
      var setCfg = cfgState[1];
      var feedbackState = React.useState("");
      var feedback = feedbackState[0];
      var setFeedback = feedbackState[1];
      // Picked cue files bypass the config object (own localStorage keys), so
      // the page needs its own nudge to re-read them after a change.
      var soundBumpState = React.useState(0);
      var soundBump = soundBumpState[0];
      var setSoundBump = soundBumpState[1];
      // The macOS helper can be built while DSH runs. On Windows, reuse the
      // startup probe so opening Settings never drains toast actions.
      function settingsNativeProbe() {
        if (isMacPage() && isDesktopShell()) return probeMacNative();
        return winProbeSettled ? null : winBootProbe;
      }
      var setNativeBump = React.useState(0)[1];
      React.useEffect(function () {
        var alive = true;
        var p = settingsNativeProbe();
        if (p && typeof p.then === "function") {
          p.then(function () { if (alive) setNativeBump(function (n) { return n + 1; }); }, function () {});
        }
        return function () { alive = false; };
      }, []);
      function patch(p) {
        setCfg(setConfigLocal(p));
      }
      function previewSound(kind) {
        // The master switch is authoritative here too, so a preview with sound
        // off has to say why it stayed quiet instead of looking broken.
        if (!config.sound) { setFeedback(t("soundOffHint")); return; }
        // 'system' has no cue to play from here: the sound only exists as part
        // of a toast, which the OS then chimes for. The honest preview is
        // therefore a real test alert — otherwise the button is silent and
        // reads as broken.
        if (soundMode(kind) === "system") {
          unlockOnce();
          testAlert(kind);
          setFeedback(t("soundPreviewSystem"));
          return;
        }
        // Otherwise: the same cue the alert itself will play, volume included.
        unlockOnce();
        if (kind === "attention") playAttentionSound();
        else playDoneSound();
      }
      // One row per alert kind. The source select is always there; the file
      // picker only appears for 'custom', so the page stays short for anyone
      // who never touches it.
      function soundRows(kind, labelText) {
        var modeKey = kind === "attention" ? "soundAttention" : "soundDone";
        var previewLabel = t(kind === "attention" ? "soundPreviewAttention" : "soundPreviewDone");
        var mode = soundMode(kind);
        var rec = readSound(kind);
        // The hint states what will actually be heard, so a stored file is
        // named right where the choice is made.
        var note = mode === "system" ? t("soundSystemNote")
          : mode === "custom" ? (rec ? rec.name : t("soundNone"))
            : t("soundSynthNote");
        var rows = [
          h("div", { className: "dnm-row" }, [
            h("div", { className: "dnm-rowText" }, [
              h("div", { className: "dnm-rowLabel" }, labelText),
              h("div", { className: "dnm-rowValue" }, note)
            ]),
            h("div", { className: "dnm-btnRow" }, [
              h("select", {
                className: "dnm-select",
                value: mode,
                "aria-label": labelText,
                onChange: function (e) {
                  var p = {};
                  p[modeKey] = e.currentTarget.value;
                  patch(p);
                }
              }, [
                h("option", { value: "synth" }, t("soundSynth")),
                h("option", { value: "custom" }, t("soundCustom")),
                h("option", { value: "system" }, t("soundSystem"))
              ]),
              h("button", {
                type: "button",
                className: "dnm-btn",
                disabled: !cfg.enabled,
                "aria-label": previewLabel,
                onClick: function () { previewSound(kind); }
              }, t("soundPreview"))
            ])
          ])
        ];
        if (mode !== "custom") return rows;
        var pickNote = (rec ? Math.round((rec.size || 0) / 1024) + " KB · " : t("soundNone") + " · ")
          + "≤" + Math.round(SOUND_MAX_BYTES / 1024) + " KB";
        rows.push(tipRow("dnm-row", pickNote, [
          h("div", { className: "dnm-rowText" }, [
            h("div", { className: "dnm-rowLabel" }, t("soundPick")),
            srOnly(pickNote)
          ]),
          h("div", { className: "dnm-btnRow" }, [
            h("input", {
              type: "file",
              accept: "audio/*",
              className: "dnm-file",
              "aria-label": t("soundPick"),
              onChange: function (e) {
                var input = e.currentTarget;
                var f = input.files && input.files[0];
                if (!f) return;
                if (f.size > SOUND_MAX_BYTES) {
                  // Clear on every exit so re-picking the same file still fires.
                  input.value = "";
                  setFeedback(t("soundTooBig") + Math.round(SOUND_MAX_BYTES / 1024) + " KB");
                  return;
                }
                var fr = new FileReader();
                fr.onload = function () {
                  input.value = "";
                  var data = String(fr.result || "");
                  if (data.indexOf("data:audio/") !== 0) { setFeedback(t("soundNotAudio")); return; }
                  if (!writeSound(kind, { name: f.name, size: f.size, data: data })) {
                    setFeedback(t("soundQuota"));
                    return;
                  }
                  setSoundBump(soundBump + 1);
                  setFeedback(t("soundSaved") + f.name);
                };
                fr.onerror = function () { input.value = ""; setFeedback(t("soundReadFail")); };
                fr.readAsDataURL(f);
              }
            }),
            h("button", {
              type: "button",
              className: "dnm-btn",
              disabled: !rec,
              "aria-label": previewLabel,
              onClick: function () { previewSound(kind); }
            }, t("soundPreview")),
            h("button", {
              type: "button",
              className: "dnm-btn",
              disabled: !rec,
              onClick: function () {
                writeSound(kind, null);
                setSoundBump(soundBump + 1);
                setFeedback(t("soundCleared"));
              }
            }, t("soundClear"))
          ])
        ]));
        return rows;
      }
      function runTest(kind) {
        // The badge is not a toast: it has no refusal to wait for, and it
        // should be testable while the master switch is off (that is how a user
        // finds out the platform supports it at all).
        if (kind === "badge") {
          setFeedback(badgeSupported() ? t("dockBadgeTested") : t("dockBadgeUnsupported"));
          api.testBadge(3);
          return;
        }
        if (!config.enabled) { setFeedback(t("offHint")); return; }
        var run = function () {
          // A denied permission means showToast() returns before it tries
          // anything and records no refusal; saying "sent" there would be the
          // same lie issue #18 was about, one layer earlier.
          if (!canToast()) {
            requestPermission(true);
            setFeedback(t("testNoPermission"));
            return;
          }
          // On the macOS desktop the page channel cannot post anything: the
          // helper is the notification. Without it the toast falls back to
          // `new Notification()`, which this shell drops on the floor, so
          // "sent" would be the same lie one layer further out (issue #75).
          if (isMacPage() && isDesktopShell() && macNative.reason === "helper-missing") {
            setFeedback(t("testMacNoHelper"));
            return;
          }
          unlockOnce();
          // Bypasses the visibility rules on purpose: a test must fire while the
          // page is open, otherwise the button proves nothing.
          var before = lastToastReject;
          var report = function () {
            // "sent" would be a lie when the platform refused the toast: the
            // constructor throws synchronously, and the worker's
            // showNotification() rejects a tick later, so the worker path waits
            // for that promise before it reports (issue #18).
            var refused = lastToastReject && lastToastReject !== before ? lastToastReject : null;
            if (refused) {
              var refusedMsg = t("testRefused") + refused.message;
              if (String(refused.message || "").indexOf("not-authorized") !== -1) refusedMsg += " · " + t("macHelperNotAuthorized");
              setFeedback(refusedMsg);
              return;
            }
            var langName = langLabel(t, effectiveLang());
            var msg = t("sent") + langName;
            if (kind === "approval" && channel !== "win-native" && channel !== "sw-actions") {
              msg += " · " + (isDesktopShell() ? t("testApprovalNoBridge") : t("bridgeOff") + swState + t("bridgeOffTail"));
            }
            setFeedback(msg);
          };
          lastToastPending = null;
          testAlert(kind);
          // Capture this test's channel before another alert can replace it.
          var channel = lastToastChannel && lastToastChannel.channel;
          var pending = lastToastPending;
          if (pending && typeof pending.then === "function") pending.then(report, report);
          else report();
        };
        // A test queued behind the Windows startup probe has no channel yet.
        var refresh = settingsNativeProbe();
        if (refresh && typeof refresh.then === "function") refresh.then(run, run);
        else run();
      }
      // External forwarding rows. Target edits always patch with a fresh array
      // (readConfig may hand out the DEFAULTS entry itself; in-place mutation
      // would silently corrupt the defaults for the next reset).
      var EXTERNAL_TYPE_OPTIONS = [
        ["discord", "externalTypeDiscord"],
        ["bark", "externalTypeBark"],
        ["gotify", "externalTypeGotify"],
        ["feishu", "externalTypeFeishu"],
        ["serverchan", "externalTypeServerchan"],
        ["wxpusher", "externalTypeWxpusher"],
        ["telegram", "externalTypeTelegram"],
        ["custom", "externalTypeCustom"]
      ];
      // Last verdict for one target, as plain words. The record is written by
      // the delivery engine on every send and survives a reload, so a target
      // that has been silently failing says so where it is configured.
      function externalStatusText(target) {
        var rec = target && target.id ? externalHealth[target.id] : null;
        if (!rec || !rec.at) return t("externalStatusNever");
        var label = rec.status === "sent" ? t("externalStatusSent")
          : rec.status === "unverified" ? t("externalStatusUnverified")
            : t("externalStatusFailed");
        var when = "";
        try { when = new Date(rec.at).toLocaleTimeString(); } catch (e) { when = ""; }
        // An unverified verdict shows why as well. It used to show a bare
        // "sent-unconfirmed", and the state the user was left in — an alert the
        // page said went out and a phone that stayed silent — is exactly what
        // that missing reason hid.
        var why = rec.status === "sent" ? "" : (rec.reason ? " · " + externalReasonText(rec.reason) : "");
        return label + why + (when ? " · " + when : "");
      }
      // The engine's reason codes, in the user's language. An unknown code (a
      // record written by a future version, or a raw HTTP status) is shown as
      // it is rather than dropped: a diagnostic the page refuses to render is
      // the same as no diagnostic at all.
      function externalReasonText(reason) {
        var r = String(reason || "");
        if (r === "opaque") return t("externalReasonOpaque");
        if (r === "via-relay") return t("externalReasonViaRelay");
        return r;
      }
      function targetField(field, i, value, placeholder, label, inputType) {
        var multiline = field === "template";
        return h(multiline ? "textarea" : "input", {
          className: multiline ? "dnm-input dnm-template" : "dnm-input",
          type: multiline ? undefined : inputType,
          rows: multiline ? 3 : undefined,
          value: value || "",
          placeholder: placeholder,
          "aria-label": label,
          onChange: function (e) {
            var fields = {};
            fields[field] = e.currentTarget.value;
            updateTarget(i, fields);
          }
        });
      }
      function externalRows() {
        var rows = [];
        var targets = Array.isArray(cfg.externalTargets) ? cfg.externalTargets : [];
        for (var i = 0; i < targets.length; i++) {
          (function (i) {
            var target = targets[i] || {};
            var type = externalType(target.type);
            var enabled = target.enabled !== false;
            // The row's main field is whatever identifies the endpoint: a URL
            // for the services that take one, the app token for WxPusher (its
            // URL is fixed), the bot token for Telegram (the token *is* the URL).
            var mainField;
            if (type === "wxpusher") {
              mainField = targetField("token", i, target.token, t("externalTokenPlaceholder"), t("externalTokenField"));
            } else if (type === "telegram") {
              mainField = targetField("botToken", i, target.botToken, t("externalTelegramTokenPlaceholder"), t("externalTelegramTokenField"), "password");
            } else {
              mainField = targetField("url", i, target.url, t("externalUrlPlaceholder"), t("externalUrlField"));
            }
            rows.push(h("div", { className: "dnm-targetRow" }, [
              h("select", {
                className: "dnm-select",
                value: type,
                "aria-label": t("externalTypeField"),
                onChange: function (e) { updateTarget(i, { type: e.currentTarget.value }); }
              }, EXTERNAL_TYPE_OPTIONS.map(function (o) {
                return h("option", { value: o[0] }, t(o[1]));
              })),
              mainField,
              h("span", { className: "dnm-targetStatus" + (enabled ? "" : " off") }, externalStatusText(target)),
              h("button", {
                type: "button",
                role: "switch",
                "aria-checked": enabled ? "true" : "false",
                className: "dnm-switch" + (enabled ? " on" : ""),
                "aria-label": t("externalTargetToggle"),
                onClick: function () { updateTarget(i, { enabled: !enabled }); }
              }, h("span", { className: "dnm-knob" })),
              h("button", {
                type: "button",
                className: "dnm-btn",
                "aria-label": t("externalRemove"),
                onClick: function () { removeTarget(i); }
              }, t("externalRemove"))
            ]));
            // Fields that only some target types have. They live on their own
            // line so the type select and the URL stay readable.
            var sub = [];
            if (type === "wxpusher") {
              sub.push(targetField("uid", i, target.uid, t("externalUidPlaceholder"), t("externalUidField")));
            }
            if (type === "telegram") {
              sub.push(targetField("chatId", i, target.chatId, t("externalTelegramChatIdPlaceholder"), t("externalTelegramChatIdField")));
            }
            if (type === "feishu" || type === "custom") {
              var secretHint = type === "feishu" ? t("externalSecretPlaceholderFeishu")
                : t("externalSecretPlaceholderCustom");
              sub.push(targetField("secret", i, target.secret, secretHint, t("externalSecretField")));
            }
            if (sub.length) rows.push(h("div", { className: "dnm-targetRow dnm-targetRowSub" }, sub));
            // The multiline message template needs the full row width, unlike
            // short receiver and secret fields that can share a row.
            if (type !== "discord" && type !== "bark" && type !== "gotify") {
              rows.push(h("div", { className: "dnm-targetRow dnm-targetRowSub" }, [
                targetField("template", i, target.template, t("externalTemplatePlaceholder"), t("externalTemplateField"))
              ]));
            }
            // A target naming the relay's own upstream gateway is delivered
            // through the relay, never straight at it. Saying so next to the
            // address is the only way the user learns why that address works
            // even though a browser can never post to it.
            if (relayFoldPath(target)) {
              rows.push(h("div", { className: "dnm-targetRow dnm-targetRowSub" }, [
                h("div", { className: "dnm-hint" }, t("externalRelayFoldNote"))
              ]));
            }
          })(i);
        }
        return rows;
      }
      // The persisted "these never made it" log: the alert was already shown
      // locally, so this list is the only place a lost external delivery
      // surfaces. Only a title/body snippet is kept, never the endpoint.
      function deadLetterRow() {
        var dead = readExternalDead();
        var last = dead[0];
        var text = dead.length
          ? t("externalDeadHint") + dead.length + t("externalDeadUnit") + (last && last.at ? " · " + t("externalDeadLast") + (last.host ? last.host + " · " : "") + last.at : "")
          : t("externalDeadNone");
        return h("div", { className: "dnm-row" }, [
          h("div", { className: "dnm-rowText" }, [
            h("div", { className: "dnm-rowLabel" }, t("externalDeadLabel")),
            h("div", { className: "dnm-hint" }, text)
          ]),
          dead.length ? h("div", { className: "dnm-btnRow" }, [
            h("button", {
              type: "button",
              className: "dnm-btn",
              "aria-label": t("externalDeadClear"),
              onClick: function () { clearExternalDead(); setFeedback(t("externalDeadCleared")); patch({}); }
            }, t("externalDeadClear"))
          ]) : null
        ]);
      }
      function updateTarget(i, patchFields) {
        var list = (Array.isArray(cfg.externalTargets) ? cfg.externalTargets : []).slice();
        var cur = list[i] || {};
        var next = {};
        for (var k in cur) if (Object.prototype.hasOwnProperty.call(cur, k)) next[k] = cur[k];
        for (var p in patchFields) if (Object.prototype.hasOwnProperty.call(patchFields, p)) next[p] = patchFields[p];
        list[i] = next;
        patch({ externalTargets: list });
      }
      function removeTarget(i) {
        var list = (Array.isArray(cfg.externalTargets) ? cfg.externalTargets : []).slice();
        list.splice(i, 1);
        patch({ externalTargets: list });
      }
      function addTarget() {
        var list = (Array.isArray(cfg.externalTargets) ? cfg.externalTargets : []).slice();
        list.push({
          id: "ext" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          type: "discord",
          url: ""
        });
        patch({ externalTargets: list });
      }
      // Explicit channel test: posts a synthetic event to every target even
      // when the per-kind forward toggles are off (they gate real alerts, not
      // this button). The button stays pressable whenever the plugin is on, so
      // the "why did nothing arrive" cases get a hint instead of a dead control.
      function runExternalTest() {
        if (!cfg.enabled) { setFeedback(t("offHint")); return; }
        if (!cfg.externalEnabled) { setFeedback(t("externalOffHint")); return; }
        if (!externalTargets().length) { setFeedback(t("externalNoTargets")); return; }
        setFeedback(t("externalSending"));
        var d = texts();
        sendExternalToAll("attention", d.testExternalTitle, d.testExternalBody, currentSessionId(), true, function (statuses) {
          var s = 0, u = 0, f = 0;
          for (var i = 0; i < statuses.length; i++) {
            if (statuses[i] === "sent") s++;
            else if (statuses[i] === "unverified") u++;
            else f++;
          }
          setFeedback(t("externalTestDone") + t("externalCountSent") + s + " · " + t("externalCountUnverified") + u + " · " + t("externalCountFailed") + f);
        });
      }
      // Read-only host coordination status: whether the host has a fallback
      // (the probe decides this, not the user — there is nothing to configure
      // here, only to report), and the relay address to paste into a webhook
      // once the host offers one. The probe runs in the background, so a page
      // opened before the host answered may still read its first state.
      function hostBridgeRows() {
        var hb = hostBridgeState;
        var hostText = hb.state === "active" ? t("externalHostFallbackOn")
          : hb.state === "error" ? t("externalHostFallbackError")
            : t("externalHostFallbackOff");
        var relayText = t("externalRelayOff");
        if (hb.relayEnabled && hb.relayPath) {
          // The address is this page's own origin plus the route the host
          // published: exactly the string a custom webhook needs.
          var origin = "";
          try { origin = String(location.origin || ""); } catch (e) { origin = ""; }
          relayText = t("externalRelayOn") + " · " + t("externalRelayAddress") + origin + hb.relayPath;
        }
        return [
          tipRow("dnm-row dnm-rowSub", t("externalHostBridgeHint"), [
            h("div", { className: "dnm-rowText" }, [
              h("div", { className: "dnm-rowLabel" }, t("externalHostBridgeLabel")),
              h("div", { className: "dnm-rowValue" }, hostText),
              srOnly(t("externalHostBridgeHint"))
            ])
          ]),
          tipRow("dnm-row dnm-rowSub", t("externalRelayHint"), [
            h("div", { className: "dnm-rowText" }, [
              h("div", { className: "dnm-rowLabel" }, t("externalRelayLabel")),
              h("div", { className: "dnm-rowValue" }, relayText),
              srOnly(t("externalRelayHint"))
            ])
          ]),
          hb.state === "error" ? h("div", { className: "dnm-row" }, [
            h("div", { className: "dnm-rowText" }, [
              h("div", { className: "dnm-hint" }, hostBridgeErrorNoteText(hb.lastReason))
            ])
          ]) : null
        ];
      }
      // Two very different "the host said no" stories, and the difference is
      // what the user has to do about it: a gate refusal is a configuration key
      // they can fix (the allowlist), anything else is a build or deployment
      // problem. `bad-host` / `cross-origin` come straight from the host's own
      // gate, so they name the one thing worth naming.
      function hostBridgeErrorNoteText(reason) {
        if (reason === "bad-host" || reason === "cross-origin") return t("externalHostBridgeDeniedNote");
        return t("externalHostBridgeErrorNote");
      }
      // macOS desktop only: the native route's own verdict, read-only. The
      // helper is built by hand, and a missing one used to look exactly like a
      // broken plugin — the test button said "sent" while the fallback toast is
      // the one this shell drops, so nothing appeared and nothing explained it
      // (issue #75). The last line the helper printed is the other half: a
      // refusal there (`ERROR=not-authorized …`) says why the system stayed
      // silent.
      function macHelperText() {
        if (macNative.enabled) {
          var text = t("macHelperReady") + (macNative.last ? " · " + t("macHelperLast") + macNative.last : "");
          if (macNative.last && String(macNative.last).indexOf("not-authorized") !== -1) text += " · " + t("macHelperNotAuthorized");
          return text;
        }
        if (!macNative.probed) return t("macHelperUnknown");
        if (macNative.reason === "disabled") return t("macHelperDisabled");
        if (macNative.reason === "probe-failed") return t("macHelperProbeFailed");
        if (macNative.reason === "helper-missing") return t("macHelperMissing");
        return t("macHelperUnknown");
      }
      function macHelperRow() {
        return tipRow("dnm-row dnm-rowSub", t("macHelperHint"), [
          h("div", { className: "dnm-rowText" }, [
            h("div", { className: "dnm-rowLabel" }, t("macHelper")),
            h("div", { className: "dnm-rowValue" }, macHelperText()),
            srOnly(t("macHelperHint"))
          ])
        ]);
      }
      var permOK = ("Notification" in window) ? Notification.permission === "granted" : false;
      var resolvedLang = effectiveLang();
      var resolvedLangName = langLabel(t, resolvedLang);
      var langNote = resolvedLangName + (cfg.language === "auto" ? t("langAutoNote") : "");
      // The environment row states what detection saw whenever the manual
      // choice disagrees with it — the override exists for hosts where the
      // protocol read comes out wrong, so the divergence must be visible.
      var envHint = t("hostEnvHint");
      if (cfg.hostEnv === "desktop" && !detectedDesktop()) envHint += t("hostEnvDesktopForcedNote");
      else if (cfg.hostEnv !== "auto" && isDesktopShell() !== detectedDesktop()) {
        envHint += t("hostEnvMismatch") + (detectedDesktop() ? t("hostEnvDesktop") : t("hostEnvWeb")) + t("hostEnvMismatchTail");
      }
      // Page header: the plugin's own mark instead of the host's generic
      // settings gear, so the page is recognisable at a glance while the
      // Settings nav row itself stays host-controlled.
      function headIcon() {
        return h("svg", { viewBox: "0 0 24 24", width: 22, height: 22, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, [
          h("path", { d: "M12 3.4a5.1 5.1 0 0 0-5.1 5.1v3.1c0 .9-.3 1.7-.9 2.4l-1.1 1.3c-.5.6-.1 1.5.7 1.5h12.8c.8 0 1.2-.9.7-1.5l-1.1-1.3a3.8 3.8 0 0 1-.9-2.4V8.5A5.1 5.1 0 0 0 12 3.4Z" }),
          h("path", { d: "M9.8 19.2a2.4 2.4 0 0 0 4.4 0" }),
          h("circle", { cx: 18.3, cy: 5.3, r: 2.35, fill: "currentColor", stroke: "none" })
        ]);
      }
      function secTitle(labelText) {
        return h("div", { className: "dnm-secTitle" }, labelText);
      }
      // The permission state belongs on the System-notifications row it affects
      // rather than in a footer note the user has to connect to it.
      function toastHintText() {
        return t("toastHint") + (permOK ? "" : " " + t("permHintInline"));
      }
      var advState = React.useState(false);
      var advancedOpen = advState[0];
      var setAdvancedOpen = advState[1];
      // Rows mute sessions from the sidebar while this page is open; subscribe so
      // the muted-sessions card stays truthful without closing Settings.
      React.useEffect(function () {
        return subscribeMuteChange(function () { setCfg(Object.assign({}, config)); });
      }, []);
      // Dependent controls (volume) stay folded away until the row they belong
      // to is clicked open.
      var subStateHook = React.useState({});
      var subState = subStateHook[0];
      var setSubState = subStateHook[1];
      function discloseRow(opts) {
        var open = !!(subState && subState[opts.key]);
        var toggle = function () {
          setSubState(function (prev) {
            var next = {};
            for (var k in prev) next[k] = prev[k];
            next[opts.key] = !prev[opts.key];
            return next;
          });
        };
        var label = h("div", {
          className: "dnm-rowLabel dnm-rowLabelBtn",
          role: "button",
          tabIndex: 0,
          "aria-expanded": open ? "true" : "false",
          "data-dnm-expand": opts.key,
          onClick: toggle,
          onKeyDown: function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
          }
        }, [
          opts.labelText,
          opts.valueText ? h("span", { className: "dnm-rowValue" }, opts.valueText) : null,
          h("span", { className: "dnm-chev" }, open ? "▾" : "▸")
        ]);
        var kids = [h("div", { className: "dnm-rowText" }, [label, srOnly(opts.hintText)])];
        if (opts.control) kids.push(opts.control);
        var row = tipRow(opts.rowClass || "dnm-row", opts.hintText, kids);
        return open ? [row, opts.sub] : [row];
      }
      function approvalTestHint() {
        if (!cfg.quickActions) return t("testNeedsQuick");
        if (isWindowsDesktopPage() && !winProbeSettled) return "";
        if (winNative.enabled || bridgeActive()) return t("quickApprovalNote");
        if (isDesktopShell()) return t("bridgeOffDesktop");
        return t("bridgeOff") + swState + t("bridgeOffTail");
      }
      var approvalHint = approvalTestHint();
      var testRow = tipRow("dnm-row dnm-rowStack", t("testHint"), [
        h("div", { className: "dnm-rowText" }, [
          h("div", { className: "dnm-rowLabel" }, t("testTitle")),
          srOnly(t("testHint"))
        ]),
        h("div", { className: "dnm-btnRow" }, [
          h("button", { type: "button", className: "dnm-btn", disabled: !cfg.enabled, onClick: function () { runTest("attention"); } }, t("testAttention")),
          h("button", { type: "button", className: "dnm-btn", disabled: !cfg.enabled, onClick: function () { runTest("done"); } }, t("testDone")),
          h("button", { type: "button", className: "dnm-btn", disabled: !cfg.enabled || !cfg.quickActions, onClick: function () { runTest("approval"); } }, t("testApprovalBtn")),
          h("button", { type: "button", className: "dnm-btn", disabled: !badgeSupported(), onClick: function () { runTest("badge"); } }, t("dockBadgeTest"))
        ])
      ]);
      return h("div", { className: "dnm-wrap" }, [
        h("div", { className: "dnm-head" }, [
          h("span", { className: "dnm-headIcon" }, headIcon()),
          h("div", { className: "dnm-headText" }, [
            h("div", { className: "dnm-headTitle" }, t("nav")),
            h("p", { className: "dnm-headSub" }, t("blurb"))
          ])
        ]),
        // 1) How the alert reaches you. System notifications only — no channel
        // choice since 1.11.0 — with the volume slider hanging beneath the
        // sound switch.
        secTitle(t("secWays")),
        card([
          rowSwitch("enabled", t("enable"), t("enableHint"), cfg.enabled, function (v) {
            patch({ enabled: v });
            if (!v && attentionActive > 0) { attentionActive = 0; applyTitle(); }
          }),
          cfg.sound ? discloseRow({
            key: "volume",
            labelText: t("sound"),
            hintText: t("soundHint"),
            valueText: String(Math.round(cfg.volume * 100)) + "%",
            control: h("button", {
              type: "button",
              role: "switch",
              "aria-checked": "true",
              "aria-label": t("sound"),
              className: "dnm-switch on",
              onClick: function () { patch({ sound: false }); }
            }, h("span", { className: "dnm-knob" })),
            sub: h("div", { className: "dnm-row dnm-rowSub" }, [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("volume")),
                h("div", { className: "dnm-rowHint" }, String(Math.round(cfg.volume * 100)) + "%")
              ]),
              h("input", {
                type: "range",
                className: "dnm-range",
                min: 0, max: 100, step: 5,
                value: Math.round(cfg.volume * 100),
                "aria-label": t("volume"),
                onChange: function (e) { patch({ volume: Number(e.currentTarget.value) / 100 }); }
              })
            ])
          }) : rowSwitch("sound", t("sound"), t("soundHint"), false, function (v) { patch({ sound: v }); if (v) unlockAudio(); }),
          rowSwitch("quickActions", t("quickActions"), t("quickActionsHint"), cfg.quickActions, function (v) {
            patch({ quickActions: v });
            if (v) ensureActionBridge();
          })
        ]),
        // 2) Which events are worth interrupting for.
        secTitle(t("secWhen")),
        card([
          rowSwitch("foregroundPreset", t("foregroundPreset"), t("foregroundPresetHint"),
            !cfg.attentionHiddenOnly && !cfg.currentHiddenOnly && cfg.donePolicy === "always",
            function (v) {
              patch(v
                ? { attentionHiddenOnly: false, currentHiddenOnly: false, donePolicy: "always" }
                : { attentionHiddenOnly: false, currentHiddenOnly: true, donePolicy: "background" });
            }),
          rowSwitch("attentionVisible", t("attentionVisible"), t("attentionVisibleHint"), !cfg.attentionHiddenOnly, function (v) { patch({ attentionHiddenOnly: !v }); }),
          rowSwitch("currentQuiet", t("currentQuiet"), t("currentQuietHint"), cfg.currentHiddenOnly, function (v) { patch({ currentHiddenOnly: v }); }),
          rowSelect("donePolicy", t("donePolicy"), t("donePolicyHint"), cfg.donePolicy, [
            { value: "background", label: t("dpBackground") },
            { value: "smart", label: t("dpSmart") },
            { value: "always", label: t("dpAlways") },
            { value: "never", label: t("dpNever") }
          ], function (v) { patch({ donePolicy: v }); }),
          rowSelect("autoDismiss", t("autoDismiss"), t("autoDismissHint"), cfg.autoDismiss, [
            { value: "present", label: t("adPresent") },
            { value: "always", label: t("adAlways") },
            { value: "never", label: t("adNever") }
          ], function (v) { patch({ autoDismiss: v }); }),
          rowSwitch("keepOnReturn", t("keepOnReturn"), t("keepOnReturnHint"), cfg.keepOnReturn, function (v) { patch({ keepOnReturn: v }); }),
          rowSwitch("dockBadge", t("dockBadge"), t("dockBadgeHint"), cfg.dockBadge !== false, function (v) { patch({ dockBadge: v }); }),
          rowSwitch("subagentQuiet", t("subagentQuiet"), t("subagentQuietHint"), cfg.ignoreSubagent, function (v) { patch({ ignoreSubagent: v }); }),
          rowSwitch("autoFocus", t("autoFocus"), t("autoFocusHint"), cfg.autoFocus, function (v) { patch({ autoFocus: v }); })
        ]),
        // 2b) Sessions silenced by hand from the sidebar row. The switch lives on
        // the row itself (hover bell) and as a mark before its title; this card
        // is where the list is visible and can be cleared in one click.
        secTitle(t("secMute")),
        card([
          rowSwitch("muteRowButton", t("muteRow"), t("muteRowHint"), cfg.muteRowButton, function (v) {
            patch({ muteRowButton: v });
          }),
          cfg.mutedSessions.length === 0
            ? h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-hint" }, t("muteNone"))])
            ])
            : h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("muteMuted") + String(cfg.mutedSessions.length))
              ]),
              h("button", {
                type: "button",
                className: "dnm-btn",
                onClick: function () { patch({ mutedSessions: [] }); }
              }, t("muteClear"))
            ]),
          h("div", { className: "dnm-row" }, [
            h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-hint" }, t("muteHint"))])
          ])
        ]),
        workspaceMuteSettings(cfg, patch, t),
        // 3) Prove the setup works without leaving the page.
        secTitle(t("secTest")),
        card([
          testRow,
          approvalHint ? h("div", { className: "dnm-row" }, [
            h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-rowHint" }, approvalHint)])
          ]) : null,
          !badgeSupported() ? h("div", { className: "dnm-row" }, [
            h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-rowHint" }, t("dockBadgeUnsupported"))])
          ]) : null,
          feedback ? h("div", { className: "dnm-row" }, [
            h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-feedback" }, feedback)])
          ]) : null
        ]),
        // 4) Everything most users never touch, collapsed by default. It all
        // stays mounted-on-demand (no hidden DOM work while closed).
        h("button", {
          type: "button",
          className: "dnm-advToggle",
          "aria-expanded": advancedOpen ? "true" : "false",
          "aria-label": t("advanced"),
          onClick: function () { setAdvancedOpen(!advancedOpen); }
        }, [
          h("span", null, t("advanced")),
          h("span", { className: "dnm-advRight" }, [
            h("span", null, advancedOpen ? t("collapse") : t("advancedHint")),
            h("span", { className: "dnm-advChev" + (advancedOpen ? " open" : "") }, "▼")
          ])
        ]),
        advancedOpen ? [
          secTitle(t("soundSource")),
          // Alert sound source: built-in cue, a picked file, or the platform's
          // own sound. Re-read through soundBump because picked files live
          // outside the config object.
          card([].concat(
            [h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-hint" }, t("soundSourceHint"))])
            ])],
            soundRows("done", t("soundDoneLabel")),
            soundRows("attention", t("soundAttentionLabel"))
          )),
          secTitle(t("external")),
          // External forwarding: the same alerts mirrored to the user's own
          // webhook endpoints so "come back" reaches them away from the machine.
          card([].concat(
            [h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-hint" }, t("externalHint"))])
            ])],
            [rowSwitch("externalEnabled", t("externalEnable"), t("externalEnableHint"), cfg.externalEnabled, function (v) { patch({ externalEnabled: v }); })],
            [rowSwitch("externalAttention", t("externalAttentionLabel"), t("externalAttentionHint"), cfg.externalAttention, function (v) { patch({ externalAttention: v }); })],
            [rowSwitch("externalDone", t("externalDoneLabel"), t("externalDoneHint"), cfg.externalDone, function (v) { patch({ externalDone: v }); })],
            [tipRow("dnm-row", t("externalTargetsHint"), [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("externalTargetsLabel")),
                srOnly(t("externalTargetsHint"))
              ])
            ])],
            externalRows(),
            [(Array.isArray(cfg.externalTargets) && cfg.externalTargets.length) ? h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-hint" }, t("externalPrivacy"))])
            ]) : h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-rowText" }, [h("div", { className: "dnm-hint" }, t("externalEmpty"))])
            ])],
            [h("div", { className: "dnm-row" }, [
              h("div", { className: "dnm-btnRow" }, [
                h("button", {
                  type: "button",
                  className: "dnm-btn",
                  "aria-label": t("externalAdd"),
                  onClick: addTarget
                }, t("externalAdd"))
              ])
            ])],
            [deadLetterRow()],
            // Read-only: what the host offered when this page probed it, and the
            // relay address to paste into a webhook. Nothing here is a setting —
            // whether the page heartbeats is the host's answer, not a choice.
            hostBridgeRows(),
            [tipRow("dnm-row", t("externalTestHint"), [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("externalTestLabel")),
                srOnly(t("externalTestHint"))
              ]),
              h("div", { className: "dnm-btnRow" }, [
                h("button", {
                  type: "button",
                  className: "dnm-btn",
                  "aria-label": t("externalTestLabel"),
                  disabled: !cfg.enabled,
                  onClick: runExternalTest
                }, t("externalTestBtn"))
              ])
            ])]
          )),
          secTitle(t("secDiag")),
          card([
            tipRow("dnm-row", envHint, [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("hostEnv")),
                srOnly(envHint)
              ]),
              h("select", {
                className: "dnm-select",
                value: cfg.hostEnv,
                "aria-label": t("hostEnv"),
                onChange: function (e) { patch({ hostEnv: e.currentTarget.value }); }
              }, [
                h("option", { value: "auto" }, t("hostEnvAuto")),
                h("option", { value: "desktop" }, t("hostEnvDesktop")),
                h("option", { value: "web" }, t("hostEnvWeb"))
              ])
            ]),
            tipRow("dnm-row", langNote, [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("language")),
                srOnly(langNote)
              ]),
              h("select", {
                className: "dnm-select",
                value: cfg.language,
                "aria-label": t("language"),
                onChange: function (e) { patch({ language: e.currentTarget.value }); }
              }, [
                h("option", { value: "auto" }, t("langAuto")),
                h("option", { value: "zh" }, t("langZh")),
                h("option", { value: "zh-TW" }, t("langZhTW")),
                h("option", { value: "en" }, t("langEn")),
                h("option", { value: "ru" }, t("langRu"))
              ])
            ]),
            isMacPage() && isDesktopShell() ? macHelperRow() : null,
            tipRow("dnm-row", t("resetHint"), [
              h("div", { className: "dnm-rowText" }, [
                h("div", { className: "dnm-rowLabel" }, t("reset")),
                srOnly(t("resetHint"))
              ]),
              h("button", { type: "button", className: "dnm-btn", onClick: function () {
                // api.resetConfig() also drops the picked cue files, which are
                // stored outside the config.
                setCfg(api.resetConfig());
                applyTitle();
                setSoundBump(soundBump + 1);
                setFeedback(t("resetDone"));
              } }, t("reset"))
            ])
          ])
        ] : null,
        // Always-visible version line at the page foot: bug reports need it,
        // and "which build am I on" should not require the console.
        h("p", { className: "dnm-hint" }, t("versionLine") + api.version),
        configWriteFailed ? h("p", { className: "dnm-warn" }, t("storageFailed")) : null
      ]);
    }

    // ────────────────────────── plugin body ──────────────────────────
    // Hard service requirements only. `uiSession` is deliberately NOT listed:
    // a cordis inject entry is a hard gate (the entry stays pending while the
    // service is missing, and the web boot audit fails on entries that never
    // activate), while hosts older than 0.1.2-alpha.2 have no uiSession at all.
    // It is therefore looked up lazily in bindUiSession() — as are `uiWorkspace`
    // (toast-click navigation on 0.1.6+) and `sessions.open` (its pre-0.1.6
    // predecessor) — with the controller path above as the fallback.
    //
    // package.json's `dsh.client.inject` is EMPTY on purpose (issue #44). That
    // list is not a declaration of what this bundle needs; the loader reads it
    // as "arrive these whole client bundles first", and an entry whose target
    // never arrives simply never runs, with no error the page can report. A
    // host that stops shipping one of the three ui packages therefore turned
    // the plugin into a silent no-op: installed, enabled, host half serving
    // (the route answered 401, not 404), yet `window.__dshNotifyMe` never
    // appeared. Everything this bundle actually needs is `inject` below.
    var inject = ["sessions", "locale", "slots"];

    /**
     * Client plugin body: watch the sessions service and raise desktop
     * notifications + sounds when the agent needs input or a reply finishes;
     * also contributes a Settings page (settings.section slot).
     * @param ctx - client root context.
     */
    function apply(ctx) {
      rootCtx = ctx;
      try {
        if (ctx.locale && typeof ctx.locale.getLocale === "function") localeSvc = ctx.locale;
      } catch (e) {}
      // Settings UI — only when the full web profile (react + slots + locale)
      // is present. The reminder core above never depends on this.
      try {
        if (React && React.createElement && ctx.slots && ctx.locale && typeof ctx.locale.register === "function" && typeof ctx.slots.inject === "function") {
          // The effect returns register()'s own disposer, so a client-plugin
          // reload (HMR) unregisters the dictionaries before re-registering
          // them; locale.register throws when a namespace already has a locale.
          ctx.effect(function () {
            return ctx.locale.register(NS, { zh: UI_zh, "zh-TW": UI_zhTW, en: UI_en, ru: UI_ru });
          }, "dsh-notify-me: settings dictionaries");
          // The settings copy follows the same language id as the
          // notifications ("auto" resolves through currentUILang()), so
          // zh-TW reads from UI_DICTS rather than the host catalog.
          var tBase = ctx.locale.bind(NS);
          var t = function (key) { return pageText(tBase, key); };
          ctx.slots.inject("settings.section", function () {
            return ctx.slots.register({
              name: "settings.section",
              id: "dsh-notify-me",
              order: 45,
              label: function () { return t("nav"); },
              locale: NS,
              inject: function () { return { t: t }; }
            }, function (ownerProps) {
              return React.createElement(NotifySettingsView, { ctx: ctx, t: t });
            });
          });
          // Issue #93: a sidebar entry and its page listing every conversation
          // that is waiting for input or has a finished, unread reply. The two
          // slots share one id: the sidebar panel list opens the page through
          // the main slot key, and a row click routes back through
          // focusSession(). Both are host-declared slots, so a host without
          // them simply never calls these factories.
          try {
            ctx.slots.inject("sidebar.panellist", function () {
              return ctx.slots.register({
                name: "sidebar.panellist",
                id: "dsh-notify-me-pending",
                order: 20,
                locale: NS,
                label: function () { return t("pendingPanel"); }
              }, PendingPanelIcon);
            });
          } catch (e) {
            try { console.warn("[dsh-notify-me] pending sidebar panel unavailable", e); } catch (e2) {}
          }
          try {
            ctx.slots.inject("main", function () {
              return ctx.slots.register({
                name: "main",
                key: "dsh-notify-me-pending",
                locale: NS,
                inject: function () { return { t: t }; }
              }, function () {
                return React.createElement(NotifyPendingPanel, { ctx: ctx, t: t });
              });
            });
          } catch (e) {
            try { console.warn("[dsh-notify-me] pending main panel unavailable", e); } catch (e2) {}
          }
          // Same page, different layer: give the sidebar row the bell instead of
          // the gear the shell falls back to for unknown section ids.
          ctx.effect(function () {
            return installNavBell(function () { return t("nav"); });
          }, "dsh-notify-me: sidebar glyph");
          // Per-session mute (issue #23): a bell in the row's hover actions and a
          // crossed bell before the title while the session is muted. Both are
          // host-declared list slots, so a host that does not have them simply
          // never calls these factories; each is attempted on its own so a host
          // with only one of the two still gets that one.
          try {
            ctx.slots.inject("sidebar.workspaces.session.row.action", function () {
              return ctx.slots.register({
                name: "sidebar.workspaces.session.row.action",
                id: "dsh-notify-me-mute",
                order: 20,
                locale: NS,
                inject: function () { return { t: t }; }
              }, function (ownerProps) {
                return React.createElement(SessionMuteButton, { sessionId: ownerProps.sessionId, t: t });
              });
            });
          } catch (e) {
            try { console.warn("[dsh-notify-me] row action slot unavailable", e); } catch (e2) {}
          }
          try {
            ctx.slots.inject("sidebar.session.row.leading", function () {
              return ctx.slots.register({
                name: "sidebar.session.row.leading",
                id: "dsh-notify-me-mute-mark",
                order: 20,
                locale: NS,
                inject: function () { return { t: t }; }
              }, function (ownerProps) {
                return React.createElement(SessionMuteMark, { sessionId: ownerProps.sessionId, t: t });
              });
            });
          } catch (e) {
            try { console.warn("[dsh-notify-me] row leading slot unavailable", e); } catch (e2) {}
          }
          // Issue #26: the same switch in the Session right-click menu. The slot
          // is the legacy React menu-row list (rendered together before the
          // built-in Archive row); a host without it simply never calls this
          // factory, so no new inject entry is needed. Declared last so a host
          // that rejects it cannot lose the two row affordances above.
          try {
            ctx.slots.inject("sidebar.workspaces.session.menu.item", function () {
              return ctx.slots.register({
                name: "sidebar.workspaces.session.menu.item",
                id: "dsh-notify-me-mute-menu",
                order: 500,
                locale: NS,
                inject: function () { return { t: t }; }
              }, function (ownerProps) {
                return React.createElement(SessionMuteMenuItem, {
                  sessionId: ownerProps.sessionId,
                  displayTitle: ownerProps.displayTitle,
                  useMenuOpenState: ownerProps.useMenuOpenState,
                  t: t
                });
              });
            });
          } catch (e) {
            try { console.warn("[dsh-notify-me] session menu slot unavailable", e); } catch (e2) {}
          }
        }
      } catch (e) {
        try { console.error("[dsh-notify-me] settings page unavailable", e); } catch (e2) {}
      }
      ctx.effect(function () {
        var disposed = false;
        var unsubs = [];
        var retryTimer = null;
        try {
          var sessionsSvc = ctx.sessions;
          if (!sessionsSvc || !sessionsSvc.list || typeof sessionsSvc.list.subscribe !== "function") {
            try { console.log("[dsh-notify-me] sessions service unavailable — watchers idle"); } catch (e) {}
            return;
          }
          listStore = sessionsSvc.list;
          unsubs.push(sessionsSvc.list.subscribe(onListChanged));
          // A wait kept quiet because it was already on screen still has to
          // reach the user the moment they leave the page.
          // Two directions, two jobs: leaving delivers the waits kept quiet only
          // because their conversation was on screen; coming back withdraws the
          // toasts raised for them (a restored window reports this, and not
          // always a focus event). Withdraw first so a toast flushed in the same
          // tick cannot be closed before it is ever seen.
          var onVisibility = function () {
            try { if (!hidden()) withdrawToasts(); } catch (e) {}
            try { flushQuieted(); } catch (e) {}
            // Hidden/minimized vs restored changes whether the current
            // conversation is in view, even when no status row changed.
            try { syncDockBadge(); } catch (e) {}
          };
          try { document.addEventListener("visibilitychange", onVisibility); } catch (e) {}
          unsubs.push(function () { try { document.removeEventListener("visibilitychange", onVisibility); } catch (e) {} });
          for (var ai = 0; ai < ACTIVITY_EVENTS.length; ai++) {
            try { window.addEventListener(ACTIVITY_EVENTS[ai], noteActivity, { passive: true, capture: true }); } catch (e) {}
          }
          unsubs.push(function () {
            for (var ai = 0; ai < ACTIVITY_EVENTS.length; ai++) {
              try { window.removeEventListener(ACTIVITY_EVENTS[ai], noteActivity, { capture: true }); } catch (e) {}
            }
          });
          probeMacNative();
          winBootProbe = probeWinNative();
          // A poll started for an outstanding native toast must not outlive
          // the plugin instance that owns it.
          unsubs.push(stopMacPoll);
          unsubs.push(stopWinPoll);
          // Same re-arm for the other half of "went away": losing window focus.
          try { window.addEventListener("focus", onPageFocus); } catch (e) {}
          try { window.addEventListener("blur", onPageBlur); } catch (e) {}
          unsubs.push(function () {
            try { window.removeEventListener("focus", onPageFocus); } catch (e) {}
            try { window.removeEventListener("blur", onPageBlur); } catch (e) {}
          });
          // Quick-decision bridge: register the worker half of this bundle (a
          // no-op where quickActions is off or a worker cannot run) and start
          // listening for toast-button relays.
          try { ensureActionBridge(); } catch (e) {}
          // Where the constructor cannot be used (Android), register the worker
          // up front so the first plain reminder does not pay for activation
          // (issue #51).
          try {
            if (!notificationCtorUsable() && !swRegistration && swState !== "registering") plainWorkerReady();
          } catch (e) {}
          // Host-side fallback coordination: probe once and keep the page lease
          // alive while the host says it has a fallback to coordinate with. Its
          // disposer goes on the same list as the other listeners, so disabling
          // the plugin stops the probe and hands the lease back.
          unsubs.push(initHostBridge());
          // Interaction source first: it owns the title marker once present, so
          // binding it before the controller scan keeps a single mark per wait.
          // Guarded: on a host that resolves `uiSession` but throws on a nested
          // read (`cannot get property "uiSession.sessionStatus" without
          // inject`), an unguarded call aborted the whole watcher at boot. The
          // controller path and the 1.5s retry below still recover the store.
          try { bindWorkspaceSource(); } catch (e) {}
          try { bindUiSession(); } catch (e) { try { console.error("[dsh-notify-me] bindUiSession failed", e); } catch (e2) {} }
          // initial scan (baseline only; no alerts for pre-existing sessions)
          onListChanged();
          // binding may resolve a tick later; re-check periodically while idle
          retryTimer = setInterval(function () {
            if (disposed) return;
            try { bindCurrentFace(); } catch (e) {}
            try { bindWorkspaceSource(); } catch (e) {}
            try { bindUiSession(); } catch (e) {}
          }, 1500);
          try { console.log("[dsh-notify-me] active — window.__dshNotifyMe 可配置提醒 (enabled=" + config.enabled + ", lang=" + effectiveLang() + ", sound=" + config.sound + ")"); } catch (e) {}
        } catch (e) {
          try { console.error("[dsh-notify-me] init failed", e); } catch (e2) {}
        }
        return function () {
          disposed = true;
          if (retryTimer) clearInterval(retryTimer);
          if (idleTimer) { try { clearTimeout(idleTimer); } catch (e) {} idleTimer = null; }
          if (workspaceSub) { try { workspaceSub(); } catch (e) {} workspaceSub = null; }
          for (var i = 0; i < unsubs.length; i++) { try { unsubs[i](); } catch (e) {} }
          detachFace();
          detachUiSession();
        };
      }, "dsh-notify-me: watchers");
    }

    exports.inject = inject;
    exports.apply = apply;
    return module.exports;
      }
    });
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : null);
