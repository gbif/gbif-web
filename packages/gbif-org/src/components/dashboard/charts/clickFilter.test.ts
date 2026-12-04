import { describe, expect, test } from 'vitest';
import { applyClick } from './clickFilter';

describe('a click narrows the filter', () => {
  test("it replaces the field's values: the chart only shows values inside them", () => {
    expect(applyClick({ country: ['DK', 'SE'], year: ['2000'] }, { country: ['DK'] })).toEqual({
      country: ['DK'],
      year: ['2000'],
    });
    const decade = { type: 'range', value: { gte: 1950, lte: 1959 } };
    expect(applyClick({ year: ['1900,2000'] }, { year: [decade] })).toEqual({ year: [decade] });
  });

  test('a list field already filtered: the click holds with it through the predicate', () => {
    const next = applyClick({ issue: ['A'] }, { issue: ['B'] }, { listFields: ['issue'] });
    expect(next.issue).toEqual(['A']);
    expect(JSON.parse(next.predicate![0] as string)).toEqual({
      type: 'equals',
      key: 'issue',
      value: 'B',
    });
  });

  test('a list field not filtered yet, or a page without a predicate filter: replaced', () => {
    expect(applyClick({}, { issue: ['B'] }, { listFields: ['issue'] })).toEqual({ issue: ['B'] });
    expect(
      applyClick(
        { topics: ['A'] },
        { topics: ['B'] },
        { listFields: ['topics'], predicateFilter: false }
      )
    ).toEqual({ topics: ['B'] });
  });

  test('a predicate already set is kept, with the new ones ANDed', () => {
    const existing = { type: 'equals', key: 'basisOfRecord', value: 'PRESERVED_SPECIMEN' };
    const bucket = { type: 'lessThan', key: 'elevation', value: 500 };
    const next = applyClick(
      { predicate: [JSON.stringify(existing)], issue: ['A'] },
      { predicate: [bucket], issue: ['B'] },
      { listFields: ['issue'] }
    );
    expect(JSON.parse(next.predicate![0] as string)).toEqual({
      type: 'and',
      predicates: [existing, bucket, { type: 'equals', key: 'issue', value: 'B' }],
    });
  });

  test('a range on a list field becomes its bounds', () => {
    const next = applyClick(
      { nucleotideSequenceSequenceLength: ['0,1000'] },
      { nucleotideSequenceSequenceLength: [{ type: 'range', value: { gte: 100, lte: 199 } }] },
      { listFields: ['nucleotideSequenceSequenceLength'] }
    );
    expect(JSON.parse(next.predicate![0] as string)).toEqual({
      type: 'and',
      predicates: [
        { type: 'greaterThanOrEquals', key: 'nucleotideSequenceSequenceLength', value: 100 },
        { type: 'lessThanOrEquals', key: 'nucleotideSequenceSequenceLength', value: 199 },
      ],
    });
  });
});
