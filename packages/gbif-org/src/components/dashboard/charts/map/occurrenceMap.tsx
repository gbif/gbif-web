import { ClientSideOnly } from '@/components/clientSideOnly';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardTitle } from '@/components/ui/smallCard';
import useQuery from '@/hooks/useQuery';
import { ExploreLink } from '@/components/maps/mapWidget/outer/controls/exploreLink';
import { statsToBoundingBox } from '@/routes/occurrence/search/views/map/Map/dataExtentHelpers';
import {
  PROJECTION_MAP,
  type ProjectionName,
} from '@/routes/occurrence/search/views/map/Map/types';
import type { BoundingBox } from '@/types';
import { useDeepCompareEffectNoCheck as useDeepCompareEffect } from 'use-deep-compare-effect';
import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { CardHeader } from '../../shared';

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
  const [position, setPosition] = useState<{ lat: number; lng: number; zoom: number } | null>(
    null
  );

  useDeepCompareEffect(() => {
    load({
      keepDataWhileLoading: true,
      // the ad hoc map only shows georeferenced records
      variables: {
        predicate: {
          type: 'and',
          predicates: [predicate, { type: 'equals', key: 'hasCoordinate', value: true }].filter(
            Boolean
          ),
        },
        q,
      },
      queue: { name: 'dashboard' },
    });
  }, [predicate, q, load]);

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

  if (typeof total === 'number' && total <= (visibilityThreshold ?? -1)) return null;

  return (
    <Card className={className} error={!!error}>
      <ErrorBoundary debugTitle="OccurrenceMap" showReportButton={false} type="BLOCK">
        <CardHeader>
          <CardTitle>
            <FormattedMessage id="search.tabs.map" defaultMessage="Map" />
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
                  zoomToDataOnLoad
                  onPositionChange={setPosition}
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
            {exploreParams && view && (
              <ExploreLink
                projection={PROJECTION_MAP[view.projection]}
                boundingBox={view.bbox}
                view={
                  position
                    ? { center: [position.lng, position.lat], zoom: position.zoom }
                    : undefined
                }
                filterParams={{ ...exploreParams, view: 'map' }}
              />
            )}
          </div>
        </CardContent>
      </ErrorBoundary>
    </Card>
  );
}
