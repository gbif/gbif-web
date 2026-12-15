import { Skeleton } from '@/components/ui/skeleton';
import { ClientSideOnly } from '@/components/clientSideOnly';
import * as charts from '@/components/dashboard';
import DashBoardLayout from '@/components/dashboard/DashboardLayout';
import { PredicateMap } from '@/components/maps/predicateMap';
import { DynamicLink } from '@/reactRouterPlugins';
import { FormattedMessage } from 'react-intl';
import { useOutletContext } from 'react-router-dom';
import { NoResultsTab } from '../components/noResultsTab';
import type { ProjectOutletContext } from './project';
import { ArticleContainer } from '../components/articleContainer';
import { ArticleTextContainer } from '../components/articleTextContainer';
import { useProjectKeyLoaderData } from '.';

export function ProjectMetricsTab() {
  const { resource } = useProjectKeyLoaderData();
  const projectId = resource.projectId;
  const {
    occurrenceCount: count,
    occurrenceLoading,
    occurrenceError,
  } = useOutletContext<ProjectOutletContext>();

  if (occurrenceLoading || (typeof count === 'undefined' && !occurrenceError && projectId)) {
    return (
      <ArticleContainer className="g-bg-slate-100">
        <ArticleTextContainer className="g-max-w-screen-xl">
          <Skeleton className="g-h-64 g-w-full" />
        </ArticleTextContainer>
      </ArticleContainer>
    );
  }

  if (!projectId || occurrenceError || !count) {
    return (
      <NoResultsTab>
        <FormattedMessage id="dashboard.noData" />
      </NoResultsTab>
    );
  }

  const predicate = {
    type: 'equals',
    key: 'projectId',
    value: projectId,
  };

  return (
    <ArticleContainer className="g-bg-slate-100">
      <ArticleTextContainer className="g-max-w-screen-xl">
        <div className="g-mb-2 g-text-slate-500 g-flex g-flex-wrap g-justify-between g-gap-2">
          <FormattedMessage id="dashboard.metricsFromGbifData" />
          <DynamicLink
            className="g-underline"
            to="/occurrence/search"
            pageId="occurrenceSearch"
            searchParams={{ projectId }}
          >
            <FormattedMessage id="counts.nOccurrences" values={{ total: count }} />
          </DynamicLink>
        </div>
        <ClientSideOnly>
          {/* projectId is not preprocessed for the regular maps, so use an ad hoc map */}
          <PredicateMap
            className="g-mb-4"
            predicate={predicate}
            exploreSearchParams={{ projectId }}
          />
          <DashBoardLayout>
            <charts.OccurrenceSummary predicate={predicate} className="g-mb-2" />
            <charts.DataQuality predicate={predicate} className="g-mb-2" />
            <charts.EventDate
              predicate={predicate}
              options={['TIME']}
              interactive={false}
              className="g-mb-2"
            />
            <charts.Licenses
              predicate={predicate}
              visibilityThreshold={0}
              defaultOption="PIE"
              className="g-mb-2"
            />
            <charts.Taxa predicate={predicate} className="g-mb-2" />
            <charts.Iucn predicate={predicate} visibilityThreshold={0} className="g-mb-2" />
            <charts.IucnCounts predicate={predicate} visibilityThreshold={0} className="g-mb-2" />
            <charts.BasisOfRecord
              predicate={predicate}
              visibilityThreshold={0}
              defaultOption="PIE"
              className="g-mb-2"
            />
            <charts.OccurrenceIssue
              predicate={predicate}
              visibilityThreshold={0}
              defaultOption="TABLE"
              className="g-mb-2"
            />
            <charts.Country
              predicate={predicate}
              visibilityThreshold={1}
              options={['PIE', 'TABLE']}
              className="g-mb-2"
            />
          </DashBoardLayout>
        </ClientSideOnly>
      </ArticleTextContainer>
    </ArticleContainer>
  );
}
