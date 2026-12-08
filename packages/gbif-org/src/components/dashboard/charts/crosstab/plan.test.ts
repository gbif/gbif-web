import { describe, expect, test } from 'vitest';
import { getDimension } from './dimensions';
import {
  autoInterval,
  binLabel,
  cellFilter,
  buildQuery,
  fitsOverall,
  buildStatsQuery,
  canFilter,
  canFilterCell,
  lineFilter,
  asShown,
  makeIntensity,
  measure,
  planAxes,
  resolveInterval,
  shapeRanked,
  shapeTable,
  buildNoValueQuery,
  noValueVariables,
  pathLabel,
  type CrosstabData,
  type NoValueData,
} from './plan';

const basis = getDimension('basisOfRecord', 'basisOfRecord');
const year = getDimension('year', 'year');
const elevation = getDimension('elevation', 'elevation');
const family = getDimension('familyKey', 'familyKey');

describe('intervals', () => {
  test('automatic: round widths, about ten buckets', () => {
    expect(autoInterval({ min: 1900, max: 2024 })).toBe(20); // 124 / 10 -> 20
    expect(autoInterval({ min: 0, max: 5 })).toBe(1); // whole numbers never go below 1
    expect(autoInterval({ min: 0, max: 4500 })).toBe(500);
    expect(autoInterval({ min: -90, max: 90 })).toBe(20);
  });

  test('automatic: no spread or no values', () => {
    expect(autoInterval({ min: 7, max: 7 })).toBe(1);
    expect(autoInterval({ min: null, max: null })).toBe(1);
    expect(autoInterval(undefined)).toBe(1);
  });

  test('a requested interval is kept, unless it gives too many buckets', () => {
    // 5 would give 25 buckets: raised to a round size
    expect(resolveInterval({ min: 1900, max: 2024 }, 5)).toEqual({
      interval: 10,
      auto: 20,
      raised: true,
    });
    expect(resolveInterval({ min: 1900, max: 2024 }, 10)).toEqual({
      interval: 10,
      auto: 20,
      raised: false,
    });
    expect(resolveInterval({ min: 0, max: 1000 }, 0)).toMatchObject({
      interval: 100,
      raised: false,
    });
    expect(resolveInterval({ min: 0, max: 1000 }, -3)).toMatchObject({ interval: 100 });
  });

  test('a whole-number interval stays whole', () => {
    // 2.5 would give 40 buckets; the least that keeps to 24 is 100 / 24, rounded up to a whole number
    expect(resolveInterval({ min: 0, max: 100 }, 2.5).interval).toBe(5);
    expect(resolveInterval({ min: 0, max: 20 }, 2.5).interval).toBe(3);
  });

  test('bucket labels', () => {
    expect(binLabel(2000, 10, true)).toBe('2000–2009');
    expect(binLabel(2000, 1, true)).toBe('2000');
    expect(binLabel(50, 25, false)).toBe('50–75');
    expect(binLabel(-60, 20, false)).toBe('-60–-40');
    // the caller's range formatter decides how the two ends are joined
    expect(binLabel(-60, 20, false, String, (a, b) => `${a} to ${b}`)).toBe('-60 to -40');
  });
});

describe('queries', () => {
  test('stats are asked for numeric axes only', () => {
    expect(buildStatsQuery(basis, basis)).toBeUndefined();
    const q = buildStatsQuery(basis, year) as string;
    expect(q).toContain('cols: year { min max }');
    expect(q).not.toContain('rows:');
  });

  test('terms rows with a histogram inside', () => {
    const q = buildQuery({ dim: basis }, { dim: year, interval: 10 });
    expect(q).toContain('rows: basisOfRecord(size: 12, from: $from)');
    expect(q).toContain('label(language: $language)');
    expect(q).toContain('histogram { cols: year(interval: 10) { buckets { key count');
    expect(q).not.toContain('checklistKey');
  });

  test('a variable is declared only where it is used (GraphQL rejects unused ones)', () => {
    const numeric = buildQuery({ dim: elevation, interval: 100 }, { dim: year, interval: 10 });
    expect(numeric).not.toContain('$language');
    expect(numeric).not.toContain('$checklistKey');
    expect(buildQuery({ dim: basis }, { dim: year, interval: 10 })).toContain('$language: String');
    expect(buildQuery({ dim: elevation, interval: 100 }, { dim: basis })).toContain(
      '$language: String'
    );
  });

  test('taxon axes take the checklist', () => {
    const q = buildQuery({ dim: family }, { dim: basis }, 8);
    expect(q).toContain('$checklistKey: ID');
    expect(q).toContain('familyKey(size: 12, from: $from, checklistKey: $checklistKey)');
    expect(q).toContain('basisOfRecord(size: 8)');
  });

  test('plan: intervals come from the stats', () => {
    const plan = planAxes(
      elevation,
      year,
      { search: { stats: { rows: { min: 0, max: 4500 }, cols: { min: 1900, max: 2024 } } } },
      {
        cols: 5,
      }
    );
    expect(plan.rows.interval).toBe(500);
    expect(plan.cols.interval).toBe(10); // 5 would give 25 buckets: raised to a round size
    expect(plan.raised).toEqual({ rows: false, cols: true });
    expect(planAxes(basis, basis, undefined, {}).rows.interval).toBeUndefined();
  });
});

// Basis of record down, year buckets across.
const rows = { dim: basis };
const cols = { dim: year, interval: 10 };
const answer: CrosstabData = {
  search: {
    documents: { total: 1000 },
    facet: {
      rows: [
        {
          key: 'HUMAN_OBSERVATION',
          count: 600,
          label: 'Human observation',
          occurrences: {
            histogram: {
              cols: {
                buckets: [
                  { key: '1990', count: 100 },
                  { key: '2010', count: 400 },
                ],
              },
            },
          },
        },
        {
          key: 'PRESERVED_SPECIMEN',
          count: 300,
          label: 'Preserved specimen',
          occurrences: {
            histogram: { cols: { buckets: [{ key: '2000', count: 200 }] } },
          },
        },
      ],
    },
  },
};

describe('shapeTable', () => {
  const t = shapeTable(answer, rows, cols);

  test('histogram columns run from the lowest bucket to the highest, with the gaps filled', () => {
    expect(t.cols.map((c) => c.key)).toEqual([1990, 2000, 2010]);
    expect(t.cols.map((c) => c.label)).toEqual(['1990–1999', '2000–2009', '2010–2019']);
  });

  test('a count for each pair', () => {
    expect(t.rows.map((r) => r.label)).toEqual(['Human observation', 'Preserved specimen']);
    expect(t.counts).toEqual([
      [100, 0, 400],
      [0, 200, 0],
    ]);
  });

  test('column totals sum the rows shown; what a row leaves out has no value', () => {
    expect(t.cols.map((c) => c.count)).toEqual([100, 200, 400]);
    // histogram buckets come whole, so nothing is "other"
    expect(t.noValue).toEqual([100, 100]);
    expect(t.other).toEqual([0, 0]);
    expect(t.showOther).toBe(false);
  });

  test('records in rows that are not shown', () => {
    expect(t.total).toBe(1000);
    expect(t.rowsOther).toBe(100);
  });

  test('terms columns: every value, biggest overall first', () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ key: `C${i}`, count: n - i, label: `Country ${i}` }));
    const data: CrosstabData = {
      search: {
        documents: { total: 100 },
        facet: {
          rows: [
            { key: 'A', count: 50, label: 'A', occurrences: { facet: { cols: many(13) } } },
            {
              key: 'B',
              count: 50,
              label: 'B',
              occurrences: { facet: { cols: many(13).reverse() } },
            },
          ],
        },
      },
    };
    const table = shapeTable(
      data,
      { dim: basis },
      { dim: getDimension('countryCode', 'countryCode') }
    );
    expect(table.cols).toHaveLength(13);
    expect(table.allCols).toBe(true);
    expect(table.cols[0].count).toBeGreaterThanOrEqual(table.cols[12].count);
    expect(table.counts[0]).toHaveLength(13);
  });

  test('column counts are the totals across all rows, and pick the columns', () => {
    const data: CrosstabData = {
      search: {
        documents: { total: 1000 },
        facet: {
          // B is small in the rows shown but biggest overall
          colTotals: [
            { key: 'B', count: 900 },
            { key: 'A', count: 50 },
          ],
          rows: [
            {
              key: 'R',
              count: 60,
              occurrences: {
                facet: {
                  cols: [
                    { key: 'A', count: 40 },
                    { key: 'B', count: 20 },
                  ],
                },
              },
            },
          ],
        },
      },
    };
    const t = shapeTable(data, { dim: basis }, { dim: getDimension('countryCode', 'countryCode') });
    expect(t.colTotalsKnown).toBe(true);
    expect(t.cols.map((c) => [c.key, c.count])).toEqual([
      ['B', 900],
      ['A', 50],
    ]);
    // so a cell's share of its column is of all records with that value
    expect(measure('column', t.counts[0][0], t.rows[0].count, t.cols[0].count)).toBeCloseTo(
      20 / 900
    );
  });

  test('the same field on both axes: only a cell of a value with itself filters', () => {
    const issue = { dim: getDimension('issue', 'issue') };
    expect(canFilterCell(issue, 'A', issue, 'A')).toBe(true);
    expect(canFilterCell(issue, 'A', issue, 'B')).toBe(false);
    expect(canFilterCell(issue, 'A', { dim: basis }, 'B')).toBe(true);
  });

  describe('top overall is only exact when the column has few enough values', () => {
    const country = { dim: getDimension('countryCode', 'countryCode') };
    const withCols = (n: number, cardinality?: number | null): CrosstabData => ({
      search: {
        documents: { total: n },
        cardinality: cardinality === undefined ? undefined : { cols: cardinality },
        facet: {
          rows: [
            {
              key: 'A',
              count: n,
              occurrences: {
                facet: {
                  cols: Array.from({ length: n }, (_, i) => ({
                    key: `C${i}`,
                    count: 1,
                    label: 'C',
                  })),
                },
              },
            },
          ],
        },
      },
    });

    test('by the cardinality, when the API gives it', () => {
      expect(fitsOverall(withCols(5, 40), { dim: basis }, country)).toBe(true);
      // a row may come back short while other rows have values it lacks
      expect(fitsOverall(withCols(5, 41), { dim: basis }, country)).toBe(false);
    });

    test('without a cardinality, by whether a row facet was cut at the limit', () => {
      expect(fitsOverall(withCols(39, null), { dim: basis }, country)).toBe(true);
      expect(fitsOverall(withCols(40), { dim: basis }, country)).toBe(false);
    });

    test('numeric columns are fetched whole', () => {
      expect(fitsOverall(withCols(5, 1000), { dim: basis }, { dim: year, interval: 10 })).toBe(
        true
      );
    });

    test('the query asks for the cardinality of terms axes, with the checklist for taxa', () => {
      expect(buildQuery({ dim: basis }, country)).toContain(
        'cardinality { rows: basisOfRecord cols: countryCode }'
      );
      expect(buildQuery({ dim: elevation, interval: 100 }, { dim: family })).toContain(
        'cardinality { cols: familyKey(checklistKey: $checklistKey) }'
      );
      expect(
        buildQuery({ dim: elevation, interval: 100 }, { dim: year, interval: 10 })
      ).not.toContain('cardinality');
    });
  });

  describe('columns come from the column facet, so every page of rows has the same', () => {
    const totalsOf = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ key: `V${i}`, count: 1000 - i, label: `V${i}` }));
    const pageWith = (n: number, cardinality: number, rowCols: string[]): CrosstabData => ({
      search: {
        documents: { total: 100000 },
        cardinality: { cols: cardinality },
        facet: {
          colTotals: totalsOf(n),
          rows: [
            {
              key: 'R',
              count: 10,
              label: 'R',
              occurrences: {
                facet: { cols: rowCols.map((key) => ({ key, count: 5, label: key })) },
              },
            },
          ],
        },
      },
    });
    const country = { dim: getDimension('countryCode', 'countryCode') };

    test('all values, also those the rows shown lack', () => {
      const a = shapeTable(pageWith(12, 12, ['V0']), { dim: basis }, country);
      const b = shapeTable(pageWith(12, 12, ['V11', 'V3']), { dim: basis }, country);
      expect(a.cols.map((c) => c.key)).toEqual(totalsOf(12).map((v) => v.key));
      expect(b.cols.map((c) => c.key)).toEqual(a.cols.map((c) => c.key));
      expect(a.allCols).toBe(true);
      expect(a.counts[0].filter((n) => n > 0)).toEqual([5]);
    });

    test('thirty values: all thirty are columns, so nothing is other', () => {
      const t = shapeTable(pageWith(30, 30, ['V29']), { dim: basis }, country);
      expect(t.cols.map((c) => c.key)).toEqual(totalsOf(30).map((v) => v.key));
      expect(t.allCols).toBe(true);
      expect(t.other).toEqual([0]);
      expect(t.noValue).toEqual([5]);
      expect(t.showOther).toBe(false);
    });

    test('a cardinality estimate above the values returned: the rest are other', () => {
      // the API's count of values is an estimate: 32 where 30 came back
      const t = shapeTable(pageWith(30, 32, ['V29']), { dim: basis }, country);
      expect(t.cols).toHaveLength(30);
      expect(t.showOther).toBe(true);
    });

    test('rows are paged when the facet takes from; histograms and occurrence status are not', () => {
      const status = getDimension('occurrenceStatus', 'occurrenceStatus');
      expect(buildQuery({ dim: basis }, country)).toContain('$from: Int');
      expect(buildQuery({ dim: status }, country)).not.toContain('$from');
      expect(buildQuery({ dim: status }, country)).toContain('occurrenceStatus(size: 12)');
      expect(buildQuery({ dim: elevation, interval: 100 }, country)).not.toContain('$from');
    });
  });

  test('months: all twelve are shown, in order', () => {
    const month = getDimension('month', 'month');
    const cols = Array.from({ length: 12 }, (_, i) => ({
      key: i + 1,
      count: i + 1,
      label: `M${i + 1}`,
    }));
    const data: CrosstabData = {
      search: {
        documents: { total: 78 },
        facet: { rows: [{ key: 'A', count: 78, occurrences: { facet: { cols } } }] },
      },
    };
    expect(shapeTable(data, { dim: basis }, { dim: month }).cols.map((c) => c.key)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
  });

  test('months are read in order, not by count', () => {
    const month = getDimension('month', 'month');
    const data: CrosstabData = {
      search: {
        documents: { total: 6 },
        facet: {
          rows: [
            {
              key: 'A',
              count: 6,
              occurrences: {
                facet: {
                  cols: [
                    { key: 12, count: 3, label: 'December' },
                    { key: 2, count: 2, label: 'February' },
                    { key: 1, count: 1, label: 'January' },
                  ],
                },
              },
            },
          ],
        },
      },
    };
    expect(shapeTable(data, { dim: basis }, { dim: month }).cols.map((c) => c.label)).toEqual([
      'January',
      'February',
      'December',
    ]);
  });

  test('an empty answer is an empty table', () => {
    const empty = shapeTable({ search: { documents: { total: 0 } } }, rows, cols);
    expect(empty).toMatchObject({ rows: [], cols: [], counts: [], total: 0 });
    expect(shapeTable(undefined, rows, cols).rows).toEqual([]);
  });
});

describe('shapeRanked', () => {
  test('each row lists its own biggest values', () => {
    const country = { dim: getDimension('countryCode', 'countryCode') };
    const data: CrosstabData = {
      search: {
        documents: { total: 100 },
        facet: {
          rows: [
            {
              key: 'A',
              count: 60,
              label: 'A',
              occurrences: {
                facet: {
                  cols: [
                    { key: 'DK', count: 20, label: 'Denmark' },
                    { key: 'SE', count: 30, label: 'Sweden' },
                  ],
                },
              },
            },
          ],
        },
      },
    };
    const ranked = shapeRanked(data, { dim: basis }, country);
    expect(ranked.rows[0].items.map((i) => i.label)).toEqual(['Sweden', 'Denmark']);
    expect(ranked.rows[0].noValue).toBe(10);
    expect(ranked.rows[0].other).toBe(0);
    expect(ranked.width).toBe(2);
    expect(ranked.rowsOther).toBe(40);

    // With the row's no-value count, the count decides, and other is what is left
    const counted: NoValueData = {
      all: { documents: { total: 5 } },
      n0: { documents: { total: 5 } },
    };
    const withCount = shapeRanked(data, { dim: basis }, country, undefined, counted);
    expect(withCount.rows[0].noValue).toBe(5);
    expect(withCount.rows[0].other).toBe(5);
    expect(withCount.showNoValue).toBe(true);
  });

  test('a multi-valued column has no "other": a record can be in several cells', () => {
    const issue = { dim: getDimension('issue', 'issue') };
    const data: CrosstabData = {
      search: {
        documents: { total: 10 },
        facet: {
          rows: [
            {
              key: 'A',
              count: 10,
              occurrences: { facet: { cols: [{ key: 'X', count: 9, label: 'X' }] } },
            },
          ],
        },
      },
    };
    const counted: NoValueData = {
      all: { documents: { total: 0 } },
      n0: { documents: { total: 0 } },
    };
    const t = shapeTable(data, { dim: basis }, issue, undefined, counted);
    expect(t.other).toEqual([null]);
    expect(t.showOther).toBe(false);
    expect(t.noValue).toEqual([0]);
    expect(t.showNoValue).toBe(false);
  });

  test('the same field on both axes has no "no value": every row has a value of it', () => {
    const issue = { dim: getDimension('issue', 'issue') };
    const data: CrosstabData = {
      search: {
        documents: { total: 10 },
        facet: {
          rows: [
            {
              key: 'A',
              count: 6,
              occurrences: { facet: { cols: [{ key: 'A', count: 6, label: 'A' }] } },
            },
          ],
        },
      },
    };
    // 4 records have no issue at all, but none of them is in a row
    const counted: NoValueData = {
      all: { documents: { total: 4 } },
      n0: { documents: { total: 0 } },
    };
    expect(shapeTable(data, issue, issue, undefined, counted).showNoValue).toBe(false);
    expect(shapeRanked(data, issue, issue, undefined, counted).showNoValue).toBe(false);
  });
});

describe('clicks', () => {
  test('a terms line sets its value', () => {
    expect(lineFilter({ dim: getDimension('countryCode', 'countryCode') }, 'DK')).toEqual({
      country: ['DK'],
    });
    expect(lineFilter({ dim: family }, 'LV7')).toEqual({ taxonKey: ['LV7'] });
  });

  test('a bucket of whole numbers sets a range ending one short of the next bucket', () => {
    expect(lineFilter({ dim: year, interval: 10 }, 2000)).toEqual({
      year: [{ type: 'range', value: { gte: 2000, lte: 2009 } }],
    });
  });

  test("a bucket of other numbers keeps the exclusive end: the next bucket's edge stays out", () => {
    // elevations of exactly 1000 m are in the next bucket, and stay out of this one's filter
    expect(lineFilter({ dim: elevation, interval: 500 }, 500)).toEqual({
      elevation: [{ type: 'range', value: { gte: 500, lt: 1000 } }],
    });
  });

  test('two decimal axes: both ranges', () => {
    const depth = { dim: getDimension('depth', 'depth'), interval: 10 };
    expect(cellFilter({ dim: elevation, interval: 500 }, 0, depth, 20)).toEqual({
      elevation: [{ type: 'range', value: { gte: 0, lt: 500 } }],
      depth: [{ type: 'range', value: { gte: 20, lt: 30 } }],
    });
  });

  test('the same number field in two bucket sizes: the smaller bucket is the cell', () => {
    const f = cellFilter({ dim: year, interval: 10 }, 2000, { dim: year, interval: 5 }, 2000);
    expect(f).toEqual({ year: [{ type: 'range', value: { gte: 2000, lte: 2004 } }] });
  });
});

describe('colour', () => {
  test('measure: count, share of the row, share of the column', () => {
    expect(measure('count', 5, 20, 10)).toBe(5);
    expect(measure('row', 5, 20, 10)).toBe(0.25);
    expect(measure('column', 5, 20, 10)).toBe(0.5);
    expect(measure('row', 5, 0, 10)).toBe(0);
  });

  test('intensity follows rank, so one huge cell does not turn the rest pale', () => {
    const f = makeIntensity([1, 2, 3, 1_000_000]);
    expect(f(0)).toBe(0);
    expect(f(1)).toBeGreaterThan(0);
    expect(f(1_000_000)).toBe(1);
    expect(f(2)).toBeGreaterThan(f(1));
    expect(f(3)).toBeGreaterThan(f(2));
    expect(f(3)).toBeLessThan(1);
  });

  test('shares rank as shown, so cells that read alike shade alike', () => {
    expect(asShown('row', 0.996)).toBe(asShown('row', 0.9999));
    expect(asShown('row', 0.996)).toBeLessThan(asShown('row', 1));
    expect(asShown('row', 0.994)).toBe(0.99);
    expect(asShown('row', 0.001)).toBe(asShown('row', 0.0049));
    expect(asShown('row', 0)).toBe(0);
    expect(asShown('count', 1234)).toBe(1234);
    const f = makeIntensity([0.996, 0.999, 1, 0.5].map((v) => asShown('row', v)));
    expect(f(asShown('row', 0.996))).toBe(f(asShown('row', 0.999)));
    expect(f(asShown('row', 0.996))).toBeLessThan(f(asShown('row', 1)));
  });

  test('intensity: equal values shade alike, a lone value is full', () => {
    const f = makeIntensity([4, 4, 9]);
    expect(f(4)).toBe(f(4));
    expect(makeIntensity([7])(7)).toBe(1);
    expect(makeIntensity([])(3)).toBe(0);
  });
});

describe('review findings', () => {
  test('bucket sizes are always whole numbers: a fractional bucket key is an API error', () => {
    // narrow ranges used to give 0.5 or 2.5 for latitude, elevation and depth
    expect(autoInterval({ min: 54, max: 58 })).toBe(1);
    expect(autoInterval({ min: 0, max: 22 })).toBe(3); // 2.5 -> 3
    expect(resolveInterval({ min: -422, max: 13287 }, 1e-9)).toMatchObject({
      interval: 1000,
      raised: true,
    });
    expect(resolveInterval({ min: 0, max: 100 }, 2.5).interval).toBe(5);
    for (const max of [3, 17, 22, 99, 180, 10001]) {
      expect(Number.isInteger(autoInterval({ min: 0, max }))).toBe(true);
    }
  });

  test('two taxon ranks: the lower rank is kept, whichever axis it is on', () => {
    const [kingdom, familyDim] = [getDimension('kingdomKey', ''), getDimension('familyKey', '')];
    // a cell of Anatidae (family) x Animalia (kingdom) is Anatidae, not all of Animalia
    expect(cellFilter({ dim: familyDim }, 'F1', { dim: kingdom }, 'K1')).toEqual({
      taxonKey: ['F1'],
    });
    expect(cellFilter({ dim: kingdom }, 'K1', { dim: familyDim }, 'F1')).toEqual({
      taxonKey: ['F1'],
    });
  });

  test('a cell of two different handles sets both', () => {
    expect(
      cellFilter({ dim: basis }, 'HUMAN_OBSERVATION', { dim: year, interval: 10 }, 2000)
    ).toEqual({
      basisOfRecord: ['HUMAN_OBSERVATION'],
      year: [{ type: 'range', value: { gte: 2000, lte: 2009 } }],
    });
  });

  test('the publishing country click uses the search page filter handle', () => {
    expect(lineFilter({ dim: getDimension('publishingCountry', '') }, 'DK')).toEqual({
      publishingCountry: ['DK'],
    });
  });

  test('a raised bucket size is a round one', () => {
    // elevation in Denmark spans about 13,700 m: buckets of 1 m would be far too many
    const r = resolveInterval({ min: -400, max: 13287 }, 1);
    expect(r.raised).toBe(true);
    expect(r.interval).toBe(1000);
    expect(resolveInterval({ min: 0, max: 100 }, 10)).toMatchObject({
      interval: 10,
      raised: false,
    });
  });

  test('latitude buckets past the poles are labelled within them', () => {
    expect(binLabel(-100, 20, false, String, undefined, [-90, 90])).toBe('-90–-80');
    expect(binLabel(80, 20, false, String, undefined, [-90, 90])).toBe('80–90');
  });

  test('latitude and longitude have no filter on the search page: nothing to click', () => {
    const latitude = { dim: getDimension('decimalLatitude', ''), interval: 10 };
    expect(canFilter(latitude)).toBe(false);
    expect(lineFilter(latitude, 10)).toEqual({});
    expect(canFilter({ dim: basis })).toBe(true);
  });

  test('a share never passes 100%: the API can count a cell above its row', () => {
    expect(measure('row', 35297, 32783, 1)).toBe(1);
    expect(measure('column', 5, 100, 4)).toBe(1);
  });
});

describe('vocabulary rows and columns', () => {
  const lifeStage = { dim: getDimension('lifeStage', 'lifeStage') };
  const pathway = { dim: getDimension('pathway', 'pathway') };

  test('the query fetches the vocabulary of each axis, once when both have the same', () => {
    expect(buildQuery(lifeStage, { dim: basis })).toContain(
      'rowConcepts: vocabularyConceptSearch(vocabulary: "LifeStage"'
    );
    expect(buildQuery({ dim: basis }, lifeStage)).toContain(
      'colConcepts: vocabularyConceptSearch(vocabulary: "LifeStage"'
    );
    expect(buildQuery({ dim: basis }, { dim: year })).not.toContain('vocabularyConceptSearch');
    expect(buildQuery(pathway, lifeStage)).toContain('colConcepts');
    expect(buildQuery(lifeStage, lifeStage)).not.toContain('colConcepts');
  });

  test('columns carry their broader concepts, in both layouts', () => {
    const cols = [
      { key: 'Larva', count: 6, label: 'Larva' },
      { key: 'Caterpillar', count: 4, label: 'Caterpillar' },
    ];
    const data: CrosstabData = {
      search: {
        documents: { total: 10 },
        facet: {
          colTotals: cols,
          rows: [
            {
              key: 'A',
              count: 10,
              label: 'A',
              occurrences: { documents: { total: 10 }, facet: { cols } },
            },
          ],
        },
      },
      colConcepts: {
        results: [
          { name: 'Larva', title: 'Larva', parents: null },
          {
            name: 'Caterpillar',
            title: 'Caterpillar',
            parents: [{ name: 'Larva', title: 'Larva' }],
          },
        ],
      },
    };
    const table = shapeTable(data, { dim: basis }, lifeStage);
    expect(table.cols.map(pathLabel)).toEqual(['Larva', 'Larva ❯ Caterpillar']);
    const ranked = shapeRanked(data, { dim: basis }, lifeStage);
    expect(ranked.rows[0].items.map(pathLabel)).toEqual(['Larva', 'Larva ❯ Caterpillar']);
  });

  test('rows are labelled with their broader concepts, broadest first', () => {
    const data: CrosstabData = {
      search: {
        documents: { total: 10 },
        facet: {
          rows: [
            { key: 'Larva', count: 6, label: 'Larva' },
            { key: 'Caterpillar', count: 4, label: 'Caterpillar' },
            { key: 'Unlisted', count: 1, label: 'Unlisted' },
          ],
        },
      },
      rowConcepts: {
        results: [
          { name: 'Larva', title: 'Larva', parents: null },
          {
            name: 'Caterpillar',
            title: 'Caterpillar',
            parents: [{ name: 'Larva', title: 'Larva' }],
          },
        ],
      },
    };
    const rows = shapeTable(data, lifeStage, { dim: basis }).rows;
    expect(rows.map((r) => [r.label, r.path])).toEqual([
      ['Larva', []],
      ['Caterpillar', ['Larva']],
      ['Unlisted', undefined],
    ]);
  });
});

describe('no value, per row', () => {
  const country = { dim: getDimension('countryCode', 'countryCode') };
  const rowA = {
    type: 'and',
    predicates: ['table', { type: 'equals', key: 'basisOfRecord', value: 'A' }],
  };
  const data: CrosstabData = {
    search: {
      documents: { total: 100 },
      facet: {
        rows: [
          {
            key: 'A',
            // the facet's count is approximate: the row's own search decides
            count: 58,
            label: 'A',
            _predicate: rowA,
            occurrences: {
              documents: { total: 60 },
              facet: {
                cols: [
                  { key: 'DK', count: 20, label: 'Denmark' },
                  { key: 'SE', count: 30, label: 'Sweden' },
                ],
              },
            },
          },
        ],
      },
    },
  };

  test('the query counts each row shown and all rows', () => {
    const query = buildNoValueQuery(2);
    expect(query).toContain('$all: Predicate, $n0: Predicate, $n1: Predicate');
    expect(query).toContain('n1: occurrenceSearch(q: $q, predicate: $n1)');
  });

  test("each row's count narrows the row's own filter to records with no column value", () => {
    const none = { type: 'isNull', key: 'countryCode' };
    expect(noValueVariables(data, { dim: basis }, country, 'table')).toEqual({
      all: { type: 'and', predicates: ['table', none] },
      n0: { type: 'and', predicates: [rowA, none] },
    });
    // without a row's filter, nothing is asked
    const bare = structuredClone(data);
    delete bare.search!.facet!.rows![0]._predicate;
    expect(noValueVariables(bare, { dim: basis }, country, 'table')).toBeNull();
  });

  test('a row counts exactly, and other is its records less no value and the cells', () => {
    const counted: NoValueData = {
      all: { documents: { total: 15 } },
      n0: { documents: { total: 4 } },
    };
    const t = shapeTable(data, { dim: basis }, country, undefined, counted);
    expect(t.rows[0].count).toBe(60);
    expect(t.noValue).toEqual([4]);
    expect(t.other).toEqual([6]);
    expect(t.noValueTotal).toBe(15);
    expect(t.showNoValue).toBe(true);
  });

  test("rows shown in another order than the API's keep their own no value", () => {
    // months come by count (October first) and are shown by number (January first)
    const month = { dim: getDimension('month', 'month') };
    const row = (key: number, total: number) => ({
      key,
      count: total,
      _predicate: { type: 'equals', key: 'month', value: key },
      occurrences: { documents: { total }, facet: { cols: [] } },
    });
    const months: CrosstabData = {
      search: { documents: { total: 300 }, facet: { rows: [row(10, 200), row(1, 100)] } },
    };
    const counted: NoValueData = {
      n0: { documents: { total: 50 } }, // October
      n1: { documents: { total: 5 } }, // January
    };
    const t = shapeTable(months, month, country, undefined, counted);
    expect(t.rows.map((r) => r.key)).toEqual([1, 10]);
    expect(t.noValue).toEqual([5, 50]);
  });
});
