import { describe, expect, test } from 'vitest';
import { conceptNames } from './conceptNames';

describe('conceptNames', () => {
  test('puts the broadest concept first (the API lists parents nearest first)', () => {
    const names = conceptNames('Paratopotype', {
      title: 'paratopotype',
      parents: [
        { name: 'Paratype', title: 'paratype' },
        { name: 'Type', title: 'type' },
      ],
    });
    expect(names).toEqual(['type', 'paratype', 'paratopotype']);
  });

  test('falls back to the key and parent names when labels are missing', () => {
    expect(conceptNames('Caterpillar', { parents: [{ name: 'Larva' }] })).toEqual([
      'Larva',
      'Caterpillar',
    ]);
    expect(conceptNames('Adult', null)).toEqual(['Adult']);
  });
});
