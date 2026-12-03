/**
 * Windows native approval notifications for DSH Desktop.
 *
 * Electron's renderer notification copies only title/message/tag/icon/silent
 * and drops `PlatformNotificationData::actions` before it reaches the Windows
 * toast platform (verified on Electron 44 in issue #33), so the page cannot put
 * 同意 / 拒绝 on a toast. This host half posts the toast through WinRT instead:
 *
 *   page POST → lib/win-toast.ps1 (ToastNotificationManager) → toast whose
 *   buttons and body arrive as background activations → the click starts
 *   lib/win-toast-activator.ps1, the COM server the toast's AUMID names → it
 *   appends the activated URI to an actions directory → the page's GET probe
 *   (or its short poll while a decision is pending) hands the action to
 *   decidePending() and raises the window through the host focus route.
 *
 * The route only exists on the packaged Windows desktop shell. Tokens are
 * single use, bound to one approval key and expire after three minutes. The
 * COM registration is written before the first toast is posted; it survives app
 * updates because every host start re-registers the script path it finds.
 *
 * The toast carries its own AUMID. One posted under another app's AUMID is
 * activated through that app: Windows looks the AUMID up under
 * `HKCU\Software\Classes\AppUserModelId` and, when it names a CustomActivator,
 * hands every activation — body click and buttons alike — to that COM server.
 * The DSH desktop shell registers such an activator for
 * `electron.app.DeepSeek Harness`, which is why the approval buttons only
 * dismissed the toast (issue #41).
 *
 * The COM server is the only transport. With a stub CustomActivator — a CLSID
 * without a LocalServer32 — an unpackaged app has to hope the shell dispatches
 * the XML's `activationType="protocol"`, which Windows 11 26200 did and Windows
 * 10 19045 and Windows 11 22631 did not, dismissing the toast instead (#41,
 * #74), while this activator received the click on all three. Splitting on the
 * build number meant encoding a guess about the shell, and that guess broke
 * twice; the plugin now makes none: every toast activates in the background
 * into lib/win-toast-activator.ps1, registered as the AUMID's LocalServer32.
 * It receives INotificationActivationCallback.Activate and writes the activated
 * URI into the actions directory the page polls. The interface is the one the
 * reporter of issue #58 could not reach — their registration used an IID that
 * names no interface, so the cross-process QueryInterface failed before the
 * platform ever called in. With the real IID Windows' own proxy does the
 * marshaling; no proxy/stub has to be built or shipped.
 */

import { spawn, execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

import { guardRequest, readBody, respond } from "./page-bridge.js";

export const WIN_TOAST_ROUTE = "/__dsh-notify-me/win-toast";
// The app identity the toasts are posted under, and the COM activator it names.
// Exported so the smoke test can pin them: posting under the DSH shell's AUMID
// is what silently ate every button click (issue #41).
export const AUMID = "dsh-notify-me";
export const ACTIVATOR_CLSID = "{F0C6A9D2-4B7E-4D1A-9C53-8E2B6F7A0D41}";
const AUMID_DISPLAY_NAME = "DSH Notify Me";
const HEADER = "x-dsh-notify-me-win";
const HEADER_VALUE = "toast";
const PROTOCOL = "dsh-notify-me";
const TOAST_GROUP = "dsh-notify-me";
const ACTION_TTL_MS = 3 * 60 * 1000;
const MAX_TOKENS = 8;
const MAX_ACTIONS = 20;
const SCRIPT_PATH = fileURLToPath(new URL("./win-toast.ps1", import.meta.url));
const ACTIVATOR_SCRIPT_PATH = fileURLToPath(new URL("./win-toast-activator.ps1", import.meta.url));
// The toast's app logo, registered as the AUMID's IconUri. Windows reads the
// icon from that registry value and never extracts one from a program, and the
// packaged shell ships no icon of its own — without this every toast from this
// plugin would come up with a blank app mark (issue #66).
const TOAST_ICON_PATH = fileURLToPath(new URL("../assets/toast-icon.png", import.meta.url));

function str(value, limit) {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

/** One readable line for a spawn / exec failure — stdout, stderr or message. */
function describeError(error) {
  if (!error) return "unknown";
  const text = typeof error === "string" ? error : (error.stderr || error.message || String(error));
  const line = String(text).replace(/[\r\n]+/g, " ").trim().slice(0, 160);
  return line || String(error.code || "failed");
}

function systemPath(parts) {
  const root = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
  return join.apply(null, [root].concat(parts));
}

function powershellPath() {
  return systemPath(["System32", "WindowsPowerShell", "v1.0", "powershell.exe"]);
}

/**
 * Register the route — only on the packed Windows desktop shell.
 * @param webCtx - cordis context holding `webServer`.
 * @param config - `{ enabled }`.
 * @param shared - `{ bindHost, allowedOrigins }`.
 * @param logger - cordis logger.
 * @param deps - test seams: `{ spawn, execFile, dir, psPath, scriptPath, aumid, now }`.
 */
export function mountWinToast(webCtx, config, shared, logger, deps = {}) {
  if (process.platform !== "win32" || typeof process.versions.electron !== "string") return;
  const spawnFn = typeof deps.spawn === "function" ? deps.spawn : spawn;
  const execFileFn = typeof deps.execFile === "function" ? deps.execFile : execFile;
  const baseDir = typeof deps.dir === "string" && deps.dir
    ? deps.dir
    : join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "dsh-notify-me");
  const actionsDir = join(baseDir, "actions");
  // The `dsh-notify-me://` handler that 1.28.5 and earlier had WSH run. Nothing
  // writes it any more; the path is kept so the stale registration can be
  // cleared with its file (see registerToastAppNow).
  const legacyHandlerPath = join(baseDir, "notify-handler.vbs");
  const psPath = typeof deps.psPath === "string" && deps.psPath ? deps.psPath : powershellPath();
  const scriptPath = typeof deps.scriptPath === "string" && deps.scriptPath ? deps.scriptPath : SCRIPT_PATH;
  const activatorPath = typeof deps.activatorPath === "string" && deps.activatorPath
    ? deps.activatorPath
    : ACTIVATOR_SCRIPT_PATH;
  const aumid = typeof deps.aumid === "string" && deps.aumid ? deps.aumid : AUMID;
  const iconPath = typeof deps.iconPath === "string" ? deps.iconPath : TOAST_ICON_PATH;
  const nowFn = typeof deps.now === "function" ? deps.now : function () { return Date.now(); };
  const helperPresent = existsSync(psPath) && existsSync(scriptPath) && existsSync(activatorPath);
  const available = config.enabled !== false && helperPresent;
  const unavailable = config.enabled === false ? "disabled" : "helper-missing";
  if (config.enabled !== false && !available) {
    logger?.warn?.("dsh-notify-me: Windows toast helper unavailable, approval alerts keep the page channel");
  }

  let warmActivator = null;

  function activatorArgs() {
    return ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", activatorPath, "-ActionDir", actionsDir, "-ParentPid", String(process.pid)];
  }

  function ensureActivator() {
    if (!available) return;
    if (warmActivator !== null && warmActivator.killed !== true) return;
    let child;
    try {
      child = spawnFn(psPath, activatorArgs(), { windowsHide: true, stdio: "ignore" });
    } catch (error) {
      warmActivator = null;
      return;
    }
    warmActivator = child;
    const forget = () => { if (warmActivator === child) warmActivator = null; };
    child.on("exit", forget);
    child.on("error", forget);
    child.unref?.();
  }

  function stopActivator() {
    const child = warmActivator;
    warmActivator = null;
    if (child === null) return;
    try { child.kill(); } catch (error) {}
  }

  const tokens = Object.create(null);
  const ids = Object.create(null);
  // How long a refused registration is left alone before the next toast tries
  // again. A transient `reg add` failure (an antivirus holding the key open, a
  // locked hive) must not cost the user every button click for the rest of the
  // host's life, but retrying on every toast would spawn six `reg.exe` per
  // alert on a machine that refuses them permanently.
  const REGISTER_RETRY_MS = typeof deps.retryMs === "number" && deps.retryMs >= 0
    ? deps.retryMs
    : 5 * 60 * 1000;
  let appReady = null;
  let appRetryAt = 0;
  let seq = 0;

  function runPowerShell(extraArgs) {
    return new Promise((resolve) => {
      let child;
      try {
        child = spawnFn(psPath, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath].concat(extraArgs), {
          windowsHide: true,
          stdio: ["ignore", "ignore", "pipe"],
        });
      } catch (error) {
        resolve({ ok: false, detail: "spawn-failed" });
        return;
      }
      let stderr = "";
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { child.kill(); } catch (e) {}
        resolve({ ok: false, detail: "timeout" });
      }, 20000);
      try {
        child.stderr.setEncoding("utf8");
        child.stderr.on("data", (chunk) => { stderr += chunk; });
      } catch (e) {}
      child.on("error", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: false, detail: "spawn-error" });
      });
      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: code === 0, detail: stderr.trim().slice(0, 200) || "exit-" + code });
      });
    });
  }

  // Registers what a toast activation needs from this side: the app identity the
  // toast is posted under, the CLSID it names, and the COM server that receives
  // the click. Current-user rights only.
  //
  // A refusal is logged and retried, never cached for the life of the process:
  // one transient `reg add` failure (an antivirus holding the key open, a locked
  // hive) used to leave every native button and body click dead until the host
  // restarted, with nothing in the log to say why.
  function registerToastApp() {
    if (appReady) return appReady;
    if (nowFn() < appRetryAt) return Promise.resolve(false);
    appReady = registerToastAppNow().then((result) => {
      if (result.ok) return true;
      return failRegistration(result.detail);
    }, (error) => failRegistration(describeError(error)));
    return appReady;
  }

  function failRegistration(detail) {
    appReady = null;
    appRetryAt = nowFn() + REGISTER_RETRY_MS;
    logger?.warn?.(
      "dsh-notify-me: Windows toast activation registration failed (" + detail + "); "
      + "approval buttons and body clicks stay dead until it succeeds, next attempt in "
      + Math.round(REGISTER_RETRY_MS / 1000) + "s",
    );
    return false;
  }

  async function registerToastAppNow() {
    try {
      mkdirSync(actionsDir, { recursive: true });
    } catch (error) {
      return { ok: false, detail: "action directory: " + describeError(error) };
    }
    // Up to 1.28.5 the click came back through a `dsh-notify-me://` handler, a
    // generated VBS script. Here its registration goes away, and the script only
    // after the key is gone: a leftover key pointing at a deleted file answers
    // the next click of an old toast with the WSH "script not found" dialog.
    // Both steps are best effort — a fresh profile has neither.
    const staleCleared = await new Promise((resolve) => {
      try {
        execFileFn("reg", ["delete", "HKCU\\Software\\Classes\\" + PROTOCOL, "/f"], { windowsHide: true }, (error) => resolve(!error));
      } catch (error) {
        resolve(false);
      }
    });
    if (staleCleared) {
      try { unlinkSync(legacyHandlerPath); } catch (e) {}
    }
    const appKey = "HKCU\\Software\\Classes\\AppUserModelId\\" + aumid;
    const clsidKey = "HKCU\\Software\\Classes\\CLSID\\" + ACTIVATOR_CLSID;
    const commands = [
      // Own AUMID: the name Windows shows on the toast, and the activator it
      // points at. That activator must be a real COM local server — behind a
      // stub CLSID an unpackaged app is left hoping the shell dispatches the
      // XML's protocol activation, which it did on 26200 and not on 19045 or
      // 22631 (#41, #74).
      ["add", appKey, "/v", "DisplayName", "/d", AUMID_DISPLAY_NAME, "/f"],
      ["add", appKey, "/v", "CustomActivator", "/d", ACTIVATOR_CLSID, "/f"],
    ];
    // App logo for the toast header. Optional: a stale copy that lost the
    // asset still posts, it just shows the platform's blank mark.
    if (typeof iconPath === "string" && iconPath.length > 0 && existsSync(iconPath)) {
      commands.push(["add", appKey, "/v", "IconUri", "/d", iconPath, "/f"]);
    }
    // The local server is the inherited Windows PowerShell (no shipped binary,
    // no compiler at install time); it writes the activated URI into the
    // actions directory the page polls. COM appends -Embedding to this command.
    const server = '"' + psPath + '" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass '
      + '-File "' + activatorPath + '" -ActionDir "' + actionsDir + '"';
    commands.push(["add", clsidKey + "\\LocalServer32", "/ve", "/d", server, "/f"]);
    for (let i = 0; i < commands.length; i++) {
      const args = commands[i];
      const failure = await new Promise((resolve) => {
        try { execFileFn("reg", args, { windowsHide: true }, (error) => resolve(error || null)); } catch (error) { resolve(error); }
      });
      // args[1] is the key being written: the one fact the log needs to tell an
      // antivirus refusal apart from a broken icon path.
      if (failure) return { ok: false, detail: "reg " + args[1] + ": " + describeError(failure) };
    }
    return { ok: true, detail: "" };
  }

  function makeToken(approvalKey, sessionId) {
    const token = randomBytes(16).toString("hex");
    tokens[token] = { key: approvalKey, sessionId: sessionId, expiresAt: nowFn() + ACTION_TTL_MS };
    const keys = Object.keys(tokens);
    if (keys.length > MAX_TOKENS) {
      keys.sort((a, b) => tokens[a].expiresAt - tokens[b].expiresAt);
      for (let i = 0; i < keys.length - MAX_TOKENS; i++) delete tokens[keys[i]];
    }
    return token;
  }

  function nextHistoryTag() {
    seq += 1;
    return "dsh" + seq.toString(36) + randomBytes(3).toString("hex");
  }

  function parseActionUrl(raw) {
    let url;
    try { url = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (url.protocol !== PROTOCOL + ":") return null;
    const action = (url.hostname || "").toLowerCase();
    if (action === "open") {
      // A body click without a session still means "raise the window"; keep the
      // action so the page can run the host-route raise with nothing to open.
      // It used to be dropped here, and a no-session toast fell back to the
      // dsh://open launch that never raised anything (issue #40).
      return { action: "open", sessionId: str(url.searchParams.get("session"), 200) };
    }
    if (action !== "approve" && action !== "reject") return null;
    const rec = tokens[str(url.searchParams.get("token"), 200)];
    if (!rec) return null;
    delete tokens[str(url.searchParams.get("token"), 200)];
    if (nowFn() > rec.expiresAt) return null;
    return { action: action, key: rec.key, sessionId: rec.sessionId };
  }

  function takeActions() {
    let files;
    try { files = readdirSync(actionsDir); } catch (e) { return []; }
    files.sort();
    const out = [];
    for (let i = 0; i < files.length; i++) {
      if (files[i].charAt(0) === ".") continue;
      const full = join(actionsDir, files[i]);
      let text = "";
      try { text = readFileSync(full, "utf8"); } catch (e) { continue; }
      try { unlinkSync(full); } catch (e) {}
      const parsed = parseActionUrl(text);
      if (parsed && out.length < MAX_ACTIONS) out.push(parsed);
    }
    return out;
  }

  function removeToast(historyTag) {
    const payload = Buffer.from(JSON.stringify({ aumid: aumid }), "utf8").toString("base64");
    return runPowerShell(["-Base64", payload, "-RemoveTag", historyTag]);
  }

  const handler = (req, res) => {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "POST") {
      respond(res, 405, { ok: false, reason: "method-not-allowed" });
      return;
    }
    const guard = guardRequest(req, {
      bindHost: shared.bindHost,
      allowedOrigins: shared.allowedOrigins,
      connection: shared.connection,
    });
    if (guard !== null) {
      respond(res, guard.status, { ok: false, reason: guard.reason });
      return;
    }
    if (method === "GET") {
      respond(res, 200, { ok: true, enabled: available, reason: available ? "" : unavailable, actions: available ? takeActions() : [] });
      return;
    }
    if (!available) {
      respond(res, 501, { ok: false, reason: unavailable });
      return;
    }
    if (req.headers[HEADER] !== HEADER_VALUE) {
      respond(res, 403, { ok: false, reason: "forbidden" });
      return;
    }
    void readBody(req, 16 * 1024).then(async (body) => {
      let note;
      try { note = JSON.parse(body.ok ? body.text : ""); } catch (e) { note = null; }
      if (!note || Array.isArray(note) || typeof note !== "object") {
        respond(res, 400, { ok: false, reason: "invalid-json" });
        return;
      }
      // Withdraw an already-posted toast (back at the page / auto-dismiss).
      if (typeof note.remove === "string" && note.remove.length > 0) {
        const pageTag = str(note.remove, 200);
        const historyTag = ids[pageTag] || pageTag;
        delete ids[pageTag];
        const result = await removeToast(historyTag);
        respond(res, result.ok ? 200 : 502, result);
        return;
      }
      if (typeof note.title !== "string") {
        respond(res, 400, { ok: false, reason: "invalid-json" });
        return;
      }
      const pageTag = str(note.tag, 200);
      const historyTag = nextHistoryTag();
      if (pageTag) ids[pageTag] = historyTag;
      const approvalKey = str(note.approvalKey, 200);
      // Before the toast is shown, not after: Windows has to know this AUMID
      // when the activation comes back, and a body click needs the COM server
      // even when the toast has no buttons at all. A failed registration
      // refuses the click, not the toast: the alert still shows, so it is
      // posted either way.
      ensureActivator();
      const registered = await registerToastApp();
      let approveToken = "";
      let rejectToken = "";
      if (approvalKey) {
        approveToken = makeToken(approvalKey, str(note.sessionId, 200));
        rejectToken = makeToken(approvalKey, str(note.sessionId, 200));
      }
      const payload = {
        aumid: aumid,
        title: str(note.title, 200),
        body: str(note.body, 1000),
        tag: historyTag,
        session: str(note.sessionId, 200),
        approveToken: approveToken,
        rejectToken: rejectToken,
        approveText: str(note.approveText, 40) || "同意",
        rejectText: str(note.rejectText, 40) || "拒绝",
        sound: note.sound === true,
        // "Never close": keep the toast on screen until the page withdraws it,
        // instead of letting the platform drop it after its own few seconds.
        persist: note.persist === true,
      };
      const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
      const result = await runPowerShell(["-Base64", encoded]);
      if (result.ok) {
        respond(res, 200, {
          ok: true,
          enabled: true,
          id: historyTag,
          token: approveToken || "",
          // The toast is up, but Windows has nowhere to deliver its click. Say
          // so: the page's debug pane then reads `winNativeLast:
          // "ok:activation-unavailable"` instead of a clean "ok" that hides the
          // dead button until someone tries it.
          ...(registered ? {} : { detail: "activation-unavailable" }),
        });
      } else {
        respond(res, 502, result);
      }
    }).catch(() => {});
  };

  webCtx.effect(
    () => webCtx.webServer.register({ kind: "exact", path: WIN_TOAST_ROUTE, handler }),
    "dsh-notify-me: Windows toast route",
  );
  webCtx.effect(() => () => stopActivator(), "dsh-notify-me: Windows toast activator");
}
