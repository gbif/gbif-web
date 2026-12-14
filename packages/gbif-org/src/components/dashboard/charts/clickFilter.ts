import {
  filter2predicate,
  type FilterConfigType,
} from '@/dataManagement/filterAdapter/filter2predicate';

// What a click on a chart does to the search filter. A click is a breakdown: it narrows what is shown
// to the value clicked.
//
// - A value among the field's current values replaces them (country Denmark or Sweden, click Denmark:
//   Denmark).
// - Any other value is added to the predicate filter, which holds with the rest of the filter, and the
//   field's filter stays. Replacing could widen the search: with Aves as the taxon filter, a click on
//   Animalia would show all animals; with issue A, a click on issue B would drop A.
// - A range (a histogram bucket) follows the same rule: with a range already on the field, the bucket
//   is added to the predicate (years 1993–2024, click 1990–1994: both hold, so 1993–1994). A range with
//   an exclusive end (a decimal bucket: elevation 0 to < 500) always goes in the predicate: the search
//   page's range filter includes both ends.
// - A click that is a predicate already is added to it. A predicate already set is kept.

export type ClickFilter = Record<string, unknown[]>;
type Must = Record<string, unknown[] | undefined>;

export type ClickOptions = {
  /** The search page has a predicate filter (the occurrence search does; literature doesn't). */
  predicateFilter?: boolean;
  /** How the search page turns its filter into a predicate, so the click's predicate matches it. */
  filterConfig?: FilterConfigType;
  /** For fields that are read against a checklist (taxon, taxonomic issues). */
  checklistKey?: string;
};

/** The predicate filter's value is stored as JSON text, or as the object when read from a URL. */
function parse(value: unknown): unknown {
  if (typeof value !== 'string') return value ?? undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

type RangeValue = { type: 'range'; value: Record<'gte' | 'gt' | 'lte' | 'lt', unknown> };
const isRange = (v: unknown): v is RangeValue =>
  !!v && typeof v === 'object' && (v as RangeValue).type === 'range';

const same = (a: unknown, b: unknown) =>
  typeof a === 'object' || typeof b === 'object'
    ? JSON.stringify(a) === JSON.stringify(b)
    : String(a) === String(b);

/** The filter after a click: `must` as it was, with the click applied. */
export function applyClick(
  must: Must | undefined,
  click: ClickFilter,
  { predicateFilter = true, filterConfig, checklistKey }: ClickOptions = {}
): Must {
  const next: Must = { ...(must ?? {}) };
  const predicates: unknown[] = [];
  const asPredicate = (field: string, values: unknown[]) =>
    filter2predicate({ must: { [field]: values }, checklistKey }, filterConfig);

  for (const [field, values] of Object.entries(click)) {
    // Nothing to narrow to (a pie's "other" slice): the filter stays as it is.
    if (!values?.length) continue;
    if (field === 'predicate') {
      predicates.push(...values.map(parse).filter(Boolean));
      continue;
    }
    const current = next[field] ?? [];

    // A range the range filter can't hold: an exclusive end.
    const exclusive = values.some(
      (v) => isRange(v) && (v.value.gt !== undefined || v.value.lt !== undefined)
    );
    const inside = values.every((v) => current.some((c) => same(c, v)));
    if (!predicateFilter || ((current.length === 0 || inside) && !exclusive)) {
      next[field] = values;
      continue;
    }
    const predicate = asPredicate(field, values);
    if (predicate) predicates.push(predicate);
    else next[field] = values;
  }
  if (predicates.length) {
    const existing = parse(next.predicate?.[0]);
    // A predicate already in the filter (at the top level or directly under its `and`) is not
    // added again: clicking the same bar twice must not stack identical predicates.
    const present = (existing as { type?: string; predicates?: unknown[] } | undefined)?.type ===
      'and'
      ? (existing as { predicates: unknown[] }).predicates
      : existing
        ? [existing]
        : [];
    const fresh = predicates.filter((p, i) => {
      const json = JSON.stringify(p);
      return (
        !present.some((e) => JSON.stringify(e) === json) &&
        predicates.findIndex((q) => JSON.stringify(q) === json) === i
      );
    });
    if (!fresh.length) return next;
    // `present` is the existing predicate's own list when it is an `and`, so new ones join it
    // instead of nesting an `and` inside an `and`.
    const all = [...present, ...fresh];
    next.predicate = [JSON.stringify(all.length === 1 ? all[0] : { type: 'and', predicates: all })];
  }
  return next;
}
