// Host-half route test: the loopback routes lib/index.js registers on the web
// server — the focus route the page posts to, and the toast icon the notification
// platform fetches. It lives in its own file because the routes need nothing from
// cordis — before this, every assertion about them sat behind the "is a DSH
// installation present" probe in cordis-host-test.mjs, so `npm test` on a
// machine without DSH was green while the routes (the only security boundary the
// plugin opens) had never been exercised at all.
//
// What is pinned here: the exact path, the read-only GET probe, 405 for
// anything but GET/HEAD/POST, 403 for a foreign peer / Host / Origin, and 501
// for a host that is not the Windows desktop shell (the activation spawn only
// reaches Windows; elsewhere the page raises through dsh://open instead).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function assert(cond, msg) { if (!cond) throw new Error('ASSERT FAILED: ' + msg); }

const host = await import(pathToFileURL(path.join(ROOT, 'lib', 'index.js')).href);
assert(typeof host.apply === 'function' && host.name === 'dsh-notify-me', 'the host half exports a cordis plugin');
assert(host.FOCUS_ROUTE === '/__dsh-notify-me/focus-window', 'FOCUS_ROUTE is the path the page posts to');
assert(host.ICON_ROUTE === '/__dsh-notify-me/icon.png', 'ICON_ROUTE is where the toast icon is served from');
assert(host.REPLY_SNIPPET_ROUTE === '/__dsh-notify-me/reply-snippet',
  'REPLY_SNIPPET_ROUTE is the path the page posts to for a completion caption');

// Minimal cordis stand-in: apply() only asks for a webServer service and an
// effect(); register() hands back a disposer exactly like dsh-host-webserver.
const routes = [];
const ctx = {
  inject(_services, cb) {
    cb({
      effect(fn) { fn(); return () => {}; },
      webServer: {
        // A listener bound to one concrete LAN interface: the host half reads
        // this so the gate can accept the self-addressed request the shell
        // makes in that setup.
        host: '192.168.1.5',
        register(route) {
          routes.push(route);
          return () => { const i = routes.indexOf(route); if (i !== -1) routes.splice(i, 1); };
        },
      },
    });
  },
};
host.apply(ctx);
assert(routes.length === 4,
  'the host half registers the focus, snippet, icon and page-bridge routes (got ' + routes.length + ')');
const focusRoute = routes.filter((r) => r.path === host.FOCUS_ROUTE)[0];
const snippetRoute = routes.filter((r) => r.path === host.REPLY_SNIPPET_ROUTE)[0];
const iconRoute = routes.filter((r) => r.path === host.ICON_ROUTE)[0];
const bridgeRoute = routes.filter((r) => r.path === '/__dsh-notify-me/host-bridge')[0];
assert(focusRoute && snippetRoute && iconRoute && bridgeRoute, 'all four routes are registered under their paths');
assert(focusRoute.kind === 'exact', 'the focus route is exact, got ' + focusRoute.kind);
assert(snippetRoute.kind === 'exact', 'the snippet route is exact, got ' + snippetRoute.kind);
assert(iconRoute.kind === 'exact', 'the icon route is exact, got ' + iconRoute.kind);
assert(bridgeRoute.kind === 'exact', 'the bridge route is exact, got ' + bridgeRoute.kind);

// Drive the handler with the two globals it touches: method and headers.
function callRoute(spec, route = focusRoute) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => { if (!settled) { settled = true; resolve(value); } };
    const res = {
      statusCode: 0,
      writeHead(status, headers) { this.statusCode = status; this.headers = headers; },
      end(payload) {
        let body = null;
        try { body = payload ? JSON.parse(payload) : null; } catch (e) { body = 'unparsed: ' + payload; }
        done({ status: this.statusCode, headers: this.headers, body });
      },
    };
    const listeners = {};
    const req = {
      method: spec.method,
      headers: Object.assign({ host: '127.0.0.1:3080' }, spec.headers || {}),
      socket: { remoteAddress: spec.remoteAddress || '127.0.0.1' },
      resume() {},
      on(event, fn) {
        (listeners[event] || (listeners[event] = [])).push(fn);
        return req;
      },
    };
    try {
      const out = route.handler(req, res);
      if (out && typeof out.catch === 'function') out.catch((e) => done({ error: String(e) }));
    } catch (e) { done({ error: String(e) }); }
    // Body-reading routes attach their listeners synchronously inside the
    // handler, so the stream arrives on the next turn.
    setImmediate(() => {
      if (spec.body !== undefined) {
        for (const fn of listeners.data || []) fn(Buffer.from(String(spec.body)));
      }
      for (const fn of listeners.end || []) fn();
    });
  });
}

const probe = await callRoute({ method: 'GET' });
assert(probe.status === 200 && probe.body && probe.body.ok === true,
  'the GET probe answers 200 ok (got ' + probe.status + ' ' + JSON.stringify(probe.body) + ')');
assert(probe.body.route === host.FOCUS_ROUTE, 'the GET probe names its own route');
assert(probe.body.desktop === false && probe.body.enabled === false,
  'a plain Node host reports desktop:false, enabled:false (got ' + JSON.stringify(probe.body) + ')');

// A web-profile host answers POST without ever touching the OS.
const bare = await callRoute({ method: 'POST' });
assert(bare.status === 501, 'a POST on a non-desktop host is refused with 501 (got ' + bare.status + ')');

const wrongMethod = await callRoute({ method: 'DELETE' });
assert(wrongMethod.status === 405, 'a non-POST/GET verb answers 405 (got ' + wrongMethod.status + ')');

// The page-bridge route exists in every install now. With both optional modules
// off it answers the page's probe with a bodyless 204 — the same verdict the
// page used to draw from the route being absent — and keeps the POST a 404
// because there is no lease to renew.
const bridgeProbe = await callRoute({ method: 'GET' }, bridgeRoute);
assert(bridgeProbe.status === 204, 'the disabled page bridge answers GET with 204 (got ' + bridgeProbe.status + ')');
assert(bridgeProbe.body === null, 'the 204 carries no body (got ' + JSON.stringify(bridgeProbe.body) + ')');
const bridgeBeat = await callRoute({ method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' } }, bridgeRoute);
assert(bridgeBeat.status === 404, 'a POST to the disabled page bridge is 404 (got ' + bridgeBeat.status + ')');

// The completion-caption route (issue #91): the page asks the host for the last
// reply's first line when its snapshot has no message nodes. It is local-only,
// POST-only, and answers an unreadable or absent session with empty text rather
// than failing the alert.
const snippetGet = await callRoute({ method: 'GET' }, snippetRoute);
assert(snippetGet.status === 405, 'a GET on the snippet route answers 405 (got ' + snippetGet.status + ')');
const snippetForeign = await callRoute({
  method: 'POST',
  headers: { host: 'evil.example' },
  body: JSON.stringify({ sessionId: 's1' }),
}, snippetRoute);
assert(snippetForeign.status === 403 && snippetForeign.body && snippetForeign.body.reason === 'bad-host',
  'a foreign Host is refused on the snippet route (got ' + snippetForeign.status + ' ' + JSON.stringify(snippetForeign.body) + ')');
const snippetBadJson = await callRoute({ method: 'POST', body: '{' }, snippetRoute);
assert(snippetBadJson.status === 400 && snippetBadJson.body && snippetBadJson.body.reason === 'invalid-json',
  'invalid JSON is refused on the snippet route (got ' + snippetBadJson.status + ' ' + JSON.stringify(snippetBadJson.body) + ')');
const snippetTooLarge = await callRoute({
  method: 'POST',
  body: JSON.stringify({ sessionId: 's1', padding: 'x'.repeat(17 * 1024) }),
}, snippetRoute);
assert(snippetTooLarge.status === 413 && snippetTooLarge.body && snippetTooLarge.body.reason === 'body-too-large',
  'an oversized snippet request is refused with 413 (got ' + snippetTooLarge.status + ' ' + JSON.stringify(snippetTooLarge.body) + ')');
const snippetNoService = await callRoute({
  method: 'POST',
  body: JSON.stringify({ sessionId: 's1' }),
}, snippetRoute);
assert(snippetNoService.status === 200 && snippetNoService.body && snippetNoService.body.ok === true &&
  snippetNoService.body.text === '',
  'without sessionQuery the snippet route answers 200 with empty text (got ' + snippetNoService.status + ' ' + JSON.stringify(snippetNoService.body) + ')');
const snippetReads = [];
ctx.get = (name) => name === 'sessionQuery' ? {
  readSession(sessionId) {
    snippetReads.push(sessionId);
    if (sessionId === 'broken') throw new Error('unreadable');
    if (sessionId !== 's1') return Promise.resolve({ events: [] });
    return Promise.resolve({
      events: [{
        type: 'assistant/message',
        data: { message: { content: [{ type: 'text', text: 'first line\nsecond line' }] } },
      }],
    });
  },
} : undefined;
const snippetOk = await callRoute({
  method: 'POST',
  body: JSON.stringify({ sessionId: 's1' }),
}, snippetRoute);
assert(snippetOk.status === 200 && snippetOk.body && snippetOk.body.ok === true &&
  snippetOk.body.text === 'first line second line',
  'the snippet route returns the last reply as one line (got ' + snippetOk.status + ' ' + JSON.stringify(snippetOk.body) + ')');
assert(snippetReads.length === 1 && snippetReads[0] === 's1',
  'the snippet route reads the session named in the request (saw ' + JSON.stringify(snippetReads) + ')');
const snippetEmpty = await callRoute({
  method: 'POST',
  body: JSON.stringify({ sessionId: 's2' }),
}, snippetRoute);
assert(snippetEmpty.status === 200 && snippetEmpty.body && snippetEmpty.body.text === '',
  'a session without a reply yields empty text (got ' + snippetEmpty.status + ' ' + JSON.stringify(snippetEmpty.body) + ')');
const snippetBroken = await callRoute({
  method: 'POST',
  body: JSON.stringify({ sessionId: 'broken' }),
}, snippetRoute);
assert(snippetBroken.status === 200 && snippetBroken.body && snippetBroken.body.text === '',
  'a throwing reader yields empty text instead of an error (got ' + snippetBroken.status + ' ' + JSON.stringify(snippetBroken.body) + ')');
const snippetMissingId = await callRoute({ method: 'POST', body: JSON.stringify({}) }, snippetRoute);
assert(snippetMissingId.status === 200 && snippetMissingId.body && snippetMissingId.body.text === '',
  'a missing sessionId yields empty text (got ' + snippetMissingId.status + ' ' + JSON.stringify(snippetMissingId.body) + ')');
console.log('host snippet route OK: exact, POST-only, gated, local reply excerpt, failures yield empty text');

// The gate: the route answers plain HTTP on the host port, and a DNS-rebinding
// page reaches that port while looking same-origin to the browser, so it can
// send any header. Only the peer address, the Host header and an agreeing
// Origin distinguish it.
const required = { 'x-dsh-notify-me-focus': 'focus' };
const foreignHost = await callRoute({ method: 'POST', headers: Object.assign({ host: 'evil.example' }, required) });
assert(foreignHost.status === 403 && foreignHost.body && foreignHost.body.reason === 'bad-host',
  'a foreign Host is refused before the header even matters (got ' + foreignHost.status + ' ' + JSON.stringify(foreignHost.body) + ')');
const foreignPeer = await callRoute({ method: 'POST', remoteAddress: '10.0.0.5', headers: required });
assert(foreignPeer.status === 403 && foreignPeer.body && foreignPeer.body.reason === 'bad-remote',
  'a non-loopback peer is refused (got ' + foreignPeer.status + ' ' + JSON.stringify(foreignPeer.body) + ')');
const foreignOrigin = await callRoute({
  method: 'POST',
  headers: Object.assign({ origin: 'http://evil.example' }, required),
});
assert(foreignOrigin.status === 403 && foreignOrigin.body && foreignOrigin.body.reason === 'cross-origin',
  'a cross-site Origin is refused (got ' + foreignOrigin.status + ' ' + JSON.stringify(foreignOrigin.body) + ')');
const sameOrigin = await callRoute({
  method: 'POST',
  headers: Object.assign({ origin: 'http://127.0.0.1:3080' }, required),
});
assert(sameOrigin.status === 501,
  'a same-origin page passes the gate and then gets the plain 501 (got ' + sameOrigin.status + ')');
const wrongPort = await callRoute({
  method: 'POST',
  headers: Object.assign({ origin: 'http://127.0.0.1:9999' }, required),
});
assert(wrongPort.status === 403 && wrongPort.body && wrongPort.body.reason === 'cross-origin',
  'an Origin on another port counts as cross-origin (got ' + wrongPort.status + ' ' + JSON.stringify(wrongPort.body) + ')');
// A listener bound to a concrete LAN interface: the shell dials that address,
// so the peer and Host are the bind IP. A remote client's peer never is.
const bindSelf = await callRoute({
  method: 'POST',
  remoteAddress: '192.168.1.5',
  headers: Object.assign({ host: '192.168.1.5:3080', origin: 'http://192.168.1.5:3080' }, required),
});
assert(bindSelf.status === 501,
  'a self-addressed bind address passes the gate, got ' + bindSelf.status + ' ' + JSON.stringify(bindSelf.body));
const bindForeignPeer = await callRoute({
  method: 'POST',
  remoteAddress: '192.168.1.50',
  headers: Object.assign({ host: '192.168.1.5:3080' }, required),
});
assert(bindForeignPeer.status === 403 && bindForeignPeer.body && bindForeignPeer.body.reason === 'bad-remote',
  'a LAN client cannot borrow the bind address (got ' + bindForeignPeer.status + ' ' + JSON.stringify(bindForeignPeer.body) + ')');
const bindForeignHost = await callRoute({
  method: 'POST',
  remoteAddress: '192.168.1.5',
  headers: Object.assign({ host: 'evil.example' }, required),
});
assert(bindForeignHost.status === 403 && bindForeignHost.body && bindForeignHost.body.reason === 'bad-host',
  'a self-addressed peer with a foreign Host is still refused (got ' + bindForeignHost.status + ')');
const bindCrossOrigin = await callRoute({
  method: 'POST',
  remoteAddress: '192.168.1.5',
  headers: Object.assign({ host: '192.168.1.5:3080', origin: 'http://evil.example' }, required),
});
assert(bindCrossOrigin.status === 403 && bindCrossOrigin.body && bindCrossOrigin.body.reason === 'cross-origin',
  'a cross-site Origin is refused on the bind path too (got ' + bindCrossOrigin.status + ')');

const preflight = await callRoute({
  method: 'OPTIONS',
  headers: { host: 'evil.example', origin: 'http://evil.example' },
});
assert(preflight.status === 405,
  'a preflight is answered 405 and never with CORS headers (got ' + preflight.status + ')');

// The composition's connection fence runs before the payload when the host
// exposes it: the call is DSH's own `requestRejection` (Host/Origin fence plus
// browser authentication), and its status is relayed verbatim. It runs after the
// method check, exactly where the plugin gate it replaces used to sit. A host
// without the service (the stand-in above, older DSH, the tests) falls back to
// the plugin gate that the cases above pin.
const seeing = [];
ctx.get = (name) => name === 'connection' ? {
  requestRejection(req) {
    seeing.push(req.method);
    if (req.headers['x-test-forbidden']) return 403;
    if (req.headers['x-test-unauthorized']) return 401;
    return undefined;
  },
} : undefined;
const deniedUntrusted = await callRoute({ method: 'GET', headers: { 'x-test-forbidden': '1' } });
assert(deniedUntrusted.status === 403 && deniedUntrusted.body && deniedUntrusted.body.reason === 'untrusted',
  'a connection 403 is relayed as untrusted (got ' + deniedUntrusted.status + ' ' + JSON.stringify(deniedUntrusted.body) + ')');
const deniedUnauthenticated = await callRoute({ method: 'GET', headers: { 'x-test-unauthorized': '1' } });
assert(deniedUnauthenticated.status === 401 && deniedUnauthenticated.body && deniedUnauthenticated.body.reason === 'unauthenticated',
  'a connection 401 is relayed as unauthenticated (got ' + deniedUnauthenticated.status + ' ' + JSON.stringify(deniedUnauthenticated.body) + ')');
const admittedProbe = await callRoute({ method: 'GET' });
assert(admittedProbe.status === 200,
  'an admitted request continues to the route probe (got ' + admittedProbe.status + ')');
assert(seeing.length === 3, 'every request consults connection.requestRejection first (saw ' + seeing.length + ')');
const admittedForeign = await callRoute({ method: 'POST', headers: { host: 'evil.example' } });
assert(admittedForeign.status === 403 && admittedForeign.body && admittedForeign.body.reason === 'bad-host',
  'the plugin gate still runs after admission (got ' + admittedForeign.status + ' ' + JSON.stringify(admittedForeign.body) + ')');
console.log('host route admission OK: connection 401/403 relayed, admitted requests still gated');

// Point the route at a stand-in script: this is the test hook that turns the
// desktop path on inside a plain Node process.
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-notify-me-focus-'));
const focusScript = path.join(tempDir, 'temp-focus-win.ps1');
const missScript = path.join(tempDir, 'temp-focus-miss.ps1');
try {
  process.env.DSH_NOTIFY_ME_FOCUS_SCRIPT = focusScript;
  const forbidden = await callRoute({ method: 'POST', headers: {} });
  assert(forbidden.status === 403, 'a POST without the page header is refused with 403 (got ' + forbidden.status + ')');

  if (process.platform === 'win32') {
    fs.writeFileSync(focusScript, 'Write-Output "DETAIL=stub-ok"\nWrite-Output "FOCUSED=1"\n', 'utf8');
    fs.writeFileSync(missScript, 'Write-Output "FOCUSED=0"\n', 'utf8');

    const raised = await callRoute({ method: 'POST', headers: required });
    assert(raised.status === 200 && raised.body && raised.body.focused === true,
      'a script reporting FOCUSED=1 answers 200 focused:true (got ' + raised.status + ' ' + JSON.stringify(raised.body) + ')');
    assert(raised.body.detail === 'stub-ok', 'the script DETAIL line is surfaced, got ' + raised.body.detail);

    await sleep(450); // outside the coalescing window
    process.env.DSH_NOTIFY_ME_FOCUS_SCRIPT = missScript;
    const missed = await callRoute({ method: 'POST', headers: required });
    assert(missed.status === 202 && missed.body && missed.body.focused === false,
      'a script reporting FOCUSED=0 answers 202 focused:false (got ' + missed.status + ' ' + JSON.stringify(missed.body) + ')');
    console.log('host route OK: exact path, probe, 403/405/501 refusals, and both script verdicts');
  } else {
    const err = await callRoute({ method: 'POST', headers: required });
    assert(err.status === 202 && err.body && err.body.focused === false,
      'a spawn that cannot run answers 202 focused:false (got ' + err.status + ' ' + JSON.stringify(err.body) + ')');
    console.log('host route OK: exact path, probe, 403/405/501 refusals, non-fatal spawn failure');
  }
} finally {
  delete process.env.DSH_NOTIFY_ME_FOCUS_SCRIPT;
  fs.rmSync(tempDir, { recursive: true, force: true });
}

// The compiled helper is the fast path the route prefers (#77): build it into a
// scratch profile, then drive the route with it. A machine without csc.exe
// reports null and the script above is what users get; both outcomes are valid,
// silently shipping a broken preference is not.
if (process.platform === 'win32') {
  const focusHost = await import(pathToFileURL(path.join(ROOT, 'lib', 'win-focus-host.js')).href);
  const scratchProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-notify-me-focus-bin-'));
  const realLocalAppData = process.env.LOCALAPPDATA;
  const realElectron = Object.getOwnPropertyDescriptor(process.versions, 'electron');
  process.env.LOCALAPPDATA = scratchProfile;
  process.env.DSH_NOTIFY_ME_FOCUS_PID = '2147483';
  Object.defineProperty(process.versions, 'electron', { value: 'test', configurable: true, writable: true });
  try {
    assert(focusHost.focusHostPath() === null, 'no helper is reported before the first build');
    const built = await focusHost.ensureFocusHost();
    assert(built === null || fs.existsSync(built), 'a reported helper exists on disk, got ' + built);
    if (built !== null) {
      await sleep(450); // outside the coalescing window left by the script cases
      const viaHelper = await callRoute({ method: 'POST', headers: required });
      assert(viaHelper.status === 200 || viaHelper.status === 202,
        'the route answers with the compiled helper (got ' + viaHelper.status + ' ' + JSON.stringify(viaHelper.body) + ')');
      assert(typeof viaHelper.body.detail === 'string' && !viaHelper.body.detail.startsWith('spawn'),
        'the helper printed a DETAIL line, got ' + JSON.stringify(viaHelper.body.detail));
      console.log('focus helper OK: built once, answers the route with DETAIL: ' + viaHelper.body.detail);
    } else {
      console.log('focus helper skipped: csc.exe unavailable, the PowerShell fallback answers');
    }
  } finally {
    if (realLocalAppData === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = realLocalAppData;
    delete process.env.DSH_NOTIFY_ME_FOCUS_PID;
    if (realElectron === undefined) delete process.versions.electron;
    else Object.defineProperty(process.versions, 'electron', realElectron);
    fs.rmSync(scratchProfile, { recursive: true, force: true });
  }
}

// The toast icon (issue #66): a plain static PNG the notification platform
// fetches by URL. It carries no session data, so it is served without the focus
// route's gate — the platform's image fetch sends no page headers to match.
function callIcon(spec) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 0,
      headers: {},
      writeHead(status, headers) { this.statusCode = status; this.headers = headers || {}; },
      setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
      end(payload) { resolve({ status: this.statusCode, headers: this.headers, bytes: payload }); },
    };
    const req = {
      method: spec.method,
      headers: Object.assign({ host: '127.0.0.1:3080' }, spec.headers || {}),
      socket: { remoteAddress: spec.remoteAddress || '127.0.0.1' },
      resume() {},
    };
    try {
      const out = iconRoute.handler(req, res);
      if (out && typeof out.catch === 'function') out.catch((e) => resolve({ error: String(e) }));
    } catch (e) { resolve({ error: String(e) }); }
  });
}

const icon = await callIcon({ method: 'GET' });
assert(icon.status === 200, 'the icon route answers 200 (got ' + icon.status + ')');
assert(Buffer.isBuffer(icon.bytes) || typeof icon.bytes === 'string', 'the icon body is bytes');
const iconBytes = Buffer.from(icon.bytes);
assert(iconBytes.length > 100, 'the icon has real bytes, got ' + iconBytes.length);
assert(iconBytes[0] === 0x89 && iconBytes[1] === 0x50 && iconBytes[2] === 0x4e && iconBytes[3] === 0x47,
  'the icon body is a PNG');
assert(String(icon.headers['content-type']).indexOf('image/png') === 0,
  'the icon is served as image/png, got ' + icon.headers['content-type']);
assert(Number(icon.headers['content-length']) === iconBytes.length,
  'the content-length matches the body, got ' + icon.headers['content-length']);
assert(String(icon.headers['cache-control'] || '').indexOf('max-age') !== -1, 'the icon is cacheable');
assert(String(icon.headers['x-content-type-options'] || '') === 'nosniff', 'the icon is sent with nosniff');
// No gate: the platform fetches the image itself, with none of the page's headers.
assert(icon.status === 200, 'a request without the page header still gets the icon');

const head = await callIcon({ method: 'HEAD' });
assert(head.status === 200 && !head.bytes && Number(head.headers['content-length']) === iconBytes.length,
  'HEAD answers the headers without the body');

const iconPost = await callIcon({ method: 'POST' });
assert(iconPost.status === 405, 'a POST to the icon route answers 405 (got ' + iconPost.status + ')');
console.log('host icon route OK: PNG bytes, content-type/length, cacheable, HEAD without body, 405');
