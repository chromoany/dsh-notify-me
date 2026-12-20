/**
 * dsh-notify-me — host half.
 *
 * The browser half (lib/client.js) raises the window when a notification is
 * clicked. In a browser tab `window.focus()` is all that exists; inside the
 * desktop shell it is not enough, because the shell exposes no focus IPC and
 * Chromium only honours `window.focus()` for a window the OS already treats as
 * foreground. This module therefore owns one loopback route on the host web
 * server: on Windows the notification click posts to it and the host activates
 * the Electron window through Win32 (lib/win-focus-host.cs, compiled on first
 * use; lib/focus-window.ps1 is the fallback) from the process that is allowed to
 * do so. Every other desktop never posts here — its page
 * fires the shell's own `dsh://open` deep link instead, and this route answers
 * 501.
 *
 * The route is reachable from the desktop page because the shell forwards every
 * non-static `dsh-app://app` path verbatim to the host web server, host cookie
 * attached — so a plain same-origin relative `fetch` behaves exactly as it does
 * in a browser tab.
 *
 * Two optional patch modules hang off the same entry (`hostFallback`,
 * `relay`), both off by default:
 *
 *   - lib/host-fallback.js pushes "needs you" / "reply finished" from the
 *     host's session feed, so alerts still arrive when no page is open;
 *   - lib/relay.js lets the page reach an authenticated gateway that the
 *     browser cannot talk to.
 *
 * The page and the host must agree on who delivers, so this module also owns
 * the small page-bridge route through which the page renews its online lease.
 * With both modules disabled — the default, and what a bare install gets — that
 * route is still registered but only answers the page's probe (a bodyless 204;
 * a POST has no lease to renew and gets a 404), nothing is subscribed to, and
 * the bridge publishes no version, feature list or relay path.
 */

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  BRIDGE_HEADER,
  BRIDGE_HEADER_VALUE,
  BRIDGE_ROUTE,
  bindHostOf,
  createPresence,
  guardRequest,
  pickLanguage,
  readBody,
  respond,
  respondEmpty,
} from "./page-bridge.js";
import { mountHostFallback } from "./host-fallback.js";
import { bodyTemplateProblem, mountRelay } from "./relay.js";
import { MAC_NOTIFY_ROUTE, lastReplyExcerpt, lastReplySnippet, mountMacNotify } from "./mac-notify.js";
import { WIN_TOAST_ROUTE, mountWinToast } from "./win-toast.js";
import { ensureFocusHost, focusHostPath } from "./win-focus-host.js";

/** Route that carries "bring the desktop window to the front". */
export const FOCUS_ROUTE = "/__dsh-notify-me/focus-window";

/**
 * Route the page calls to read the last reply from the session log.
 *
 * Completion alerts whose page snapshot no longer carries message nodes need
 * the host to caption them; this lets the Windows toast and the page
 * notification share the reader macOS already uses (issue #91).
 */
export const REPLY_SNIPPET_ROUTE = "/__dsh-notify-me/reply-snippet";

/**
 * The bell every page-side notification shows as its icon.
 *
 * It is served from the package's own asset because the page had nothing else to
 * point at: the DSH shell's favicon is the app mark — a black whale on black —
 * which disappears inside a dark notification, and the npm package shipped no
 * image of its own (issue #66). The Windows host channel uses the same file,
 * registered as the AUMID's IconUri.
 *
 * No request gate: this is a static, public brand image, and a notification icon
 * is fetched by the platform (headless, possibly without the page's cookies),
 * exactly like the shell's own favicon.
 */
export const ICON_ROUTE = "/__dsh-notify-me/icon.png";

/** The icon file, resolved next to this module. */
const ICON_FILE = new URL("../assets/toast-icon.png", import.meta.url);

/**
 * Request header proving the caller is page code, sent by the notification
 * click. It is an intent marker, not the security boundary: a DNS-rebinding
 * page is same-origin with the address it resolved, so it can send any custom
 * header without a CORS preflight. The gate is {@link gateRequest}.
 */
const RAISE_HEADER = "x-dsh-notify-me-focus";

/** Marker value the page sends in {@link RAISE_HEADER}. */
const RAISE_HEADER_VALUE = "focus";

/** Activation script, resolved next to this module. */
const SCRIPT_URL = new URL("./focus-window.ps1", import.meta.url);

/** An activation that has not answered by then is abandoned; the user moved on. */
const RAISE_TIMEOUT_MS = 8000;

/** Two clicks inside this window share one activation instead of flashing twice. */
const RAISE_COALESCE_MS = 400;

/** Longest script output retained for the diagnostic line. */
const OUTPUT_LIMIT = 4096;

/** A heartbeat carrying more than this is a mistake, not a lease renewal. */
const BRIDGE_BODY_LIMIT = 16 * 1024;

/** Plugin identity for cordis.yml rows. */
export const name = "dsh-notify-me";

/**
 * Package version, reported by the status and health probes so a running host
 * can be proven to serve the build it claims to: a stale cached module and a
 * hot-reloaded one answer the same shapes, and only the version tells them
 * apart.
 */
export const VERSION = packageVersion();

/**
 * Defaults for every config key this entry reads.
 *
 * They are repeated from the bundled cordis.patch.yml on purpose. A profile
 * patch layer replaces an entry's `config` wholesale instead of deep-merging
 * it, so a profile that only wants `hostFallback.enabled: true` wipes the
 * gateway and relay blocks the YAML shipped. Normalizing here — from the same
 * values — is what keeps such a minimal override working instead of quietly
 * losing the gateway target.
 */
const DEFAULTS = {
  allowedOrigins: [],
  gateway: { target: "", credentialsFile: "", headers: {} },
  hostFallback: {
    enabled: false,
    target: "",
    credentialsFile: "",
    headers: null,
    events: ["turn/end", "approval/asked"],
    includeSubagents: false,
    turnEndThrottleMs: 15000,
    titlePrefix: "DSH",
    language: "auto",
    pageLeaseMs: 60000,
    healthPath: "/__dsh-notify-me/host-fallback",
  },
  relay: {
    enabled: false,
    path: "",
    target: "",
    credentialsFile: "",
    headers: null,
    // Optional JSON template for gateways that do not accept the Apprise
    // `{ title, body, type }` shape (for example an own push service with its
    // own field names). Empty keeps the historical payload unchanged.
    bodyTemplate: "",
    // Character cap for a completion's body when the relay fills it in from the
    // session log. A push channel shows long text, so the default is 3000; the
    // local notification keeps its own 80-character excerpt, unaffected.
    snippetLimit: 3000,
  },
};

/**
 * @returns the version from the package manifest, or `"0.0.0"` when the
 *   manifest is not next to this module (a copied file, a broken pack).
 */
function packageVersion() {
  try {
    const parsed = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    return typeof parsed.version === "string" ? parsed.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/**
 * Read the toast icon once, on first use.
 *
 * Lazy and defensive: a package whose asset was stripped (a hand-copied lib
 * directory, a pack that dropped `assets/`) must still load this module and keep
 * every other route working — the toast then simply shows no icon.
 * @returns the PNG bytes, or `null` when the asset is not next to the package.
 */
let iconBytes;
function readIcon() {
  if (iconBytes === undefined) {
    try {
      iconBytes = readFileSync(ICON_FILE);
    } catch {
      iconBytes = null;
    }
  }
  return iconBytes;
}

/**
 * Build the icon route handler.
 *
 * GET and HEAD only; the bytes are read once and cached for the process's life.
 * @returns the web-server route handler.
 */
function createIconHandler() {
  return function handleIcon(req, res) {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      respond(res, 405, { ok: false, reason: "method-not-allowed" });
      return;
    }
    const bytes = readIcon();
    if (bytes === null) {
      respond(res, 404, { ok: false, reason: "icon-missing" });
      return;
    }
    res.writeHead(200, {
      "content-type": "image/png",
      "content-length": String(bytes.length),
      // The file changes with a release at most; a long cache keeps every alert
      // from refetching it.
      "cache-control": "public, max-age=604800",
      "x-content-type-options": "nosniff",
    });
    res.end(method === "HEAD" ? undefined : bytes);
  };
}

/**
 * @param value - any config value.
 * @returns it as a plain object, or an empty object for anything else.
 */
function section(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/**
 * Read the last reply's excerpt for a completion alert.
 *
 * Reached by the macOS native helper, the relay's external fill, and the
 * page's caption route (#91) when a completion arrives with an empty body,
 * which is the case on hosts that no longer carry message nodes in the page
 * snapshot (issue #20). `ctx.get` is used rather than `ctx.sessionQuery` so
 * that a host without the query service is not a failure: the alert then keeps
 * its empty body instead of losing its notification altogether.
 *
 * @param ctx - the plugin context.
 * @param sessionId - the session whose last reply should be read.
 * @param limit - maximum excerpt length; 80 for a notification, longer for a push.
 * @param keepLines - keep the excerpt's newlines (a push can show them) instead of
 *   collapsing it into one line, which is all a notification body has room for.
 * @returns the excerpt, or "" when it cannot be read.
 */
async function replySnippet(ctx, sessionId, limit = 80, keepLines = false) {
  if (!sessionId) return "";
  try {
    const query = typeof ctx.get === "function" ? ctx.get("sessionQuery") : undefined;
    if (!query || typeof query.readSession !== "function") return "";
    const snapshot = await query.readSession(sessionId);
    return keepLines ? lastReplyExcerpt(snapshot?.events, limit) : lastReplySnippet(snapshot?.events, limit);
  } catch {
    return "";
  }
}

/**
 * @param value - any config value.
 * @param fallback - value to use when it is not a non-empty string.
 * @returns the trimmed string.
 */
function text(value, fallback) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

/**
 * @param value - any config value.
 * @param fallback - value to use when it is not a finite, non-negative number.
 * @returns the number.
 */
function count(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * @param value - configured `relay.snippetLimit`.
 * @returns the character cap for a completion body: `0` when the fill is off,
 *   otherwise clamped to [100, 10000]. A literal `0` has to survive the clamp:
 *   it is the operator saying the reply text must not leave this machine, while
 *   any other small value is a typo that would otherwise cap every push at one
 *   character.
 */
function snippetLimitOf(value) {
  const requested = count(value, DEFAULTS.relay.snippetLimit);
  return requested === 0 ? 0 : Math.min(10000, Math.max(100, requested));
}

/**
 * @param value - any config value.
 * @param fallback - value to use when it is not an object of string values.
 * @returns the header bag, with every non-string entry dropped.
 */
function headerBag(value, fallback) {
  const source = section(value);
  const headers = {};
  for (const [key, entry] of Object.entries(source)) {
    if (typeof entry === "string" && entry.length > 0) headers[key] = entry;
  }
  return Object.keys(headers).length > 0 ? headers : fallback;
}

/**
 * @param value - any config value.
 * @param fallback - value to use when the list is empty or unusable.
 * @returns the non-empty strings it contains.
 */
function stringList(value, fallback) {
  const list = Array.isArray(value) ? value.filter((entry) => typeof entry === "string" && entry.length > 0) : [];
  return list.length > 0 ? list : fallback;
}

/**
 * Paths this plugin registers itself, and therefore cannot hand to a module.
 *
 * Registering two routes on the same `(kind, path)` throws inside the web
 * server, and a throw while mounting takes the whole plugin down with it —
 * including {@link FOCUS_ROUTE}, which is what a notification click depends on.
 * A configured path that collides is dropped with a warning instead.
 */
const RESERVED_PATHS = new Set([FOCUS_ROUTE, BRIDGE_ROUTE, MAC_NOTIFY_ROUTE, WIN_TOAST_ROUTE, ICON_ROUTE, REPLY_SNIPPET_ROUTE]);

/**
 * @param label - the config key being read, for the warning.
 * @param value - the configured path.
 * @param logger - cordis logger.
 * @returns the path, or an empty string when it collides with a fixed route.
 */
function freePath(label, value, logger) {
  if (value.length === 0 || !RESERVED_PATHS.has(value)) return value;
  logger?.warn?.(`dsh-notify-me: ${label} "${value}" is a route this plugin already registers, that route is left unregistered`);
  return "";
}

/**
 * Resolve the loader entry's config into the shape every route and module
 * reads.
 *
 * Everything is validated here rather than at the point of use: a value that
 * cannot work (a path that is not a path, a lease of `NaN`) falls back to the
 * default, and a gateway target left empty simply leaves its consumer
 * unregistered. Callers therefore never have to re-check types, and a
 * half-written profile override degrades to the shipped defaults instead of
 * throwing inside an event handler.
 *
 * Almost nothing is logged here: a value of the wrong type is a defaulted
 * value, not an incident, and a warning per key on every boot would train the
 * operator to ignore the logger. The exceptions are the conditions the caller
 * could not otherwise see — a module enabled without a target, a route path
 * that collides with a fixed one — and those are reported by whoever cannot act
 * on them.
 * @param config - the raw loader-entry config, or `undefined` for a bare entry.
 * @param logger - cordis logger, for the collision warning.
 * @returns the normalized sections plus the derived `features` list.
 */
function normalizeConfig(config, logger) {
  const raw = section(config);
  const gateway = section(raw.gateway);
  const hostFallback = section(raw.hostFallback);
  const relay = section(raw.relay);

  const gatewayTarget = text(gateway.target, DEFAULTS.gateway.target);
  const gatewayCredentials = text(gateway.credentialsFile, DEFAULTS.gateway.credentialsFile);
  const gatewayHeaders = headerBag(gateway.headers, {});
  const language = hostFallback.language;
  // One key for one concept, shared by all three gated routes. Behind a tunnel
  // or reverse proxy the `Host` a request carries is the *public* name, so this
  // list is both the `Origin` allow-list and the source of the public host
  // names the gate accepts — which is why it is not nested under whichever
  // module a deployment happens to enable.
  const allowedOrigins = stringList(raw.allowedOrigins, DEFAULTS.allowedOrigins);

  const host = {
    enabled: hostFallback.enabled === true,
    target: text(hostFallback.target, gatewayTarget),
    credentialsFile: text(hostFallback.credentialsFile, gatewayCredentials),
    // Not documented as its own key: a host alert goes to the same gateway the
    // page's relay does, so it inherits that gateway's headers unless the
    // section overrides them.
    headers: headerBag(hostFallback.headers, gatewayHeaders),
    events: stringList(hostFallback.events, DEFAULTS.hostFallback.events),
    includeSubagents: hostFallback.includeSubagents === true,
    turnEndThrottleMs: count(hostFallback.turnEndThrottleMs, DEFAULTS.hostFallback.turnEndThrottleMs),
    titlePrefix: text(hostFallback.titlePrefix, DEFAULTS.hostFallback.titlePrefix),
    language: language === "zh" || language === "zh-TW" || language === "en" || language === "ru" ? language : DEFAULTS.hostFallback.language,
    pageLeaseMs: count(hostFallback.pageLeaseMs, DEFAULTS.hostFallback.pageLeaseMs),
    healthPath: text(hostFallback.healthPath, DEFAULTS.hostFallback.healthPath),
  };

  const relayConfig = {
    enabled: relay.enabled === true,
    path: text(relay.path, DEFAULTS.relay.path),
    target: text(relay.target, gatewayTarget),
    credentialsFile: text(relay.credentialsFile, gatewayCredentials),
    headers: headerBag(relay.headers, gatewayHeaders),
    bodyTemplate: text(relay.bodyTemplate, DEFAULTS.relay.bodyTemplate),
    // `0` turns the fill off; anything else is clamped rather than trusted, so a
    // typo cannot turn every completion into a one-character excerpt or send an
    // unbounded body.
    snippetLimit: snippetLimitOf(relay.snippetLimit),
  };

  // Whether each half can actually run. `mountHostFallback` leaves a fallback
  // without a gateway unmounted — there is nowhere to push — and `mountRelay`
  // leaves a relay without an absolute path, a target, or a `bodyTemplate` that
  // renders to a JSON object unmounted, so neither the status reply nor the
  // feature list may claim it is on: the page would otherwise hold a lease for
  // a takeover that can never happen, or post alerts to a route that was never
  // mounted, while the settings row read "on" and every alert was silently
  // dropped.
  host.active = host.enabled && host.target.length > 0;

  host.healthPath = freePath("hostFallback.healthPath", host.healthPath, logger);
  relayConfig.path = freePath("relay.path", relayConfig.path, logger);
  relayConfig.active =
    relayConfig.enabled &&
    relayConfig.target.length > 0 &&
    relayConfig.path.startsWith("/") &&
    bodyTemplateProblem(relayConfig.bodyTemplate) === null;

  const features = ["page-bridge"];
  if (host.active) features.push("host-fallback");
  if (relayConfig.active) features.push("relay");

  return { hostFallback: host, relay: relayConfig, allowedOrigins, features };
}

/**
 * True when this host process runs on the Windows Electron binary, i.e. inside
 * the desktop shell whose window this route can activate through Win32. Other
 * desktop platforms raise through the page's `dsh://open` deep link instead and
 * never reach this route. `process.versions.electron` is the only trustworthy
 * signal: the shell also exports `ELECTRON_RUN_AS_NODE=1` into the host's
 * environment, and every child of the host inherits it, so keying on the
 * variable reports "desktop" from a plain Node test process.
 * @returns whether native window activation is worth attempting here.
 */
function isDesktopHost() {
  if (process.platform !== "win32") return false;
  return typeof process.versions.electron === "string";
}

/**
 * Stand-in script for the smoke tests; also the only way to force the desktop
 * path on from a plain Node process.
 * @returns the override path, or `undefined` when unset.
 */
function scriptOverride() {
  const override = process.env.DSH_NOTIFY_ME_FOCUS_SCRIPT;
  return typeof override === "string" && override.length > 0 ? override : undefined;
}

/**
 * @returns whether a POST to {@link FOCUS_ROUTE} can do anything.
 */
function focusAvailable() {
  return isDesktopHost() || scriptOverride() !== undefined;
}

/**
 * @returns the PowerShell script that performs the activation.
 */
function focusScriptPath() {
  return scriptOverride() ?? fileURLToPath(SCRIPT_URL);
}

/**
 * Where `powershell.exe` lives. The shell hands the host a PATH that appends its
 * own launcher directory in front of the inherited one, so a named lookup would
 * normally do; the absolute path just keeps a curated PATH from breaking raising.
 * @returns the interpreter to spawn.
 */
function powershellPath() {
  const root = process.env.SystemRoot;
  const candidate = `${typeof root === "string" && root.length > 0 ? root : "C:\\Windows"}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
  return existsSync(candidate) ? candidate : "powershell.exe";
}

/**
 * @returns the process whose window is activated: the Electron shell by
 *   default (the host is its direct child), or an explicit test stand-in.
 */
function focusTargetPid() {
  const override = Number.parseInt(process.env.DSH_NOTIFY_ME_FOCUS_PID ?? "", 10);
  return Number.isInteger(override) && override >= 0 ? override : process.ppid;
}

/**
 * Last `FOCUSED=<0|1>` line the script printed.
 * @param output - captured stdout.
 * @returns 1, 0, or `undefined` when the script printed no verdict.
 */
function lastVerdict(output) {
  const matches = output.match(/^FOCUSED=([01])$/gm);
  if (matches === null || matches.length === 0) return undefined;
  return Number.parseInt(matches[matches.length - 1].slice("FOCUSED=".length), 10);
}

/**
 * Most informative `DETAIL:` / `DETAIL=` line the script printed. The last one
 * is the elapsed-time line, which says nothing a caller cares about, so it is
 * skipped: what remains is either where activation succeeded or why it did not.
 * @param output - captured stdout.
 * @returns the diagnostic text (bounded), or `null`.
 */
function detailLine(output) {
  const matches = output.match(/^DETAIL[:=][ \t]*(.+)$/gm);
  if (matches === null) return null;
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const text = matches[index].replace(/^DETAIL[:=][ \t]*/, "").trim();
    if (text.length > 0 && !text.startsWith("elapsed_ms=")) return text.slice(0, 200);
  }
  return null;
}

/**
 * Run one helper process and read its `FOCUSED=` verdict.
 * @param file - the executable to start.
 * @param args - its arguments.
 * @returns a result carrying `focused`, `detail`, and whether the process could
 *   not even be started (`spawnFailed`).
 */
function spawnFocusRunner(file, args) {
  return new Promise((resolve) => {
    let output = "";
    let timer;
    let settled = false;
    /** Resolve exactly once and drop the watchdog. */
    const settle = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      resolve(result);
    };

    let child;
    try {
      child = spawn(file, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      settle({ focused: false, spawnFailed: true, detail: "spawn-failed: " + String(error?.message ?? error) });
      return;
    }

    timer = setTimeout(() => {
      try {
        child.kill();
      } catch {}
      settle({ focused: false, detail: "timeout" });
    }, RAISE_TIMEOUT_MS);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      if (output.length < OUTPUT_LIMIT) output += chunk;
    });
    child.stderr.on("data", () => {});
    child.on("error", (error) => {
      settle({ focused: false, spawnFailed: true, detail: "spawn-error: " + String(error?.message ?? error) });
    });
    child.on("close", (code) => {
      const verdict = lastVerdict(output);
      settle({
        focused: verdict === 1,
        detail: detailLine(output) ?? (verdict === undefined ? "no-verdict" : null),
        exitCode: code ?? null,
      });
    });
  });
}

/**
 * Run the activation helper once.
 *
 * The compiled helper answers in tens of milliseconds where the PowerShell
 * script needs the better part of a second (#77), so it is preferred whenever
 * it exists. The script stays as the fallback for a machine where the build is
 * impossible, and for tests that inject their own stand-in.
 *
 * @returns a result carrying `focused` and a short `detail` tag.
 */
async function runFocusScript() {
  const pid = focusTargetPid();
  if (scriptOverride() === undefined) {
    const host = focusHostPath();
    if (host !== null) {
      const viaHost = await spawnFocusRunner(host, ["--pid", String(pid)]);
      if (viaHost.spawnFailed !== true) return viaHost;
    }
  }
  return spawnFocusRunner(powershellPath(), [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    focusScriptPath(),
    "-ProcessId",
    String(pid),
  ]);
}

let pendingRaise = null;
let lastRaiseAt = 0;

/**
 * Bring the desktop window to the front, coalescing rapid clicks.
 * @returns a result carrying `focused` and a short `detail` tag.
 */
function raiseWindow() {
  if (pendingRaise !== null) return pendingRaise;
  const now = Date.now();
  if (now - lastRaiseAt < RAISE_COALESCE_MS) return Promise.resolve({ focused: false, detail: "coalesced" });
  lastRaiseAt = now;
  pendingRaise = runFocusScript().finally(() => {
    pendingRaise = null;
  });
  return pendingRaise;
}

/**
 * The composition's DSH connection service, when this host has one.
 *
 * `webServer.register` routes sit outside DSH's route table, so the composition
 * never fences them for us; `connection.requestRejection` is the call its own
 * routes make, and it carries both the Host/Origin fence and the browser
 * session / API authentication. Read it lazily because a host that predates the
 * service (or the route tests) must keep working without it.
 * @param ctx - host cordis context.
 * @returns the `connection` service, or `undefined` when this host has none.
 */
function connectionOf(ctx) {
  try {
    return typeof ctx?.get === "function" ? ctx.get("connection") : Reflect.get(ctx, "connection");
  } catch {
    return undefined;
  }
}

/**
 * Build the focus-route handler. The GET form is a probe the page may use to
 * find out whether activation is available at all; only the POST form touches
 * the OS.
 * @param shared - `{ bindHost, connection }` from {@link apply}.
 * @returns the web-server route handler.
 */
function createHandler(shared) {
  return function handleFocus(req, res) {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD" && method !== "POST") {
      respond(res, 405, { ok: false, reason: "method-not-allowed" });
      return;
    }
    const guard = guardRequest(req, {
      bindHost: shared.bindHost,
      connection: shared.connection,
    });
    if (guard !== null) {
      respond(res, guard.status, { ok: false, reason: guard.reason });
      return;
    }
    if (method === "GET" || method === "HEAD") {
      respond(res, 200, {
        ok: true,
        route: FOCUS_ROUTE,
        enabled: focusAvailable(),
        desktop: isDesktopHost(),
        platform: process.platform,
      });
      return;
    }
    if (!focusAvailable()) {
      respond(res, 501, { ok: false, reason: "unsupported-host", platform: process.platform });
      return;
    }
    if (req.headers[RAISE_HEADER] !== RAISE_HEADER_VALUE) {
      respond(res, 403, { ok: false, reason: "forbidden" });
      return;
    }
    req.resume();
    raiseWindow().then(
      (result) => {
        respond(res, result.focused ? 200 : 202, {
          ok: true,
          focused: result.focused === true,
          platform: process.platform,
          detail: result.detail ?? null,
        });
      },
      () => {
        respond(res, 202, { ok: true, focused: false, platform: process.platform, detail: "error" });
      },
    );
  };
}

/**
 * Build the reply-snippet route handler.
 *
 * `replySnippet` can read any session's text by id, so this endpoint must stay
 * reachable only by the local page: no cross-origin access and no public
 * Host/Origin name, the same fence the relay's snippet fill relies on. Missing
 * services and unreadable sessions answer with empty text instead of an error,
 * because a completion alert without a caption is still better than no alert.
 * @param ctx - the plugin context.
 * @param shared - `{ bindHost, connection }` from {@link apply}.
 * @returns the web-server route handler.
 */
function createSnippetHandler(ctx, shared) {
  return function handleReplySnippet(req, res) {
    const method = req.method ?? "GET";
    if (method !== "POST") {
      respond(res, 405, { ok: false, reason: "method-not-allowed" });
      return;
    }
    const guard = guardRequest(req, {
      bindHost: shared.bindHost,
      connection: shared.connection,
    });
    if (guard !== null) {
      respond(res, guard.status, { ok: false, reason: guard.reason });
      return;
    }
    void readBody(req, 16 * 1024).then(async (body) => {
      if (!body.ok) {
        respond(res, body.reason === "body-too-large" ? 413 : 400, { ok: false, reason: body.reason });
        return;
      }
      let request;
      try { request = JSON.parse(body.text); } catch { request = null; }
      if (!request || Array.isArray(request) || typeof request !== "object") {
        respond(res, 400, { ok: false, reason: "invalid-json" });
        return;
      }
      const sessionId = typeof request.sessionId === "string" ? request.sessionId : "";
      const text = await replySnippet(ctx, sessionId);
      respond(res, 200, { ok: true, text: typeof text === "string" ? text : "" });
    }).catch(() => {});
  };
}

/**
 * The host part of an absolute URL, lowercased, without userinfo or port.
 *
 * Used only to publish *which* gateway the relay forwards to, so the page can
 * recognise a target that names that same gateway. Deliberately not `new
 * URL()`: this also runs where a malformed value would throw and take the
 * whole status reply down with it.
 * @param value - a configured URL.
 * @returns the bare hostname, or `""` when there is none.
 */
function hostOf(value) {
  const m = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(String(value ?? ""));
  if (!m) return "";
  const authority = m[1].split("@").pop();
  // An IPv6 literal is bracketed, and a bare split on ":" would reduce it to
  // "[". The brackets come off because the page compares this against its own
  // `location.hostname`, which it unwraps the same way.
  const bracketed = /^\[([^\]]+)\]/.exec(authority);
  if (bracketed !== null) return bracketed[1].toLowerCase();
  return authority.split(":")[0].toLowerCase();
}

/**
 * @param value - a configured URL.
 * @returns its path, or `""` when the value is not an absolute URL. Parsed by
 *   hand for the same reason as {@link hostOf}.
 */
function pathOf(value) {
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^/?#]*)([^?#]*)/i.exec(String(value ?? ""));
  if (!m) return "";
  const path = m[1].length > 0 ? m[1] : "/";
  return path.startsWith("/") ? path : "/" + path;
}

/**
 * What the page needs to know before it decides how to behave.
 *
 * The page uses this both as a liveness probe and as its feature discovery: it
 * only starts heartbeating when `hostFallback.enabled` is true, and it only
 * offers the relay URL in its settings when `relay.path` is present. Reporting
 * `features` and the package `version` alongside is what lets an operator
 * confirm from a terminal that the running host is the build they installed.
 * @param state - normalized config.
 * @param shared - `{ version, presence }`.
 * @returns the GET body.
 */
function bridgeStatus(state, shared) {
  const page = shared.presence.snapshot();
  return {
    ok: true,
    version: shared.version,
    features: state.features,
    hostFallback: { enabled: state.hostFallback.active === true, leaseMs: state.hostFallback.pageLeaseMs },
    relay: {
      enabled: state.relay.active === true,
      path: state.relay.active === true ? state.relay.path : null,
      // The gateway the relay forwards to, published only as its host. The page
      // needs it to recognise a target that names that same gateway: such a
      // request can never succeed from the browser (Basic auth means a
      // preflight the gateway answers without CORS headers, and the opaque
      // fallback is a cross-site POST the gateway refuses), so the page folds
      // it onto the relay route instead of reporting an unconfirmable delivery.
      // The host is not a secret. `path` is published because the page has to
      // post to it; the credential never is. Both fields are reachable only
      // through the request gate, so the gate — not the obscurity of the path —
      // is what keeps them from a cross-site caller.
      upstreamHost: state.relay.active === true ? hostOf(state.relay.target) : null,
      // The gateway's path too, because host equality alone is not enough to
      // fold: one Apprise gateway can serve several notify keys under different
      // paths, and folding on the host alone would quietly redirect an alert
      // meant for one key to the relay's key.
      upstreamPath: state.relay.active === true ? pathOf(state.relay.target) : null,
    },
    language: pickLanguage(state.hostFallback.language, page.language),
    page: { alive: page.alive, ageMs: page.ageMs },
  };
}

/**
 * Build the page-bridge handler: a read-only status GET and the heartbeat POST
 * that renews the page's online lease.
 *
 * The route exists in every install, including the default one with both patch
 * modules off: the page probes this exact path every 60 s, and an absent route
 * paints a failed request into DevTools' console on every probe, which buries
 * the failures worth reading. The closed bridge therefore answers a bodyless
 * 204 to GET/HEAD — the answer the page already reads as "no bridge" — and 404
 * to POST, which has no lease to renew. That answer is served before the gate:
 * it carries no status, no lease and no relay path, so there is nothing for the
 * gate to protect, while running it would turn a tunnel-fronted default install
 * (public `Host`, no `allowedOrigins` entry) into a `403` that the page reports
 * as a deployment fault. An enabled bridge takes the gate exactly as before.
 *
 * The POST carries no payload the host trusts for anything but coordination —
 * it cannot name a session, a target or a credential — so the gate plus the
 * intent header is the whole authorization story. That is also why the POST
 * takes no further action than moving the lease: a route reachable by any web
 * page that guesses its name must not be able to do more than make the host
 * believe a page is open.
 * @param state - normalized config.
 * @param shared - `{ version, bindHost, presence }`.
 * @returns the web-server route handler.
 */
function createBridgeHandler(state, shared) {
  return function handleBridge(req, res) {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD" && method !== "POST") {
      respond(res, 405, { ok: false, reason: "method-not-allowed" });
      return;
    }
    if (!(state.hostFallback.enabled || state.relay.enabled)) {
      if (method === "POST") {
        respond(res, 404, { ok: false, reason: "bridge-disabled" });
        return;
      }
      respondEmpty(res, 204);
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
    if (method === "GET" || method === "HEAD") {
      respond(res, 200, bridgeStatus(state, shared));
      return;
    }
    if (req.headers[BRIDGE_HEADER] !== BRIDGE_HEADER_VALUE) {
      respond(res, 403, { ok: false, reason: "forbidden" });
      return;
    }

    void readBody(req, BRIDGE_BODY_LIMIT).then((body) => {
      if (body.ok === false) {
        respond(res, body.reason === "body-too-large" ? 413 : 400, {
          ok: false,
          reason: body.reason === "body-too-large" ? "body-too-large" : "invalid-json",
        });
        return;
      }
      // Every heartbeat field is optional, so an empty body is a legitimate
      // bare "I am here" — and it is what a `keepalive` beacon on pagehide
      // degrades to if its body is dropped.
      const raw = body.text.trim();
      let beat = {};
      if (raw.length > 0) {
        try {
          beat = JSON.parse(raw);
        } catch {
          respond(res, 400, { ok: false, reason: "invalid-json" });
          return;
        }
      }
      if (beat === null || typeof beat !== "object" || Array.isArray(beat)) {
        respond(res, 400, { ok: false, reason: "invalid-json" });
        return;
      }
      respond(res, 200, { ok: true, leaseUntil: shared.presence.touch(beat) });
    }).catch(() => {
      // A client that hung up mid-body leaves nothing to answer; failing to
      // write the reply again here would surface as an unhandled rejection in
      // the host process, which is worse than a lost heartbeat.
    });
  };
}

/**
 * Host loader entry.
 *
 * The focus, icon and page-bridge routes are registered in every install; with
 * neither patch module enabled — the default — nothing else happens: the bridge
 * answers the page's probe with a bodyless 204 and no session events are
 * subscribed to, so the new capabilities stay opt-in. With either module
 * enabled the bridge serves the real status body and lease, and the module is
 * mounted.
 * @param ctx - host cordis context.
 * @param config - loader-entry config; see the bundled cordis.patch.yml. Every
 *   key has a default here as well, because a profile override replaces the
 *   whole `config` object instead of merging into it.
 */
export function apply(ctx, config) {
  const state = normalizeConfig(config, ctx.logger);
  const shared = {
    version: VERSION,
    bindHost: undefined,
    allowedOrigins: state.allowedOrigins,
    presence: createPresence({ leaseMs: state.hostFallback.pageLeaseMs }),
    connection: () => connectionOf(ctx),
  };

  // Both are mounted whenever they are enabled, even if the configuration is
  // incomplete: the module itself refuses to run and leaves one warning behind,
  // which is the only trace an operator gets for a half-written patch. `active`
  // is what the status reply and the feature list report.
  if (state.hostFallback.enabled) mountHostFallback(ctx, state.hostFallback, shared);
  if (state.relay.enabled) {
    // Hand the relay the host's last-reply reader: a completion the page could
    // not caption is filled in from the session log, newlines included. A limit
    // of 0 is the operator turning that fill off, and the relay then forwards
    // the page's label-only payload exactly as it did before.
    mountRelay(ctx, state.relay, shared, state.relay.snippetLimit > 0
      ? { readSnippet: (sessionId) => replySnippet(ctx, sessionId, state.relay.snippetLimit, true) }
      : {});
  }

  ctx.inject(["webServer"], (webCtx) => {
    // The listener may be bound to one concrete LAN interface; read it so the
    // gate can accept the self-addressed request the shell makes in that setup.
    // The bridge and relay handlers read it from `shared` at request time, so
    // one read serves every route that was mounted before this callback ran.
    shared.bindHost = bindHostOf(webCtx.webServer);

    webCtx.effect(
      () => webCtx.webServer.register({ kind: "exact", path: FOCUS_ROUTE, handler: createHandler(shared) }),
      "dsh-notify-me: window focus route",
    );

    webCtx.effect(
      () => webCtx.webServer.register({ kind: "exact", path: REPLY_SNIPPET_ROUTE, handler: createSnippetHandler(ctx, shared) }),
      "dsh-notify-me: reply snippet route",
    );

    webCtx.effect(
      () => webCtx.webServer.register({ kind: "exact", path: ICON_ROUTE, handler: createIconHandler() }),
      "dsh-notify-me: toast icon route",
    );

    // macOS native notifications (on by default on macOS when the helper app
    // has been built; `macNotify: { enabled: false }` turns it off).
    mountMacNotify(webCtx, section(config?.macNotify), shared, ctx.logger, {
      // A completion alert has no caption on hosts that stopped carrying
      // message nodes in the page snapshot, so the body is filled from the
      // session log here. `ctx.get` keeps this optional: a host without the
      // session-query service simply leaves the body empty, exactly as before.
      readSnippet: (sessionId) => replySnippet(ctx, sessionId),
    });

    // Windows native approvals: the host posts the toast because Electron's
    // renderer path drops the action buttons (issue #33). `winToast: { enabled:
    // false }` turns it off and leaves approval alerts on the page channel.
    mountWinToast(webCtx, section(config?.winToast), shared, ctx.logger);

    // Registered unconditionally, unlike the optional modules: the page probes
    // this path whether or not a bridge exists, and createBridgeHandler answers
    // the no-bridge case with a quiet 204 instead of letting the probe 404 on
    // every page load and every 60 s tick.
    webCtx.effect(
      () => webCtx.webServer.register({ kind: "exact", path: BRIDGE_ROUTE, handler: createBridgeHandler(state, shared) }),
      "dsh-notify-me: page bridge route",
    );
  });

  // Compile the fast focus helper in the background, so the first click after a
  // start does not pay for the build; until it exists the PowerShell script
  // answers, just more slowly (#77).
  if (isDesktopHost()) void ensureFocusHost();
}
