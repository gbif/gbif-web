import config from '../config';

const translationEndpoint =
  config.translations || 'https://react-components.gbif.org/lib/translations';

// Per-language in-memory cache of the bundled translations file, stored as
// { data, inflight }. Each language is loaded on first use and then refreshed
// in the background every REFRESH_MS, because the translation files are
// republished independently of this service (served with max-age=60). Requests
// always get the last good dictionary immediately; only the very first load of
// a language waits. A failed refresh keeps the old dictionary and the next tick
// simply tries again.
const cache = new Map();

const REFRESH_MS = 60_000;

// How many times to retry within a single load attempt before giving up.
const MAX_RETRIES = 3;

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchWithRetry(url) {
  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      // Exponential back-off: 1 s, 2 s, 4 s …
      await delay(1000 * 2 ** (attempt - 1));
    }
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (err) {
      lastErr = err;
      // eslint-disable-next-line no-console
      console.warn(
        `Translation fetch attempt ${
          attempt + 1
        }/${MAX_RETRIES} failed for ${url}: ${err.message}`,
      );
    }
  }
  throw lastErr;
}

// Fetch a fresh dictionary into the entry. Never rejects: on failure the
// previous dictionary (if any) is kept.
function refresh(lang, entry) {
  const url = `${translationEndpoint}/${lang}.json`;
  entry.inflight = fetchWithRetry(url)
    .then((data) => {
      entry.data = data;
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.warn(
        `Failed to load translations for "${lang}" after ${MAX_RETRIES} attempts: ${err.message}`,
      );
    })
    .finally(() => {
      entry.inflight = null;
    });
  return entry.inflight;
}

async function loadLanguage(lang) {
  let entry = cache.get(lang);
  if (!entry) {
    entry = { data: null, inflight: null };
    cache.set(lang, entry);
    refresh(lang, entry);
    // unref so the timer never keeps the process alive.
    setInterval(() => {
      if (!entry.inflight) refresh(lang, entry);
    }, REFRESH_MS).unref();
  }
  if (entry.data) return entry.data;
  // First load still in progress: wait for it. If it failed, there is nothing
  // to serve until a later refresh succeeds, so callers fall back to raw keys.
  if (entry.inflight) await entry.inflight;
  return entry.data;
}

/**
 * Look up an enum translation, e.g. enums.basisOfRecord.PRESERVED_SPECIMEN.
 * Returns null when the language file or specific key is missing so callers
 * can fall back to the raw key.
 *
 * The first call for a given language triggers a single HTTP fetch; all
 * later calls (for any key in that language) reuse the cached file.
 */
export default async function getEnumTranslation({
  enumName,
  value,
  language,
}) {
  const lang = language || 'en';
  const dictionary = await loadLanguage(lang);
  if (!dictionary) return null;
  const key = `enums.${enumName}.${value}`;
  return dictionary[key] ?? null;
}
