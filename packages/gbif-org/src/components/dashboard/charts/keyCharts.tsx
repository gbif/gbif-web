import { useChecklistKey } from '@/hooks/useChecklistKey';
import { DynamicLink, useI18n } from '@/reactRouterPlugins';
import React from 'react';
import { MdLink } from 'react-icons/md';
import { FormattedMessage } from 'react-intl';
import { ChartWrapper } from './EnumChartGenerator';
import { conceptWithParents, ConceptWithParents } from './conceptNames';
import { conceptPath } from './conceptPath';
import { KeyChartGenerator, VocabularyChartGenerator } from './KeyChartGenerator';
import { FacetResultRow } from './GroupByTable';
import { useConfig } from '@/config/config';
import { GraphQLService } from '@/services/graphQLService';
import { Card, CardContent, CardTitle } from '@/components/ui/smallCard';
import { CardHeader } from '../shared';
import { resolveInterval } from './crosstab/plan';

type KeyChartProps = {
  predicate?: unknown;
  detailsRoute?: string;
  currentFilter?: Record<string, unknown>; //excluding root predicate
  [key: string]: unknown;
};

type FacetEntry = {
  key: string;
  count: number;
  occurrences?: FacetResultRow['occurrences'];
  entity?: {
    title?: string;
    description?: React.ReactNode;
    accepted?: string;
    acceptedKey?: string;
    parents?: ConceptWithParents['parents'];
  };
};

type FacetQueryData = {
  search?: {
    facet?: {
      results?: FacetEntry[];
    };
  };
};

export function Datasets({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'datasetKey',
        disableUnknown: true,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `dataset {title}`,
        title: <FormattedMessage id="filters.datasetKey.name" defaultMessage="Dataset" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  pageId="datasetKey"
                  variables={{ key: x.key }}
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { datasetKey: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function Publishers({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'publishingOrg',
        disableUnknown: true,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `publisher {title}`,
        title: <FormattedMessage id="filters.publisherKey.name" defaultMessage="Publisher" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  to={`/publisher/${x.key}`}
                  pageId="publisherKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { publishingOrg: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function HostingOrganizations({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'hostingOrganizationKey',
        disableUnknown: true,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `publisher {title}`,
        title: (
          <FormattedMessage
            id="filters.hostingOrganizationKey.name"
            defaultMessage="Hosting organization"
          />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  to={`/publisher/${x.key}`}
                  pageId="publisherKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            filter: { hostingOrganizationKey: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function Collections({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'collectionKey',
        disableUnknown: false,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `collection {title: name}`,
        title: <FormattedMessage id="filters.collectionKey.name" defaultMessage="Collection" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  to={`/collection/${x.key}`}
                  pageId="collectionKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { collectionKey: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function Institutions({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'institutionKey',
        disableUnknown: false,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `institution {title: name}`,
        title: <FormattedMessage id="filters.institutionKey.name" defaultMessage="Institution" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  to={`/institution/${x.key}`}
                  pageId="institutionKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { institutionKey: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function Networks({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'networkKey',
        multiValued: true,
        disableUnknown: false,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `network {title}`,
        title: <FormattedMessage id="filters.networkKey.name" defaultMessage="Network" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  to={`/network/${x.key}`}
                  pageId="networkKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { networkKey: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function EstablishmentMeans({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <VocabularyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'establishmentMeans',
        // Facets count by lineage, so a record is counted under its concept and every broader one:
        // the slices overlap and an Other slice would be wrong.
        disableOther: true,
        // Higher concepts include the lower ones (facets count by lineage): the card says so.
        hierarchical: true,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: conceptWithParents('$vocabularyLocale'),
        title: (
          <FormattedMessage
            id="filters.establishmentMeans.name"
            defaultMessage="establishmentMeans"
          />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            ...conceptPath(x.key, x.entity),
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { establishmentMeans: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function Pathway({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <VocabularyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'pathway',
        // Facets count by lineage, so a record is counted under its concept and every broader one:
        // the slices overlap and an Other slice would be wrong.
        disableOther: true,
        // Higher concepts include the lower ones (facets count by lineage): the card says so.
        hierarchical: true,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: conceptWithParents('$vocabularyLocale'),
        title: <FormattedMessage id="filters.pathway.name" defaultMessage="Pathway" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            ...conceptPath(x.key, x.entity),
            count: x.count,
            occurrences: x.occurrences,
            filter: { pathway: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function DegreeOfEstablishment({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <VocabularyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'degreeOfEstablishment',
        // Facets count by lineage, so a record is counted under its concept and every broader one:
        // the slices overlap and an Other slice would be wrong.
        disableOther: true,
        // Higher concepts include the lower ones (facets count by lineage): the card says so.
        hierarchical: true,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: conceptWithParents('$vocabularyLocale'),
        title: (
          <FormattedMessage
            id="filters.degreeOfEstablishment.name"
            defaultMessage="Degree of establishment"
          />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            ...conceptPath(x.key, x.entity),
            count: x.count,
            occurrences: x.occurrences,
            filter: { degreeOfEstablishment: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

type DatasetCategoryData = FacetQueryData & {
  labels?: { results?: Array<{ name: string; title: string }> };
};

// The datasetCategory facet has no concept to resolve labels from, so the query fetches the
// vocabulary's labels alongside it. A record can be in several categories, so the counts can sum
// to more than the records with a value, and an Other slice would be wrong.
export function DatasetCategory({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  const GQL_QUERY = `
    query summary($q: String, $predicate: Predicate, $hasPredicate: Predicate, $vocabularyLocale: String, $size: Int, $from: Int) {
      search: occurrenceSearch(q: $q, predicate: $predicate) {
        documents(size: 0) {
          total
        }
        cardinality {
          total: datasetCategory
        }
        facet {
          results: datasetCategory(size: $size, from: $from) {
            key
            count
            occurrences {
              metaPredicate
              _meta
            }
          }
        }
      }
      isNotNull: occurrenceSearch(q: $q, predicate: $hasPredicate) {
        documents(size: 0) {
          total
        }
      }
      labels: vocabularyConceptSearch(vocabulary: "DatasetCategory", limit: 100) {
        results {
          name
          title: uiLabel(language: $vocabularyLocale)
        }
      }
    }
  `;

  return (
    <ChartWrapper
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        gqlQuery: GQL_QUERY,
        predicateKey: 'datasetCategory',
        multiValued: true,
        facetSize: 10,
        disableOther: true,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        title: (
          <FormattedMessage id="filters.datasetCategory.name" defaultMessage="Dataset category" />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          const { search, labels } = (data ?? {}) as DatasetCategoryData;
          return search?.facet?.results?.map((x) => {
            const title = labels?.results?.find((l) => l.name === x.key)?.title ?? x.key;
            return {
              key: x.key,
              title,
              plainTextTitle: title,
              count: x.count,
              occurrences: x.occurrences,
              filter: { datasetCategory: [x.key] },
            };
          });
        },
        ...props,
      }}
    />
  );
}

type LifeStageData = FacetQueryData & {
  concepts?: { results?: Array<{ name: string } & ConceptWithParents> };
};

// The lifeStage facet has no concept to resolve labels from, so the query fetches the vocabulary
// alongside it, as for dataset category. Facets count by lineage, so a record is counted under its
// concept and every broader one: the slices overlap and an Other slice would be wrong.
export function LifeStage({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  const GQL_QUERY = `
    query summary($q: String, $predicate: Predicate, $hasPredicate: Predicate, $vocabularyLocale: String, $size: Int, $from: Int) {
      search: occurrenceSearch(q: $q, predicate: $predicate) {
        documents(size: 0) {
          total
        }
        cardinality {
          total: lifeStage
        }
        facet {
          results: lifeStage(size: $size, from: $from) {
            key
            count
            occurrences {
              metaPredicate
              _meta
            }
          }
        }
      }
      isNotNull: occurrenceSearch(q: $q, predicate: $hasPredicate) {
        documents(size: 0) {
          total
        }
      }
      concepts: vocabularyConceptSearch(vocabulary: "LifeStage", limit: 1000) {
        results {
          name
          title: uiLabel(language: $vocabularyLocale)
          parents {
            name
            title: uiLabel(language: $vocabularyLocale)
          }
        }
      }
    }
  `;

  return (
    <ChartWrapper
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        gqlQuery: GQL_QUERY,
        predicateKey: 'lifeStage',
        facetSize: 10,
        disableOther: true,
        // Higher concepts include the lower ones (facets count by lineage): the card says so.
        hierarchical: true,
        options: ['PIE', 'TABLE', 'COLUMN', 'MAP'],
        title: <FormattedMessage id="filters.lifeStage.name" defaultMessage="Life stage" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          const { search, concepts } = (data ?? {}) as LifeStageData;
          return search?.facet?.results?.map((x) => ({
            key: x.key,
            ...conceptPath(
              x.key,
              concepts?.results?.find((c) => c.name === x.key)
            ),
            count: x.count,
            occurrences: x.occurrences,
            filter: { lifeStage: [x.key] },
          }));
        },
        ...props,
      }}
    />
  );
}

// There is no installation filter in occurrence search, so rows only link to the installation page.
export function Installations({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <KeyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'installationKey',
        disableUnknown: true,
        disableOther: false,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `installation {title}`,
        title: <FormattedMessage id="installation.installation" defaultMessage="Installation" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title ?? x.key}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  pageId="installationKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title ?? x.key,
            count: x.count,
            occurrences: x.occurrences,
          }));
        },
      }}
      {...props}
    />
  );
}

type SynonymsProps = KeyChartProps & {
  checklistKey?: string;
};

export function Synonyms({
  predicate: providedPredicate,
  checklistKey,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: SynonymsProps) {
  const defaultChecklistKey = useChecklistKey();
  const synonymPredicate = {
    type: 'equals',
    key: 'taxonomicStatus',
    value: 'SYNONYM',
    checklistKey: checklistKey ?? defaultChecklistKey,
  };

  const predicate = providedPredicate
    ? {
        type: 'and',
        predicates: [providedPredicate, synonymPredicate],
      }
    : synonymPredicate;

  const GQL_QUERY = `
    query summary($q: String, $predicate: Predicate, $size: Int, $from: Int, $checklistKey: ID) {
      search: occurrenceSearch(q: $q, predicate: $predicate) {
        documents(size: 0) {
          total
        }
        cardinality {
          total: usageKey(checklistKey: $checklistKey)
        }
        facet {
          results: usageKey(size: $size, from: $from, checklistKey: $checklistKey) {
            key
            count
            entity: taxon {
              title: scientificName
              accepted: acceptedNameUsage
              acceptedKey: acceptedNameUsageID
            }
            occurrences {
              metaPredicate
              _meta
            }
          }
        }
      }
    }
  `;

  return (
    <ChartWrapper
      {...{
        predicate,
        detailsRoute,
        checklistKey,
        currentFilter,
        gqlQuery: GQL_QUERY,
        predicateKey: 'usageKey',
        disableUnknown: true,
        disableOther: true,
        facetSize: 10,
        options: ['TABLE', 'MAP'],
        applyChecklistKey: true,
        title: <FormattedMessage id="dashboard.synonyms" defaultMessage="Synonyms" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            title: (
              <span>
                {x?.entity?.title}{' '}
                <DynamicLink
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                  }}
                  to={`/taxon/${x.key}`}
                  pageId="taxonKey"
                  variables={{ key: x.key }}
                >
                  <MdLink />
                </DynamicLink>
              </span>
            ),
            plainTextTitle: x?.entity?.title,
            count: x.count,
            occurrences: x.occurrences,
            filter: { taxonKey: [x.key] },
            description: (
              <div>
                Accepted name:{' '}
                <span>
                  {x?.entity?.accepted}{' '}
                  <DynamicLink
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                    }}
                    to={`/taxon/${x?.entity?.acceptedKey}`}
                    pageId="taxonKey"
                    variables={{ key: x?.entity?.acceptedKey ?? '' }}
                  >
                    <MdLink />
                  </DynamicLink>
                </span>
              </div>
            ),
          }));
        },
      }}
      {...props}
    />
  );
}

export function TypeStatus({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <VocabularyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'typeStatus',
        multiValued: true,
        // a record can have several type statuses, so the counts can add up to more than the
        // records with a value, and an Other slice would be wrong
        disableOther: true,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: `concept {
          title: uiLabel(language: $vocabularyLocale)
        }`,
        title: <FormattedMessage id="filters.typeStatus.name" defaultMessage="Type status" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            // No path labels: almost every type status sits just below Type, so a path adds nothing.
            title: x?.entity?.title ?? x.key,
            plainTextTitle: x?.entity?.title ?? x.key,
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { typeStatus: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

export function Sex({
  predicate,
  detailsRoute,
  currentFilter = {}, //excluding root predicate
  ...props
}: KeyChartProps) {
  return (
    <VocabularyChartGenerator
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        fieldName: 'sex',
        // Facets count by lineage, so a record is counted under its concept and every broader one:
        // the slices overlap and an Other slice would be wrong.
        disableOther: true,
        facetSize: 10,
        options: ['TABLE', 'PIE', 'COLUMN', 'MAP'],
        includeMapPredicate: true,
        gqlEntity: conceptWithParents('$vocabularyLocale'),
        title: <FormattedMessage id="filters.sex.name" defaultMessage="Sex" />,
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          return (data as FacetQueryData)?.search?.facet?.results?.map((x) => ({
            key: x.key,
            ...conceptPath(x.key, x.entity),
            count: x.count,
            occurrences: x.occurrences,
            description: x.entity?.description,
            filter: { sex: [x.key] },
          }));
        },
      }}
      {...props}
    />
  );
}

type SequenceLengthStats = { min?: number | null; max?: number | null };

/**
 * Minimum and maximum sequence length under the filter. `settled` is true only when `value` (or a
 * failure) answers the filter as it is now: after a change the old stats are not used for the new
 * filter, so no request goes out with a bin width that belongs to another range.
 */
function useSequenceLengthStats(query: string, variables: { q?: unknown; predicate?: unknown }) {
  const config = useConfig();
  const { locale } = useI18n();
  const signature = JSON.stringify(variables);
  const [answer, setAnswer] = React.useState<{ signature: string; value?: SequenceLengthStats }>();

  React.useEffect(() => {
    const controller = new AbortController();
    const service = new GraphQLService({
      endpoint: config.graphqlEndpoint,
      locale: locale.cmsLocale || locale.code,
      abortSignal: controller.signal,
    });
    service
      .query<unknown, typeof variables>(query, variables)
      .then((response) => response.json())
      .then((body) => {
        if (controller.signal.aborted) return;
        const value = (body as { data?: { search?: { stats?: { length?: SequenceLengthStats } } } })
          ?.data?.search?.stats?.length;
        setAnswer({ signature, value });
      })
      .catch(() => {
        // a failure settles too, with no stats: the chart falls back to a fixed bin width
        if (!controller.signal.aborted) setAnswer({ signature });
      });
    return () => controller.abort();
    // the signature stands for the variables
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, query, config.graphqlEndpoint, locale.cmsLocale, locale.code]);

  const settled = answer?.signature === signature;
  return { settled, value: settled ? answer?.value : undefined };
}

type SequenceLengthData = {
  search?: {
    facet?: { results?: { interval?: number; buckets?: Array<{ key: string; count: number }> } };
  };
};

// Histogram of nucleotide sequence length in base pairs. The bin width is not fixed: the minimum and
// maximum under the current filter are fetched first and the width is chosen from them (about ten
// bins, a round width), so a dataset of 150-400 bp sequences is not one coarse bar. Lengths are whole
// numbers, so a bin of width 100 starting at 100 is 100-199, and a click filters to exactly that.
export function NucleotideSequenceLength({
  predicate,
  detailsRoute,
  currentFilter = {}, // excluding root predicate
  q: qUntyped,
  ...props
}: KeyChartProps) {
  const q = qUntyped as string | undefined;
  const STATS_QUERY = `
    query sequenceLengthStats($q: String, $predicate: Predicate) {
      search: occurrenceSearch(q: $q, predicate: $predicate) {
        stats { length: nucleotideSequenceSequenceLength { min max } }
      }
    }
  `;
  const stats = useSequenceLengthStats(STATS_QUERY, { q, predicate });
  // Without usable stats (failed, or no values) fall back to the old fixed width of 100: a width of 1
  // over lengths that can reach tens of thousands of bp would be thousands of bars.
  const hasRange =
    stats.value?.min != null && stats.value?.max != null && stats.value.max > stats.value.min;
  const interval = hasRange ? resolveInterval(stats.value).interval : 100;
  const minLength = stats.value?.min ?? undefined;
  const maxLength = stats.value?.max ?? undefined;

  const GQL_QUERY = `
    query summary($q: String, $predicate: Predicate){
      search: occurrenceSearch(q: $q, predicate: $predicate) {
        documents(size: 0) {
          total
        }
        facet: histogram {
          results: nucleotideSequenceSequenceLength(interval: ${interval}) {
            interval
            buckets {
              key
              count
            }
          }
        }
      }
    }
  `;
  // The bin width depends on the stats of the current filter, so the buckets are asked for only once
  // those have arrived. Until then the card shows what any card shows while it loads.
  if (!stats.settled) {
    return (
      <Card loading>
        <CardHeader>
          <CardTitle>
            <FormattedMessage
              id="filters.nucleotideSequenceSequenceLength.name"
              defaultMessage="Sequence length"
            />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="g-text-center g-text-slate-400">
            <FormattedMessage id="dashboard.noData" defaultMessage="No data" />
          </div>
        </CardContent>
      </Card>
    );
  }
  return (
    <ChartWrapper
      {...{
        predicate,
        q,
        detailsRoute,
        currentFilter,
        gqlQuery: GQL_QUERY,
        predicateKey: 'nucleotideSequenceSequenceLength',
        multiValued: true,
        disableUnknown: true,
        disableOther: true,
        histogram: true,
        title: (
          <FormattedMessage
            id="filters.nucleotideSequenceSequenceLength.name"
            defaultMessage="Sequence length"
          />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        defaultOption: 'COLUMN',
        options: ['COLUMN', 'TABLE'],
        transform: (data: unknown): FacetResultRow[] | undefined => {
          const results = (data as SequenceLengthData)?.search?.facet?.results;
          // The width the data was fetched with, not this render's: while a new request is on its way
          // the old buckets are still shown, and must keep their own labels and ranges.
          const width = Number(results?.interval) > 0 ? Number(results?.interval) : interval;
          return results?.buckets?.map((x) => {
            const from = Number(x.key);
            // whole numbers: a bin runs from its key to just below the next one, both ends included
            const to = width > 1 ? from + width - 1 : from;
            // the last bin is labelled up to the longest sequence, not the end of its width
            const shownTo = maxLength != null && maxLength >= from ? Math.min(to, maxLength) : to;
            // and the first from the shortest: bins are aligned to round numbers, so it may start below
            const shownFrom =
              minLength != null && minLength > from && minLength <= to ? minLength : from;
            const title =
              width > 1 && shownTo > shownFrom ? `${shownFrom}–${shownTo}` : String(shownFrom);
            return {
              key: x.key,
              title,
              plainTextTitle: title,
              count: x.count,
              filter: {
                nucleotideSequenceSequenceLength: [
                  { type: 'range', value: { gte: from, lte: to } },
                ],
              },
            };
          });
        },
        ...props,
      }}
    />
  );
}
