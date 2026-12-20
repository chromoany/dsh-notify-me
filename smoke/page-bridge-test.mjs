// Page-bridge route test: the route the page probes on every load and every
// minute, and the pivot the page/host dedupe hangs on.
//
// Why its own file: this route decides whether the page heartbeats at all (it
// only does when `hostFallback.enabled` is true) and its lease is what keeps
// the host quiet while a page is open. Both answers are read by lib/client.js,
// so a wrong shape here is a silent duplicate-notification bug rather than a
// visible failure — the kind of thing only a test can pin.
//
// What is pinned here: the default composition answers the probe with a
// bodyless 204 (and a POST with 404) without registering anything else or
// subscribing to the session feed, the GET status shape once a module is on,
// the heartbeat POST and its lease, `alive:false`, the intent-header refusal,
// the shared gate including the `allowedOrigins`-derived `Host` a tunnel needs,
// the body limits, and that the reported language follows the heartbeat.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const BRIDGE = '/__dsh-notify-me/host-bridge';
const RELAY = '/__dsh-notify-me/relay/test-token';
const PKG_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function assert(cond, msg) { if (!cond) throw new Error('ASSERT FAILED: ' + msg); }

const host = await import(pathToFileURL(path.join(ROOT, 'lib', 'index.js')).href);

// Minimal cordis stand-in, the same shape smoke/host-route-test.mjs uses:
// apply() asks for a webServer service, an effect() and (only when a patch
// module is enabled) the session event feed.
function boot(config) {
  const routes = [];
  const subscriptions = [];
  const warnings = [];
  const effect = (fn) => {
    const off = fn();
    return () => { if (typeof off === 'function') off(); };
  };
  const ctx = {
    logger: { info() {}, warn(message) { warnings.push(String(message)); } },
    on(type, fn) { subscriptions.push({ type, fn }); return () => {}; },
    effect,
    inject(_services, cb) {
      cb({
        effect,
        webServer: {
          // A listener bound to one concrete LAN interface, as in the focus
          // route test: the gate reads it so the shell's self-addressed request
          // still passes.
          host: '192.168.1.5',
          register(route) {
            routes.push(route);
            return () => { const i = routes.indexOf(route); if (i !== -1) routes.splice(i, 1); };
          },
        },
      });
    },
  };
  host.apply(ctx, config);
  return { routes, subscriptions, warnings };
}

function routeAt(routes, routePath) {
  const route = routes.find((candidate) => candidate.path === routePath);
  assert(route !== undefined, 'a route is registered at ' + routePath + ' (got ' + routes.map((r) => r.path).join(', ') + ')');
  assert(route.kind === 'exact', 'the route at ' + routePath + ' is exact, got ' + route.kind);
  return route;
}

// Drive one route with the globals the handlers touch. A body is delivered on
// the next macrotask, which is after the handler attached its stream listeners.
function call(route, spec) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('route did not answer: ' + spec.method + ' ' + route.path)), 3000);
    let settled = false;
    const done = (value) => { if (!settled) { settled = true; clearTimeout(timer); resolve(value); } };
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
      socket: { remoteAddress: spec.remoteAddress || '127.0.0.1', encrypted: spec.encrypted === true },
      on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); return req; },
      resume() {},
    };
    setImmediate(() => {
      if (spec.body !== undefined) for (const fn of listeners.data || []) fn(Buffer.from(spec.body));
      for (const fn of listeners.end || []) fn();
    });
    try {
      const out = route.handler(req, res);
      if (out && typeof out.catch === 'function') out.catch((e) => done({ error: String(e) }));
    } catch (e) { done({ error: String(e) }); }
  });
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-notify-me-bridge-'));
const credFile = path.join(tempDir, 'gateway.json');
fs.writeFileSync(credFile, JSON.stringify({ user: 'u', password: 'p' }), { mode: 0o600 });

try {
  // 1) A bare install gains exactly one thing: the probe route answers. The page
  //    polls this path regardless, so a 204 keeps each poll out of DevTools'
  //    failed-request list while telling the page what the missing route did.
  //    204 has no body, no lease and no relay path; the POST has no lease to
  //    renew and stays a 404.
  for (const config of [undefined, {}, { gateway: { target: 'https://gw.example/hook' } }, { hostFallback: { enabled: false } }]) {
    const dflt = boot(config);
    const label = JSON.stringify(config);
    assert(dflt.routes.length === 4, 'a disabled composition registers the focus, snippet, icon and bridge routes (got ' + dflt.routes.length + ' for ' + label + ')');
    assert(dflt.routes[0].path === host.FOCUS_ROUTE, 'that first route is the focus route');
    assert(dflt.routes[1].path === host.REPLY_SNIPPET_ROUTE, 'the second is the reply-snippet route');
    assert(dflt.routes[2].path === host.ICON_ROUTE, 'the third is the notification icon, which needs no gateway');
    assert(dflt.routes[3].path === BRIDGE, 'the fourth is the always-answered page bridge');
    assert(dflt.subscriptions.length === 0, 'a disabled composition subscribes to no session events');
    assert(dflt.warnings.length === 0, 'a disabled composition warns about nothing (got ' + JSON.stringify(dflt.warnings) + ')');

    const bridge = routeAt(dflt.routes, BRIDGE);
    const probe = await call(bridge, { method: 'GET' });
    assert(probe.status === 204, 'a disabled bridge answers the GET probe with 204 for ' + label + ' (got ' + probe.status + ')');
    assert(probe.body === null, 'the 204 carries no body for ' + label + ' (got ' + JSON.stringify(probe.body) + ')');
    assert(probe.headers['cache-control'] === 'no-store', 'the 204 is not cached for ' + label);
    const head = await call(bridge, { method: 'HEAD' });
    assert(head.status === 204, 'the HEAD probe is answered the same way for ' + label + ' (got ' + head.status + ')');
    const beat = await call(bridge, { method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' }, body: '{"alive":true}' });
    assert(beat.status === 404 && beat.body && beat.body.reason === 'bridge-disabled',
      'a POST to a disabled bridge is 404 bridge-disabled for ' + label + ' (got ' + beat.status + ' ' + JSON.stringify(beat.body) + ')');
    const put = await call(bridge, { method: 'PUT' });
    assert(put.status === 405, 'another method is still 405 for ' + label + ' (got ' + put.status + ')');

    // The no-bridge verdict is served before the gate on purpose: a
    // tunnel-fronted default install has a public Host and no allowedOrigins
    // entry, and the page reads a gate refusal as a fault it cannot fix.
    const tunnel = await call(bridge, { method: 'GET', headers: { host: 'notify.example.com' } });
    assert(tunnel.status === 204, 'a foreign Host still gets the quiet 204 for ' + label + ' (got ' + tunnel.status + ')');
  }

  // 2) The status GET the page reads to decide whether to heartbeat.
  const fallbackOnly = boot({
    hostFallback: { enabled: true, target: 'https://gw.example/hook', credentialsFile: credFile, pageLeaseMs: 400 },
  });
  assert(fallbackOnly.routes.length === 5,
    'hostFallback adds the bridge and health routes only, next to focus, snippet and icon (got ' + fallbackOnly.routes.map((r) => r.path).join(', ') + ')');
  assert(fallbackOnly.subscriptions.filter((s) => s.type === 'session/event').length === 1,
    'hostFallback subscribes to the session feed once');

  const bridge = routeAt(fallbackOnly.routes, BRIDGE);
  const status = await call(bridge, { method: 'GET' });
  assert(status.status === 200 && status.body && status.body.ok === true,
    'the GET probe answers 200 ok (got ' + status.status + ' ' + JSON.stringify(status.body) + ')');
  assert(status.body.version === PKG_VERSION, 'the probe reports the package version ' + PKG_VERSION + ', got ' + status.body.version);
  assert(Array.isArray(status.body.features) && status.body.features.indexOf('page-bridge') !== -1,
    'features always name page-bridge (got ' + JSON.stringify(status.body.features) + ')');
  assert(status.body.features.indexOf('host-fallback') !== -1, 'features name the enabled host fallback');
  assert(status.body.features.indexOf('relay') === -1, 'features do not name a disabled relay');
  assert(status.body.hostFallback.enabled === true && status.body.hostFallback.leaseMs === 400,
    'hostFallback reports enabled and the configured lease (got ' + JSON.stringify(status.body.hostFallback) + ')');
  assert(status.body.relay.enabled === false && status.body.relay.path === null,
    'a disabled relay reports no path (got ' + JSON.stringify(status.body.relay) + ')');
  assert(status.body.language === 'zh', 'with no heartbeat the language is zh (got ' + status.body.language + ')');
  assert(status.body.page.alive === false && status.body.page.ageMs === null,
    'with no heartbeat the page is not alive and has no age (got ' + JSON.stringify(status.body.page) + ')');
  assert(status.body.page.external === undefined,
    'the status reports nothing about the page push switches (got ' + JSON.stringify(status.body.page) + ')');

  // 3) The heartbeat, and the lease it renews.
  // A heartbeat carries three things: whether a page is open, the language it is
  // showing, and the sessions the user muted (the host's fallback has to stay
  // quiet for those too). The page's own push switches stay out of it — the
  // host's rule is "push while no page is open", full stop.
  const beat = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ alive: true, language: 'en', muted: ['sess-a', 'sess-b'] }),
  });
  assert(beat.status === 200 && beat.body && beat.body.ok === true,
    'a heartbeat with the intent header answers 200 (got ' + beat.status + ' ' + JSON.stringify(beat.body) + ')');
  assert(typeof beat.body.leaseUntil === 'number' && beat.body.leaseUntil > Date.now(),
    'the heartbeat answers the instant the lease runs to (got ' + beat.body.leaseUntil + ')');
  const afterBeat = await call(bridge, { method: 'GET' });
  assert(afterBeat.body.page.alive === true, 'a fresh heartbeat makes the page alive');
  assert(typeof afterBeat.body.page.ageMs === 'number' && afterBeat.body.page.ageMs < 2000,
    'the age is the time since that heartbeat (got ' + afterBeat.body.page.ageMs + ')');
  assert(afterBeat.body.language === 'en', 'the reported language follows the heartbeat (got ' + afterBeat.body.language + ')');

  // A junk mute list is ignored, not forwarded and not fatal: the page is only
  // ever one version ahead of the host, and a bad field must not take the beat.
  const junkMute = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ alive: true, muted: 'nope' }),
  });
  assert(junkMute.status === 200 && junkMute.body.ok === true,
    'a non-array mute list is ignored (got ' + junkMute.status + ' ' + JSON.stringify(junkMute.body) + ')');
  const manyMute = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ alive: true, muted: new Array(900).fill('sess-x') }),
  });
  assert(manyMute.status === 200 && manyMute.body.ok === true,
    'an oversized mute list is still accepted (got ' + manyMute.status + ' ' + JSON.stringify(manyMute.body) + ')');

  // A half-written switch report is ignored rather than half-applied: an
  // `external` object missing a field must not read as "forwarding off", which
  // would silently mute a fallback the operator configured.
  const junkExternal = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ alive: true, external: { enabled: false } }),
  });
  assert(junkExternal.status === 200 && junkExternal.body.ok === true,
    'an incomplete switch report is accepted and ignored (got ' + junkExternal.status + ')');
  const stringExternal = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ alive: true, external: 'nope' }),
  });
  assert(stringExternal.status === 200, 'a non-object switch report is ignored (got ' + stringExternal.status + ')');

  // Lease expiry is what hands delivery back to the host.
  await sleep(450);
  const expired = await call(bridge, { method: 'GET' });
  assert(expired.body.page.alive === false, 'an expired lease reports the page as gone');
  assert(expired.body.page.ageMs >= 400, 'the age keeps counting past the lease (got ' + expired.body.page.ageMs + ')');

  // 4) `alive:false` on pagehide releases the lease immediately.
  await call(bridge, { method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' }, body: JSON.stringify({ alive: true }) });
  assert((await call(bridge, { method: 'GET' })).body.page.alive === true, 'the lease is fresh again before the release');
  await call(bridge, { method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' }, body: JSON.stringify({ alive: false }) });
  assert((await call(bridge, { method: 'GET' })).body.page.alive === false, 'alive:false releases the lease before it expires');

  // An empty body is a bare "I am here": every heartbeat field is optional.
  const bare = await call(bridge, { method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' }, body: '' });
  assert(bare.status === 200 && bare.body.ok === true, 'an empty heartbeat body is accepted (got ' + bare.status + ')');
  assert((await call(bridge, { method: 'GET' })).body.page.alive === true, 'an empty heartbeat still renews the lease');

  // 5) Refusals. The intent header is not the gate, but a POST without it is
  // not a heartbeat either.
  const noHeader = await call(bridge, { method: 'POST', body: JSON.stringify({ alive: true }) });
  assert(noHeader.status === 403 && noHeader.body.reason === 'forbidden',
    'a heartbeat without the intent header is refused (got ' + noHeader.status + ' ' + JSON.stringify(noHeader.body) + ')');
  const wrongHeader = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'nope' },
    body: JSON.stringify({ alive: true }),
  });
  assert(wrongHeader.status === 403, 'a heartbeat with the wrong intent value is refused (got ' + wrongHeader.status + ')');

  const foreignPeer = await call(bridge, { method: 'GET', remoteAddress: '10.0.0.5' });
  assert(foreignPeer.status === 403 && foreignPeer.body.reason === 'bad-remote',
    'a non-loopback peer is refused (got ' + foreignPeer.status + ' ' + JSON.stringify(foreignPeer.body) + ')');
  const foreignHost = await call(bridge, { method: 'GET', headers: { host: 'evil.example' } });
  assert(foreignHost.status === 403 && foreignHost.body.reason === 'bad-host',
    'a foreign Host is refused (got ' + foreignHost.status + ' ' + JSON.stringify(foreignHost.body) + ')');
  const foreignOrigin = await call(bridge, { method: 'GET', headers: { origin: 'http://evil.example' } });
  assert(foreignOrigin.status === 403 && foreignOrigin.body.reason === 'cross-origin',
    'a cross-site Origin is refused (got ' + foreignOrigin.status + ' ' + JSON.stringify(foreignOrigin.body) + ')');
  const wrongVerb = await call(bridge, { method: 'DELETE' });
  assert(wrongVerb.status === 405 && wrongVerb.body.reason === 'method-not-allowed',
    'an unsupported verb answers 405 (got ' + wrongVerb.status + ')');

  // 6) A tunnel or reverse proxy sends the public name, which the gate accepts
  // only when the config lists that origin.
  const tunnel = boot({
    allowedOrigins: ['https://dsh.example.com'],
    relay: { enabled: true, path: RELAY, target: 'https://gw.example/hook', credentialsFile: credFile },
  });
  const tunnelBridge = routeAt(tunnel.routes, BRIDGE);
  const tunnelStatus = await call(tunnelBridge, {
    method: 'GET',
    headers: { host: 'dsh.example.com', origin: 'https://dsh.example.com' },
  });
  assert(tunnelStatus.status === 200 && tunnelStatus.body.ok === true,
    'an allow-listed public Host passes the gate (got ' + tunnelStatus.status + ' ' + JSON.stringify(tunnelStatus.body) + ')');
  assert(tunnelStatus.body.relay.enabled === true && tunnelStatus.body.relay.path === RELAY,
    'the relay path is reported so the page can show it (got ' + JSON.stringify(tunnelStatus.body.relay) + ')');
  assert(tunnelStatus.body.features.indexOf('relay') !== -1, 'features name the enabled relay');
  const strayHost = await call(tunnelBridge, { method: 'GET', headers: { host: 'other.example', origin: 'https://other.example' } });
  assert(strayHost.status === 403 && strayHost.body.reason === 'bad-host',
    'a public name nobody allow-listed is still refused (got ' + strayHost.status + ' ' + JSON.stringify(strayHost.body) + ')');
  const proxyRewrittenHost = await call(tunnelBridge, {
    method: 'GET',
    headers: { host: '127.0.0.1:3080', origin: 'https://dsh.example.com' },
  });
  assert(proxyRewrittenHost.status === 200,
    'an allow-listed Origin passes even when a proxy rewrote Host (got ' + proxyRewrittenHost.status + ')');

  // 7) Body limits.
  const badJson = await call(bridge, { method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' }, body: 'not json{' });
  assert(badJson.status === 400 && badJson.body.reason === 'invalid-json',
    'a malformed heartbeat is refused with 400 (got ' + badJson.status + ' ' + JSON.stringify(badJson.body) + ')');
  const listBody = await call(bridge, { method: 'POST', headers: { 'x-dsh-notify-me-page': 'bridge' }, body: '[1,2]' });
  assert(listBody.status === 400 && listBody.body.reason === 'invalid-json',
    'a heartbeat that is not an object is refused with 400 (got ' + listBody.status + ')');
  const huge = await call(bridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ language: 'zh', padding: 'x'.repeat(17 * 1024) }),
  });
  assert(huge.status === 413 && huge.body.reason === 'body-too-large',
    'a heartbeat over 16KB is refused with 413 (got ' + huge.status + ' ' + JSON.stringify(huge.body) + ')');

  // 8) The lease is off when the config says so: coordination disabled means
  // the host never believes the page is there, which is the documented
  // debugging mode.
  const uncoordinated = boot({
    hostFallback: { enabled: true, target: 'https://gw.example/hook', credentialsFile: credFile, pageLeaseMs: 0 },
  });
  const uncoordinatedBridge = routeAt(uncoordinated.routes, BRIDGE);
  const offBeat = await call(uncoordinatedBridge, {
    method: 'POST',
    headers: { 'x-dsh-notify-me-page': 'bridge' },
    body: JSON.stringify({ alive: true }),
  });
  assert(offBeat.body.leaseUntil === 0, 'pageLeaseMs:0 answers a zero lease (got ' + offBeat.body.leaseUntil + ')');
  const offStatus = await call(uncoordinatedBridge, { method: 'GET' });
  assert(offStatus.body.page.alive === false,
    'pageLeaseMs:0 never reports the page as alive (got ' + JSON.stringify(offStatus.body.page) + ')');
  assert(offStatus.body.hostFallback.leaseMs === 0, 'the status reports the disabled lease');
  assert(offStatus.body.language === 'zh', 'the language still comes from the heartbeat: none yet means zh');

  // 9) The allow-list has exactly one home, and it has to widen the gate for a
  // deployment that enables only the host fallback: a tunnel hands that page's
  // heartbeat the public Host, and a refused heartbeat means the host believes
  // the page is gone and pushes a duplicate for it.
  {
    const fallbackTunnel = boot({
      allowedOrigins: ['https://dsh.example.com'],
      hostFallback: { enabled: true, target: 'https://gw.example/hook', credentialsFile: credFile },
    });
    assert(fallbackTunnel.routes.filter((r) => r.path === RELAY).length === 0, 'the relay route is not registered');
    const fallbackBridge = routeAt(fallbackTunnel.routes, BRIDGE);
    const allowed = await call(fallbackBridge, {
      method: 'GET',
      headers: { host: 'dsh.example.com', origin: 'https://dsh.example.com' },
    });
    assert(allowed.status === 200 && allowed.body.ok === true,
      'a top-level allow-list widens the gate with the relay off (got ' + allowed.status + ' ' + JSON.stringify(allowed.body) + ')');
    const beat = await call(fallbackBridge, {
      method: 'POST',
      headers: { host: 'dsh.example.com', origin: 'https://dsh.example.com', 'x-dsh-notify-me-page': 'bridge' },
      body: JSON.stringify({ alive: true }),
    });
    assert(beat.status === 200 && beat.body.leaseUntil > 0,
      'and the heartbeat through that public name is accepted (got ' + beat.status + ' ' + JSON.stringify(beat.body) + ')');
    assert((await call(fallbackBridge, { method: 'GET', headers: { host: 'dsh.example.com' } })).body.page.alive === true,
      'so the host knows the page is open');
    assert(fallbackTunnel.warnings.length === 0,
      'and that deployment warns about nothing (got ' + JSON.stringify(fallbackTunnel.warnings) + ')');
  }

  // 10) A configured path that collides with a fixed route is dropped, with a
  // warning: registering it would throw inside the web server and take the
  // focus route down with it.
  {
    const colliding = boot({
      relay: { enabled: true, path: BRIDGE, target: 'https://gw.example/hook', credentialsFile: credFile },
      hostFallback: { enabled: true, target: 'https://gw.example/hook', credentialsFile: credFile, healthPath: BRIDGE },
    });
    assert(colliding.routes.filter((r) => r.path === BRIDGE).length === 1, 'the fixed bridge route is registered exactly once');
    assert(colliding.routes.filter((r) => r.path === host.FOCUS_ROUTE).length === 1, 'and the focus route still survives');
    const collisions = colliding.warnings.filter((message) => message.indexOf('already registers') !== -1);
    assert(collisions.length === 2, 'both collisions are warned about, got ' + JSON.stringify(colliding.warnings));
    assert(colliding.routes.filter((r) => r.path === '/__dsh-notify-me/host-fallback').length === 1,
      'the health route falls back to its default path');
  }

  // 11) A portless Host means the port this connection came in on, never the
  // port the Origin's scheme would have used. The difference is a page the user
  // never opened: an http://localhost page reaching an https listener is a cross
  // origin, and reading the default off the Origin would call it same-origin.
  {
    const portGate = boot({
      allowedOrigins: ['https://localhost'],
      hostFallback: { enabled: true, target: 'https://gw.example/hook', credentialsFile: credFile },
    });
    const portBridge = routeAt(portGate.routes, BRIDGE);
    const schemeSwap = await call(portBridge, {
      method: 'GET',
      encrypted: true,
      headers: { host: 'localhost', origin: 'http://localhost' },
    });
    assert(schemeSwap.status === 403 && schemeSwap.body.reason === 'cross-origin',
      'an http Origin against an https listener is cross-origin (got ' + schemeSwap.status + ' ' + JSON.stringify(schemeSwap.body) + ')');
    const sameOrigin = await call(portBridge, {
      method: 'GET',
      encrypted: true,
      headers: { host: 'localhost', origin: 'https://localhost' },
    });
    assert(sameOrigin.status === 200, 'the matching Origin still passes (got ' + sameOrigin.status + ')');
  }

  // 12) The relay publishes the path of its own gateway endpoint, because the
  // page may only fold a target that addresses *that* endpoint: one gateway
  // usually serves several notify keys.
  {
    const withRelay = boot({
      relay: { enabled: true, path: RELAY, target: 'https://gateway.example/notify/KEY', credentialsFile: credFile },
    });
    const relayBridge = routeAt(withRelay.routes, BRIDGE);
    const relayStatus = await call(relayBridge, { method: 'GET' });
    assert(relayStatus.body.relay.upstreamHost === 'gateway.example',
      'the relay reports its upstream host (got ' + JSON.stringify(relayStatus.body.relay) + ')');
    assert(relayStatus.body.relay.upstreamPath === '/notify/KEY',
      'the relay reports its upstream path (got ' + JSON.stringify(relayStatus.body.relay) + ')');
  }

  // 13) The fallback is only reported as enabled when it can actually push: a
  // fallback with no gateway is left unmounted, and the page must not hold a
  // lease for a takeover that can never happen.
  {
    const noTarget = boot({ hostFallback: { enabled: true, credentialsFile: credFile } });
    assert(noTarget.routes.filter((r) => r.path === BRIDGE).length === 1,
      'the bridge route still exists, so the page can ask');
    const noTargetBridge = routeAt(noTarget.routes, BRIDGE);
    const noTargetStatus = await call(noTargetBridge, { method: 'GET' });
    assert(noTargetStatus.body.hostFallback.enabled === false,
      'a fallback without a gateway is not reported as enabled (got ' + JSON.stringify(noTargetStatus.body.hostFallback) + ')');
    assert(noTargetStatus.body.features.indexOf('host-fallback') === -1,
      'and features do not claim it (got ' + JSON.stringify(noTargetStatus.body.features) + ')');
    assert(noTargetStatus.body.features.indexOf('page-bridge') !== -1, 'the bridge itself is still there');
  }

  // 14) A relay without a target is likewise reported as off: the module leaves
  // the route unmounted, so a page that believed it was on would post every
  // alert to a 404 and record the gateway's silence as a refusal.
  {
    const noRelayTarget = boot({ relay: { enabled: true, path: RELAY } });
    assert(noRelayTarget.routes.filter((r) => r.path === RELAY).length === 0,
      'a relay without a gateway mounts no route');
    const noRelayBridge = routeAt(noRelayTarget.routes, BRIDGE);
    const noRelayStatus = await call(noRelayBridge, { method: 'GET' });
    assert(noRelayStatus.body.relay.enabled === false && noRelayStatus.body.relay.path === null,
      'a relay without a gateway is not reported as enabled (got ' + JSON.stringify(noRelayStatus.body.relay) + ')');
    assert(noRelayStatus.body.relay.upstreamHost === null,
      'and it publishes no upstream host (got ' + JSON.stringify(noRelayStatus.body.relay) + ')');
    assert(noRelayStatus.body.features.indexOf('relay') === -1,
      'and features do not claim it (got ' + JSON.stringify(noRelayStatus.body.features) + ')');
  }

  // 15) The presence gate the host fallback reads: a page's forward switches are
// the user's own statement, so the host obeys them — but only when the page
// actually reported a complete set. Unknown (never reported) stays open, and a
// half-written report keeps the previous answer instead of reading as "off".
  {
    const bridgeLib = await import(pathToFileURL(path.join(ROOT, 'lib', 'page-bridge.js')).href);
    const presence = bridgeLib.createPresence({ leaseMs: 60000 });
    assert(presence.externalAllowed('attention') === true && presence.externalAllowed('done') === true,
      'with no report yet both kinds stay allowed (the profile opt-in decides)');
    presence.touch({ alive: true, external: { enabled: false, attention: true, done: true } });
    assert(presence.externalAllowed('attention') === false && presence.externalAllowed('done') === false,
      'the master switch off silences both kinds');
    presence.touch({ alive: true, external: { enabled: true, attention: false, done: true } });
    assert(presence.externalAllowed('attention') === false && presence.externalAllowed('done') === true,
      'a per-kind switch only silences its own kind');
    presence.touch({ alive: true, external: { attention: true } });
    assert(presence.externalAllowed('attention') === false && presence.externalAllowed('done') === true,
      'an incomplete report keeps the previous answer (got ' + JSON.stringify(presence.snapshot().external) + ')');
    assert(presence.snapshot().external.enabled === true,
      'the snapshot exposes the switches, got ' + JSON.stringify(presence.snapshot().external));
    // The release must not forget them: it is the moment the host takes over.
    presence.touch({ alive: false, external: { enabled: false, attention: true, done: true } });
    assert(presence.isAlive() === false && presence.externalAllowed('done') === false,
      'the switches survive the page release');
    // The reply-finished policy rides the same heartbeat: "never" silences the
    // host fallback's turn/end too, and an older page that never reports the
    // field keeps the pre-policy behaviour (alerts allowed).
    assert(presence.doneAlertsAllowed() === true, 'with no policy report yet the host may alert on turn/end');
    presence.touch({ alive: false, donePolicy: 'never' });
    assert(presence.doneAlertsAllowed() === false && presence.snapshot().donePolicy === 'never',
      'the never policy reaches the host through the heartbeat (got ' + JSON.stringify(presence.snapshot()) + ')');
    presence.touch({ alive: false, donePolicy: 'bogus' });
    assert(presence.doneAlertsAllowed() === false,
      'an unknown policy keeps the previous answer (got ' + JSON.stringify(presence.snapshot()) + ')');
    presence.touch({ alive: false });
    assert(presence.doneAlertsAllowed() === false, 'a beat without the policy field keeps the previous answer');
    presence.touch({ alive: false, donePolicy: 'smart' });
    assert(presence.doneAlertsAllowed() === true, 'a later policy replaces never, got ' + presence.snapshot().donePolicy);
  }

  // 16) Traditional Chinese is a language of its own on both sides: the page
  // reports it in the heartbeat (so a host-side fallback alert follows the
  // script the user reads), and the host's own word table has a zh-TW column
  // instead of falling back to Simplified.
  {
    const bridgeLib = await import(pathToFileURL(path.join(ROOT, 'lib', 'page-bridge.js')).href);
    const twBeat = await call(bridge, {
      method: 'POST',
      headers: { 'x-dsh-notify-me-page': 'bridge' },
      body: JSON.stringify({ alive: true, language: 'zh-TW' }),
    });
    assert(twBeat.status === 200 && twBeat.body && twBeat.body.ok === true,
      'a zh-TW heartbeat is accepted (got ' + twBeat.status + ' ' + JSON.stringify(twBeat.body) + ')');
    const twStatus = await call(bridge, { method: 'GET' });
    assert(twStatus.body.language === 'zh-TW',
      'the reported language keeps zh-TW (got ' + twStatus.body.language + ')');
    // An unknown tag is still ignored rather than stored: the host would
    // otherwise render a language it has no words for.
    await call(bridge, {
      method: 'POST',
      headers: { 'x-dsh-notify-me-page': 'bridge' },
      body: JSON.stringify({ alive: true, language: 'fr' }),
    });
    const stillTw = await call(bridge, { method: 'GET' });
    assert(stillTw.body.language === 'zh-TW',
      'an unknown language leaves the previous one (got ' + stillTw.body.language + ')');

    const twCopy = bridgeLib.copyFor('zh-TW');
    assert(twCopy.language === 'zh-TW', 'copyFor names the zh-TW table (got ' + twCopy.language + ')');
    assert(twCopy.approval === '核准請求' && twCopy.done === '回覆完成',
      'the zh-TW table speaks Traditional (got ' + twCopy.approval + ' / ' + twCopy.done + ')');
    assert(twCopy.bodySeparator === '：', 'zh-TW keeps the full-width body separator');
    assert(bridgeLib.copyFor('zh').approval === '审批请求',
      'zh stays Simplified (got ' + bridgeLib.copyFor('zh').approval + ')');
    assert(bridgeLib.pickLanguage('auto', 'zh-TW') === 'zh-TW',
      'auto follows a page that reported zh-TW');
    assert(bridgeLib.pickLanguage('zh-TW', 'en') === 'zh-TW',
      'an explicit zh-TW config wins over the page');
    assert(bridgeLib.pickLanguage('auto', 'fr') === 'zh',
      'an unknown page language falls back to zh');
  }

  // 17) Russian is the fourth language both halves accept: a `ru` heartbeat is
  // kept instead of falling back, and the host's copy table speaks Russian for
  // an alert it has to build itself.
  {
    const bridgeLib = await import(pathToFileURL(path.join(ROOT, 'lib', 'page-bridge.js')).href);
    const ruBeat = await call(bridge, {
      method: 'POST',
      headers: { 'x-dsh-notify-me-page': 'bridge' },
      body: JSON.stringify({ alive: true, language: 'ru' }),
    });
    assert(ruBeat.status === 200 && ruBeat.body && ruBeat.body.ok === true,
      'a ru heartbeat is accepted (got ' + ruBeat.status + ' ' + JSON.stringify(ruBeat.body) + ')');
    const ruStatus = await call(bridge, { method: 'GET' });
    assert(ruStatus.body.language === 'ru',
      'the reported language keeps ru (got ' + ruStatus.body.language + ')');

    const ruCopy = bridgeLib.copyFor('ru');
    assert(ruCopy.language === 'ru', 'copyFor names the ru table (got ' + ruCopy.language + ')');
    assert(ruCopy.approval === 'Запрос на подтверждение' && ruCopy.done === 'Ответ готов',
      'the ru table speaks Russian (got ' + ruCopy.approval + ' / ' + ruCopy.done + ')');
    assert(ruCopy.bodySeparator === ': ', 'ru uses the plain body separator');
    assert(bridgeLib.pickLanguage('auto', 'ru') === 'ru',
      'auto follows a page that reported ru');
    assert(bridgeLib.pickLanguage('ru', 'zh') === 'ru',
      'an explicit ru config wins over the page');
  }

  console.log('page bridge OK: status shape, lease, refusals, tunnel Host derivation, body limits, path collisions, port semantics, inactive halves, external switches, zh-TW, ru');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
