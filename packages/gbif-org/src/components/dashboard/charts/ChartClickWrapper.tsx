import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FilterContext, FilterType } from '@/contexts/filter';
import { ParamQuery, stringify } from '@/utils/querystring';
import React, { useCallback, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { merge } from 'ts-deepmerge';

type RedirectArgs = {
  filter?: Record<string, unknown>;
  /** Fields whose values replace the current ones instead of being added to them. */
  replace?: string[];
};

type ChartClickWrapperProps = {
  children: React.ReactElement;
  interactive?: boolean;
  detailsRoute?: string;
  [key: string]: unknown;
};

export default function ChartClickWrapper({
  children,
  interactive,
  detailsRoute,
  ...props
}: ChartClickWrapperProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { filter: filterContext, setFilter } = useContext(FilterContext);

  const handleRedirect = useCallback(
    ({ filter, replace = [] }: RedirectArgs) => {
      if (!filter || !interactive) return;
      if (!detailsRoute && !setFilter) {
        console.warn('ChartClickWrapper: no detailsRoute or setFilter provided');
        return;
      }
      const mergedFilter = merge({}, filterContext, { must: { ...filter } }) as FilterType;
      // merge adds a field's values to the current ones; a single-value field (`predicate`) needs them
      // replaced, or the current value, which comes first, would win.
      for (const field of replace) {
        mergedFilter.must = { ...mergedFilter.must, [field]: filter?.[field] as unknown[] };
      }
      if (detailsRoute) {
        const newLocation = `${detailsRoute || location.pathname}?${stringify(
          filter as ParamQuery
        )}`;
        navigate(newLocation, { replace: false });
      } else {
        setFilter(mergedFilter);
      }
    },
    [detailsRoute, location.pathname, filterContext, interactive, setFilter, navigate]
  );

  return (
    <ErrorBoundary type="CARD">
      {React.cloneElement(children, { handleRedirect, interactive, ...props })}
    </ErrorBoundary>
  );
}
