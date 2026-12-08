// Two-dimensional chart: what to ask the API for, how to read the answer, how to colour it. No React,
// so it can be tested on its own.
//
// The API has no cross-count, but every facet or histogram bucket carries `occurrences`, a search
// restricted to that bucket. So the table is one query: the row axis, and inside each row bucket the
// column axis. A numeric axis is a histogram, which needs an interval; that is planned from the
// field's minimum and maximum under the current filter (`buildStatsQuery`).
import type { Dimension } from './dimensions';
import { conceptNames, type ConceptWithParents } from '../conceptNames';

export const LIMITS = {
  /** Lines of a terms axis down the side, per page; the rest are counted together. */
  rows: 12,
  /** Values listed in each row of the "top per row" layout: all that each row's facet returns. */
  rank: 40,
  /** Histogram buckets: aim for `target`, never more than `max` (an interval is raised to keep to it). */
  bins: { target: 10, max: 24 },
  /**
   * Values asked for in each row's column facet. The table with the same columns in every row is only
   * used when the column has no more values than this: then every row's facet is complete, every cell
   * exact, and every value a column (`fitsOverall`).
   */
  nested: 40,
};

export type Layout = 'overall' | 'perRow';
export type Shade = 'count' | 'row' | 'column';

/** Round to 12 significant digits: 0.1 * 3 is 0.30000000000000004 otherwise. */
export const tidy = (n: number) => Number(n.toPrecision(12));

const sumOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const num = (x: unknown): number | null => {
  if (x === null || x === undefined || x === '') return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};

// ---- intervals ---------------------------------------------------------------------------------

export type Stats = { min?: number | null; max?: number | null };

/** A round width near `raw`: 1, 2, 2.5 or 5 times a power of ten. */
export function niceWidth(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = [1, 2, 2.5, 5, 10].find((x) => x * p >= raw * 0.999) ?? 10;
  return tidy(m * p);
}

/**
 * Bucket sizes are whole numbers, whatever the field: the API names a bucket by its lower edge as an ID,
 * and a fractional edge (-89.5) is an error that blanks the whole histogram.
 */
const whole = (width: number) => Math.max(1, Math.ceil(width));

/** About `bins.target` buckets between the smallest and largest value. */
export function autoInterval(stats: Stats | undefined): number {
  const [min, max] = [num(stats?.min), num(stats?.max)];
  if (min === null || max === null || !(max > min)) return 1;
  return whole(niceWidth((max - min) / LIMITS.bins.target));
}

/**
 * The interval to use: the one asked for, raised if it would give more than `bins.max` buckets,
 * or the automatic one. `auto` is returned too, to show as the default.
 */
export function resolveInterval(
  stats: Stats | undefined,
  requested?: number
): { interval: number; auto: number; raised: boolean } {
  const auto = autoInterval(stats);
  if (!(Number(requested) > 0)) return { interval: auto, auto, raised: false };
  const [min, max] = [num(stats?.min), num(stats?.max)];
  const least = min !== null && max !== null ? (max - min) / LIMITS.bins.max : 0;
  if (Number(requested) >= least) {
    const interval = whole(Number(requested));
    return { interval, auto, raised: interval > Number(requested) };
  }
  // Raised: to a round size (1,000 rather than 572), at least as big as needed.
  let interval = whole(niceWidth(least));
  if (interval < least) interval = whole(niceWidth(least * 1.01));
  return { interval, auto, raised: true };
}

/** A bucket as text: "2000–2009", "2000" for whole numbers in buckets of one, "10–20" otherwise. */
export function binLabel(
  key: number,
  interval: number,
  integer: boolean,
  format: (n: number) => string = String,
  range: (from: string, to: string) => string = (from, to) => `${from}–${to}`,
  bounds?: [number, number]
): string {
  const clamp = (n: number) => (bounds ? Math.min(bounds[1], Math.max(bounds[0], n)) : n);
  if (integer) {
    return interval === 1
      ? format(key)
      : range(format(clamp(key)), format(clamp(tidy(key + interval - 1))));
  }
  return range(format(clamp(key)), format(clamp(tidy(key + interval))));
}

// ---- queries -----------------------------------------------------------------------------------

/** An axis as planned: the dimension and, for histograms, the interval. */
export type AxisPlan = {
  dim: Dimension;
  interval?: number;
};

/** Minimum and maximum of each numeric axis, under the filter. Undefined when no axis is numeric. */
export function buildStatsQuery(rows: Dimension, cols: Dimension): string | undefined {
  const fields = [
    ['rows', rows],
    ['cols', cols],
  ].filter(([, d]) => (d as Dimension).kind === 'histogram') as [string, Dimension][];
  if (!fields.length) return undefined;
  const selection = fields.map(([alias, d]) => `${alias}: ${d.id} { min max }`).join(' ');
  return `query crosstabStats($q: String, $predicate: Predicate) {
  search: occurrenceSearch(q: $q, predicate: $predicate) { stats { ${selection} } }
}`;
}

export type StatsData = { search?: { stats?: { rows?: Stats; cols?: Stats } } };

/**
 * The intervals to ask for, from the stats and what the user asked for. A numeric axis always covers
 * every value under the filter: outliers (elevation typos) stretch the scale and show as such, for the
 * user to filter out, rather than being left out unseen.
 */
export function planAxes(
  rows: Dimension,
  cols: Dimension,
  stats: StatsData | undefined,
  requested: { rows?: number; cols?: number }
): {
  rows: AxisPlan;
  cols: AxisPlan;
  auto: { rows?: number; cols?: number };
  raised: { rows: boolean; cols: boolean };
} {
  const axis = (dim: Dimension, s: Stats | undefined, ask?: number) => {
    if (dim.kind !== 'histogram') return { plan: { dim } as AxisPlan };
    const r = resolveInterval(s, ask);
    return { r, plan: { dim, interval: r.interval } as AxisPlan };
  };
  const r = axis(rows, stats?.search?.stats?.rows, requested.rows);
  const c = axis(cols, stats?.search?.stats?.cols, requested.cols);
  return {
    rows: r.plan,
    cols: c.plan,
    auto: { rows: r.r?.auto, cols: c.r?.auto },
    raised: { rows: !!r.r?.raised, cols: !!c.r?.raised },
  };
}

/** One level of the query: the axis's buckets, with `inner` (a selection on `occurrences`) in each. */
function level(axis: AxisPlan, alias: string, size: number, inner?: string, paged = false): string {
  const { dim } = axis;
  const occurrences = inner ? `occurrences { ${inner} }` : '';
  // A bucket with a search inside is a row: its filter (`_predicate`) is what its own no-value count
  // narrows (`buildNoValueQuery`).
  const predicate = inner ? '_predicate' : '';
  if (dim.kind === 'histogram') {
    return `histogram { ${alias}: ${dim.id}(interval: ${axis.interval ?? 1}) { buckets { key count ${predicate} ${occurrences} } } }`;
  }
  const from = paged ? ', from: $from' : '';
  const checklist = dim.checklist ? ', checklistKey: $checklistKey' : '';
  return `facet { ${alias}: ${dim.id}(size: ${size}${from}${checklist}) { key count label(language: $language) ${predicate} ${occurrences} } }`;
}

/** Rows come a page at a time when they are terms whose facet takes `from`. Histograms come whole. */
export const pagesRows = (rows: AxisPlan) => rows.dim.kind === 'terms' && !rows.dim.noPaging;

const cardinalityOf = (alias: string, dim: Dimension) =>
  `${alias}: ${dim.id}${dim.checklist && !dim.cardinalityWithoutChecklist ? '(checklistKey: $checklistKey)' : ''}`;

/** The query for the table: rows, and the columns inside each row. `colSize` is how many values of a terms column. */
export function buildQuery(
  rows: AxisPlan,
  cols: AxisPlan,
  colSize: number = LIMITS.nested
): string {
  // GraphQL rejects a variable that is declared and not used: labels (and so the language) come with
  // terms axes only, the checklist with taxon axes only.
  const language =
    rows.dim.kind === 'terms' || cols.dim.kind === 'terms' ? ', $language: String' : '';
  const checklist = rows.dim.checklist || cols.dim.checklist ? ', $checklistKey: ID' : '';
  const paged = pagesRows(rows);
  // How many values a terms column has decides which columns are shown and whether they are exact;
  // how many rows there are, whether there is a next page.
  const counted = [
    ...(paged ? [cardinalityOf('rows', rows.dim)] : []),
    ...(cols.dim.kind === 'terms' ? [cardinalityOf('cols', cols.dim)] : []),
  ];
  const cardinality = counted.length ? `cardinality { ${counted.join(' ')} }` : '';
  // `rowValues` counts the records with a row value (`rowValuePredicate`): the rest of the records
  // outside the rows shown have none.
  return `query crosstab($q: String, $predicate: Predicate, $rowValuePredicate: Predicate${language}${checklist}${paged ? ', $from: Int' : ''}) {
  search: occurrenceSearch(q: $q, predicate: $predicate) {
    documents(size: 0) { total }
    ${cardinality}
    ${level(cols, 'colTotals', LIMITS.nested)}
    ${level(rows, 'rows', LIMITS.rows, `documents(size: 0) { total } ${level(cols, 'cols', colSize)}`, paged)}
  }
  rowValues: occurrenceSearch(q: $q, predicate: $rowValuePredicate) {
    documents(size: 0) { total }
  }${concepts('rowConcepts', rows.dim)}${
    sameVocabulary(rows.dim, cols.dim) ? '' : concepts('colConcepts', cols.dim)
  }
}`;
}

/**
 * A vocabulary's concepts with their broader ones, so rows and columns can be labelled with their path
 * (Larva ❯ Caterpillar): facets count by lineage, so a value counts its narrower concepts too. The life
 * stage facet has no concept of its own, so the vocabulary is fetched whole (the biggest has about 50).
 */
const concepts = (alias: 'rowConcepts' | 'colConcepts', dim: Dimension) =>
  dim.hierarchical && dim.vocabulary
    ? `
  ${alias}: vocabularyConceptSearch(vocabulary: "${dim.vocabulary}", limit: 1000) {
    results { name title: uiLabel(language: $language) parents { name title: uiLabel(language: $language) } }
  }`
    : '';

/** The filter for `rowValues`: the table's, and records with a value in the row field. */
export function rowValuePredicate(
  tablePredicate: unknown,
  rows: AxisPlan,
  checklistKey?: string
): unknown {
  return {
    type: 'and',
    predicates: [
      ...(tablePredicate ? [tablePredicate] : []),
      { type: 'isNotNull', key: rows.dim.id, ...(rows.dim.checklist ? { checklistKey } : {}) },
    ],
  };
}

/**
 * The records outside the rows shown, split: those in rows that aren't shown, and those with no row
 * value. Unknown (null) without the `rowValues` count. With a multi-valued row field a record can be in
 * several rows, so "in rows not shown" can't be told from counts and is null too.
 */
function rowsSplit(
  data: CrosstabData | undefined,
  rows: AxisPlan,
  shown: number,
  total: number
): { rowsNotShown: number | null; noRowValue: number | null } {
  const withValue = num(data?.rowValues?.documents?.total);
  if (withValue === null) return { rowsNotShown: null, noRowValue: null };
  return {
    rowsNotShown: rows.dim.multi ? null : Math.max(0, withValue - shown),
    noRowValue: Math.max(0, total - withValue),
  };
}

// ---- reading the answer ------------------------------------------------------------------------

type RawBucket = {
  key: string | number;
  count: number | string;
  label?: string | null;
  /** A row's filter: the table's and the row's value. */
  _predicate?: unknown;
  occurrences?: Raw | null;
};
export type Raw = {
  /** In a row: all its records, counted exactly (a facet's count is approximate). */
  documents?: { total?: number | string } | null;
  facet?: Record<string, RawBucket[] | null | undefined> | null;
  histogram?: Record<string, { buckets?: RawBucket[] | null } | null | undefined> | null;
};
export type CrosstabData = {
  /** In the table query: all records under the filter with a row value. */
  rowValues?: { documents?: { total?: number } } | null;
  /** In the table query, for a vocabulary row field: its concepts and their broader ones. */
  rowConcepts?: Concepts;
  /** The same for a vocabulary column field, unless it is the rows' vocabulary. */
  colConcepts?: Concepts;
  search?:
    | (Raw & {
        documents?: { total?: number };
        cardinality?: { rows?: number | string | null; cols?: number | string | null } | null;
      })
    | null;
};

type Bucket = {
  key: string | number;
  label: string;
  count: number;
  predicate?: unknown;
  occurrences?: Raw | null;
};

function readBuckets(parent: Raw | null | undefined, alias: string, dim: Dimension): Bucket[] {
  const histogram = dim.kind === 'histogram';
  const raw = histogram ? parent?.histogram?.[alias]?.buckets : parent?.facet?.[alias];
  return (raw ?? []).map((b) => ({
    key: histogram ? Number(b.key) : b.key,
    label: b.label ?? String(b.key),
    count: Number(b.count) || 0,
    predicate: b._predicate,
    occurrences: b.occurrences,
  }));
}

/** Same key, same string: a histogram's keys are floats that must match after rounding. */
const keyOf = (dim: Dimension, key: string | number) =>
  dim.kind === 'histogram' ? String(tidy(Number(key))) : String(key);

type Concepts = { results?: Array<{ name: string } & ConceptWithParents> | null } | null;

/** Both axes are the same vocabulary, so its concepts are fetched once. */
const sameVocabulary = (a: Dimension, b: Dimension) =>
  !!a.hierarchical && !!a.vocabulary && a.vocabulary === b.vocabulary;

/** A vocabulary's concepts by name, for labelling the lines of an axis. */
const byName = (concepts: Concepts | undefined) =>
  new Map((concepts?.results ?? []).map((c) => [c.name, c]));

/** The concepts of the column's vocabulary: fetched once when the rows have the same. */
const columnConcepts = (data: CrosstabData | undefined, rows: AxisPlan, cols: AxisPlan) =>
  byName(sameVocabulary(rows.dim, cols.dim) ? data?.rowConcepts : data?.colConcepts);

/** A line with its broader concepts, when the vocabulary has the value. */
function withPath(line: Line, concepts: Map<string, ConceptWithParents>): Line {
  const concept = concepts.get(String(line.key));
  if (!concept) return line;
  const names = conceptNames(line.label, concept);
  return { ...line, label: names[names.length - 1], path: names.slice(0, -1) };
}

/** A line's label with its broader concepts: Larva ❯ Caterpillar. */
export const pathLabel = (line: Pick<Line, 'label' | 'path'>) =>
  [...(line.path ?? []), line.label].join(' ❯ ');

const byKeyOrder = (a: { key: string | number }, b: { key: string | number }) =>
  Number(a.key) - Number(b.key) || String(a.key).localeCompare(String(b.key));

/** Every bucket from the lowest to the highest, empty or not, so the scale reads evenly. */
function fill(buckets: Bucket[], interval: number): Bucket[] {
  if (!buckets.length) return [];
  const have = new Map(buckets.map((b) => [String(tidy(Number(b.key))), b]));
  const keys = buckets.map((b) => tidy(Number(b.key)));
  const [min, max] = [Math.min(...keys), Math.max(...keys)];
  const out: Bucket[] = [];
  for (
    let k = min;
    k <= max + interval / 2 && out.length < LIMITS.bins.max + 2;
    k = tidy(k + interval)
  ) {
    out.push(have.get(String(k)) ?? { key: k, label: String(k), count: 0 });
  }
  return out;
}

export type Line = {
  key: string | number;
  label: string;
  count: number;
  /** A vocabulary value's broader concepts, broadest first. */
  path?: string[];
};

export type Table = {
  rows: Line[];
  cols: Line[];
  /** counts[row][col] */
  counts: number[][];
  /** Per row: records with no value in the column field. */
  noValue: number[];
  /** Per row: records with a value that isn't a column; null for a multi-valued column (unknowable). */
  other: (number | null)[];
  /** Some record under the filter has no column value: the column is shown on every page. */
  showNoValue: boolean;
  /** The column has values that aren't columns (and has one value per record): shown on every page. */
  showOther: boolean;
  /** Over all rows, like the column totals: records with no column value; null when unknown. */
  noValueTotal: number | null;
  /** Over all rows: records with a column value that isn't a column; null when unknown or multi. */
  otherTotal: number | null;
  /** All records matching the filter. */
  total: number;
  /** Records in rows that are not shown (other values, or no value). */
  rowsOther: number;
  /** Of those, in rows that aren't shown, and with no row value; null when unknown (`rowsSplit`). */
  rowsNotShown: number | null;
  noRowValue: number | null;
  /**
   * Column counts are each value's total under the filter, across all rows. Otherwise (the totals
   * didn't come back) they are the sum over the rows shown.
   */
  colTotalsKnown: boolean;
  /** Every value of the column is a column. */
  allCols: boolean;
};

/** How numbers and ranges are written: the page's locale decides, so the caller passes it in. */
export type Fmt = { number: (n: number) => string; range?: (from: string, to: string) => string };

const plainFmt: Fmt = { number: String };

function rowLines(
  data: CrosstabData | undefined,
  axis: AxisPlan,
  fmt: Fmt
): { lines: Line[]; buckets: Bucket[] } {
  let buckets = readBuckets(data?.search, 'rows', axis.dim);
  if (axis.dim.kind === 'histogram') buckets = fill(buckets.sort(byKeyOrder), axis.interval ?? 1);
  else if (axis.dim.byKey) buckets = [...buckets].sort(byKeyOrder);
  const concepts = byName(data?.rowConcepts);
  // A row's own search counts its records exactly; the facet's count is approximate.
  buckets = buckets.map((b) => ({ ...b, count: num(b.occurrences?.documents?.total) ?? b.count }));
  return {
    buckets,
    lines: buckets.map((b) => withPath(lineOf(axis, b, b.count, fmt), concepts)),
  };
}

function lineOf(axis: AxisPlan, b: Bucket, count: number, fmt: Fmt): Line {
  const { dim } = axis;
  const label =
    dim.kind === 'histogram'
      ? binLabel(
          Number(b.key),
          axis.interval ?? 1,
          !!dim.integer,
          dim.plain ? String : fmt.number,
          fmt.range,
          dim.bounds
        )
      : b.label;
  return { key: b.key, label, count };
}

/**
 * The answer as a table, a count for each pair. The columns come from the column's own facet under the
 * filter, not from the rows shown, so every page of rows has the same columns: every value, as this is
 * used when there are at most `LIMITS.nested` (`fitsOverall`). A column a row lacks is zero, as every
 * row's facet is complete.
 */
export function shapeTable(
  data: CrosstabData | undefined,
  rows: AxisPlan,
  cols: AxisPlan,
  fmt: Fmt = plainFmt,
  noValueData?: NoValueData
): Table {
  const root = data?.search;
  const { buckets: rowBuckets, lines: rowLine } = rowLines(data, rows, fmt);
  const children = rowBuckets.map((b) => readBuckets(b.occurrences, 'cols', cols.dim));

  // Each column value's total under the filter, across all rows: what "% of column" divides by. The
  // sum over the rows shown would leave out the other rows, and count a record with several row values
  // more than once.
  const totalBuckets = readBuckets(root, 'colTotals', cols.dim);
  const totals = new Map(totalBuckets.map((b) => [keyOf(cols.dim, b.key), b.count]));
  const colTotalsKnown = totals.size > 0;

  // Without the column's own facet (it failed), fall back to the values the rows shown have, summed.
  const sums = new Map<string, { bucket: Bucket; sum: number }>();
  if (colTotalsKnown) {
    for (const bucket of totalBuckets)
      sums.set(keyOf(cols.dim, bucket.key), { bucket, sum: bucket.count });
  } else {
    for (const bucket of children.flat()) {
      const k = keyOf(cols.dim, bucket.key);
      const have = sums.get(k);
      if (have) have.sum += bucket.count;
      else sums.set(k, { bucket, sum: bucket.count });
    }
  }
  const values = columnCardinality(data) ?? sums.size;
  const allCols = values <= LIMITS.nested;
  let colBuckets: Bucket[];
  if (cols.dim.kind === 'histogram') {
    colBuckets = fill([...sums.values()].map((s) => s.bucket).sort(byKeyOrder), cols.interval ?? 1);
  } else {
    colBuckets = [...sums.values()]
      .sort((a, b) => b.sum - a.sum || String(a.bucket.key).localeCompare(String(b.bucket.key)))
      .slice(0, LIMITS.nested)
      .map((s) => s.bucket);
    if (cols.dim.byKey) colBuckets.sort(byKeyOrder);
  }

  const index = new Map(colBuckets.map((b, j) => [keyOf(cols.dim, b.key), j]));
  const colConcepts = columnConcepts(data, rows, cols);
  const counts = rowBuckets.map((_, i) => {
    const line = colBuckets.map(() => 0);
    for (const b of children[i]) {
      const j = index.get(keyOf(cols.dim, b.key));
      if (j !== undefined) line[j] += b.count;
    }
    return line;
  });
  const total = Number(root?.documents?.total) || 0;
  const none = noValues(data, rows, cols, noValueData, rowBuckets, children);
  return {
    rows: rowLine,
    cols: colBuckets.map((b, j) =>
      withPath(
        lineOf(
          cols,
          b,
          (colTotalsKnown ? totals.get(keyOf(cols.dim, b.key)) : undefined) ??
            sumOf(counts.map((r) => r[j])),
          fmt
        ),
        colConcepts
      )
    ),
    counts,
    noValue: none.perRow,
    other: rowLine.map((r, i) =>
      cols.dim.multi ? null : Math.max(0, r.count - none.perRow[i] - sumOf(counts[i]))
    ),
    showNoValue: showNoValue(rows, cols, none),
    showOther: cols.dim.kind === 'terms' && !cols.dim.multi && values > colBuckets.length,
    noValueTotal: none.total,
    otherTotal:
      none.total === null || !colTotalsKnown || cols.dim.multi || cols.dim.kind !== 'terms'
        ? null
        : Math.max(
            0,
            total -
              none.total -
              sumOf(colBuckets.map((b) => totals.get(keyOf(cols.dim, b.key)) ?? 0))
          ),
    total,
    rowsOther: Math.max(0, total - sumOf(rowLine.map((r) => r.count))),
    ...rowsSplit(data, rows, sumOf(rowLine.map((r) => r.count)), total),
    colTotalsKnown,
    allCols: cols.dim.kind === 'histogram' || allCols,
  };
}

/** How many values a paged terms row axis has under the filter, when the API said. */
export function rowCardinality(data: CrosstabData | undefined): number | null {
  return num(data?.search?.cardinality?.rows);
}

/** How many values a terms column has under the filter, when the API said. */
export function columnCardinality(data: CrosstabData | undefined): number | null {
  return num(data?.search?.cardinality?.cols);
}

/**
 * Whether "top overall" is exact. It picks the biggest columns from each row's own top values, so a
 * value outside a row's top would show as an empty cell although the row has records with it. That
 * can't happen when the column has at most `LIMITS.nested` values. Numeric columns are fetched whole.
 * Without a cardinality, every row's facet having come back short of the limit tells the same.
 */
export function fitsOverall(
  data: CrosstabData | undefined,
  rows: AxisPlan,
  cols: AxisPlan
): boolean {
  if (cols.dim.kind !== 'terms') return true;
  const cardinality = columnCardinality(data);
  if (cardinality !== null) return cardinality <= LIMITS.nested;
  return !readBuckets(data?.search, 'rows', rows.dim).some(
    (b) => readBuckets(b.occurrences, 'cols', cols.dim).length >= LIMITS.nested
  );
}

export type RankedRow = Line & {
  items: Line[];
  /** Records with no value in the column field. */
  noValue: number;
  /** Records with a value outside the row's own top; null for a multi-valued column. */
  other: number | null;
};

export type Ranked = {
  rows: RankedRow[];
  width: number;
  total: number;
  rowsOther: number;
  rowsNotShown: number | null;
  noRowValue: number | null;
  showNoValue: boolean;
  showOther: boolean;
};

/** The answer as rows that each list their own biggest values of the column. */
export function shapeRanked(
  data: CrosstabData | undefined,
  rows: AxisPlan,
  cols: AxisPlan,
  fmt: Fmt = plainFmt,
  noValueData?: NoValueData
): Ranked {
  const root = data?.search;
  const { buckets, lines } = rowLines(data, rows, fmt);
  const all = buckets.map((b) => readBuckets(b.occurrences, 'cols', cols.dim));
  const none = noValues(data, rows, cols, noValueData, buckets, all);
  const colConcepts = columnConcepts(data, rows, cols);
  const out = lines.map((line, i): RankedRow => {
    const children = [...all[i]]
      .sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)))
      .slice(0, LIMITS.rank);
    const items = children.map((c) => withPath(lineOf(cols, c, c.count, fmt), colConcepts));
    return {
      ...line,
      items,
      noValue: none.perRow[i],
      other: cols.dim.multi
        ? null
        : Math.max(0, line.count - none.perRow[i] - sumOf(items.map((c) => c.count))),
    };
  });
  const total = Number(root?.documents?.total) || 0;
  return {
    rows: out,
    width: Math.max(0, ...out.map((r) => r.items.length)),
    total,
    rowsOther: Math.max(0, total - sumOf(lines.map((l) => l.count))),
    ...rowsSplit(data, rows, sumOf(lines.map((l) => l.count)), total),
    showNoValue: showNoValue(rows, cols, none),
    showOther: !cols.dim.multi && (columnCardinality(data) ?? Infinity) > LIMITS.rank,
  };
}

// ---- other, and no value ------------------------------------------------------------------------

/**
 * What a row leaves out of its shown cells is split in two: records with no value in the column field
 * ("no value"), and records with a value that isn't a column ("other"). No value is counted per row
 * shown: the row's own filter (its bucket's `_predicate`, the same search its cells come from) and no
 * column value. Other is then the rest: the row's records less no value and the cells shown, which
 * holds only when a record has one column value (`Dimension.multi`). One more count, over all rows,
 * gives the totals and decides whether the no-value column is shown at all.
 */
export function buildNoValueQuery(rowCount: number): string {
  const rows = Array.from({ length: rowCount }, (_, i) => `n${i}`);
  const count = (alias: string) =>
    `  ${alias}: occurrenceSearch(q: $q, predicate: $${alias}) { documents(size: 0) { total } }`;
  return `query crosstabNoValue($q: String, $all: Predicate${rows.map((a) => `, $${a}: Predicate`).join('')}) {
${['all', ...rows].map(count).join('\n')}
}`;
}

/** Each count's answer, by alias: `all`, then `n0`, `n1`, … for the rows shown. */
export type NoValueData = Record<
  string,
  { documents?: { total?: number | string } } | null | undefined
>;

const noColumnValue = (cols: AxisPlan, checklistKey?: string) => ({
  type: 'isNull',
  key: cols.dim.id,
  ...(cols.dim.checklist ? { checklistKey } : {}),
});

const and = (...predicates: unknown[]) => ({
  type: 'and',
  predicates: predicates.filter(Boolean),
});

/**
 * The variables for `buildNoValueQuery`, for the rows in `data`. Null when a row came without its
 * filter: then no counts are asked for, and the table makes do (`noValues`).
 */
export function noValueVariables(
  data: CrosstabData | undefined,
  rows: AxisPlan,
  cols: AxisPlan,
  tablePredicate: unknown,
  checklistKey?: string
): Record<string, unknown> | null {
  const buckets = readBuckets(data?.search, 'rows', rows.dim);
  if (buckets.some((b) => !b.predicate)) return null;
  const none = noColumnValue(cols, checklistKey);
  return Object.fromEntries([
    ['all', and(tablePredicate, none)],
    ...buckets.map((b, i) => [`n${i}`, and(b.predicate, none)]),
  ]);
}

/**
 * Whether the no-value column is shown: when some record under the filter has no column value. Not
 * with the same field on both axes: every row has a value of it, so the column would be all zeros.
 */
function showNoValue(
  rows: AxisPlan,
  cols: AxisPlan,
  none: { perRow: number[]; total: number | null }
): boolean {
  if (rows.dim.id === cols.dim.id) return false;
  return none.total !== null ? none.total > 0 : none.perRow.some((n) => n > 0);
}

/**
 * Per row, its records with no column value, and the same over all rows. Without the counts (the
 * request failed), a column with one value per record and complete row facets still tells: what a row
 * has beyond its column values has none. Otherwise there is nothing to go on, and no value is 0 and
 * the total unknown.
 */
function noValues(
  data: CrosstabData | undefined,
  rows: AxisPlan,
  cols: AxisPlan,
  noValueData: NoValueData | undefined,
  rowBuckets: Bucket[],
  children: Bucket[][]
): { perRow: number[]; total: number | null } {
  const counted = (alias: string) => num(noValueData?.[alias]?.documents?.total);
  // The counts are asked for in the API's order of the rows (`noValueVariables`); the table may show
  // them in another (months by number, histogram buckets by value, with empty ones filled in).
  const alias = new Map(
    readBuckets(data?.search, 'rows', rows.dim).map((b, i) => [String(b.key), `n${i}`])
  );
  const derivable = !cols.dim.multi && fitsOverall(data, rows, cols);
  const perRow = rowBuckets.map(
    (b, i) =>
      counted(alias.get(String(b.key)) ?? '') ??
      (derivable ? Math.max(0, b.count - sumOf(children[i].map((c) => c.count))) : 0)
  );
  const totalBuckets = readBuckets(data?.search, 'colTotals', cols.dim);
  const total = Number(data?.search?.documents?.total) || 0;
  return {
    perRow,
    total:
      counted('all') ??
      (derivable && totalBuckets.length
        ? Math.max(0, total - sumOf(totalBuckets.map((b) => b.count)))
        : null),
  };
}

// ---- clicks ------------------------------------------------------------------------------------

/**
 * The filter a line stands for, in the shape `handleRedirect` takes. A histogram bucket is a range from
 * its key up to, not including, the next bucket's. For whole numbers that is up to the next one less
 * (2000–2009). Other numbers (elevation 100.5) keep the exclusive end, which the search page's range
 * filter can't hold, so the click puts them in the predicate filter (`applyClick`).
 * Empty when the dimension has no filter on the search page.
 */
export function lineFilter(axis: AxisPlan, key: string | number): Record<string, unknown[]> {
  const { dim } = axis;
  if (dim.clickable === false) return {};
  // Yes/no filters store "true" and "false" as text; the facet's keys are booleans.
  if (dim.kind === 'terms') return { [dim.filter]: [typeof key === 'boolean' ? String(key) : key] };
  const from = Number(key);
  const to = tidy(from + (axis.interval ?? 1));
  const end = dim.integer ? { lte: to - 1 } : { lt: to };
  return { [dim.filter]: [{ type: 'range', value: { gte: from, ...end } }] };
}

/** Whether a click on this axis's lines can filter. */
export const canFilter = (axis: AxisPlan) => axis.dim.clickable !== false;

/**
 * Whether a click on a cell can filter. With the same field on both axes, two values in a filter mean
 * either of them, not both, so only a cell of a value with itself can.
 */
export const canFilterCell = (
  rows: AxisPlan,
  rowKey: string | number,
  cols: AxisPlan,
  colKey: string | number
) =>
  canFilter(rows) &&
  canFilter(cols) &&
  (rows.dim.id !== cols.dim.id || String(rowKey) === String(colKey));

/**
 * The filter for a cell: both lines'. Two taxon ranks share the handle `taxonKey`, so the lower rank
 * (species in a family) is kept: it already implies the higher one. The same number field on both
 * axes, in buckets of two sizes, starts at the same key in a cell that can filter: the smaller bucket
 * is the cell.
 */
export function cellFilter(
  rows: AxisPlan,
  rowKey: string | number,
  cols: AxisPlan,
  colKey: string | number
): Record<string, unknown[]> {
  const [r, c] = [lineFilter(rows, rowKey), lineFilter(cols, colKey)];
  if (rows.dim.filter !== cols.dim.filter) return { ...r, ...c };
  if (rows.dim.kind === 'histogram') return (rows.interval ?? 1) <= (cols.interval ?? 1) ? r : c;
  return (rows.dim.rank ?? 0) >= (cols.dim.rank ?? 0) ? r : c;
}

// ---- colour ------------------------------------------------------------------------------------

/** What a cell is coloured by: its count, or its share of its row or of its column. */
export function measure(shade: Shade, count: number, rowTotal: number, colTotal: number): number {
  // A cell can exceed its row (the API's bucket search takes in vocabulary children), so shares stop at 1.
  if (shade === 'row') return rowTotal > 0 ? Math.min(1, count / rowTotal) : 0;
  if (shade === 'column') return colTotal > 0 ? Math.min(1, count / colTotal) : 0;
  return count;
}

/**
 * A measure as the cell shows it: a share as a whole percentage, with everything under half a percent
 * one value ("<1%") and everything from 99.5% up to, not including, all one value (">99%"): 100% is
 * kept for all. Colour goes by this, so two cells that read the same get the same colour.
 */
export function asShown(shade: Shade, value: number): number {
  if (shade === 'count' || !(value > 0)) return value;
  if (value < 0.005) return 0.004;
  if (value >= 0.995 && value < 1) return 0.996;
  return Math.round(value * 100) / 100;
}

export const MIN_INTENSITY = 0.12;

/**
 * Intensity 0..1 of a value among the table's own non-zero values, by rank, so that the gradient tells
 * cells apart whatever the spread (one huge cell must not turn the rest pale). Zero stays unshaded.
 */
export function makeIntensity(values: number[]): (v: number) => number {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b);
  return (v) => {
    if (!(v > 0) || !sorted.length) return 0;
    if (sorted.length === 1) return 1;
    const below = sorted.filter((x) => x < v).length;
    const same = sorted.filter((x) => x === v).length;
    const rank = (below + (same - 1) / 2) / (sorted.length - 1);
    return tidy(MIN_INTENSITY + (1 - MIN_INTENSITY) * Math.min(1, rank));
  };
}
