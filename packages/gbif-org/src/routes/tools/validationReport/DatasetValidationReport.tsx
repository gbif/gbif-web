import { CardListSkeleton } from '@/components/skeletonLoaders';
import {
  DatasetCrawlAttemptQuery,
  DatasetCrawlAttemptQueryVariables,
  DatasetValidationReportQuery,
  DatasetValidationReportQueryVariables,
  DatasetValidationReportRawQuery,
  DatasetValidationReportRawQueryVariables,
} from '@/gql/graphql';
import { useStringParam } from '@/hooks/useParam';
import useQuery from '@/hooks/useQuery';
import { useEffect, useMemo, useState } from 'react';
import { RawReportJson, ValidationReportView } from './ValidationReportView';

const VALIDATION_REPORT_QUERY = /* GraphQL */ `
  query DatasetValidationReport($datasetKey: ID!, $attempt: String) {
    dwdpValidationReport(datasetKey: $datasetKey, attempt: $attempt) {
      datasetKey
      attempt
      version
      metadata {
        started
        finished
        isValid
      }
      result {
        descriptorValidation {
          isValid
          hasDataAnalysis
          issues {
            severity
            violationType
            message
            detail
            location
          }
        }
        emlValidation {
          isValid
          isPresent
          issues {
            severity
            violationType
            message
            detail
            location
          }
        }
        resourceAnalysisResults {
          name
          totalRows
          columnStatistics {
            name
            populatedValues
            uniqueValues
          }
          dataTypeViolations {
            resource
            field
            declaredType
            violationCount
            sampleValues
          }
          foreignKeyViolations {
            resource
            fields
            referenceResource
            referenceFields
            violationCount
            sampleRows
          }
          primaryKeyViolation {
            resource
            fields
            violationCount
            sampleRows
          }
        }
      }
    }
  }
`;

// A second, lazy-loaded query for the raw, unshaped report — only fetched when the report's
// version isn't one this schema/UI was built against, so the common case never pays for it.
const VALIDATION_REPORT_RAW_QUERY = /* GraphQL */ `
  query DatasetValidationReportRaw($datasetKey: ID!, $attempt: String) {
    dwdpValidationReport(datasetKey: $datasetKey, attempt: $attempt) {
      raw
    }
  }
`;

// The crawler tags the dataset with its current crawl attempt number, which is also the
// attempt number of the latest validation report. Attempts are a plain incrementing integer
// starting at 1, so once we know the latest one we can list the (up to 10) preceding ones
// without a dedicated "list attempts" endpoint.
const CRAWL_ATTEMPT_QUERY = /* GraphQL */ `
  query DatasetCrawlAttempt($datasetKey: ID!) {
    dataset(key: $datasetKey) {
      crawlAttempt: machineTags(namespace: "crawler.gbif.org", name: "crawl_attempt") {
        value
      }
    }
  }
`;

const MAX_ATTEMPT_OPTIONS = 10;

// Nothing guarantees a dataset only ever carries a single crawl_attempt machine tag, so take
// the highest value found rather than assuming array order or length.
function parseLatestAttempt(
  tags?: Array<{ value?: string | null } | null> | null
): number | undefined {
  const values = (tags ?? [])
    .map((tag) => (tag?.value ? parseInt(tag.value, 10) : NaN))
    .filter((n): n is number => Number.isFinite(n) && n > 0);
  if (values.length === 0) return undefined;
  return Math.max(...values);
}

export function datasetValidationReportUrl(datasetKey: string, attempt?: string | null): string {
  return `${import.meta.env.PUBLIC_API_V1}/dataset/${encodeURIComponent(datasetKey)}/validationreport${
    attempt ? `/${encodeURIComponent(attempt)}` : ''
  }`;
}

export function DatasetRawReport({
  datasetKey,
  attempt,
}: {
  datasetKey: string;
  attempt?: string;
}) {
  const { data, load, loading } = useQuery<
    DatasetValidationReportRawQuery,
    DatasetValidationReportRawQueryVariables
  >(VALIDATION_REPORT_RAW_QUERY, { throwAllErrors: false, lazyLoad: true, notifyOnErrors: true });

  useEffect(() => {
    load({ variables: { datasetKey, attempt } });
  }, [load, datasetKey, attempt]);

  return <RawReportJson raw={data?.dwdpValidationReport?.raw} loading={loading || !data} />;
}

// Loads the validation report for a single dataset, with an attempt picker for its past crawl
// attempts. Used by the Validation report tool page (tools/validation-report/dataset/:key); the
// caller is responsible for letting the user pick which dataset, this component just reports on it.
export function DatasetValidationReport({ datasetKey }: { datasetKey: string }) {
  const {
    data: crawlData,
    load: loadCrawlAttempt,
    loading: crawlLoading,
  } = useQuery<DatasetCrawlAttemptQuery, DatasetCrawlAttemptQueryVariables>(CRAWL_ATTEMPT_QUERY, {
    throwAllErrors: false,
    lazyLoad: true,
    notifyOnErrors: false,
  });
  // Tracks whether the crawl-attempt lookup has actually been kicked off, so the report query
  // below can tell "not started yet" apart from "finished, loading flipped back to false" on
  // the very first render (both read as crawlLoading === false).
  const [crawlAttemptRequested, setCrawlAttemptRequested] = useState(false);

  useEffect(() => {
    loadCrawlAttempt({ variables: { datasetKey } });
    setCrawlAttemptRequested(true);
  }, [loadCrawlAttempt, datasetKey]);

  const latestAttempt = useMemo(
    () => parseLatestAttempt(crawlData?.dataset?.crawlAttempt),
    [crawlData]
  );
  const attemptOptions = useMemo(() => {
    if (latestAttempt === undefined) return [];
    const count = Math.min(MAX_ATTEMPT_OPTIONS, latestAttempt);
    return Array.from({ length: count }, (_, i) => latestAttempt - i);
  }, [latestAttempt]);

  const [attemptParam, setAttemptParam] = useStringParam({
    key: 'attempt',
    defaultValue: latestAttempt !== undefined ? String(latestAttempt) : undefined,
    hideDefault: true,
  });
  const selectedAttempt = useMemo(() => {
    if (latestAttempt === undefined) return undefined;
    const parsed = attemptParam ? parseInt(attemptParam, 10) : NaN;
    return attemptOptions.includes(parsed) ? parsed : latestAttempt;
  }, [attemptParam, latestAttempt, attemptOptions]);

  const { data, load, loading } = useQuery<
    DatasetValidationReportQuery,
    DatasetValidationReportQueryVariables
  >(VALIDATION_REPORT_QUERY, { throwAllErrors: false, lazyLoad: true, notifyOnErrors: true });

  useEffect(() => {
    // Wait for the crawl-attempt lookup to finish so we know whether to ask for a specific
    // attempt or (for datasets without a crawler-assigned attempt) fall back to leaving it out,
    // which the REST endpoint already treats as "give me the latest".
    if (!crawlAttemptRequested || crawlLoading) return;
    load({
      variables: {
        datasetKey,
        attempt: selectedAttempt !== undefined ? String(selectedAttempt) : undefined,
      },
    });
  }, [load, datasetKey, crawlAttemptRequested, crawlLoading, selectedAttempt]);

  if (loading || !data) {
    return <CardListSkeleton />;
  }

  const report = data.dwdpValidationReport;

  const handleAttemptChange = (attempt: number) => {
    setAttemptParam(attempt === latestAttempt ? undefined : String(attempt));
  };

  return (
    <ValidationReportView
      report={report}
      download={{ href: datasetValidationReportUrl(datasetKey, report?.attempt) }}
      rawReport={
        <DatasetRawReport datasetKey={datasetKey} attempt={report?.attempt ?? undefined} />
      }
      attempts={{ latestAttempt, attemptOptions, selectedAttempt, onChange: handleAttemptChange }}
    />
  );
}
