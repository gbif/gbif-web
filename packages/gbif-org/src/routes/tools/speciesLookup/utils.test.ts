import { describe, expect, it } from 'vitest';
import { CSV_EXPORT_FIELDS } from './types';
import { buildCsv, withPreferredKingdom } from './utils';

describe('withPreferredKingdom', () => {
  it('fills in the chosen kingdom for rows without one', () => {
    const rows = withPreferredKingdom([{ verbatimScientificName: 'Oenanthe' }], 'animalia');
    expect(rows[0].preferedKingdom).toBe('animalia');
  });

  it('keeps a kingdom given in the file', () => {
    const rows = withPreferredKingdom(
      [{ verbatimScientificName: 'Oenanthe', preferedKingdom: 'plantae' }],
      'animalia'
    );
    expect(rows[0].preferedKingdom).toBe('plantae');
  });

  it('leaves rows without a kingdom when none is chosen', () => {
    const rows = withPreferredKingdom([{ verbatimScientificName: 'Oenanthe' }], undefined);
    expect(rows[0].preferedKingdom).toBeUndefined();
  });

  it('does not change the rows passed in', () => {
    const input = [{ verbatimScientificName: 'Oenanthe' }];
    withPreferredKingdom(input, 'animalia');
    expect(input[0]).toEqual({ verbatimScientificName: 'Oenanthe' });
  });
});

describe('species lookup CSV export', () => {
  it('keeps the preferred kingdom separate from the matched kingdom, even without a hint', () => {
    const csv = buildCsv(
      [
        { verbatimScientificName: 'Oenanthe', preferedKingdom: 'animalia', kingdom: 'Plantae' },
        { verbatimScientificName: 'Oenanthe', kingdom: 'Plantae' },
      ],
      CSV_EXPORT_FIELDS,
      false
    );
    const [header, withHint, withoutHint] = csv
      .trimEnd()
      .split('\n')
      .map((line) => line.split(','));
    const hint = header.indexOf('preferedKingdom');
    const match = header.indexOf('kingdom');

    expect(hint).toBe(header.indexOf('verbatimScientificName') + 1);
    expect([withHint[hint], withHint[match]]).toEqual(['"animalia"', '"Plantae"']);
    expect([withoutHint[hint], withoutHint[match]]).toEqual(['', '"Plantae"']);
  });
});
