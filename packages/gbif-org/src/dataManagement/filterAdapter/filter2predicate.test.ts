import { PredicateType } from '@/gql/graphql';
import { describe, expect, test } from 'vitest';
import { filter2predicate } from './filter2predicate';

test('is handles basic arrays', () => {
  expect(
    filter2predicate(
      {
        must: {
          taxonKey: [1, 2, 3],
        },
      },
      {
        fields: {
          taxonKey: {
            defaultKey: 'taxonKey',
          },
        },
      }
    )
  ).toEqual({
    key: 'taxonKey',
    type: 'in',
    values: [1, 2, 3],
  });

  expect(
    filter2predicate(
      {
        must: {
          datasetKey: ['asd', 'fgh'],
        },
      },
      {
        fields: {
          taxonKey: {
            defaultKey: 'taxonKey',
          },
        },
      }
    )
  ).toEqual({
    key: 'datasetKey',
    type: 'in',
    values: ['asd', 'fgh'],
  });
});

test('it has sensible defaults if no config provided', () => {
  expect(
    filter2predicate({
      must: {
        taxonKey: [1, 2, 3],
      },
    })
  ).toEqual({
    key: 'taxonKey',
    type: 'in',
    values: [1, 2, 3],
  });
});

test('it defaults to field name fore predicate keys', () => {
  expect(
    filter2predicate({
      must: {
        datasetKey: ['asd', 'fgh'],
      },
    })
  ).toEqual({
    key: 'datasetKey',
    type: 'in',
    values: ['asd', 'fgh'],
  });
});

test('it allows renaming the field name', () => {
  expect(
    filter2predicate(
      {
        must: {
          datasetKey: ['asd', 'fgh'],
        },
      },
      {
        fields: {
          datasetKey: {
            defaultKey: 'DATASET_KEY',
          },
        },
      }
    )
  ).toEqual({
    key: 'DATASET_KEY',
    type: 'in',
    values: ['asd', 'fgh'],
  });
});

test('it can default to a predicate type based on config', () => {
  expect(
    filter2predicate(
      {
        must: {
          recordedBy: ['tim', 'robert'],
        },
      },
      {
        fields: {
          recordedBy: {
            defaultType: PredicateType.Like,
          },
        },
      }
    )
  ).toEqual({
    type: 'or',
    predicates: [
      {
        key: 'recordedBy',
        type: 'like',
        value: 'tim',
      },
      {
        key: 'recordedBy',
        type: 'like',
        value: 'robert',
      },
    ],
  });
});

test('it can mix plain values with objects', () => {
  expect(
    filter2predicate({
      must: {
        recordedBy: ['tim', { type: PredicateType.Like, value: 'robert' }],
      },
    })
  ).toEqual({
    type: 'or',
    predicates: [
      {
        key: 'recordedBy',
        type: 'equals', // one is equal as that is the default
        value: 'tim',
      },
      {
        key: 'recordedBy',
        type: 'like', // the other a like because an explicit type was provided in the filter
        value: 'robert',
      },
    ],
  });
});

test('it can transform values', () => {
  expect(
    filter2predicate(
      {
        must: {
          basisOfRecord: ['human_observation', 'fossil_specimen'],
        },
      },
      {
        fields: {
          basisOfRecord: {
            transformValue: (v) => v.toUpperCase(),
          },
        },
      }
    )
  ).toEqual({
    key: 'basisOfRecord',
    type: 'in',
    values: ['HUMAN_OBSERVATION', 'FOSSIL_SPECIMEN'],
  });
});

test('it can define a custom serializer', () => {
  expect(
    filter2predicate(
      {
        must: {
          notIssues: ['wrong_location', 'wrong_taxon'],
        },
      },
      {
        fields: {
          notIssues: {
            // normally this would turn into an 'in' predicate. So an OR of the valuesm but we want an AND in this example
            serializer: ({ values }) => ({
              type: PredicateType.And,
              predicates: values.map((x) => ({
                type: PredicateType.Equals,
                key: 'notIssues',
                value: x,
              })),
            }),
          },
        },
      }
    )
  ).toEqual({
    type: 'and',
    predicates: [
      {
        type: 'equals',
        key: 'notIssues',
        value: 'wrong_location',
      },
      {
        type: 'equals',
        key: 'notIssues',
        value: 'wrong_taxon',
      },
    ],
  });
});

test('it can do pre transformations of the filter', () => {
  expect(
    filter2predicate(
      {
        must: {
          taxonKey: [1],
        },
      },
      {
        preFilterTransform: (filter) => {
          return {
            must: {
              ...filter.must,
              customField: ['always_there'],
            },
            mustNot: {
              ...filter.mustNot,
            },
          };
        },
        fields: {
          noMatter: {},
        },
      }
    )
  ).toEqual({
    type: 'and',
    predicates: [
      {
        key: 'taxonKey',
        type: 'in',
        values: [1],
      },
      {
        key: 'customField',
        type: 'in',
        values: ['always_there'],
      },
    ],
  });
});

test('negations include records where the field is empty', () => {
  expect(
    filter2predicate({
      must: {
        occurrenceStatus: ['PRESENT'],
      },
      mustNot: {
        issue: ['ZERO_COORDINATE', 'COUNTRY_MISMATCH'],
      },
    })
  ).toEqual({
    type: 'and',
    predicates: [
      {
        key: 'occurrenceStatus',
        type: 'in',
        values: ['PRESENT'],
      },
      {
        type: 'or',
        predicates: [
          { type: 'isNull', key: 'issue' },
          {
            type: 'not',
            predicate: {
              key: 'issue',
              type: 'in',
              values: ['ZERO_COORDINATE', 'COUNTRY_MISMATCH'],
            },
          },
        ],
      },
    ],
  });
});

test('negations use the configured key and checklistKey for the null check', () => {
  expect(
    filter2predicate(
      {
        mustNot: {
          taxonomicIssue: ['TAXON_MATCH_NONE'],
          dwcaExtension: ['http://data.ggbn.org/schemas/ggbn/terms/Cloning'],
        },
        checklistKey: 'abc',
      },
      {
        fields: {
          taxonomicIssue: {
            takesChecklistKey: true,
          },
          dwcaExtension: {
            defaultKey: 'DWCA_EXTENSION',
          },
        },
      }
    )
  ).toEqual({
    type: 'and',
    predicates: [
      {
        type: 'or',
        predicates: [
          { type: 'isNull', key: 'taxonomicIssue', checklistKey: 'abc' },
          {
            type: 'not',
            predicate: {
              key: 'taxonomicIssue',
              type: 'in',
              values: ['TAXON_MATCH_NONE'],
              checklistKey: 'abc',
            },
          },
        ],
      },
      {
        type: 'or',
        predicates: [
          { type: 'isNull', key: 'DWCA_EXTENSION' },
          {
            type: 'not',
            predicate: {
              key: 'DWCA_EXTENSION',
              type: 'in',
              values: ['http://data.ggbn.org/schemas/ggbn/terms/Cloning'],
            },
          },
        ],
      },
    ],
  });
});

test('negations of fields with a custom serializer are left as they are', () => {
  expect(
    filter2predicate(
      {
        mustNot: {
          custom: ['a'],
        },
      },
      {
        fields: {
          custom: {
            serializer: ({ values }) => ({
              type: PredicateType.Equals,
              key: 'somethingElse',
              value: values[0],
            }),
          },
        },
      }
    )
  ).toEqual({
    type: 'not',
    predicate: {
      type: 'equals',
      key: 'somethingElse',
      value: 'a',
    },
  });
});

test('negated existence filters get no extra null check', () => {
  expect(
    filter2predicate({
      mustNot: {
        recordedBy: [{ type: 'isNotNull' }],
      },
    })
  ).toEqual({
    type: 'not',
    predicate: {
      key: 'recordedBy',
      type: 'isNotNull',
    },
  });
});

test('a negated geometry is left as it is', () => {
  expect(
    filter2predicate(
      {
        mustNot: {
          geometry: ['POLYGON((0 0,1 0,1 1,0 1,0 0))'],
        },
      },
      {
        fields: {
          geometry: {
            defaultType: PredicateType.Within,
          },
        },
      }
    )
  ).toEqual({
    type: 'not',
    predicate: {
      type: 'within',
      key: 'geometry',
      value: 'POLYGON((0 0,1 0,1 1,0 1,0 0))',
    },
  });
});

test('negations on nested fields check that no nested value exists', () => {
  expect(
    filter2predicate(
      {
        mustNot: {
          nucleotideSequenceTargetGene: ['COI'],
        },
      },
      {
        fields: {
          nucleotideSequenceTargetGene: {
            defaultKey: 'nucleotideSequence.targetGene',
          },
        },
      }
    )
  ).toEqual({
    type: 'or',
    predicates: [
      {
        type: 'not',
        predicate: { type: 'isNotNull', key: 'nucleotideSequence.targetGene' },
      },
      {
        type: 'not',
        predicate: {
          key: 'nucleotideSequence.targetGene',
          type: 'in',
          values: ['COI'],
        },
      },
    ],
  });
});

// TODO: we need tests (and code) for isNull, isNotNull, geometry, ranges, booleans, negations.
// But it doens't make sense to write them until we have migrated the search to use the
// predicate structure we have in the official API

describe('range values', () => {
  test('splits a range into v1 comparison predicates joined by and, without a checklistKey', () => {
    const p = filter2predicate(
      { must: { year: [{ type: 'range', value: { gte: 1770, lte: 1775 } }] }, checklistKey: 'abc' },
      { fields: { year: {} } }
    );
    expect(p).toEqual({
      type: 'and',
      predicates: [
        { type: 'greaterThanOrEquals', key: 'YEAR', value: '1770' },
        { type: 'lessThanOrEquals', key: 'YEAR', value: '1775' },
      ],
    });
  });
  test('uses a single predicate for a one-sided range', () => {
    const p = filter2predicate({ must: { elevation: [{ type: 'range', value: { lt: 1000 } }] } });
    expect(p).toEqual({ type: 'lessThan', key: 'ELEVATION', value: '1000' });
  });
});
