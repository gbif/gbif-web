import { ClientSideOnly } from '@/components/clientSideOnly';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardTitle } from '@/components/ui/smallCard';
import type { Predicate } from '@/gql/graphql';
import useQuery from '@/hooks/useQuery';
import { DynamicLink } from '@/reactRouterPlugins';
import { statsToBoundingBox } from '@/routes/occurrence/search/views/map/Map/dataExtentHelpers';
import type { ProjectionName } from '@/routes/occurrence/search/views/map/Map/types';
import type { BoundingBox } from '@/types';
import { boundingBoxToWKT } from '@/utils/boundingBoxToWKT';
import { hash } from '@/utils/hash';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { CardHeader, FormattedNumber } from '../../shared';

const AdHocMap = React.lazy(() => import('@/routes/occurrence/search/views/map/Map/AdHocMap'));

const OCCURRENCE_MAP = /* GraphQL */ `
  query occurrenceMapChart($q: String, $predicate: Predicate) {
    occurrenceSearch(q: $q, predicate: $predicate) {
      _meta
      metaPredicate
      documents(size: 0) {
        total
      }
      stats {
        decimalLatitude {
          min
          max
        }
        decimalLongitude {
          min
          max
        }
      }
    }
  }
`;

type OccurrenceMapResponse = {
  occurrenceSearch?: {
    _meta?: { predicate?: object } | null;
    metaPredicate?: string | null;
    documents?: { total?: number } | null;
    stats?: {
      decimalLatitude?: { min?: number | null; max?: number | null } | null;
      decimalLongitude?: { min?: number | null; max?: number | null } | null;
    } | null;
  } | null;
};

type OccurrenceMapProps = {
  predicate?: unknown;
  q?: string;
  /** Hide the chart when there are no more than this many georeferenced records. */
  visibilityThreshold?: number;
  /**
   * Search params for the occurrence search link, e.g. `{ projectId }`. The current map view is
   * added as a geometry filter. The link is only shown when this is provided.
   */
  exploreParams?: Record<string, string | number | boolean>;
  className?: string;
};

export function OccurrenceMap({
  predicate,
  q,
  visibilityThreshold,
  exploreParams,
  className,
}: OccurrenceMapProps) {
  const { data, error, load } = useQuery<OccurrenceMapResponse, Record<string, unknown>>(
    OCCURRENCE_MAP,
    { lazyLoad: true }
  );
  const [view, setView] = useState<{ bbox: BoundingBox; projection: ProjectionName } | null>(null);

  // the ad hoc map only shows georeferenced records
  const mapPredicate = useMemo(
    () =>
      ({
        type: 'and',
        predicates: [predicate, { type: 'equals', key: 'hasCoordinate', value: true }].filter(
          Boolean
        ),
      }) as unknown as Predicate,
    [predicate]
  );
  const predicateId = hash(JSON.stringify({ mapPredicate, q }));

  useEffect(() => {
    load({
      keepDataWhileLoading: true,
      variables: { predicate: mapPredicate, q },
      queue: { name: 'dashboard' },
    });
    // tracked via predicateId so an equal but new object does not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [predicateId, load]);

  const result = data?.occurrenceSearch;
  const total = result?.documents?.total;
  const dataBBox = useMemo(() => statsToBoundingBox(result?.stats ?? undefined), [result]);
  const overlays = useMemo(
    () =>
      result?.metaPredicate
        ? [
            {
              id: 'occurrenceMap',
              predicate: result._meta?.predicate ?? {},
              predicateHash: result.metaPredicate,
              hidden: false,
            },
          ]
        : [],
    [result]
  );
  const handleViewportChange = useCallback(
    (bbox: BoundingBox, projection: ProjectionName) => setView({ bbox, projection }),
    []
  );

  if (error) return null;
  if (typeof total === 'number' && total <= (visibilityThreshold ?? -1)) return null;

  // Filtering by the viewport only makes sense for a non-polar, non-global view
  const exploreAreaEnabled =
    !!view &&
    ['PLATE_CAREE', 'MERCATOR'].includes(view.projection) &&
    view.bbox.right - view.bbox.left < 180;

  return (
    <Card className={className}>
      <ErrorBoundary debugTitle="OccurrenceMap" showReportButton={false} type="BLOCK">
        <CardHeader>
          <CardTitle>
            <FormattedMessage id="dashboard.map" defaultMessage="Map" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!result?.metaPredicate ? (
            <Skeleton className="g-w-full g-h-96" />
          ) : (
            <ClientSideOnly>
              <React.Suspense fallback={<Skeleton className="g-w-full g-h-96" />}>
                <AdHocMap
                  overlays={overlays}
                  dataBBox={dataBBox}
                  pointSelection={false}
                  defaultProjection="PLATE_CAREE"
                  defaultStyle="BRIGHT"
                  onViewportChange={handleViewportChange}
                  tools={{
                    draw: false,
                    projection: true,
                    layer: true,
                    location: false,
                    zoom: true,
                  }}
                />
              </React.Suspense>
            </ClientSideOnly>
          )}
          <div className="g-flex g-justify-between g-text-sm g-text-slate-500 g-mt-2">
            <span>
              {typeof total === 'number' && (
                <FormattedMessage
                  id="counts.nResultsWithCoordinates"
                  values={{ total }}
                  defaultMessage="{total} results with coordinates"
                />
              )}
            </span>
            {exploreParams && (
              <DynamicLink
                className="g-underline g-underline-offset-4 hover:g-text-slate-700"
                pageId="occurrenceSearch"
                searchParams={
                  exploreAreaEnabled && view
                    ? { ...exploreParams, geometry: boundingBoxToWKT(view.bbox) }
                    : exploreParams
                }
              >
                <FormattedMessage
                  id={exploreAreaEnabled ? 'map.exploreArea' : 'map.explore'}
                  defaultMessage={exploreAreaEnabled ? 'Explore area' : 'Explore'}
                />
              </DynamicLink>
            )}
          </div>
        </CardContent>
      </ErrorBoundary>
    </Card>
  );
}
