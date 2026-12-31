// Windows approval-toast route: lib/win-toast.js.
//
// The route only exists on the packed Windows desktop shell, so this test fakes
// that environment (a `win32` platform and an `electron` version string). The
// PowerShell helper cannot reasonably run in CI, so spawn/exec are injected:
// what is pinned here is the route contract (405/403/501/400, GET actions,
// POST send/remove), the decoded toast payload, the HKCU registrations (the
// plugin's own AUMID, the activator CLSID and its LocalServer32, the stale
// protocol handler being deleted), and the token rules — single use, bound to
// one approval key, expiring.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
function assert(cond, msg) { if (!cond) throw new Error('ASSERT FAILED: ' + msg); }

const win = await import(pathToFileURL(path.join(ROOT, 'lib', 'win-toast.js')).href);
assert(win.WIN_TOAST_ROUTE === '/__dsh-notify-me/win-toast', 'WIN_TOAST_ROUTE is the path the page calls');
// The toast must not borrow the DSH shell's AUMID: that AUMID has a COM toast
// activator registered, so Windows handed every activation to DSH and the
// protocol handler never ran — the buttons only dismissed the toast (issue #41).
assert(win.AUMID === 'dsh-notify-me', "the toast posts under the plugin's own AUMID");
assert(win.AUMID !== 'electron.app.DeepSeek Harness', 'never under the DSH shell AUMID');
assert(/^\{[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}\}$/.test(win.ACTIVATOR_CLSID),
  'the activator stub is a full CLSID');
// The toast body click has to come back too: it carries dsh-notify-me://open,
// which the same COM activator records — the helper's dsh://open launch is dead
// on Windows, and the page's host-route raise is what brings a minimized or
// tray-hidden window back (issue #40).
const toastPs1 = fs.readFileSync(path.join(ROOT, 'lib', 'win-toast.ps1'), 'utf8');
assert(!toastPs1.includes('launch="dsh://open"'), 'the toast body never launches dsh://open');
assert(toastPs1.includes('launch="dsh-notify-me://open"'), 'the toast body launches our own protocol');
// An approval is the alert Windows must keep on screen (issue #53): the reminder
// scenario is the only toast shape it does not fold into Action Center after a
// few seconds. It is the approval's shape, not the generic one, and reminder
// toasts loop their sound unless told not to.
const scenarioBlock = toastPs1.slice(toastPs1.indexOf('$scenario ='), toastPs1.indexOf('$xml ='));
assert(scenarioBlock.includes('$payload.approveToken') && scenarioBlock.includes('$payload.persist')
  && scenarioBlock.includes('scenario="reminder"'),
  'an approval or a "never close" alert asks for the reminder scenario, got ' + JSON.stringify(scenarioBlock));
assert(scenarioBlock.includes('<audio loop="false"/>'), 'a reminder that keeps its sound chimes once, not forever');
assert(scenarioBlock.includes('<audio silent="true"/>'), 'a reminder with the sound off stays silent');
assert(toastPs1.includes("'<toast' + $toastStyle + $scenario + $launch"), 'the scenario attribute reaches the toast element');
// Issue #70: the page approval card puts reject on the left, so the toast
// declares it first (Windows draws the actions in order) and tints the two
// buttons apart where the shell supports it (Windows 10 19041+).
const actionsBlock = toastPs1.slice(toastPs1.indexOf('$actions ='), toastPs1.indexOf('$scenario ='));
assert(actionsBlock.includes('$payload.rejectText') && actionsBlock.includes('$payload.approveText'),
  'the approval toast has both buttons');
assert(actionsBlock.indexOf('$payload.rejectText') < actionsBlock.indexOf('$payload.approveText'),
  'the approval toast declares reject before approve (issue #70)');
assert(toastPs1.includes('hint-buttonStyle="Critical"') && toastPs1.includes('hint-buttonStyle="Success"'),
  'reject is critical and approve is success where button styles exist');
assert(toastPs1.includes('useButtonStyle="true"') && toastPs1.includes('-ge 19041'),
  'button styles are gated to Windows 10 19041+');
// Every click is a background activation into the COM server the AUMID names.
// The protocol dispatch the plugin used to ask for is not performed on every
// build (issues #41, #74), so activation never branches on the build number.
assert(toastPs1.includes(`$activationAttribute = ' activationType="background"'`),
  'the helper always activates in the background');
assert(!toastPs1.includes('comActivation'), 'the helper is not told which Windows branch it runs on');
// #109: keep the sender alive only after a successful Show on Windows 10.
const showAt = toastPs1.indexOf('$notifier.Show($toast)');
const afterShow = toastPs1.slice(showAt);
assert(showAt > 0 && /History\.Remove\([^\n]+\)\s+exit 0/.test(toastPs1.slice(0, showAt)),
  'withdrawal exits before the sender hold');
assert(/if \(\$build -ge 10240 -and \$build -lt 22000\) \{\s*\[Console\]::Out\.WriteLine\("toast-posted"\)\s*Start-Sleep -Milliseconds 1000\s*\}/.test(afterShow),
  'only Windows 10 acknowledges Show and holds the sender for one second (#109)');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-notify-me-win-'));
// mountWinToast derives its directories from %LOCALAPPDATA% on Windows; point
// that at the scratch dir so the test never touches the real profile directory.
const realLocalAppData = process.env.LOCALAPPDATA;
process.env.LOCALAPPDATA = tmp;
const psPath = path.join(tmp, 'powershell.exe');
const scriptPath = path.join(tmp, 'win-toast.ps1');
const conhostPath = path.join(tmp, 'conhost.exe');
fs.writeFileSync(psPath, '');
fs.writeFileSync(scriptPath, '');
fs.writeFileSync(conhostPath, '');
const actionsDir = path.join(tmp, 'dsh-notify-me', 'actions');
// A profile upgraded from 1.28.5 still carries the protocol handler script; the
// registration clears the key first and the file only after that.
const legacyHandler = path.join(tmp, 'dsh-notify-me', 'notify-handler.vbs');
fs.mkdirSync(path.dirname(legacyHandler), { recursive: true });
fs.writeFileSync(legacyHandler, 'stale handler');

const spawned = [];
const execCalls = [];
const killed = [];
const disposers = [];
function fakeChild(code, stderr) {
  const child = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stderr.setEncoding = () => {};
  child.killed = false;
  child.kill = () => { child.killed = true; killed.push(child); };
  process.nextTick(() => {
    if (stderr) child.stderr.emit('data', stderr);
    child.emit('close', code);
  });
  return child;
}
function fakeSpawn(bin, args, opts) {
  const child = fakeChild(0, '');
  child.pid = 4242 + spawned.length;
  spawned.push({ bin, args, opts, child });
  return child;
}
const fakeRegistry = { legacyProtocol: true, values: new Map() };
function regMissing() {
  const error = new Error('registry value not found');
  error.code = 1;
  error.stderr = 'ERROR: The system was unable to find the specified registry key or value.';
  return error;
}
// A real reg.exe redirect is encoded with the console code page (GBK on
// Chinese Windows), not UTF-8. Encode one known Chinese word in GBK so the
// value parser is exercised with a non-ASCII profile path.
function regOutputBytes(stdout) {
  if (typeof stdout !== 'string' || !stdout.includes('中文')) return stdout;
  const parts = stdout.split('中文');
  const gbk = Buffer.from([0xd6, 0xd0, 0xce, 0xc4]);
  return Buffer.concat([Buffer.from(parts[0], 'utf8'), gbk, Buffer.from(parts.slice(1).join('中文'), 'utf8')]);
}
function fakeExec(file, args, opts, cb) {
  const done = typeof cb === 'function' ? cb : opts;
  execCalls.push({ file, args, opts });
  if (file !== 'reg') {
    if (typeof done === 'function') done(null);
    return;
  }
  const op = args[0];
  if (op === 'query') {
    const key = args[1];
    if (key === 'HKCU\\Software\\Classes\\dsh-notify-me') {
      if (fakeRegistry.legacyProtocol) {
        return done(null, 'HKEY_CURRENT_USER\\Software\\Classes\\dsh-notify-me\\shell\\open\\command\r\n', '');
      }
      const missing = regMissing();
      return done(missing, '', missing.stderr);
    }
    const vi = args.indexOf('/v');
    const defaultQuery = args.includes('/ve');
    const name = defaultQuery ? '' : args[vi + 1];
    const storeKey = key + '\u0000' + name;
    if (!fakeRegistry.values.has(storeKey)) {
      const missing = regMissing();
      return done(missing, '', missing.stderr);
    }
    const label = defaultQuery ? '(默认)' : name;
    const output = 'HKEY_CURRENT_USER\\' + key.slice(18) + '\r\n    ' + label + '    REG_SZ    ' + fakeRegistry.values.get(storeKey) + '\r\n';
    return done(null, regOutputBytes(output), '');
  }
  if (op === 'add') {
    const vi = args.indexOf('/v');
    const name = vi >= 0 ? args[vi + 1] : '';
    const di = args.indexOf('/d');
    fakeRegistry.values.set(args[1] + '\u0000' + name, args[di + 1]);
    return done(null);
  }
  if (op === 'delete') {
    if (args[1] === 'HKCU\\Software\\Classes\\dsh-notify-me' && fakeRegistry.legacyProtocol) {
      fakeRegistry.legacyProtocol = false;
      return done(null);
    }
    return done(regMissing());
  }
  if (typeof done === 'function') done(null);
}
function decodePayload(call) {
  const at = call.args.indexOf('-Base64');
  return JSON.parse(Buffer.from(call.args[at + 1], 'base64').toString('utf8'));
}

function mount(config = {}, deps = {}, shared = { bindHost: undefined, allowedOrigins: [] }, logger) {
  const routes = [];
  const ctx = {
    effect(fn) {
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return () => {};
    },
    webServer: { register(route) { routes.push(route); return () => {}; } },
  };
  win.mountWinToast(ctx, config, shared, logger, {
    spawn: fakeSpawn,
    execFile: fakeExec,
    psPath: psPath,
    conhostPath: conhostPath,
    scriptPath: scriptPath,
    aumid: 'test.aumid',
    osBuild: 26200,
    ...deps,
  });
  return routes;
}

function call(handler, method, headers = {}, body, peer = '127.0.0.1') {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.headers = { host: '127.0.0.1:1', ...headers };
    req.socket = { remoteAddress: peer, localAddress: '127.0.0.1' };
    req.resume = () => {};
    const res = {
      statusCode: 0,
      headers: {},
      setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
      writeHead(status) { this.statusCode = status; return this; },
      end(payload) { resolve({ status: this.statusCode, body: String(payload ?? '') }); },
    };
    handler(req, res);
    if (body !== undefined) {
      req.emit('data', Buffer.from(body));
      req.emit('end');
    }
  });
}
function writeAction(name, url) {
  fs.mkdirSync(actionsDir, { recursive: true });
  fs.writeFileSync(path.join(actionsDir, name), url);
}
function post(handler, note) {
  return call(handler, 'POST', { 'x-dsh-notify-me-win': 'toast' }, JSON.stringify(note));
}
const HEADERS = { 'x-dsh-notify-me-win': 'toast' };
const APPROVAL = { title: 'DSH · 审批请求', body: '会话：bash', sessionId: 'sess-1', tag: 'tag-1', approvalKey: 'approval:sess-1:1', approveText: '同意', rejectText: '拒绝' };

// 1. Not the Windows desktop: no route at all, so the page keeps its own toasts.
const realPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
const realElectron = process.versions.electron;
Object.defineProperty(process, 'platform', { value: 'linux' });
assert(mount().length === 0, 'no route outside the Windows desktop host');

Object.defineProperty(process, 'platform', { value: 'win32' });
Object.defineProperty(process.versions, 'electron', { value: 'test', configurable: true, writable: true });

try {
  // 2. Disabled helper: route answers, probe says so, send refuses.
  const off = mount({ enabled: false });
  assert(off.length === 1 && off[0].kind === 'exact' && off[0].path === win.WIN_TOAST_ROUTE, 'exact route');
  const probeOff = await call(off[0].handler, 'GET');
  assert(JSON.parse(probeOff.body).enabled === false, 'a disabled helper reports enabled:false');
  assert((await post(off[0].handler, { title: 't' })).status === 501, 'POST while disabled is 501');

  // 3. Enabled helper.
  const routes = mount();
  assert(routes.length === 1, 'exactly one route');
  const handler = routes[0].handler;

  const probe = JSON.parse((await call(handler, 'GET')).body);
  assert(probe.ok === true && probe.enabled === true && Array.isArray(probe.actions) && probe.actions.length === 0,
    'the probe reports enabled:true and no actions yet');

  assert((await call(handler, 'PUT')).status === 405, 'PUT is 405');
  assert((await call(handler, 'GET', {}, undefined, '10.0.0.9')).status === 403, 'a non-loopback peer is 403');
  assert((await call(handler, 'POST', {}, '{"title":"t"}')).status === 403, 'POST without the intent header is 403');
  assert((await call(handler, 'POST', HEADERS, 'not json')).status === 400, 'a non-JSON body is 400');
  assert((await post(handler, { body: 'b' })).status === 400, 'a body without a title is 400');

  // 3a. One approval toast: protocol registered, payload carries the buttons.
  const sent = await post(handler, APPROVAL);
  const sentBody = JSON.parse(sent.body);
  assert(sent.status === 200 && sentBody.ok === true, 'an accepted approval answers 200 ok');
  assert(typeof sentBody.token === 'string' && sentBody.token.length === 32, 'the page gets a 32-hex token');
  assert(typeof sentBody.id === 'string' && sentBody.id.length <= 16, 'the history tag fits the Windows limit');
  assert(spawned.length === 2, 'a toast starts the warm activator, then the helper');
  assert(spawned[0].bin === conhostPath && spawned[0].args[0] === '--headless' && spawned[0].args.includes(psPath) &&
    spawned[0].args.some((arg) => arg.includes('win-toast-activator.ps1')) && spawned[0].opts.windowsHide === true,
    'the warm activator is started under a headless console, before the helper (#76)');
  assert(spawned[0].args.includes('-WatchPid') && spawned[0].args.includes(String(process.pid)),
    'the warm activator follows the host process so it cannot outlive it (#71)');
  assert(spawned[1].bin === psPath && spawned[1].args.includes('-File') && spawned[1].args.includes(scriptPath),
    'the helper script is the spawned file');
  const payload = decodePayload(spawned[1]);
  assert(payload.aumid === 'test.aumid', 'the AUMID reaches the helper');
  assert(payload.title === APPROVAL.title && payload.body === APPROVAL.body, 'title and body reach the helper');
  assert(payload.tag === sentBody.id && payload.session === 'sess-1', 'history tag and session reach the helper');
  assert(payload.approveToken === sentBody.token && payload.rejectToken.length === 32, 'both buttons carry tokens');
  assert(payload.approveText === '同意' && payload.rejectText === '拒绝', 'button labels reach the helper');
  assert(payload.sound === false, 'the sound flag is off unless the cue is system');
  assert(!('comActivation' in payload), 'the helper gets no activation-branch flag');
  assert(payload.persist === false, 'an approval is not a "never close" reminder');

  const firstRegCalls = execCalls.slice();
  const firstQueries = firstRegCalls.filter((c) => c.args[0] === 'query');
  const firstDeletes = firstRegCalls.filter((c) => c.args[0] === 'delete');
  const firstAdds = firstRegCalls.filter((c) => c.args[0] === 'add');
  assert(firstRegCalls.every((c) => c.file === 'reg' && c.opts && c.opts.windowsHide === true),
    'every reg.exe call runs windowless, or the registration flashes a console (#76)');
  assert(firstQueries.length === 5,
    'before writing, the first toast reads the legacy protocol key and four registration values');
  // Up to 1.28.5 a `dsh-notify-me://` handler answered the click. A stale key
  // pointing at a script nobody writes any more would raise a WSH error on the
  // next click of an old toast, so the key is deleted and the script only
  // after it — but only because this fresh profile still has the old key.
  assert(firstDeletes.length === 1
    && firstDeletes[0].args.join(' ') === 'delete HKCU\\Software\\Classes\\dsh-notify-me /f',
    'the protocol handler registered by 1.28.5 is removed once');
  assert(!fakeRegistry.legacyProtocol && !fs.existsSync(legacyHandler),
    'the stale key is gone and the stale handler script goes once its key is gone');
  assert(firstAdds.length === 4,
    'a fresh registration writes the AUMID, its activator, the icon and LocalServer32');
  const regs = firstAdds.map((c) => c.args.join(' '));
  assert(regs[0].includes('HKCU\\Software\\Classes\\AppUserModelId\\test.aumid') && regs[0].includes('DisplayName'),
    'the toast AUMID gets the display name the notification header shows');
  assert(regs[1].includes('\\test.aumid') && regs[1].includes('CustomActivator') && regs[1].includes(win.ACTIVATOR_CLSID),
    'the AUMID names the activator');
  // Issue #66: the toast header icon is read from the AUMID's IconUri, and never
  // extracted from a program — without it every toast shows a blank app mark.
  assert(regs[2].includes('IconUri') && regs[2].includes(path.join('assets', 'toast-icon.png')),
    'the AUMID names the packaged bell as its IconUri, got ' + JSON.stringify(regs[2]));
  // Issues #41 and #74: behind a stub CLSID the click is left to a protocol
  // dispatch the shell does not perform on every build. The real local server is
  // what received the click on every build measured so far.
  assert(regs[3].startsWith('add HKCU\\Software\\Classes\\CLSID\\' + win.ACTIVATOR_CLSID + '\\LocalServer32'),
    'the activator CLSID gains a LocalServer32');
  assert(regs[3].includes('win-toast-activator.ps1'), 'the local server is the activator script');
  assert(regs[3].includes(actionsDir), 'the local server is pointed at the actions directory');
  // Issue #76: DcomLaunch always allocates a console for LocalServer32. Wrapping
  // the command in `conhost --headless` gives it one that never draws, even when
  // Windows Terminal is the default terminal.
  assert(regs[3].includes(conhostPath) && regs[3].includes('--headless'),
    'the fallback server runs under a headless console, got ' + JSON.stringify(regs[3]));
  assert(!regs[3].includes('-WindowStyle Hidden'),
    'the hidden-window flag is gone: it never reached a Terminal-hosted console');
  // DcomLaunch starts the registry copy with no host to follow: a watchdog pid
  // baked into that command would name whoever registered it, and the server
  // would quit as soon as that pid was reused or gone.
  assert(!regs[3].includes('-WatchPid'),
    'the registry copy carries no host watchdog, got ' + JSON.stringify(regs[3]));

  // 3b. Approve click: single use, bound to the approval key.
  writeAction('a1.txt', 'dsh-notify-me://approve?token=' + sentBody.token);
  const approved = JSON.parse((await call(handler, 'GET')).body);
  assert(approved.actions.length === 1 && approved.actions[0].action === 'approve', 'the click is delivered as approve');
  assert(approved.actions[0].key === 'approval:sess-1:1' && approved.actions[0].sessionId === 'sess-1', 'the decision is bound to the key');
  assert(JSON.parse((await call(handler, 'GET')).body).actions.length === 0, 'the action is delivered once');
  writeAction('a2.txt', 'dsh-notify-me://approve?token=' + sentBody.token);
  assert(JSON.parse((await call(handler, 'GET')).body).actions.length === 0, 'a used token is dead');
  // Windows rewrites a protocol URI that has no path before handing it to the
  // handler: dsh-notify-me://approve?token=… arrives as approve/?token=… (seen
  // on Windows 11 26200 with a real toast click). The decision must survive it.
  const rewritten = JSON.parse((await post(handler, { ...APPROVAL, tag: 'tag-4' })).body);
  writeAction('a2b.txt', 'dsh-notify-me://approve/?token=' + rewritten.token);
  const normalized = JSON.parse((await call(handler, 'GET')).body);
  assert(normalized.actions.length === 1 && normalized.actions[0].action === 'approve'
    && normalized.actions[0].key === 'approval:sess-1:1',
    'a shell-normalized action URL (slash before the query) still delivers the decision');

  // 3c. Reject click.
  const second = JSON.parse((await post(handler, { ...APPROVAL, tag: 'tag-2' })).body);
  writeAction('a3.txt', 'dsh-notify-me://reject?token=' + second.token);
  const rejected = JSON.parse((await call(handler, 'GET')).body);
  assert(rejected.actions.length === 1 && rejected.actions[0].action === 'reject', 'the click is delivered as reject');

  // 3c-bis. A later host process sees the completed identity and activation
  // record and only verifies it. No reg.exe write, so antivirus registry rules
  // do not see a delete/add on every DSH restart.
  const reuseStart = execCalls.length;
  const reuse = mount();
  const reused = JSON.parse((await post(reuse[0].handler, { ...APPROVAL, tag: 'reuse-1' })).body);
  const reuseCalls = execCalls.slice(reuseStart);
  assert(reused.ok === true && reused.detail === undefined && typeof reused.token === 'string',
    'a registered profile still posts an approval toast with its buttons');
  assert(reuseCalls.length === 5 && reuseCalls.every((c) => c.file === 'reg' && c.args[0] === 'query'),
    'a registered profile only queries the registry: no add or delete, got ' + JSON.stringify(reuseCalls.map((c) => c.args)));

  // 3c-ter. A missing or mismatched value is repaired individually; values
  // that still match are not rewritten.
  const appKey = 'HKCU\\Software\\Classes\\AppUserModelId\\test.aumid';
  const displayStore = appKey + '\u0000DisplayName';
  const iconStore = appKey + '\u0000IconUri';
  fakeRegistry.values.set(displayStore, 'Stale Name');
  fakeRegistry.values.delete(iconStore);
  const repairStart = execCalls.length;
  const repair = mount();
  const repaired = JSON.parse((await post(repair[0].handler, { ...APPROVAL, tag: 'repair-1' })).body);
  const repairCalls = execCalls.slice(repairStart);
  const repairWrites = repairCalls.filter((c) => c.args[0] === 'add');
  assert(repaired.ok === true && repaired.detail === undefined, 'a toast still posts while the stale identity is repaired');
  assert(repairCalls.every((c) => c.args[0] !== 'delete'),
    'a missing legacy protocol key is not deleted again');
  assert(repairWrites.length === 2,
    'only the stale DisplayName and missing IconUri are rewritten, got ' + JSON.stringify(repairWrites.map((c) => c.args)));
  assert(repairWrites.some((c) => c.args.includes('DisplayName')) && repairWrites.some((c) => c.args.includes('IconUri')),
    'the repair covers exactly the mismatched values');
  const afterRepairStart = execCalls.length;
  const afterRepair = mount();
  await post(afterRepair[0].handler, { ...APPROVAL, tag: 'repair-2' });
  const afterRepairCalls = execCalls.slice(afterRepairStart);
  assert(afterRepairCalls.length === 5 && afterRepairCalls.every((c) => c.args[0] === 'query'),
    'once repaired, the next host start returns to read-only checking');

  // 3c-quater. A fresh profile without the obsolete protocol key never asks
  // reg.exe to delete anything; it only writes the missing identity values.
  fakeRegistry.legacyProtocol = false;
  fakeRegistry.values.clear();
  const freshStart = execCalls.length;
  const fresh = mount({}, { aumid: 'fresh.aumid' });
  const freshSent = JSON.parse((await post(fresh[0].handler, { ...APPROVAL, tag: 'fresh-1' })).body);
  const freshCalls = execCalls.slice(freshStart);
  const freshDeletes = freshCalls.filter((c) => c.args[0] === 'delete');
  const freshAdds = freshCalls.filter((c) => c.args[0] === 'add');
  assert(freshSent.ok === true && freshSent.detail === undefined,
    'a fresh profile registers and posts the first toast');
  assert(freshDeletes.length === 0,
    'a fresh profile without the obsolete protocol key never runs reg delete');
  assert(freshAdds.length === 4 && freshAdds.every((c) => c.args[1].includes('fresh.aumid') || c.args[1].includes('CLSID')),
    'a fresh profile writes the four missing registration values, got ' + JSON.stringify(freshAdds.map((c) => c.args)));

  // 3c-quinquies. Without an icon asset the icon value is optional and never
  // written; the three required values still register.
  fakeRegistry.values.clear();
  const noIconStart = execCalls.length;
  const noIcon = mount({}, { aumid: 'noicon.aumid', iconPath: path.join(tmp, 'gone.png') });
  const noIconSent = JSON.parse((await post(noIcon[0].handler, { ...APPROVAL, tag: 'noicon-1' })).body);
  const noIconWrites = execCalls.slice(noIconStart).filter((c) => c.args[0] === 'add');
  assert(noIconSent.ok === true, 'a missing icon asset still posts the toast');
  assert(noIconWrites.length === 3 && noIconWrites.every((c) => !c.args.includes('IconUri')),
    'a missing icon asset writes only the three required values');

  // 3c-sexies. If the obsolete protocol key exists and its delete is refused,
  // the registration must report failure (and be retried) instead of caching a
  // misleading ready state while the old key is still present.
  fakeRegistry.legacyProtocol = true;
  const deleteRefusal = Object.assign(new Error('reg failed'), { code: 5, stderr: 'ERROR: Access is denied.' });
  const legacyWarnings = [];
  const legacyBlocked = mount({}, {
    aumid: 'noicon.aumid',
    iconPath: path.join(tmp, 'gone.png'),
    execFile(file, args, opts, cb) {
      const done = typeof cb === 'function' ? cb : opts;
      if (file === 'reg' && args[0] === 'delete') {
        execCalls.push({ file, args, opts });
        return done(deleteRefusal);
      }
      return fakeExec(file, args, opts, cb);
    },
  }, undefined, { warn(message) { legacyWarnings.push(message); } });
  const blockedSent = JSON.parse((await post(legacyBlocked[0].handler, { ...APPROVAL, tag: 'legacy-blocked' })).body);
  assert(blockedSent.ok === true && blockedSent.detail === 'activation-unavailable',
    'a refused legacy-key delete reports the click path unavailable');
  assert(fakeRegistry.legacyProtocol === true, 'the legacy protocol key remains until a delete succeeds');
  assert(legacyWarnings.length === 1 && legacyWarnings[0].includes('registration failed')
    && legacyWarnings[0].includes('Access is denied'),
    'the refused legacy-key delete is logged as a registration failure');
  fakeRegistry.legacyProtocol = false;

  // 3c-septies. Non-ASCII values come back in the console code page (GBK on
  // Chinese Windows). The read-only check must decode them and recognize an
  // already-registered path instead of rewriting it on every restart.
  const unicodeIcon = path.join(tmp, '中文.png');
  fs.writeFileSync(unicodeIcon, '');
  fakeRegistry.legacyProtocol = false;
  fakeRegistry.values.clear();
  const unicodeDeps = { aumid: 'unicode.aumid', iconPath: unicodeIcon };
  const unicodeFirst = mount({}, unicodeDeps);
  const unicodeSent = JSON.parse((await post(unicodeFirst[0].handler, { ...APPROVAL, tag: 'unicode-1' })).body);
  assert(unicodeSent.ok === true && unicodeSent.detail === undefined, 'a non-ASCII icon path registers and posts');
  const unicodeStart = execCalls.length;
  const unicodeAgain = mount({}, unicodeDeps);
  await post(unicodeAgain[0].handler, { ...APPROVAL, tag: 'unicode-2' });
  const unicodeCalls = execCalls.slice(unicodeStart);
  assert(unicodeCalls.length === 5 && unicodeCalls.every((c) => c.file === 'reg' && c.args[0] === 'query'),
    'a GBK-encoded IconUri query still matches, so the next start does not rewrite, got '
      + JSON.stringify(unicodeCalls.map((c) => c.args)));

  // 3d. Body click: raises DSH and carries the session back.
  writeAction('a4.txt', 'dsh-notify-me://open?session=sess-9');
  const opened = JSON.parse((await call(handler, 'GET')).body);
  assert(opened.actions.length === 1 && opened.actions[0].action === 'open' && opened.actions[0].sessionId === 'sess-9',
    'a body click delivers an open action with its session');
  // A body click without a session is still a raise request; the page must see
  // it (issue #40: it used to be dropped here and only dsh://open tried to wake
  // the window, which never worked).
  writeAction('a4b.txt', 'dsh-notify-me://open');
  const openedNoSession = JSON.parse((await call(handler, 'GET')).body);
  assert(openedNoSession.actions.length === 1 && openedNoSession.actions[0].action === 'open'
    && openedNoSession.actions[0].sessionId === '',
    'a no-session body click keeps an open action with no session');

  // 3e. Expiry: a token older than the TTL never becomes a decision.
  let clock = 1000;
  const clocked = mount({}, { now: () => clock });
  assert(clocked.length === 1, 'clocked mount still registers the route');
  const aged = JSON.parse((await post(clocked[0].handler, { ...APPROVAL, tag: 'tag-3' })).body);
  clock += 3 * 60 * 1000 + 1;
  writeAction('a5.txt', 'dsh-notify-me://approve?token=' + aged.token);
  assert(JSON.parse((await call(clocked[0].handler, 'GET')).body).actions.length === 0, 'an expired token is ignored');

  // 3g. The composition's admission fence runs first when the host exposes its
  // connection service: an unauthenticated browser session never reaches the
  // action files or the toast helper, and an admitted request still gets the
  // plugin's own loopback gate.
  let admissionCalls = 0;
  const fenced = mount({}, {}, {
    bindHost: undefined,
    allowedOrigins: [],
    connection: () => ({
      requestRejection(req) {
        admissionCalls += 1;
        return req.headers['x-test-deny'] ? 401 : undefined;
      },
    }),
  });
  assert(fenced.length === 1, 'fenced mount registers the toast route');
  const fencedDenied = await call(fenced[0].handler, 'GET', { 'x-test-deny': '1' });
  assert(fencedDenied.status === 401 && JSON.parse(fencedDenied.body).reason === 'unauthenticated',
    'a connection 401 is relayed before the toast route answers');
  const fencedProbe = JSON.parse((await call(fenced[0].handler, 'GET')).body);
  assert(fencedProbe.ok === true && admissionCalls === 2, 'an admitted probe answers normally after one admission call');
  const fencedPeer = await call(fenced[0].handler, 'GET', {}, undefined, '10.0.0.9');
  assert(fencedPeer.status === 403 && JSON.parse(fencedPeer.body).reason === 'bad-remote',
    'the plugin gate still refuses a non-loopback peer after admission');

  // 3f. Removal: withdraw by page tag, resolved to the history tag.
  spawned.length = 0;
  const removed = await post(handler, { remove: 'tag-1' });
  assert(removed.status === 200, 'a remove answers 200');
  assert(spawned.length === 1 && spawned[0].args.includes('-RemoveTag') && spawned[0].args.includes(sentBody.id),
    'the remove spawns -RemoveTag for the history tag');
  // 3h. A toast without buttons registers the app identity first too: its body
  // click comes back through the same activator, with the same registration.
  const plain = mount({}, { aumid: '' }); // '' falls back to the module default
  const plainSent = JSON.parse((await post(plain[0].handler, { title: 'DSH waiting for input', body: 'session: bash', tag: 'q-1' })).body);
  assert(plainSent.ok === true && plainSent.token === '', 'a toast without an approval key carries no token');
  const plainPayload = decodePayload(spawned[spawned.length - 1]);
  assert(plainPayload.approveToken === '' && plainPayload.persist === false,
    'a button-less toast posts no tokens and leaves the duration to the platform');
  const plainRegs = execCalls.slice(-5).map((c) => c.args.join(' '));
  assert(plainRegs.some((line) => line.includes('HKCU\\Software\\Classes\\AppUserModelId\\' + win.AUMID)),
    'without an injected AUMID the registration writes the plugin-owned one');
  assert(!plainRegs.some((line) => line.includes('electron.app')), 'the DSH shell AUMID is never registered here');

  // A "never close" alert asks the helper for the reminder scenario instead of
  // the platform's few seconds: the page cannot hold a native toast open.
  const kept = mount({});
  const keptSent = JSON.parse((await post(kept[0].handler, { title: 'DSH needs you', body: 'session: bash', tag: 'q-2', persist: true })).body);
  assert(keptSent.ok === true && keptSent.token === '', 'a persistent button-less toast still carries no token');
  const keptPayload = decodePayload(spawned[spawned.length - 1]);
  assert(keptPayload.persist === true, 'a "never close" alert tells the helper to keep the toast up');

  // A package that lost the asset (a stale install, a hand-copied lib/) still
  // registers and posts: the header falls back to the platform's blank mark.
  const lost = mount({}, { iconPath: path.join(tmp, 'gone.png') });
  const lostSent = JSON.parse((await post(lost[0].handler, { title: 'DSH needs you', body: 'session: bash', tag: 'q-3' })).body);
  assert(lostSent.ok === true, 'a missing icon asset still posts the toast');
  assert(execCalls.slice(-4).every((c) => !c.args.join(' ').includes('IconUri')),
    'a missing icon asset skips the IconUri value instead of failing the registration');

  // 3i. The activator that receives the clicks. Issue #58 got stuck here because
  // its registration named an IID that exists on no machine; the interface
  // itself is what the shell calls, not a missing stub.
  // The callback's strings are LPWStr on the wire. .NET marshals a bare string
  // as a BSTR by default, so without the annotation the shell's call arrives
  // with an empty appUserModelId and an empty invokedArgs: the click reaches the
  // server but the approval key never does.
  const activatorPs1 = fs.readFileSync(path.join(ROOT, 'lib', 'win-toast-activator.ps1'), 'utf8');
  assert(activatorPs1.includes('[MarshalAs(UnmanagedType.LPWStr)] string appUserModelId'),
    'the callback declares the AUMID as LPWStr');
  assert(activatorPs1.includes('[MarshalAs(UnmanagedType.LPWStr)] string invokedArgs'),
    'the callback declares the arguments as LPWStr');
  // The idle timer fires on a thread-pool thread. PostQuitMessage from there
  // queues WM_QUIT for a thread that pumps nothing, so the loop -- and the
  // process -- outlived the host as a stray PowerShell (#71). The quit must be
  // posted to the thread that owns the loop, and that queue must exist before
  // the timer is armed, or the post is refused.
  assert(!activatorPs1.includes('static extern void PostQuitMessage'),
    'the idle timer does not post WM_QUIT to its own thread');
  assert(activatorPs1.includes('MainThreadId = GetCurrentThreadId()') &&
    activatorPs1.includes('PostThreadMessage(MainThreadId, WM_QUIT'),
    'the idle timer quits the thread that owns the message loop');
  assert(activatorPs1.indexOf('PeekMessage(out warmup') < activatorPs1.indexOf('new Timer('),
    'the message queue exists before the idle timer can fire');
  assert(activatorPs1.includes('Environment.Exit(0)'),
    'a refused post still ends the process');
  assert(activatorPs1.includes('Run($actionDir, $CLSID, $ACTIVE_MINUTES * 60 * 1000, $watchPid)'),
    'the script hands the activator its idle window in milliseconds and the pid to follow');

  // 3j. A refused registration is retried, not cached for the life of the host:
  // one transient `reg add` refusal (an antivirus holding the key open, a locked
  // hive) used to leave every native button and body click dead until the app
  // restarted, with nothing in the log to say why.
  let regClock = 0;
  let regRefused = true;
  const retryRegs = [];
  const warnings = [];
  const refusal = Object.assign(new Error('reg failed'), { stderr: 'ERROR: Access is denied.' });
  const flaky = mount({}, {
    now: () => regClock,
    retryMs: 60000,
    execFile(file, args, opts, cb) {
      const done = typeof cb === 'function' ? cb : opts;
      retryRegs.push(args.join(' '));
      if (typeof done === 'function') done(regRefused ? refusal : null);
    },
  }, undefined, { warn(message) { warnings.push(message); } });
  const denied = await post(flaky[0].handler, { ...APPROVAL, tag: 'flaky-1' });
  const deniedBody = JSON.parse(denied.body);
  assert(denied.status === 200 && deniedBody.ok === true, 'a toast still posts when the registration is refused');
  assert(deniedBody.detail === 'activation-unavailable', 'the page is told the click path is missing');
  // A query that fails cannot confirm the registration, so the old best-effort
  // path runs: the stale-handler delete is ignored when it fails, and the first
  // add stops the attempt.
  assert(retryRegs.length === 3
    && retryRegs[0].startsWith('query ')
    && retryRegs[1].startsWith('delete ')
    && retryRegs[2].startsWith('add '),
    'an unconfirmed read falls back to delete plus the first add, got ' + JSON.stringify(retryRegs));
  assert(warnings.length === 1 && warnings[0].includes('registration failed') && warnings[0].includes('Access is denied'),
    'the host log names the refusal, got ' + JSON.stringify(warnings));
  const quiet = JSON.parse((await post(flaky[0].handler, { ...APPROVAL, tag: 'flaky-2' })).body);
  assert(quiet.detail === 'activation-unavailable' && retryRegs.length === 3,
    'a second toast inside the cooldown does not hammer reg.exe');
  regClock += 60000;
  regRefused = false;
  const recovered = JSON.parse((await post(flaky[0].handler, { ...APPROVAL, tag: 'flaky-3' })).body);
  assert(recovered.detail === undefined, 'a retry after the cooldown reaches a working registration');
  const fullRun = retryRegs.length;
  assert(fullRun > 1, 'the retry runs the whole registration, got ' + fullRun);
  assert(warnings.length === 1, 'a recovered registration adds no second warning');
  const cached = JSON.parse((await post(flaky[0].handler, { ...APPROVAL, tag: 'flaky-4' })).body);
  assert(cached.detail === undefined && retryRegs.length === fullRun,
    'a success is cached: not one registration per toast');

  // 3k. The warm server is one per mount, not one per toast, and it belongs to
  // the plugin: disposal (a reload, a host shutdown) kills it, or it would be the
  // leftover PowerShell #71 was about.
  const clientJs = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');
  assert(/winNative\.poll = setInterval\(function \(\) \{[\s\S]*?\}, 300\);/.test(clientJs),
    'the page polls the click path every 300 ms, not 1.5 s (#77)');

  const beforeDispose = disposers.length;
  const wasSpawned = spawned.length;
  const disposable = mount();
  await post(disposable[0].handler, { title: 'DSH needs you', body: 'session: bash', tag: 'q-4' });
  assert(spawned.length - wasSpawned === 2, 'the first toast of a mount starts the activator, then the helper');
  const warm = spawned[wasSpawned];
  assert(warm.opts.windowsHide === true && warm.args.some((arg) => arg.includes('win-toast-activator.ps1')),
    'the warm activator is started windowless');
  await post(disposable[0].handler, { title: 'DSH needs you', body: 'session: bash', tag: 'q-5' });
  assert(spawned.length - wasSpawned === 3, 'a second toast reuses the running activator, got ' + (spawned.length - wasSpawned));
  for (const dispose of disposers.slice(beforeDispose)) dispose();
  assert(warm.child.killed === true, 'disposing the plugin stops the warm activator');
  // The headless console is only the parent; killing it leaves the PowerShell
  // that owns the COM registration behind, so disposal takes the whole tree.
  const treeKill = execCalls.filter((call) => call.file === 'taskkill').pop();
  assert(treeKill !== undefined && treeKill.args.join(' ') === '/PID ' + warm.child.pid + ' /T /F' &&
    treeKill.opts.windowsHide === true,
    'disposal kills the headless console tree, got ' + JSON.stringify(treeKill && treeKill.args));

  // 3l. A machine without `conhost --headless` keeps the 1.28.7 behaviour rather
  // than trading a known-imperfect fallback for a guaranteed console: the
  // registry command falls back to `-WindowStyle Hidden`, and the warm copy is
  // spawned straight as PowerShell (windowsHide already covers that spawn).
  const fallbackSpawned = spawned.length;
  const fallback = mount({}, { conhostPath: path.join(tmp, 'missing-conhost.exe') });
  await post(fallback[0].handler, { ...APPROVAL, tag: 'no-conhost-1' });
  assert(spawned[fallbackSpawned].bin === psPath,
    'without a headless console the warm activator runs as PowerShell, got ' + JSON.stringify(spawned[fallbackSpawned].bin));
  assert(spawned[fallbackSpawned].opts.windowsHide === true, 'the fallback activator is still started windowless');
  const fallbackReg = execCalls.filter((call) => call.args.join(' ').includes('LocalServer32')).pop().args.join(' ');
  assert(fallbackReg.includes('-WindowStyle Hidden'),
    'without a headless console the registry copy keeps the hidden-window flag, got ' + JSON.stringify(fallbackReg));

  // #109: the page can start polling and withdrawing while the sender sleeps.
  let sender;
  const held = mount({}, {
    spawn(bin, args, opts) {
      if (!args.includes(scriptPath)) return fakeSpawn(bin, args, opts);
      sender = new EventEmitter();
      sender.stdout = new EventEmitter();
      sender.stderr = new EventEmitter();
      sender.stderr.setEncoding = () => {};
      sender.piped = opts.stdio[1] === 'pipe';
      return sender;
    },
  })[0].handler;
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  let response;
  const posting = post(held, APPROVAL).then((r) => { response = r; });
  await tick();
  try {
    assert(sender.piped, 'the host reads the helper acknowledgement');
    sender.stdout.emit('data', Buffer.from('toast-po'));
    await tick();
    assert(!response, 'a partial acknowledgement cannot confirm a send');
    sender.stdout.emit('data', Buffer.from('sted\r\n'));
    await tick();
    assert(response?.status === 200 && JSON.parse(response.body).token,
      'the approval is actionable before PowerShell exits');
  } finally {
    sender.emit('close', 0);
  }
  await posting;
  const failed = post(held, { title: 'failed Show' });
  await tick();
  sender.stdout.emit('data', Buffer.from('unrelated output\r\n'));
  sender.emit('close', 1);
  assert((await failed).status === 502, 'a failed Show still triggers the page fallback');
} finally {
  if (realLocalAppData === undefined) delete process.env.LOCALAPPDATA;
  else process.env.LOCALAPPDATA = realLocalAppData;
  Object.defineProperty(process, 'platform', realPlatform);
  if (realElectron === undefined) delete process.versions.electron;
  else Object.defineProperty(process.versions, 'electron', { value: realElectron, configurable: true, writable: true });
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('win toast route OK: desktop gate, 405/403/501/400, payload, HKCU app identity + COM activator on every build, stale protocol handler removed, idle self-exit, tokens (single-use/TTL), remove');
