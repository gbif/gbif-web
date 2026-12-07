import { searchConfig } from '@/routes/occurrence/search/searchConfig';
import { describe, expect, test } from 'vitest';
import { applyClick, intersect, toBounds } from './clickFilter';

const options = { filterConfig: searchConfig, checklistKey: 'COL' };
const predicateOf = (must: Record<string, unknown[] | undefined>) =>
  JSON.parse(must.predicate![0] as string);

describe('a click narrows the filter', () => {
  test("a value among the filter's values replaces them", () => {
    expect(
      applyClick({ country: ['DK', 'SE'], year: ['2000'] }, { country: ['DK'] }, options)
    ).toEqual({
      country: ['DK'],
      year: ['2000'],
    });
  });

  test('a field without a filter gets the value', () => {
    expect(applyClick({}, { issue: ['B'] }, options)).toEqual({ issue: ['B'] });
  });

  test('a value outside the filter is added to the predicate: replacing could widen', () => {
    // issue A, click B: both
    const issues = applyClick({ issue: ['A'] }, { issue: ['B'] }, options);
    expect(issues.issue).toEqual(['A']);
    expect(predicateOf(issues)).toMatchObject({ type: 'in', key: 'issue', values: ['B'] });
    // Aves, click Animalia: animals among the birds, not all animals
    const taxa = applyClick({ taxonKey: ['V2'] }, { taxonKey: ['N'] }, options);
    expect(taxa.taxonKey).toEqual(['V2']);
    expect(predicateOf(taxa)).toMatchObject({
      key: 'taxonKey',
      values: ['N'],
      checklistKey: 'COL',
    });
  });

  test("a bucket is cut to the field's range: the API gets two ranges on one field wrong", () => {
    // years 1993–2024, click 1990–1994: 1993–1994
    const decade = { type: 'range', value: { gte: 1990, lte: 1994 } };
    expect(applyClick({ year: ['1993,2024'] }, { year: [decade] }, options)).toEqual({
      year: [{ type: 'range', value: { gte: 1993, lte: 1994 } }],
    });
    expect(applyClick({ year: ['*,1992'] }, { year: [decade] }, options).year).toEqual([
      { type: 'range', value: { gte: 1990, lte: 1992 } },
    ]);
    expect(applyClick({}, { year: [decade] }, options).year).toEqual([decade]);
  });

  test('a bucket with an exclusive end goes in the predicate, in place of the field', () => {
    const bucket = { type: 'range', value: { gte: 500, lt: 1000 } };
    // elevation up to 2000, click 500 to < 1000: the range filter can't say "< 1000"
    const next = applyClick(
      { elevation: ['0,2000'], country: ['DK'] },
      { elevation: [bucket] },
      options
    );
    expect(next.elevation).toBeUndefined();
    expect(next.country).toEqual(['DK']);
    expect(predicateOf(next)).toMatchObject({ key: 'elevation', value: { gte: 500, lt: 1000 } });
    // elevation up to 750: 500–750, which it can
    expect(applyClick({ elevation: ['0,750'] }, { elevation: [bucket] }, options)).toEqual({
      elevation: [{ type: 'range', value: { gte: 500, lte: 750 } }],
    });
    // no filter on the field: the bucket as it is
    expect(predicateOf(applyClick({}, { elevation: [bucket] }, options))).toMatchObject({
      key: 'elevation',
      value: { gte: 500, lt: 1000 },
    });
  });

  test('a taxonomic issue is read against the checklist', () => {
    const next = applyClick({ taxonomicIssue: ['A'] }, { taxonomicIssue: ['B'] }, options);
    expect(predicateOf(next)).toMatchObject({ key: 'taxonomicIssue', checklistKey: 'COL' });
  });

  test('without a predicate filter (literature), the value replaces', () => {
    expect(
      applyClick({ topics: ['A'] }, { topics: ['B'] }, { ...options, predicateFilter: false })
    ).toEqual({ topics: ['B'] });
  });

  test('an empty click (a pie\'s "other" slice) leaves the filter alone', () => {
    expect(applyClick({ country: ['DK', 'SE'] }, { country: [] }, options)).toEqual({
      country: ['DK', 'SE'],
    });
  });

  test('a predicate already set is kept, with the new ones ANDed', () => {
    const existing = { type: 'equals', key: 'basisOfRecord', value: 'PRESERVED_SPECIMEN' };
    const bucket = { type: 'lessThan', key: 'elevation', value: 500 };
    const next = applyClick(
      { predicate: [JSON.stringify(existing)], issue: ['A'] },
      { predicate: [bucket], issue: ['B'] },
      options
    );
    const all = predicateOf(next);
    expect(all.type).toBe('and');
    expect(all.predicates.slice(0, 2)).toEqual([existing, bucket]);
    expect(all.predicates[2]).toMatchObject({ type: 'in', key: 'issue', values: ['B'] });
  });
});

describe('ranges', () => {
  test('filter values as bounds', () => {
    expect(toBounds('1993,2024')).toEqual({ gte: 1993, lte: 2024 });
    expect(toBounds('*,2000')).toEqual({ gte: undefined, lte: 2000 });
    expect(toBounds('2000')).toEqual({ gte: 2000, lte: 2000 });
    expect(toBounds({ type: 'range', value: { gte: 1 } })).toEqual({ gte: 1 });
    expect(toBounds('DK')).toBeNull();
  });

  test('the overlap of two ranges, the exclusive end winning a tie', () => {
    expect(intersect({ gte: 0, lte: 750 }, { gte: 500, lt: 1000 })).toEqual({ gte: 500, lte: 750 });
    expect(intersect({ gte: 0, lte: 1000 }, { gte: 500, lt: 1000 })).toEqual({
      gte: 500,
      lt: 1000,
    });
    expect(intersect({}, { gte: 500, lt: 1000 })).toEqual({ gte: 500, lt: 1000 });
  });
});
