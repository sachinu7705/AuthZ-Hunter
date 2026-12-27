import { useSyncExternalStore } from "react";
import { isDesktopOffline } from "./appMode";

// Keep the version-2 preference keys so currently hidden rows stay hidden.
const STORAGE_KEY = isDesktopOffline
  ? "authz-desktop-ui-history-hidden-v2"
  : "authz-history-hidden-v2";
const CHANGE_EVENT = "authz:scan-visibility-changed";

function snapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "[]";
  } catch {
    return "[]";
  }
}

function parseKeys(raw) {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value)
      ? [...new Set(value.filter(key => typeof key === "string"))]
      : [];
  } catch {
    return [];
  }
}

function subscribe(notify) {
  function onStorage(event) {
    if (event.key === STORAGE_KEY || event.key === null) notify();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, notify);
  };
}

export function useHiddenScanKeys() {
  return parseKeys(useSyncExternalStore(subscribe, snapshot, () => "[]"));
}

export function readHiddenScanKeys() {
  return parseKeys(snapshot());
}

export function writeHiddenScanKeys(keys) {
  const next = JSON.stringify([...new Set(keys)]);
  window.localStorage.setItem(STORAGE_KEY, next);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function scanIdentity(scan) {
  if (!Number.isInteger(scan.id) || typeof scan.started_at !== "string" ||
      !scan.started_at.trim()) return null;
  return JSON.stringify([scan.id, scan.started_at, String(scan.target ?? "")]);
}

export function pruneHiddenKeys(keys, scans) {
  const current = new Set(scans.map(scanIdentity).filter(Boolean));
  return [...new Set(keys.filter(key => current.has(key)))];
}

export function hiddenScanIds(scans, keys) {
  const current = new Set(pruneHiddenKeys(keys, scans));
  return new Set(scans
    .filter(scan => current.has(scanIdentity(scan)))
    .map(scan => String(scan.id)));
}

export function reconcileHiddenScans(scans) {
  const saved = readHiddenScanKeys();
  const current = pruneHiddenKeys(saved, scans);
  if (saved.length !== current.length) writeHiddenScanKeys(current);
}
