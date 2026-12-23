import { ClientSideOnly } from '@/components/clientSideOnly';
import { getAsQuery } from '@/components/filters/filterTools';
import { FilterContext } from '@/contexts/filter';
import { useSearchContext } from '@/contexts/search';
import { useContext, useEffect, useMemo, useState } from 'react';
import { useFilters } from '../../filters';
import { searchConfig } from '../../searchConfig';
import { Dashboard as DashboardPresentation, filterIndependentCharts } from './dashboard';

export function Dashboard() {
  const currentFilterContext = useContext(FilterContext);
  const searchContext = useSearchContext();
  const { filters } = useFilters({ searchConfig });
  // const [searchPredicate, setSearchPredicate] = useState();
  const [chartsTypes, setChartsTypes] = useState(/** @type {string[]} */ ([]));

  const query = useMemo(() => {
    // occurrence search always queries by predicate, never the V1 shape
    const query = /** @type {{ predicate?: import('@/gql/graphql').Predicate, q?: string }} */ (
      getAsQuery({ filter: currentFilterContext.filter, searchContext, searchConfig })
    );
    return query;
    // const predicate = {
    //   type: 'and',
    //   predicates: [scope, filter2predicate(currentFilterContext.filter, searchConfig)].filter(
    //     (x) => x
    //   ),
    // };
    // We are tracking filter changes via a hash that is updated whenever the filter changes. This is so we do not have to deep compare the object everywhere
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFilterContext.filterHash, searchContext]);

  // Filters a site has excluded are not available, so charts must not set them on click.
  const availableFilters = useMemo(
    () =>
      Object.keys(filters).filter((filter) => !searchContext?.excludedFilters?.includes(filter)),
    [filters, searchContext?.excludedFilters]
  );

  useEffect(() => {
    // set chart types to be names of available filters
    const availableFilters = Object.keys(filters);
    if (filters.iucnRedListCategory) {
      availableFilters.push('iucn');
      availableFilters.push('iucnCounts');
    }
    setChartsTypes(availableFilters);
  }, [filters]);

  return (
    <ClientSideOnly>
      <DashboardPresentation
        predicate={query?.predicate}
        q={query?.q}
        availableFilters={availableFilters}
        chartsTypes={[
          'map',
          'table',
          'gallery',
          'occurrenceSummary',
          'TaxonomicBreakdown',
          'dataQuality',
          'synonyms',
          'taxa',
          'taxonRankCounts',
          'crosstab',
          'sex',
          'occurrenceIssue',
          'sequencePhylogeny',
          ...filterIndependentCharts,
          ...chartsTypes,
        ]}
      />
    </ClientSideOnly>
  );
}
