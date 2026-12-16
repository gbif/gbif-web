import { searchConfig } from '@/routes/occurrence/search/searchConfig';
import { describe, expect, test } from 'vitest';
import { applyClick } from './clickFilter';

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

  test('a bucket with a range already on the field: both hold, through the predicate', () => {
    // years 1993–2024, click 1990–1994: the filter stays, the bucket is added (so 1993–1994)
    const decade = { type: 'range', value: { gte: 1990, lte: 1994 } };
    const years = applyClick({ year: ['1993,2024'] }, { year: [decade] }, options);
    expect(years.year).toEqual(['1993,2024']);
    expect(predicateOf(years)).toMatchObject({ key: 'year', value: { gte: 1990, lte: 1994 } });
    // no range on the field: the bucket is the field's filter
    expect(applyClick({}, { year: [decade] }, options)).toEqual({ year: [decade] });
  });

  test('a bucket with an exclusive end always goes in the predicate', () => {
    // the range filter includes both ends, so it can't say "< 1000"
    const bucket = { type: 'range', value: { gte: 500, lt: 1000 } };
    const next = applyClick({ elevation: ['0,2000'] }, { elevation: [bucket] }, options);
    expect(next.elevation).toEqual(['0,2000']);
    expect(predicateOf(next)).toMatchObject({ key: 'elevation', value: { gte: 500, lt: 1000 } });
    const alone = applyClick({}, { elevation: [bucket] }, options);
    expect(alone.elevation).toBeUndefined();
    expect(predicateOf(alone)).toMatchObject({ key: 'elevation', value: { gte: 500, lt: 1000 } });
  });

  test('a taxonomic issue is read against the checklist', () => {
    const next = applyClick({ taxonomicIssue: ['A'] }, { taxonomicIssue: ['B'] }, options);
    expect(predicateOf(next)).toMatchObject({ key: 'taxonomicIssue', checklistKey: 'COL' });
  });

  test("a pie's unknown slice sets the field's no-value filter", () => {
    expect(applyClick({ country: ['DK'] }, { month: [{ type: 'isNull' }] }, options)).toEqual({
      country: ['DK'],
      month: [{ type: 'isNull' }],
    });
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

  test('a predicate that is already in the filter is not added again', () => {
    const notNull = { type: 'isNotNull', parameter: 'FAMILY_KEY' };
    const once = applyClick({}, { predicate: [notNull] }, options);
    expect(predicateOf(once)).toEqual(notNull);
    const twice = applyClick(once, { predicate: [notNull] }, options);
    expect(predicateOf(twice)).toEqual(notNull);

    const other = { type: 'equals', key: 'basisOfRecord', value: 'PRESERVED_SPECIMEN' };
    const anded = applyClick({ predicate: [JSON.stringify(other)] }, { predicate: [notNull] }, options);
    const again = applyClick(anded, { predicate: [notNull] }, options);
    expect(predicateOf(again)).toEqual({ type: 'and', predicates: [other, notNull] });
  });

  test('new predicates join an existing top-level and instead of nesting', () => {
    const genus = { type: 'isNotNull', parameter: 'GENUS_KEY' };
    const order = { type: 'isNotNull', parameter: 'ORDER_KEY' };
    const family = { type: 'isNotNull', parameter: 'FAMILY_KEY' };
    let must = applyClick({}, { predicate: [genus] }, options);
    must = applyClick(must, { predicate: [order] }, options);
    must = applyClick(must, { predicate: [family] }, options);
    expect(predicateOf(must)).toEqual({ type: 'and', predicates: [genus, order, family] });
  });
});
