import { Card, CardContent, CardTitle } from '@/components/ui/smallCard';
import { useChecklistKey } from '@/hooks/useChecklistKey';
import useQuery from '@/hooks/useQuery';
import { FormattedMessage } from 'react-intl';
import { useDeepCompareEffectNoCheck as useDeepCompareEffect } from 'use-deep-compare-effect';
import { ErrorBoundary } from '../ErrorBoundary';
import ChartClickWrapper from './charts/ChartClickWrapper';
import { CardHeader, FormattedNumber, Table } from './shared';

const majorRanks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'] as const;

type RankCountsResponse = {
  occurrenceSearch?: { cardinality?: Record<string, number | null> };
};

type TaxonRankCountsProps = {
  predicate?: unknown;
  interactive?: boolean;
  handleRedirect?: (args: { filter?: Record<string, unknown[]> }) => void;
  q?: string;
  checklistKey?: string;
  [key: string]: unknown;
};

/**
 * Number of distinct taxa (kingdoms, phyla, ... species) found in the matching occurrences.
 */
function TaxonRankCountsChart({
  predicate,
  q,
  checklistKey,
  interactive,
  handleRedirect,
  ...props
}: TaxonRankCountsProps) {
  const defaultChecklistKey = useChecklistKey();
  const { data, error, load } = useQuery<RankCountsResponse, Record<string, unknown>>(QUERY, {
    lazyLoad: true,
  });

  useDeepCompareEffect(() => {
    load({
      variables: { predicate, q, checklistKey: checklistKey ?? defaultChecklistKey },
      queue: { name: 'dashboard' },
    });
  }, [predicate, q, load, checklistKey, defaultChecklistKey]);

  const cardinality = data?.occurrenceSearch?.cardinality;
  const filterByRank = (rank: string) => {
    if (!interactive || !handleRedirect) return;
    // "has a value at this rank" can only be expressed as a predicate. The complex filter takes
    // the API v1 predicate format, which names the field `parameter` in constant case (FAMILY_KEY).
    handleRedirect({
      filter: {
        predicate: [
          {
            type: 'isNotNull',
            parameter: `${rank.toUpperCase()}_KEY`,
            checklistKey: checklistKey ?? defaultChecklistKey,
          },
        ],
      },
    });
  };

  return (
    <Card {...props} loading={!cardinality} error={!!error}>
      <ErrorBoundary debugTitle="TaxonRankCounts" showReportButton={false} type="BLOCK">
        <CardHeader>
          <CardTitle>
            <FormattedMessage id="dashboard.taxonRankCounts" defaultMessage="Counts by rank" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cardinality && (
            <Table>
              <tbody>
                {majorRanks.map((rank) => {
                  // The API returns null for a rank it could not count; that is not the same as 0.
                  const count = cardinality[`${rank}Key`];
                  const clickable = interactive && count != null;
                  return (
                    <tr
                      key={rank}
                      className={clickable ? 'g-cursor-pointer hover:g-bg-slate-50' : undefined}
                      onClick={clickable ? () => filterByRank(rank) : undefined}
                    >
                      <td>
                        <FormattedMessage
                          id={`taxon.rankPlural.${rank.toUpperCase()}`}
                          defaultMessage={rank}
                        />
                      </td>
                      <td>{count == null ? '–' : <FormattedNumber value={count} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </CardContent>
      </ErrorBoundary>
    </Card>
  );
}

export function TaxonRankCounts(props: Record<string, unknown>) {
  return (
    <ChartClickWrapper {...props}>
      <TaxonRankCountsChart />
    </ChartClickWrapper>
  );
}

const QUERY = `
query rankCounts($q: String, $predicate: Predicate, $checklistKey: ID){
  occurrenceSearch(q: $q, predicate: $predicate) {
    cardinality {
      ${majorRanks.map((r) => `${r}Key(checklistKey: $checklistKey)`).join('\n      ')}
    }
  }
}
`;
