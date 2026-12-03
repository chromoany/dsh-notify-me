// Builds and caches the window raiser the focus route prefers (#77).
//
// Why not just run lib/focus-window.ps1: that costs a PowerShell start plus an
// Add-Type compile on every click, which is most of the second a toast click
// used to take before the window came forward. The same Win32 sequence compiled
// once into a /target:winexe binary answers in tens of milliseconds, and the
// GUI subsystem means Windows never gives it a console window.
//
// Nothing is shipped prebuilt: csc.exe is part of .NET Framework, which every
// supported Windows carries, so the binary is compiled from the source next to
// this file on first use and cached by content hash under
// %LOCALAPPDATA%\dsh-notify-me\bin. A machine without csc.exe (a policy, a
// stripped image) simply keeps using the PowerShell script.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The C# source compiled on first use. */
const SOURCE_PATH = fileURLToPath(new URL("./win-focus-host.cs", import.meta.url));

/** After a failed build, wait this long before trying again. */
const BUILD_RETRY_MS = 10 * 60 * 1000;

/** A build has no business taking longer than this. */
const BUILD_TIMEOUT_MS = 60 * 1000;

/**
 * @returns the directory the compiled helper is cached in.
 */
function cacheDir() {
  const base = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
  return join(base, "dsh-notify-me", "bin");
}

/**
 * @returns the in-box C# compiler, or `null` when this Windows has none.
 */
function compilerPath() {
  const root = process.env.SystemRoot || "C:\\Windows";
  const candidates = [
    join(root, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe"),
    join(root, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Content hash of the source, so an edited helper is rebuilt instead of being
 * shadowed by a stale binary from the previous version.
 * @returns the first 12 hex characters of the source's SHA-256.
 */
function sourceHash() {
  return createHash("sha256").update(readFileSync(SOURCE_PATH)).digest("hex").slice(0, 12);
}

/**
 * @returns the cached binary for the current source, built or not.
 */
function binaryPath() {
  return join(cacheDir(), "win-focus-host-" + sourceHash() + ".exe");
}

let building = null;
let failedAt = 0;

/**
 * The cached helper, when it is already built.
 * @returns the executable path, or `null`.
 */
export function focusHostPath() {
  if (process.platform !== "win32") return null;
  const path = binaryPath();
  return existsSync(path) ? path : null;
}

/**
 * Remove binaries built from other versions of the source; they can never be
 * used again and the directory is the user's.
 * @param keep - the binary the current source builds to.
 */
function dropStaleBinaries(keep) {
  let names;
  try {
    names = readdirSync(cacheDir());
  } catch {
    return;
  }
  for (const name of names) {
    if (!name.startsWith("win-focus-host-") || !name.endsWith(".exe")) continue;
    const full = join(cacheDir(), name);
    if (full === keep) continue;
    try {
      unlinkSync(full);
    } catch {
      // A running copy cannot be deleted on Windows; the next start gets it.
    }
  }
}

/**
 * Build the helper if the cache does not have it yet.
 *
 * One build at a time; a failure is remembered for ten minutes so a machine
 * that cannot compile does not pay a `csc.exe` start on every click, and the
 * caller falls back to `lib/focus-window.ps1` meanwhile.
 *
 * @param deps - test seams: `{ compiler, platform }`.
 * @returns the executable path, or `null` when it cannot be built here.
 */
export function ensureFocusHost(deps = {}) {
  const platform = deps.platform ?? process.platform;
  if (platform !== "win32") return Promise.resolve(null);
  const existing = focusHostPath();
  if (existing !== null) return Promise.resolve(existing);
  if (building !== null) return building;
  if (Date.now() - failedAt < BUILD_RETRY_MS) return Promise.resolve(null);

  const compiler = deps.compiler === undefined ? compilerPath() : deps.compiler;
  if (compiler === null || compiler === undefined || !existsSync(compiler)) {
    failedAt = Date.now();
    return Promise.resolve(null);
  }

  building = new Promise((resolve) => {
    const target = binaryPath();
    let settled = false;
    let timer;
    /** Resolve the build exactly once. */
    const settle = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      building = null;
      if (result === null) failedAt = Date.now();
      else dropStaleBinaries(result);
      resolve(result);
    };

    try {
      mkdirSync(cacheDir(), { recursive: true });
    } catch {
      settle(null);
      return;
    }

    let child;
    try {
      child = spawn(compiler, [
        "/nologo",
        "/target:winexe",
        "/optimize+",
        "/r:System.dll",
        "/out:" + target,
        SOURCE_PATH,
      ], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    } catch {
      settle(null);
      return;
    }

    timer = setTimeout(() => {
      try {
        child.kill();
      } catch {}
      settle(null);
    }, BUILD_TIMEOUT_MS);

    child.on("error", () => settle(null));
    // csc writes its diagnostics to stdout and newline-terminates them; reading
    // the stream out keeps a full pipe from stalling the compiler.
    child.stdout?.on("data", () => {});
    child.on("close", (code) => {
      settle(code === 0 && existsSync(target) ? target : null);
    });
  });

  return building;
}
