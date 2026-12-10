/** localStorage, or null where the browser blocks it (private modes, sandboxed frames). */
export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Runs a storage write; a full or blocked storage is ignored, since remembering things is best effort. */
export function tryStore(write: (storage: Storage) => void): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    write(storage);
  } catch {
    // Storage full or blocked.
  }
}
