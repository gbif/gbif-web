import config from '../config';

const translationEndpoint =
  config.translations || 'https://react-components.gbif.org/lib/translations';

// Per-language in-memory cache of the bundled translations file, stored as
// { data, expiresAt, inflight }. Entries go stale after TTL_MS because the
// translation files are republished independently of this service (served with
// max-age=60), so new translations show up without a restart.
//
// Stale-while-revalidate: once an entry is stale, callers keep getting the
// previous dictionary immediately while a single background refresh runs, so no
// request ever waits on a refresh (or its retries). Only the very first load of
// a language has to wait. `inflight` is shared so concurrent callers trigger one
// HTTP call.
const cache = new Map();

const TTL_MS = 60_000;

// How long to wait before allowing a retry after a failed load (ms).
const RETRY_COOLDOWN_MS = 60_000;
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
// previous dictionary (if any) is kept and the next attempt waits for the cooldown.
function refresh(lang, entry) {
  const url = `${translationEndpoint}/${lang}.json`;
  entry.inflight = fetchWithRetry(url)
    .then((data) => {
      entry.data = data;
      entry.expiresAt = Date.now() + TTL_MS;
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.warn(
        `Failed to load translations for "${lang}" after ${MAX_RETRIES} attempts: ${err.message}`,
      );
      entry.expiresAt = Date.now() + RETRY_COOLDOWN_MS;
    })
    .finally(() => {
      entry.inflight = null;
    });
  return entry.inflight;
}

async function loadLanguage(lang) {
  let entry = cache.get(lang);
  if (!entry) {
    entry = { data: null, expiresAt: 0, inflight: null };
    cache.set(lang, entry);
  }
  if (entry.data) {
    // Stale: serve what we have and refresh in the background.
    if (Date.now() >= entry.expiresAt && !entry.inflight) refresh(lang, entry);
    return entry.data;
  }
  // Nothing to serve yet: join a load in progress, or start one unless a recent
  // attempt failed and we are still cooling down.
  if (entry.inflight) {
    await entry.inflight;
    return entry.data;
  }
  if (Date.now() < entry.expiresAt) return null;
  await refresh(lang, entry);
  return entry.data;
}

/**
 * Look up an enum translation, e.g. enums.basisOfRecord.PRESERVED_SPECIMEN.
 * Returns null when the language file or specific key is missing so callers
 * can fall back to the raw key.
 *
 * The first call for a given language triggers a single HTTP fetch; all
 * later calls (for any key in that language) reuse the cached file. When the
 * cached file goes stale it is refreshed in the background while the old copy
 * is still served.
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
