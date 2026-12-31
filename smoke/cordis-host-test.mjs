// Real-cordis end-to-end test for dsh-notify-me/lib/client.js
//
// Why this file exists: smoke-test.cjs drives the plugin through a HAND-WRITTEN
// ctx object, so `ctx.uiSession` always resolves there no matter what cordis
// actually does. The plugin shipped 1.1.5 with a dead needs-input channel for
// exactly that blind spot — cordis throws `cannot get property "uiSession"
// without inject` for any service the plugin did not declare in `inject`, and
// the plugin's try/catch swallowed it, so the uiSession watcher never bound on
// any 0.1.2+ host.
//
// This test loads the same bundle into a REAL cordis root, has a sibling plugin
// provide the services (uiSession included), and asserts the whole chain:
// service reachable -> watcher bound -> approval in the interaction store ->
// an attention alert in the page. Three host generations run: the 0.1.2-0.1.5
// `pendingInteractions` store, the 0.1.6+/0.2 `sessionStatus` snapshot (where
// sessions.open is gone and navigation goes through uiWorkspace), and the
// pre-0.1.2 legacy path with no uiSession at all. It skips (exit 0) when no DSH
// installation is present to borrow cordis from.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');
const PKG_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tick = () => sleep(60);
function assert(cond, msg) { if (!cond) throw new Error('ASSERT FAILED: ' + msg); }

// Borrow cordis from the DSH installation on this machine.
function findCordis() {
  const win = process.env.APPDATA || '';
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const bases = [
    process.env.DSH_NODE_MODULES,
    path.join(win, 'npm', 'node_modules'),
    path.join(home, '.dsh', 'profiles', 'web', 'node_modules'),
    // the flat fallback directory healProfilesModuleFallback maintains —
    // without it this suite silently skips on most machines
    path.join(home, '.dsh', 'profiles', 'node_modules'),
  ].filter(Boolean);
  const candidates = [];
  if (process.env.DSH_CORDIS_PATH) candidates.push(process.env.DSH_CORDIS_PATH);
  for (const base of bases) {
    candidates.push(path.join(base, '@deepseek-ai', 'cordis', 'lib', 'index.js'));
    candidates.push(path.join(base, '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'cordis', 'lib', 'index.js'));
  }
  try { candidates.push(createRequire(import.meta.url).resolve('@deepseek-ai/cordis')); } catch (e) { /* not installed locally */ }
  for (const c of candidates) if (c && fs.existsSync(c)) return c;
  return null;
}

// Boot the plugin bundle over a mocked browser and return its module exports
// plus the handles the test drives.
function bootBundle(opts) {
  let title = 'DeepSeek Harness';
  const listeners = { pointerdown: [], keydown: [] };
  const captured = {};
  // A granted-permission Notification stand-in so the test can click the toast.
  let lastNotification = null;
  class FakeNotification {
    constructor(title, config) { this.title = title; this.config = config; this.closed = false; lastNotification = this; }
    close() { this.closed = true; }
  }
  FakeNotification.permission = 'granted';
  FakeNotification.requestPermission = () => Promise.resolve('granted');
  const Notify = (opts && opts.withNotification) ? FakeNotification : undefined;

  const windowStub = {
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      const arr = listeners[type] || [];
      const i = arr.indexOf(fn); if (i !== -1) arr.splice(i, 1);
    },
    focus() {},
    __ModuleLoader__: { load(reg) { captured.reg = reg; } },
    __dshNotifyMe: undefined,
    AudioContext: undefined,
    webkitAudioContext: undefined,
  };
  // Only when asked for: an own key holding undefined would make
  // `"Notification" in window` true while the global stays undefined.
  if (Notify) windowStub.Notification = Notify;
  const docListeners = { visibilitychange: [] };
  const documentStub = {
    hidden: false,
    visibilityState: 'visible',
    get title() { return title; },
    set title(v) { title = v; },
    addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      const arr = docListeners[type] || [];
      const i = arr.indexOf(fn); if (i !== -1) arr.splice(i, 1);
    },
  };
  const storage = {};
  const sandbox = {
    window: windowStub,
    document: documentStub,
    location: { origin: 'http://127.0.0.1:3080' },
    Notification: Notify,
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; },
    },
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    Symbol, Object, JSON, Date, Math, Array, String, Number,
  };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox, { filename: 'client.js' });
  if (!captured.reg) throw new Error('plugin did not register via __ModuleLoader__.load');
  const events = [];
  windowStub.__dshNotifyMe = { onEvent: (kind, payload) => events.push({ kind, ...payload }) };
  return {
    mod: captured.reg.factory(() => ({})),
    win: windowStub,
    doc: documentStub,
    events,
    getTitle: () => title,
    lastNotification: () => lastNotification,
    // Drive a real visibilitychange the way the browser would.
    fireVisibility: () => { for (const fn of [...docListeners.visibilitychange]) fn(); },
  };
}

// The Controller-side stubs (session list + selected-session snapshot).
// withOpen=false models 0.1.6+ hosts, which removed sessions.open(id) and route
// navigation through uiWorkspace.openSession instead.
function makeController({ withOpen = true } = {}) {
  const listeners = { list: [], face: [] };
  const opened = []; // sessions the plugin asked the host to select
  let listState = { ids: [], byId: {}, current: withOpen ? 's1' : undefined, phase: 'ready' };
  let faceSnap = { sessionId: 's1', running: false, pending: [], nodes: [], partial: null };
  const sessions = {
    list: {
      getSnapshot: () => listState,
      subscribe: (fn) => { listeners.list.push(fn); return () => { listeners.list = listeners.list.filter((f) => f !== fn); }; },
    },
    binding: () => ({
      session: {
        subscribe: (fn) => { listeners.face.push(fn); return () => { listeners.face = listeners.face.filter((f) => f !== fn); }; },
        getSnapshot: () => faceSnap,
      },
    }),
  };
  if (withOpen) sessions.open = (id) => { opened.push(id); };
  return {
    sessions, listeners, opened,
    faceSnap: () => faceSnap,
    setFace: (v) => { faceSnap = v; },
    notifyFace: () => { for (const f of [...listeners.face]) f(); },
    setList: (v) => { listState = v; },
    notifyList: () => { for (const f of [...listeners.list]) f(); },
  };
}

// Approval shaped like the shipped 0.1.2+ PendingApproval (class instance),
// including the answer() verb the in-page card and the toast buttons both use.
class FakeApproval {
  constructor(key, sessionId, toolName, reason) {
    this.key = key; this.kind = 'approval'; this.sessionId = sessionId;
    this.toolName = toolName; this.reason = reason;
    this.decisions = [];
  }
  answer(outcome) { this.decisions.push(outcome); return Promise.resolve(); }
}

async function main() {
  const cordisPath = findCordis();
  if (!cordisPath) {
    console.log('SKIP cordis-host-test: no DSH installation to borrow @deepseek-ai/cordis from');
    return;
  }
  const { Context, Service } = await import(pathToFileURL(cordisPath).href);
  console.log('cordis:', cordisPath);

  // Host with the interaction store: DSH >= 0.1.2-alpha.2.
  class FakeUiSession extends Service {
    constructor(ctx) {
      super(ctx, 'uiSession');
      this.snapshot = new Map();
      this.listeners = new Set();
      this.pendingInteractions = {
        getSnapshot: () => this.snapshot,
        subscribe: (fn) => { this.listeners.add(fn); return () => this.listeners.delete(fn); },
      };
    }
    publish(map) {
      this.snapshot = map;
      for (const fn of [...this.listeners]) fn();
    }
  }

  // Host with the status snapshot: DSH >= 0.1.6-alpha.2, including 0.2.0-rc.2.
  // pendingInteractions does not exist here at all.
  class FakeUiSessionStatus extends Service {
    constructor(ctx) {
      super(ctx, 'uiSession');
      this.snapshot = new Map();
      this.listeners = new Set();
      this.sessionStatus = {
        getSnapshot: () => this.snapshot,
        subscribe: (fn) => { this.listeners.add(fn); return () => this.listeners.delete(fn); },
      };
    }
    publish(map) {
      this.snapshot = map;
      for (const fn of [...this.listeners]) fn();
    }
  }

  // Host whose nested `sessionStatus` read is refused: on a real 0.2.x desktop
  // shell `uiSession` comes back through a scoped proxy, and touching the nested
  // service throws `cannot get property "uiSession.sessionStatus" without
  // inject` even though the service itself resolved. `pendingInteractions` is
  // still a plain property, so the plugin has to fall back to it instead of
  // dying at boot (the #68 regression).
  class FakeUiSessionGuarded extends Service {
    constructor(ctx) {
      super(ctx, 'uiSession');
      this.snapshot = new Map();
      this.listeners = new Set();
      this.pendingInteractions = {
        getSnapshot: () => this.snapshot,
        subscribe: (fn) => { this.listeners.add(fn); return () => this.listeners.delete(fn); },
      };
    }
    get sessionStatus() {
      throw new Error('cannot get property "uiSession.sessionStatus" without inject');
    }
    publish(map) {
      this.snapshot = map;
      for (const fn of [...this.listeners]) fn();
    }
  }

  // Host of 0.3.0-rc.1+: the status store became its own NESTED service
  // (`uiSession.sessionStatus`, provided by dsh-client-ui-session-status). The
  // parent uiSession keeps a live legacy `pendingInteractions` map and its
  // scoped proxy refuses the plain nested property read, exactly like the real
  // desktop shell — so the plugin has to reach the nested service through
  // ctx.get(), not through `uiSession.sessionStatus`.
  class FakeUiSessionNested extends Service {
    constructor(ctx, statusServiceName = 'uiSession.sessionStatus') {
      super(ctx, 'uiSession');
      this.legacySnapshot = new Map();
      this.legacyListeners = new Set();
      this.pendingInteractions = {
        getSnapshot: () => this.legacySnapshot,
        subscribe: (fn) => { this.legacyListeners.add(fn); return () => this.legacyListeners.delete(fn); },
      };
      // A nested service: cordis keys the reflector store by its full name.
      const status = new Service(ctx, statusServiceName);
      status.snapshot = new Map();
      status.listeners = new Set();
      status.getSnapshot = () => status.snapshot;
      status.subscribe = (fn) => { status.listeners.add(fn); return () => status.listeners.delete(fn); };
      this.status = status;
    }
    get sessionStatus() {
      throw new Error('cannot get property "uiSession.sessionStatus" without inject');
    }
    publish(map) {
      this.status.snapshot = map;
      for (const fn of [...this.status.listeners]) fn();
    }
  }

  const localeStub = {
    register() {}, bind: () => (k) => k,
    subscribe: () => () => {}, getSnapshot: () => ({ active: 'zh' }),
    getLocale: () => ({ active: 'zh' }),
  };
  const slotsStub = { inject() {}, register() {} };

  // mode: 'pendingInteractions' (0.1.2-0.1.5) | 'status' (0.1.6-0.2.x) |
  // 'nested' (0.3.0+, nested uiSession.sessionStatus service) |
  // 'guarded' (0.2.x scoped proxy, nested read refused) | 'legacy'.
  async function runHost({ mode, withNotification, statusServiceName }) {
    const b = bootBundle({ withNotification });
    const controller = makeController({ withOpen: mode !== 'status' });
    const root = new Context();
    let uiService = null;
    const probe = {};

    // Sibling entry 1: the host services (what dsh-client-ui-session, the
    // Controller and ui-workspace provide on a real boot).
    root.plugin({
      name: 'fake-host-services',
      apply(ctx) {
        ctx.provide('sessions', controller.sessions);
        ctx.provide('locale', localeStub);
        ctx.provide('slots', slotsStub);
        if (mode === 'pendingInteractions') uiService = new FakeUiSession(ctx);
        if (mode === 'status') {
          uiService = new FakeUiSessionStatus(ctx);
          ctx.provide('uiWorkspace', { openSession: (id) => { controller.opened.push(id); } });
        }
        if (mode === 'guarded') uiService = new FakeUiSessionGuarded(ctx);
        if (mode === 'nested') {
          uiService = new FakeUiSessionNested(ctx, statusServiceName);
          const snapshot = { phase: 'ready', items: [{ workspaceId: 'w', sessionIds: ['s2'] }] };
          ctx.provide('workspaces', { list: { getSnapshot: () => snapshot, subscribe: () => () => {} } });
          ctx.provide('uiWorkspace', { openSession: (id) => { controller.opened.push(id); } });
        }
      },
    });

    // Sibling entry 2: a semantics probe. This is the regression guard — it
    // pins the cordis behaviour the plugin must survive: a plain service
    // property read throws for a name outside inject, while ctx.get() works.
    root.plugin({
      name: 'cordis-semantics-probe',
      inject: ['sessions'],
      apply(ctx) {
        try { void ctx.uiSession; probe.property = 'ok'; } catch (e) { probe.property = e.message; }
        try { probe.get = !!ctx.get('uiSession'); } catch (e) { probe.get = 'threw: ' + e.message; }
      },
    });

    // Sibling entry 3: the plugin under test, loaded from its real bundle.
    root.plugin({ name: 'dsh-notify-me', inject: b.mod.inject, apply: b.mod.apply });
    await tick();

    assert(b.mod.inject.indexOf('uiSession') === -1,
      'uiSession must NOT be a hard inject entry (hosts older than 0.1.2 have no such service and the entry would stay pending)');
    assert(b.win.__dshNotifyMe.version === PKG_VERSION,
      'api.version (' + b.win.__dshNotifyMe.version + ') != package.json (' + PKG_VERSION + ')');
    return { ...b, controller, uiService, probe, root };
  }

  // ── host with uiSession (DSH >= 0.1.2) ──────────────────────────────
  console.log('\n— real cordis host WITH uiSession —');
  {
    const h = await runHost({ mode: 'pendingInteractions', withNotification: true });
    assert(h.probe.property !== 'ok',
      'probe: a plain ctx.uiSession read should throw on this host (got ' + h.probe.property + ')');
    assert(String(h.probe.property).indexOf('without inject') !== -1,
      'probe: expected the cordis "without inject" error, got: ' + h.probe.property);
    assert(h.probe.get === true, 'probe: ctx.get("uiSession") must resolve the service');
    console.log('cordis semantics OK: property read throws, ctx.get() resolves');

    const dbg = h.win.__dshNotifyMe.debug();
    assert(dbg.uiSession === 'bound', 'plugin must bind the interaction store (debug: ' + JSON.stringify(dbg) + ')');
    console.log('watcher bound OK (uiSessionNote=' + dbg.uiSessionNote + ')');

    // approval appears while the user is away -> one attention alert + marker
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    const appr = new FakeApproval('approval:1', 's1', 'pwsh', 'needs elevated shell');
    h.uiService.publish(new Map([['s1', appr]]));
    await tick();
    const att = h.events.filter((e) => e.kind === 'attention');
    assert(att.length === 1, 'approval must raise exactly one attention alert (got ' + att.length + ')');
    assert(att[0].title.indexOf('审批') !== -1, 'zh approval title, got: ' + att[0].title);
    assert(att[0].body.indexOf('pwsh') !== -1, 'body carries the tool name, got: ' + att[0].body);
    assert(h.getTitle().indexOf('需要你') !== -1, 'tab marker set while the approval waits');
    console.log('approval alert OK:', JSON.stringify(att[0]));

    // the toast carries the session: clicking it must select that session
    const toast = h.lastNotification();
    assert(toast && toast.title.indexOf('审批') !== -1, 'the approval raised a clickable toast');
    toast.onclick();
    assert(h.controller.opened.length === 1 && h.controller.opened[0] === 's1',
      'clicking the toast opens the alerted session, got ' + JSON.stringify(h.controller.opened));
    console.log('toast click opened the alerted session OK');

    // same interaction re-published -> no duplicate
    h.uiService.publish(new Map([['s1', appr]]));
    await tick();
    assert(h.events.filter((e) => e.kind === 'attention').length === 1, 'no duplicate alert for the same interaction key');

    // answered -> marker drops
    h.uiService.publish(new Map());
    await tick();
    assert(h.getTitle().indexOf('需要你') === -1, 'tab marker cleared once the interaction is answered');
    console.log('dedupe + marker release OK');

    // a wait inside the conversation already on screen: silent while the user
    // is looking at it, delivered once the page goes to the background
    h.doc.hidden = false; h.doc.visibilityState = 'visible';
    const onScreen = new FakeApproval('approval:2', 's1', 'pwsh', 'right here on screen');
    h.uiService.publish(new Map([['s1', onScreen]]));
    await tick();
    assert(h.events.filter((e) => e.kind === 'attention').length === 1,
      'a wait in the conversation on screen must not add an alert');
    assert(h.win.__dshNotifyMe.debug().quietedKeys.indexOf('approval:2') !== -1,
      'the on-screen wait is queued for the background');
    console.log('on-screen wait stayed silent (queued)');

    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    h.fireVisibility();
    await tick();
    const flushed = h.events.filter((e) => e.kind === 'attention');
    assert(flushed.length === 2, 'the queued wait is delivered once the page is backgrounded (got ' + flushed.length + ')');
    console.log('background flush OK:', JSON.stringify(flushed[1]));
    h.uiService.publish(new Map());
    await tick();
  }

  // ── legacy host (no uiSession service at all) ───────────────────────
  console.log('\n— real cordis host WITHOUT uiSession (legacy controller path) —');
  {
    const h = await runHost({ mode: 'legacy' });
    assert(h.probe.get === false, 'probe: ctx.get("uiSession") must be undefined on a legacy host');
    const dbg = h.win.__dshNotifyMe.debug();
    assert(dbg.uiSession === 'unbound', 'legacy host must not report a bound interaction store');
    console.log('legacy fallback OK (note=' + dbg.uiSessionNote + ')');

    // the legacy live source: pending inside the selected-session snapshot.
    // The user is away, which is when the controller path has to speak up.
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    h.controller.setFace({
      sessionId: 's1', running: true, nodes: [], partial: null,
      pending: [{ key: 'q:legacy1', kind: 'question', sessionId: 's1', payload: { text: '继续吗？' } }],
    });
    h.controller.notifyFace();
    await tick();
    const att = h.events.filter((e) => e.kind === 'attention');
    assert(att.length === 1, 'legacy controller pending must still alert (got ' + att.length + ')');
    console.log('legacy pending alert OK:', JSON.stringify(att[0]));

    // ... and the same source stays silent while that session is on screen
    h.doc.hidden = false; h.doc.visibilityState = 'visible';
    h.events.length = 0;
    h.controller.setFace({
      sessionId: 's1', running: true, nodes: [], partial: null,
      pending: [{ key: 'q:legacy2', kind: 'question', sessionId: 's1', payload: { text: '还在看吗？' } }],
    });
    h.controller.notifyFace();
    await tick();
    assert(h.events.length === 0, 'a legacy on-screen wait stays silent while the page is visible');
    console.log('legacy on-screen wait stayed silent');
  }

  // ── 0.1.6+/0.2 host (uiSession.sessionStatus, no sessions.open) ──────
  console.log('\n— real cordis host WITH uiSession.sessionStatus (0.1.6+/0.2 shape) —');
  {
    const h = await runHost({ mode: 'status', withNotification: true });
    const dbg = h.win.__dshNotifyMe.debug();
    assert(dbg.uiSession === 'bound',
      'plugin must bind sessionStatus (debug: ' + JSON.stringify(dbg) + ')');
    assert(dbg.uiSessionSource === 'sessionStatus',
      'debug must report the sessionStatus source, got ' + dbg.uiSessionSource);
    console.log('watcher bound OK to sessionStatus');

    // The list snapshot of this generation has no `current`: the on-screen
    // session is the row the main view retains.
    h.controller.setList({
      ids: ['s1'], byId: {
        s1: { running: true, displayTitle: '当前会话', retainedBy: { mainView: 1 } },
      }, phase: 'ready',
    });
    h.controller.notifyList();
    await tick();
    assert(h.win.__dshNotifyMe.debug().currentSession === 's1',
      'current session must come from retainedBy.mainView (got ' + h.win.__dshNotifyMe.debug().currentSession + ')');
    console.log('current-session derivation OK (retainedBy.mainView)');

    // approval in the status map while the user is away -> one alert + marker
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    const appr = new FakeApproval('approval:s1', 's1', 'pwsh', 'needs elevated shell');
    h.uiService.publish(new Map([['s1', { running: true, pendingInteraction: appr, completionUnread: false }]]));
    await tick();
    const att = h.events.filter((e) => e.kind === 'attention');
    assert(att.length === 1, 'sessionStatus approval must raise exactly one attention alert (got ' + att.length + ')');
    assert(att[0].title.indexOf('审批') !== -1, 'zh approval title, got: ' + att[0].title);
    assert(att[0].body.indexOf('pwsh') !== -1 && att[0].body.indexOf('needs elevated shell') !== -1,
      'body carries the tool name and reason, got: ' + att[0].body);
    assert(h.getTitle().indexOf('需要你') !== -1, 'tab marker set while the approval waits');
    console.log('sessionStatus approval alert OK:', JSON.stringify(att[0]));

    // the toast carries the session: clicking it must navigate through the
    // uiWorkspace service (this host has no sessions.open)
    const toast = h.lastNotification();
    assert(toast && toast.title.indexOf('审批') !== -1, 'the approval raised a clickable toast');
    toast.onclick();
    assert(h.controller.opened.length === 1 && h.controller.opened[0] === 's1',
      'clicking the toast must run uiWorkspace.openSession for the alerted session, got ' + JSON.stringify(h.controller.opened));
    console.log('toast click navigated via uiWorkspace.openSession OK');

    // the session stays listed but the interaction is answered -> marker drops
    h.uiService.publish(new Map([['s1', { running: true, pendingInteraction: null, completionUnread: false }]]));
    await tick();
    assert(h.getTitle().indexOf('需要你') === -1,
      'tab marker cleared once pendingInteraction leaves the status row');
    console.log('status-row answer released the marker OK');

    // quick decision (1.3.0): a toast button press lands here, and the lookup
    // that resolves the live interaction must survive real cordis semantics —
    // it goes through ctx.get('uiSession'), the same lazy read whose failure
    // silently broke the watcher in 1.1.5.
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    const appr2 = new FakeApproval('approval:decide', 's1', 'pwsh', 'decide me');
    h.uiService.publish(new Map([['s1', { running: true, pendingInteraction: appr2, completionUnread: false }]]));
    await tick();
    assert(h.win.__dshNotifyMe.debug().actionKeys.indexOf('approval:decide') !== -1,
      'the waiting approval registered a quick-decision record');
    const settled = h.win.__dshNotifyMe.decide('approval:decide', 'allowed-once');
    await tick();
    assert(settled === true, 'decide() reports it settled the request');
    assert(appr2.decisions.length === 1 && appr2.decisions[0] === 'allowed-once',
      'decide() ran the interaction answer("allowed-once"), got ' + JSON.stringify(appr2.decisions));
    assert(h.getTitle().indexOf('需要你') === -1, 'the decided wait releases the tab marker');
    assert(h.win.__dshNotifyMe.decide('approval:decide', 'rejected') === false,
      'a second decision for the same key is refused');
    assert(appr2.decisions.length === 1, 'a settled approval answers nothing twice');
    assert(h.win.__dshNotifyMe.decide('approval:unknown', 'allowed-once') === false,
      'a decision for an unknown key is refused');
    console.log('quick decision via decide() OK:', JSON.stringify(appr2.decisions));
    h.uiService.publish(new Map([['s1', { running: true, pendingInteraction: null, completionUnread: false }]]));
    await tick();

    // completion-unread level flag (1.5.0): through the real store, a
    // background session's finished-but-unread state reports once and holds
    // the "✅ 回复完成" mark until the session is opened.
    await sleep(350); // outside the attention->done same-tick guard
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    h.controller.setList({
      ids: ['s1', 's2'], byId: {
        s1: { running: false, displayTitle: '当前会话', retainedBy: { mainView: 1 } },
        s2: { running: false, displayTitle: '后台任务', retainedBy: {} },
      }, phase: 'ready',
    });
    h.controller.notifyList();
    await tick();
    h.events.length = 0;
    h.uiService.publish(new Map([
      ['s1', { running: false, pendingInteraction: null, completionUnread: false }],
      ['s2', { running: false, pendingInteraction: null, completionUnread: true }],
    ]));
    await tick();
    const doneUnread = h.events.filter((e) => e.kind === 'done');
    assert(doneUnread.length === 1,
      'completionUnread must report the finished background session once (got ' + doneUnread.length + ')');
    assert(h.getTitle().indexOf('✅') !== -1, 'the unread completion marks the tab');
    console.log('completionUnread report + marker OK:', JSON.stringify(doneUnread[0]));
    h.events.length = 0;
    h.uiService.publish(new Map([
      ['s1', { running: false, pendingInteraction: null, completionUnread: false }],
      ['s2', { running: false, pendingInteraction: null, completionUnread: true }],
    ]));
    await tick();
    assert(h.events.length === 0, 'the same unread instance must not re-alert');
    h.uiService.publish(new Map([
      ['s1', { running: false, pendingInteraction: null, completionUnread: false }],
      ['s2', { running: false, pendingInteraction: null, completionUnread: false }],
    ]));
    await tick();
    assert(h.getTitle().indexOf('✅') === -1, 'opening the session releases the unread mark');
    console.log('completionUnread latch + release OK');
  }

  const supportsColonService = (() => {
    const root = new Context();
    try {
      root.provide('probe:child', { marker: 1 });
      return root.get('probe:child')?.marker === 1;
    } catch { return false; }
  })();

  // DSH 0.3 uses a dotted service name, 0.4 uses a colon (#99, #100).
  for (const statusServiceName of ['uiSession.sessionStatus', 'uiSession:sessionStatus']) {
    // Only newer cordis supports the colon-delimited service name.
    if (statusServiceName.includes(':') && !supportsColonService) {
      console.log('SKIP: installed cordis does not support ' + statusServiceName);
      continue;
    }
    console.log('\n— real cordis host WITH ' + statusServiceName + ' —');
    const h = await runHost({ mode: 'nested', withNotification: true, statusServiceName });
    const dbg = h.win.__dshNotifyMe.debug();
    assert(dbg.uiSession === 'bound',
      'plugin must bind the nested status store (debug: ' + JSON.stringify(dbg) + ')');
    assert(dbg.uiSessionSource === 'sessionStatus',
      'debug must report sessionStatus for the nested service, got ' + dbg.uiSessionSource);
    assert(h.uiService.legacyListeners.size === 0,
      'the legacy pendingInteractions map must stay unused when the nested store exists');
    console.log('watcher bound OK to ' + statusServiceName);

    h.controller.setList({
      ids: ['s1'], byId: {
        s1: { running: true, displayTitle: '当前会话', retainedBy: { mainView: 1 } },
      }, phase: 'ready',
    });
    h.controller.notifyList();
    await tick();

    // approval on a nested-status row -> one alert, marker, toast navigation
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    const appr = new FakeApproval('approval:nested', 's1', 'pwsh', 'needs elevated shell');
    h.uiService.publish(new Map([['s1', { running: true, pendingInteraction: appr, completionUnread: false }]]));
    await tick();
    const att = h.events.filter((e) => e.kind === 'attention');
    assert(att.length === 1,
      'nested-status approval must raise exactly one attention alert (got ' + att.length + ')');
    assert(h.getTitle().indexOf('需要你') !== -1, 'tab marker set while the nested-status approval waits');
    const toast = h.lastNotification();
    assert(toast && toast.title.indexOf('审批') !== -1, 'the nested-status approval raised a clickable toast');
    toast.onclick();
    assert(h.controller.opened.length === 1 && h.controller.opened[0] === 's1',
      'clicking the toast must open the alerted session, got ' + JSON.stringify(h.controller.opened));
    console.log('nested-status approval alert OK:', JSON.stringify(att[0]));

    h.uiService.publish(new Map([['s1', { running: true, pendingInteraction: null, completionUnread: false }]]));
    await tick();
    assert(h.getTitle().indexOf('需要你') === -1,
      'tab marker cleared once the nested-status row answers');
    console.log('nested-status answer released the marker OK');

    // the completion-unread flag travels on the same nested rows, and the
    // legacy map (which this host keeps live) must not double-report
    await sleep(350); // outside the attention->done same-tick guard
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    h.controller.setList({
      ids: ['s1', 's2'], byId: {
        s1: { running: false, displayTitle: '当前会话', retainedBy: { mainView: 1 } },
        s2: { running: false, displayTitle: '后台任务', retainedBy: {} },
      }, phase: 'ready',
    });
    h.controller.notifyList();
    await tick();
    h.events.length = 0;
    h.uiService.publish(new Map([
      ['s1', { running: false, pendingInteraction: null, completionUnread: false }],
      ['s2', { running: false, pendingInteraction: null, completionUnread: true }],
    ]));
    await tick();
    const done = h.events.filter((e) => e.kind === 'done');
    assert(done.length === 1,
      'nested-status completionUnread must report the finished background session once (got ' + done.length + ')');
    assert(h.getTitle().indexOf('✅') !== -1, 'the nested-status unread completion marks the tab');
    console.log('nested-status completionUnread alert OK:', JSON.stringify(done[0]));

    // Real cordis hands back a fresh traceable proxy on every ctx.get() call,
    // so the plugin's 1.5 s bind retry sees a different object each time. That
    // must not be mistaken for a swapped store: dropping the subscription also
    // drops the "already reported" ledger and re-announces this completion.
    await sleep(1700);
    const doneAfterRetry = h.events.filter((e) => e.kind === 'done');
    assert(doneAfterRetry.length === 1,
      'the 1.5 s bind retry must not re-announce the nested-status completion (got ' + doneAfterRetry.length + ')');
    console.log('nested-status completion survives the bind retry without a duplicate OK');
    h.win.__dshNotifyMe.setConfig({ mutedWorkspaces: ['w'] });
    assert(!h.getTitle().includes('✅'), 'the optional workspaces service resolves through cordis');
    h.win.__dshNotifyMe.resetConfig();
    assert(h.getTitle().includes('✅'), 'reset releases a workspace mute without waiting for another status event');
  }

  // ── 0.2.x host whose nested sessionStatus read is refused (#68) ─────
  console.log('\n— real cordis host that refuses the nested uiSession.sessionStatus read —');
  {
    const h = await runHost({ mode: 'guarded', withNotification: true });
    const dbg = h.win.__dshNotifyMe.debug();
    // The regression: this read throws inside apply(), the watcher aborted at
    // boot and every notification afterwards was dead. The store must bind
    // through the legacy shape instead.
    assert(dbg.uiSession === 'bound',
      'a refused sessionStatus read must not leave the watcher unbound (debug: ' + JSON.stringify(dbg) + ')');
    assert(dbg.uiSessionSource === 'pendingInteractions',
      'it must fall back to pendingInteractions, got ' + dbg.uiSessionSource);
    console.log('refused nested read fell back OK (source=' + dbg.uiSessionSource + ')');

    // ...and the fallback store is live, not just recorded.
    h.doc.hidden = true; h.doc.visibilityState = 'hidden';
    const appr = new FakeApproval('approval:guarded', 's1', 'pwsh', 'nested read refused');
    h.uiService.publish(new Map([['s1', appr]]));
    await tick();
    const att = h.events.filter((e) => e.kind === 'attention');
    assert(att.length === 1,
      'the watcher must stay alive and alert through the fallback store (got ' + att.length + ')');
    assert(h.getTitle().indexOf('需要你') !== -1, 'tab marker still works on the fallback store');
    console.log('fallback store alerts OK:', JSON.stringify(att[0].title));
    h.uiService.publish(new Map());
    await tick();
  }

  // The host-half focus route moved to smoke/host-route-test.mjs: it needs no
  // cordis, and sitting behind the "DSH installed?" probe here meant it never
  // ran on a plain checkout.

  console.log('\ncordis-host-test passed');
}

main().then(() => {
  // The plugin's 1.5s re-bind timer stays armed on purpose (it mirrors the
  // browser), so the event loop would never drain on its own.
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
