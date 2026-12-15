import React, { useEffect, useMemo } from 'react';
import { ClientSideOnly } from '@/components/clientSideOnly';
import { Skeleton } from '@/components/ui/skeleton';
import useQuery from '@/hooks/useQuery';
import { hash } from '@/utils/hash';
import { cn } from '@/utils/shadcn';
import type { Predicate } from '@/gql/graphql';

const AdHocMap = React.lazy(() => import('@/routes/occurrence/search/views/map/Map/AdHocMap'));

const PREDICATE_MAP_META = /* GraphQL */ `
  query predicateMapMeta($predicate: Predicate) {
    occurrenceSearch(predicate: $predicate) {
      _meta
      metaPredicate
    }
  }
`;

type PredicateMapMetaQuery = {
  occurrenceSearch?: {
    _meta?: { predicate?: object } | null;
    metaPredicate?: string | null;
  } | null;
};

type Props = {
  /** Occurrence predicate to show. `hasCoordinate` is added automatically. */
  predicate: object;
  /** Search params used by the "Explore" link to open occurrence search with the same filter */
  exploreSearchParams?: Record<string, string | number | boolean>;
  className?: string;
};

/**
 * A plain ad hoc occurrence map for an arbitrary predicate, for use outside occurrence search.
 * Zoom, basemap and projection controls and an explore link; no point selection, drawer or lists.
 */
export function PredicateMap({ predicate, exploreSearchParams, className }: Props) {
  const { data, load } = useQuery<PredicateMapMetaQuery, { predicate: Predicate }>(
    PREDICATE_MAP_META,
    { lazyLoad: true }
  );

  const fullPredicate = useMemo(
    () =>
      ({
        type: 'and',
        predicates: [predicate, { type: 'equals', key: 'hasCoordinate', value: true }],
      }) as unknown as Predicate,
    [predicate]
  );
  const predicateId = hash(JSON.stringify(fullPredicate));

  useEffect(() => {
    load({ keepDataWhileLoading: true, variables: { predicate: fullPredicate } });
    // tracked via predicateId so a new but equal object does not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [predicateId, load]);

  const overlay = data?.occurrenceSearch;
  const overlays = useMemo(
    () =>
      overlay?.metaPredicate
        ? [
            {
              id: 'predicateMap',
              predicate: overlay._meta?.predicate ?? {},
              predicateHash: overlay.metaPredicate,
              hidden: false,
            },
          ]
        : [],
    [overlay]
  );

  if (!overlay?.metaPredicate) return <Skeleton className={cn('g-w-full g-h-96', className)} />;

  return (
    <ClientSideOnly>
      <React.Suspense fallback={<Skeleton className={cn('g-w-full g-h-96', className)} />}>
        <AdHocMap
          className={cn('g-h-96 g-relative g-z-10', className)}
          overlays={overlays}
          pointSelection={false}
          exploreSearchParams={exploreSearchParams}
          tools={{ draw: false, projection: true, layer: true, location: false, zoom: true }}
        />
      </React.Suspense>
    </ClientSideOnly>
  );
}
