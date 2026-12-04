// What a click on a chart does to the search filter. A click is a breakdown: it narrows what is shown
// to the value clicked. The chart only shows values inside the current filter, so the clicked value
// replaces the field's current values (country Denmark or Sweden, click Denmark: Denmark).
//
// A list field (issues, recorded by) is the exception. With issue A filtered, the chart counts records
// with A, so clicking issue B means "A and B", which a field's values (any of them) can't say. Then the
// click goes in the predicate filter, which holds with everything else. The same goes for a click that
// is a predicate already (a decimal heatmap bucket). A predicate already set is kept.

export type ClickFilter = Record<string, unknown[]>;
type Must = Record<string, unknown[] | undefined>;

export type ClickOptions = {
  /** Fields in the click that are lists: a record can have several values. */
  listFields?: string[];
  /** The search page has a predicate filter (the occurrence search does; literature doesn't). */
  predicateFilter?: boolean;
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

type Range = { type: 'range'; value: Partial<Record<'gte' | 'gt' | 'lte' | 'lt', unknown>> };
const comparison = {
  gte: 'greaterThanOrEquals',
  gt: 'greaterThan',
  lte: 'lessThanOrEquals',
  lt: 'lessThan',
} as const;

/** A filter value as a predicate on the field: a value is equality, a range its bounds. */
function toPredicate(field: string, value: unknown): unknown {
  const range = value as Range;
  if (range && typeof range === 'object' && range.type === 'range') {
    const bounds = Object.entries(range.value)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([bound, v]) => ({
        type: comparison[bound as keyof typeof comparison],
        key: field,
        value: v,
      }));
    return bounds.length === 1 ? bounds[0] : { type: 'and', predicates: bounds };
  }
  return { type: 'equals', key: field, value };
}

/** The filter after a click: `must` as it was, with the click applied. */
export function applyClick(
  must: Must | undefined,
  click: ClickFilter,
  { listFields = [], predicateFilter = true }: ClickOptions = {}
): Must {
  const next: Must = { ...(must ?? {}) };
  const predicates: unknown[] = [];
  for (const [field, values] of Object.entries(click)) {
    if (field === 'predicate') {
      predicates.push(...values.map(parse).filter(Boolean));
    } else if (predicateFilter && listFields.includes(field) && (next[field]?.length ?? 0) > 0) {
      // The filter handles of list fields are their predicate keys (issue, recordedBy, typeStatus).
      predicates.push(...values.map((value) => toPredicate(field, value)));
    } else {
      next[field] = values;
    }
  }
  if (predicates.length) {
    const existing = parse(next.predicate?.[0]);
    const all = [...(existing ? [existing] : []), ...predicates];
    next.predicate = [JSON.stringify(all.length === 1 ? all[0] : { type: 'and', predicates: all })];
  }
  return next;
}
