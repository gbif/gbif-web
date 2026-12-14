import { Card, CardContent, CardTitle } from '@/components/ui/smallCard';
import { useChecklistKey } from '@/hooks/useChecklistKey';
import useQuery from '@/hooks/useQuery';
import type { Options } from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { FormattedMessage, useIntl } from 'react-intl';
import { useDeepCompareEffectNoCheck as useDeepCompareEffect } from 'use-deep-compare-effect';
import { ErrorBoundary } from '../ErrorBoundary';
import ChartClickWrapper from './charts/ChartClickWrapper';
import Highcharts from './charts/highcharts';
import { ChartView, ChartViewOptions } from './charts/OneDimensionalChart';
import { CardHeader, FormattedNumber, Table } from './shared';
import { useUncontrolledProp } from 'uncontrollable';

const majorRanks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'] as const;

type RankCountsResponse = {
  occurrenceSearch?: { cardinality?: Record<string, number | null> };
};

type TaxonRankCountsProps = {
  predicate?: unknown;
  interactive?: boolean;
  view?: ChartView;
  setView?: (view: ChartView) => void;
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
  view: userView,
  setView: setUserView,
  ...props
}: TaxonRankCountsProps) {
  const [view, setView] = useUncontrolledProp<ChartView>(userView, 'TABLE', setUserView);
  const intl = useIntl();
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
          JSON.stringify({
            type: 'isNotNull',
            parameter: `${rank.toUpperCase()}_KEY`,
            checklistKey: checklistKey ?? defaultChecklistKey,
          }),
        ],
      },
    });
  };
  const categories = majorRanks.map((rank) =>
    intl.formatMessage({
      id: `taxon.rankPlural.${rank.toUpperCase()}`,
      defaultMessage: rank,
    })
  );
  const options: Options = {
    chart: { type: 'column', height: 300, animation: false },
    title: { text: undefined },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: { categories },
    yAxis: { title: { text: undefined }, min: 0 },
    tooltip: { pointFormat: '<b>{point.y}</b>' },
    plotOptions: {
      column: {
        animation: false,
        borderWidth: 0,
        dataLabels: { enabled: true },
        cursor: interactive ? 'pointer' : 'default',
        point: {
          events: {
            click: function () {
              filterByRank(majorRanks[this.x]);
            },
          },
        },
      },
    },
    series: [
      {
        type: 'column',
        name: intl.formatMessage({ id: 'dashboard.taxa', defaultMessage: 'Taxa' }),
        color: 'rgb(var(--primary))',
        data: majorRanks.map((rank) => cardinality?.[`${rank}Key`] ?? 0),
      },
    ],
  };

  return (
    <Card {...props} loading={!cardinality} error={!!error}>
      <ErrorBoundary debugTitle="TaxonRankCounts" showReportButton={false} type="BLOCK">
        <CardHeader
          options={<ChartViewOptions options={['TABLE', 'COLUMN']} view={view} setView={setView} />}
        >
          <CardTitle>
            <FormattedMessage id="dashboard.taxonRankCounts" defaultMessage="Counts by rank" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cardinality && view === 'COLUMN' && (
            <HighchartsReact highcharts={Highcharts} options={options} />
          )}
          {cardinality && view !== 'COLUMN' && (
            <Table>
              <tbody>
                {majorRanks.map((rank, i) => (
                  <tr
                    key={rank}
                    className={interactive ? 'g-cursor-pointer hover:g-bg-slate-50' : undefined}
                    onClick={() => filterByRank(rank)}
                  >
                    <td>{categories[i]}</td>
                    <td>
                      <FormattedNumber value={cardinality[`${rank}Key`] ?? 0} />
                    </td>
                  </tr>
                ))}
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
