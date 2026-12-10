import { useChecklistKey } from '@/hooks/useChecklistKey';
import { DynamicLink } from '@/reactRouterPlugins';
import React from 'react';
import { MdLink } from 'react-icons/md';
import { FormattedMessage } from 'react-intl';
import { ChartWrapper } from './EnumChartGenerator';
import { conceptWithParents, ConceptWithParents } from './conceptNames';
import { conceptPath } from './conceptPath';
import { KeyChartGenerator, VocabularyChartGenerator } from './KeyChartGenerator';
import { FacetResultRow } from './GroupByTable';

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

type TargetGeneData = FacetQueryData & {
  concepts?: { results?: Array<{ name: string; title: string }> };
};

// The target gene facet returns concept names (SSU_rRNA_12S_mitochondrial), so the query fetches the
// target_gene vocabulary alongside it to show the (translated) labels. A record can have several
// sequences, so the counts can sum to more than the records with a value, and an Other slice would
// be wrong.
export function NucleotideSequenceTargetGene({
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
          total: nucleotideSequenceTargetGene
        }
        facet {
          results: nucleotideSequenceTargetGene(size: $size, from: $from) {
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
      concepts: vocabularyConceptSearch(vocabulary: "target_gene", limit: 1000) {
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
        predicateKey: 'nucleotideSequenceTargetGene',
        multiValued: true,
        facetSize: 10,
        disableOther: true,
        options: ['PIE', 'TABLE', 'COLUMN', 'MAP'],
        title: (
          <FormattedMessage
            id="filters.nucleotideSequenceTargetGene.name"
            defaultMessage="Target gene"
          />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        transform: (data: unknown): FacetResultRow[] | undefined => {
          const { search, concepts } = (data ?? {}) as TargetGeneData;
          return search?.facet?.results?.map((x) => {
            const title = concepts?.results?.find((c) => c.name === x.key)?.title ?? x.key;
            return {
              key: x.key,
              title,
              plainTextTitle: title,
              count: x.count,
              occurrences: x.occurrences,
              filter: { nucleotideSequenceTargetGene: [x.key] },
            };
          });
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

export function NucleotideSequenceLength({
  predicate,
  detailsRoute,
  currentFilter = {}, // excluding root predicate
  ...props
}: KeyChartProps) {
  // Histogram of nucleotide sequence length in base pairs. The `histogram` field is
  // aliased to `facet` so useFacets extracts its buckets (it accepts either an array or
  // a {buckets} object), and the bins render as a column chart. Bin width is 100 bp.
  const GQL_QUERY = `
    query summary($q: String, $predicate: Predicate){
      search: occurrenceSearch(q: $q, predicate: $predicate) {
        documents(size: 0) {
          total
        }
        facet: histogram {
          results: nucleotideSequenceSequenceLength(interval: 100) {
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
  return (
    <ChartWrapper
      {...{
        predicate,
        detailsRoute,
        currentFilter,
        gqlQuery: GQL_QUERY,
        predicateKey: 'nucleotideSequenceSequenceLength',
        multiValued: true,
        disableUnknown: true,
        disableOther: true,
        title: (
          <FormattedMessage
            id="filters.nucleotideSequenceSequenceLength.name"
            defaultMessage="Sequence length"
          />
        ),
        subtitleKey: 'dashboard.numberOfOccurrences',
        defaultOption: 'COLUMN',
        options: ['COLUMN', 'TABLE'],
      }}
      {...props}
    />
  );
}
