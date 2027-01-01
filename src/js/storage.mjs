// Reading and writing in the browser. The site's keys start with "cnm:"; the names and the format of what
// is stored cannot change without a migration, because whoever already uses the site would lose their progress.
import { initialState } from './core.mjs';
import { normalizeState } from './external-data.mjs';
import { migrateLegacyStorage } from './legacy-storage.mjs';

const STATE_KEY = 'cnm:state';
const PREFIX = 'cnm:';
const MAX_LENGTH = 2_000_000; // nothing the site stores comes close to this

// Every page loads this module, so progress stored in the old format is converted before anything reads it.
migrateLegacyStorage();

export function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw && raw.length <= MAX_LENGTH ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* browser without storage: carry on without saving */
  }
}
export function readState() {
  const raw = readJson(STATE_KEY);
  return raw ? normalizeState(raw) : initialState();
}
export function writeState(state) {
  return writeJson(STATE_KEY, state);
}

/**
 * Erases what the site stored: progress, mock exam in progress, daily question and the privacy
 * choice. It only touches the site's own keys (prefix "cnm:"), because other sites published
 * on the same domain share the same storage.
 */
export function clearStorage() {
  for (const area of ['localStorage', 'sessionStorage']) {
    try {
      const storage = window[area];
      Object.keys(storage)
        .filter(k => k.startsWith(PREFIX))
        .forEach(k => storage.removeItem(k));
    } catch {
      /* nothing to erase */
    }
  }
}
