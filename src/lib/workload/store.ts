import {
  createDefaultState,
  deserializeState,
  serializeState,
  STORAGE_KEY,
  type FormState,
} from "./persistence";

/**
 * Tiny external store backed by localStorage, consumed with useSyncExternalStore.
 * The server snapshot is `null`, so the UI renders a skeleton until the
 * client has loaded the saved form (no hydration mismatch).
 */
let cache: FormState | null = null;
const listeners = new Set<() => void>();

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode, policy): work in memory
  }
}

function writeStorage(state: FormState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeState(state));
  } catch {
    // Quota or blocked storage: the form keeps working, it just won't persist.
  }
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function getSnapshot(): FormState {
  if (cache === null) cache = deserializeState(readStorage());
  return cache;
}

export function getServerSnapshot(): FormState | null {
  return null;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = deserializeState(event.newValue);
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function updateState(updater: (current: FormState) => FormState): void {
  cache = updater(getSnapshot());
  writeStorage(cache);
  emit();
}

export function resetState(): void {
  cache = createDefaultState();
  writeStorage(cache);
  emit();
}
