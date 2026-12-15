import { DataHeader } from '@/components/dataHeader';
import DynamicHeightDiv from '@/components/DynamicHeightDiv';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ChecklistSelector } from '@/components/filters/checklistSelector';
import { FilterBarWithActions } from '@/components/filters/filterBarWithActions';
import {
  MobileFiltersTrigger,
  useIsMobileFilterSheetActive,
} from '@/components/filters/mobileFilters';
import { Tabs } from '@/components/tabs';
import { Card } from '@/components/ui/smallCard';
import { useConfig } from '@/config/config';
import { FilterProvider, FilterType } from '@/contexts/filter';
import {
  stripSequenceFilterIds,
  useSequenceAugmentedFilter,
} from '@/components/filters/sequenceFilter/useSequenceAugmentedFilter';
import { SequenceResolutionProvider } from '@/components/filters/sequenceFilter/sequenceResolutionContext';
import { SearchContextProvider, useSearchContext } from '@/contexts/search';
import { useFilterParams } from '@/dataManagement/filterAdapter/useFilterParams';
import { useStringParam } from '@/hooks/useParam';
import { useUpdateViewParams } from '@/hooks/useUpdateViewParams';
import { cn } from '@/utils/shadcn';
import React, { useCallback } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import PageMetaData from '@/components/PageMetaData';
import { useFilters } from './filters';
import { AboutContent, ApiContent } from './help';
import { searchConfig } from './searchConfig';
import EntityDrawer from './views/browseList/ListBrowser';
import { Clusters } from './views/clusters';
import { Dashboard } from './views/dashboard';
import { Dataset } from './views/datasets';
import { Download } from './views/download';
import { Map } from './views/map';
import { Media } from './views/media';
import { OccurrenceTable } from './views/table/occurrenceTable';

export function OccurrenceSearchPage(): React.ReactElement {
  const config = useConfig();
  const [filter, setFilter] = useFilterParams({
    filterConfig: searchConfig,
    paramsToRemove: ['offset', 'from'],
    defaultChecklistKey: config.defaultChecklistKey,
  });
  // The "Similar sequences" filter stores only the sequence + selected bins in the URL;
  // resolve the matched nucleotideSequenceIDs into the in-memory filter (so the predicate
  // can be built) and strip them again before persisting back to the URL.
  const { filter: augmentedFilter, sequenceResolutionPending } = useSequenceAugmentedFilter(filter);
  const persistFilter = useCallback(
    (next: FilterType) => setFilter(stripSequenceFilterIds(next)),
    [setFilter]
  );
  const intl = useIntl();
  const title = intl.formatMessage({
    id: 'occurrenceSearch.title',
    defaultMessage: 'Occurrence search',
  });
  const description = intl.formatMessage({
    id: 'occurrenceSearch.description',
    defaultMessage:
      'Search for occurrences in Global Biodiversity Information Facility. Free and Open Access to Biodiversity Data.',
  });

  return (
    <>
      <PageMetaData title={title} description={description} path="/occurrence/search" />

      <SearchContextProvider searchContext={config.occurrenceSearch}>
        <FilterProvider filter={augmentedFilter} onChange={persistFilter}>
          <SequenceResolutionProvider value={{ pending: sequenceResolutionPending }}>
            <OccurrenceSearchPageInner />
          </SequenceResolutionProvider>
        </FilterProvider>
      </SearchContextProvider>
    </>
  );
}

const groups = [
  'record',
  'occurrence',
  'nucleotideSequence',
  'organism',
  'materialEntity',
  'event',
  'location',
  'geologicalContext',
  'identification',
  'taxon',
  'provenance',
  'other',
];

export function OccurrenceSearchPageInner(): React.ReactElement {
  const searchContext = useSearchContext();
  const { filters } = useFilters({ searchConfig });
  const filterSheetActive = useIsMobileFilterSheetActive(filters);
  const defaultView = searchContext.defaultTab ?? searchContext?.tabs?.[0] ?? 'table';
  const [view] = useStringParam({
    key: 'view',
    defaultValue: defaultView,
    hideDefault: true,
  });

  return (
    <>
      <EntityDrawer />
      <DataHeader
        className="g-bg-white"
        title={<FormattedMessage id="catalogues.occurrences" defaultMessage="Occurrences" />}
        hasBorder
        aboutContent={<AboutContent />}
        apiContent={<ApiContent />}
        mobileFiltersTrigger={<MobileFiltersTrigger filters={filters} groups={groups} />}
      >
        <OccurrenceViewTabs view={view} defaultView={defaultView} tabs={searchContext.tabs} />
      </DataHeader>

      <section
        className={cn(
          'g-bg-white g-border-b g-border-slate-200',
          filterSheetActive && 'g-hidden sm:g-block'
        )}
      >
        <FilterBarWithActions
          className="g-px-4"
          filters={filters}
          groups={groups}
          additionalActions={<ChecklistSelector />}
          hideMobileFilters
        />
      </section>

      <Views view={view} className="g-py-2 g-px-4 g-bg-slate-100" />
    </>
  );
}

export function OccurrenceSearchInner(): React.ReactElement {
  const searchContext = useSearchContext();
  const { filters } = useFilters({ searchConfig });
  const defaultView = searchContext?.tabs?.[0] ?? 'table';
  const [view] = useStringParam({
    key: 'view',
    defaultValue: defaultView,
    hideDefault: true,
  });

  return (
    <ErrorBoundary showReportButton>
      <EntityDrawer />
      <section className="g-bg-white">
        <Card>
          <OccurrenceViewTabs view={view} defaultView={defaultView} tabs={searchContext.tabs} />
          <FilterBarWithActions filters={filters} groups={groups} />
        </Card>
      </section>

      <Views view={view} className="g-py-2" />
    </ErrorBoundary>
  );
}

function Views({ view: unknownCaseView, className }: { view?: string; className?: string }) {
  // lower case view to match the tabs
  const view = unknownCaseView?.toLowerCase();
  const fixedHeight = ['table', 'map', 'clusters'].includes(view ?? '');
  return (
    <ErrorBoundary invalidateOn={view}>
      <div className={className}>
        {fixedHeight && (
          <DynamicHeightDiv minPxHeight={500}>
            {view === 'table' && <OccurrenceTable />}
            {view === 'map' && <Map />}
            {view === 'clusters' && <Clusters />}
          </DynamicHeightDiv>
        )}
        {!fixedHeight && (
          <DynamicHeightDiv minPxHeight={500} onlySetMinHeight>
            {view === 'gallery' && <Media />}
            {view === 'datasets' && <Dataset />}
            {view === 'download' && <Download />}
            {view === 'dashboard' && <Dashboard />}
          </DynamicHeightDiv>
        )}
      </div>
    </ErrorBoundary>
  );
}

function OccurrenceViewTabs({
  view,
  defaultView,
  tabs = ['table', 'map', 'gallery', 'clusters', 'datasets', 'dashboard', 'download'],
}: {
  defaultView?: string;
  view?: string;
  tabs?: string[];
}) {
  const { getParams: getViewParams } = useUpdateViewParams(['from', 'sort', 'limit', 'offset']); // Removes 'from' and 'sort'
  const getParams = (tab?: string, defaultValue?: string) => {
    const params = getViewParams(tab, defaultValue);
    // the dashboard layout is only relevant on the dashboard tab
    if (tab !== 'dashboard') params.delete('layout');
    return params;
  };

  return (
    <Tabs
      disableAutoDetectActive
      className="g-border-none"
      links={tabs.map((tab) => ({
        isActive: view === tab,
        to: { search: getParams(tab, defaultView).toString() },
        children: <FormattedMessage id={`search.tabs.${tab}`} defaultMessage={tab} />,
      }))}
    />
  );
}
