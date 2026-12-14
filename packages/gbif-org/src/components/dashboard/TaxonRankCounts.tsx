import { Card, CardContent, CardTitle } from '@/components/ui/smallCard';
import { useChecklistKey } from '@/hooks/useChecklistKey';
import useQuery from '@/hooks/useQuery';
import type { Options } from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { FormattedMessage, useIntl } from 'react-intl';
import { useDeepCompareEffectNoCheck as useDeepCompareEffect } from 'use-deep-compare-effect';
import { ErrorBoundary } from '../ErrorBoundary';
import Highcharts from './charts/highcharts';
import { CardHeader } from './shared';

const majorRanks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'] as const;

type RankCountsResponse = {
  occurrenceSearch?: { cardinality?: Record<string, number | null> };
};

type TaxonRankCountsProps = {
  predicate?: unknown;
  q?: string;
  checklistKey?: string;
  [key: string]: unknown;
};

/**
 * Number of distinct taxa (kingdoms, phyla, ... species) found in the matching occurrences.
 */
export function TaxonRankCounts({ predicate, q, checklistKey, ...props }: TaxonRankCountsProps) {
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
      column: { animation: false, borderWidth: 0, dataLabels: { enabled: true } },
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
        <CardHeader>
          <CardTitle>
            <FormattedMessage id="dashboard.taxonRankCounts" defaultMessage="Counts by rank" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cardinality && <HighchartsReact highcharts={Highcharts} options={options} />}
        </CardContent>
      </ErrorBoundary>
    </Card>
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
