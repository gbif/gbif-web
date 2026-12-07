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
// - A range (a histogram bucket) is cut to the field's current range: years 1993–2024, a click on
//   1990–1994 gives 1993–1994. Adding it to the predicate would be simpler, but the occurrence API
//   gets two ranges on one field wrong: the last one wins. A range the search page's range filter
//   can't hold (an exclusive end, which a decimal bucket has: elevation 0 to < 500) goes in the
//   predicate instead, in place of the field's filter.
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

const same = (a: unknown, b: unknown) =>
  typeof a === 'object' || typeof b === 'object'
    ? JSON.stringify(a) === JSON.stringify(b)
    : String(a) === String(b);

export type Bounds = { gte?: number; gt?: number; lte?: number; lt?: number };
type RangeValue = { type: 'range'; value: Bounds };

const isRange = (v: unknown): v is RangeValue =>
  !!v && typeof v === 'object' && (v as RangeValue).type === 'range';

/** A range filter's value as bounds: `{type: 'range'}`, "1993,2024", "*,2000" or "2000". */
export function toBounds(value: unknown): Bounds | null {
  if (isRange(value)) return value.value;
  if (typeof value === 'number') return { gte: value, lte: value };
  if (typeof value !== 'string') return null;
  const [from, to = from] = value.split(',').map((s) => s.trim());
  const bound = (s: string) => (s === '' || s === '*' ? undefined : Number(s));
  const [gte, lte] = [bound(from), bound(to)];
  if ([gte, lte].some((n) => n !== undefined && !Number.isFinite(n))) return null;
  return { gte, lte };
}

/** Both ranges: the higher lower end and the lower upper end; at the same end, the exclusive one. */
export function intersect(a: Bounds, b: Bounds): Bounds {
  const lower = [a, b]
    .flatMap((r) => [
      r.gte !== undefined ? { value: r.gte, open: false } : null,
      r.gt !== undefined ? { value: r.gt, open: true } : null,
    ])
    .filter((x): x is { value: number; open: boolean } => !!x)
    .sort((x, y) => y.value - x.value || Number(y.open) - Number(x.open))[0];
  const upper = [a, b]
    .flatMap((r) => [
      r.lte !== undefined ? { value: r.lte, open: false } : null,
      r.lt !== undefined ? { value: r.lt, open: true } : null,
    ])
    .filter((x): x is { value: number; open: boolean } => !!x)
    .sort((x, y) => x.value - y.value || Number(y.open) - Number(x.open))[0];
  return {
    ...(lower ? { [lower.open ? 'gt' : 'gte']: lower.value } : {}),
    ...(upper ? { [upper.open ? 'lt' : 'lte']: upper.value } : {}),
  };
}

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

    // A bucket of a range: cut to the field's one range, if it has one.
    if (values.length === 1 && isRange(values[0])) {
      const base = current.length === 0 ? {} : current.length === 1 ? toBounds(current[0]) : null;
      if (base) {
        const bounds = intersect(base, values[0].value);
        const range = { type: 'range', value: bounds };
        const exclusive = bounds.gt !== undefined || bounds.lt !== undefined;
        if (!exclusive) {
          next[field] = [range];
        } else if (predicateFilter) {
          delete next[field];
          const predicate = asPredicate(field, [range]);
          if (predicate) predicates.push(predicate);
        } else {
          next[field] = [range];
        }
        continue;
      }
    }

    const inside = values.every((v) => current.some((c) => same(c, v)));
    if (current.length === 0 || inside || !predicateFilter) {
      next[field] = values;
      continue;
    }
    const predicate = asPredicate(field, values);
    if (predicate) predicates.push(predicate);
    else next[field] = values;
  }
  if (predicates.length) {
    const existing = parse(next.predicate?.[0]);
    const all = [...(existing ? [existing] : []), ...predicates];
    next.predicate = [JSON.stringify(all.length === 1 ? all[0] : { type: 'and', predicates: all })];
  }
  return next;
}
