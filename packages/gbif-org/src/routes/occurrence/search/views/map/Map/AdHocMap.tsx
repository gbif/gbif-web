import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useResizeDetector } from 'react-resize-detector';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdownMenu';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  MdOutlineFullscreen as ExploreAreaIcon,
  MdLanguage,
  MdMyLocation,
  MdOutlineLayers,
  MdZoomIn,
  MdZoomOut,
  MdDeleteOutline,
  MdOutlineCenterFocusStrong as ZoomToDataIcon,
  MdClose,
} from 'react-icons/md';
import { PiPolygonFill as DrawIcon } from 'react-icons/pi';
import { BsLightningFill } from 'react-icons/bs';
import { FormattedMessage, useIntl } from 'react-intl';
import { MapMenuButton as MenuButton } from '@/components/maps/mapMenuButton';
import { SimpleTooltip } from '@/components/simpleTooltip';
import StripeLoader from '@/components/stripeLoader';
import { useToast } from '@/components/ui/use-toast';
import { ModifyPolygonIcon } from '@/components/icons/icons';
import { useConfig } from '@/config/config';
import { boundingBoxToWKT } from '@/utils/boundingBoxToWKT';
import { pixelRatio } from '@/utils/pixelRatio';
import { cn } from '@/utils/shadcn';
import { notNull } from '@/utils/notNull';
import { useI18n } from '@/reactRouterPlugins';
import MapComponentML from './MapLibreMap';
import MapComponentOL from './OpenlayersMap';
import { getMapStyles, MapStyleConfig } from './standardMapStyles';
import { OccurrenceOverlay, MapEvent, PointClickData } from './types';
import { getOverlapScore, LOW_OVERLAP_THRESHOLD } from './dataExtentHelpers';
import { BoundingBox } from '@/types';
import { OccurrenceSearchMetadata } from '@/contexts/search';
import { ProjectionName } from './types';
import ListBox from './ListBox';
import { useMapPointSelection } from './useMapPointSelection';
import { useEntityDrawer } from '../../browseList/useEntityDrawer';
import { useOrderedList } from '../../browseList/useOrderedList';
import { useDeepCompareEffectNoCheck } from 'use-deep-compare-effect';

const MAP_STYLES = `${import.meta.env.PUBLIC_WEB_UTILS}/map-styles`;
const hasGeoLocation = 'geolocation' in navigator;

interface ToolVisibility {
  draw: boolean;
  projection: boolean;
  layer: boolean;
  location: boolean;
  zoom: boolean;
}

function parseToolsConfig(
  tools:
    | boolean
    | {
        draw: boolean;
        projection: boolean;
        layer: boolean;
        location: boolean;
        zoom: boolean;
      }
): ToolVisibility | null {
  if (tools === false) return null;
  if (tools === true) {
    return {
      draw: true,
      projection: true,
      layer: true,
      location: true,
      zoom: true,
    };
  }
  return tools;
}

type LayerOptions = Partial<Record<ProjectionName, string[]>>;
// Keyed by style name, e.g. NATURAL_MERCATOR
type BasemapOptions = Record<string, MapStyleConfig>;
type StyleLookup = Partial<Record<ProjectionName, Record<string, string>>>;

const defaultLayerOptions: LayerOptions = {
  MERCATOR: ['BRIGHT', 'NATURAL'],
};

export interface AdHocMapProps {
  overlays?: OccurrenceOverlay[];
  loading?: boolean;
  onOverlayTileError?: () => void;
  defaultMapSettings?: OccurrenceSearchMetadata['mapSettings'];
  style?: React.CSSProperties;
  className?: string;
  features?: string[];
  onFeaturesChange?: (params: { features: string[] }) => void;
  /** Bounding box (EPSG:4326) of the current result set, used for "zoom to data extent" */
  dataBBox?: BoundingBox | null;
  /** Clicking a point opens a list of occurrences. Defaults to true. Set to false for a plain map. */
  pointSelection?: boolean;
  /**
   * Detaches the map from the state shared with other maps: it ignores the remembered position,
   * projection and style, and does not save its own. The position is reported here instead.
   */
  onPositionChange?: (position: { lat: number; lng: number; zoom: number }) => void;
  /** Extra classes for the map canvas itself, merged over the defaults (e.g. to drop the border) */
  mapClassName?: string;
  /** Initial projection. Takes precedence over the user's last choice and the site config. */
  defaultProjection?: ProjectionName;
  /** Initial basemap style, e.g. BRIGHT. Takes precedence over the user's last choice and the site config. */
  defaultStyle?: string;
  /**
   * Once the map has loaded, zoom to `dataBBox` (or the whole world if there is none) instead of
   * the position remembered from the last occurrence search.
   */
  zoomToDataOnLoad?: boolean;
  /** Called when the visible area changes, with the bounding box (EPSG:4326) and active projection */
  onViewportChange?: (bbox: BoundingBox, projection: ProjectionName) => void;
  tools:
    | boolean
    | {
        draw: boolean;
        projection: boolean;
        layer: boolean;
        location: boolean;
        zoom: boolean;
      };
}

function getStyle({
  styles = {},
  projection,
  type,
  lookup = {},
  layerOptions,
}: {
  styles: BasemapOptions;
  projection: ProjectionName;
  type: string;
  lookup: StyleLookup;
  layerOptions?: LayerOptions;
}): MapStyleConfig | undefined {
  const fallbackStyleName = `${layerOptions?.[projection]?.[0]}_${projection}`;
  const styleKey = lookup?.[projection]?.[type] || `${type}_${projection}`;
  const style = styles[styleKey] ? styles[styleKey] : styles[fallbackStyleName];
  return style;
}

export default function AdHocMap({
  overlays = [],
  onOverlayTileError,
  defaultMapSettings,
  style,
  className,
  features,
  onFeaturesChange,
  dataBBox,
  pointSelection = true,
  onViewportChange,
  zoomToDataOnLoad,
  onPositionChange,
  mapClassName,
  defaultProjection: defaultProjectionProp,
  defaultStyle: defaultStyleProp,
  tools,
  loading,
}: AdHocMapProps) {
  const { formatMessage } = useIntl();
  const config = useConfig();
  const { locale } = useI18n();
  const { listVisible, showList, pointData, pointError, pointLoading, loadPointData } =
    useMapPointSelection();
  const { setOrderedList } = useOrderedList();
  const [, setPreviewKey] = useEntityDrawer();
  const userLocationEnabled = config?.occurrenceSearch?.mapSettings?.userLocationEnabled;
  const styleLookup = (config?.maps?.styleLookup || {}) as StyleLookup;
  const mapStyles = config?.maps?.mapStyles?.options || defaultLayerOptions;
  const supportedProjections = Object.keys(mapStyles) as ProjectionName[];
  const [projectionOptions] = useState<ProjectionName[]>(supportedProjections);

  const items = React.useMemo(
    () => pointData?.occurrenceSearch?.documents?.results || [],
    [pointData]
  );

  const updateList = useCallback(() => {
    setOrderedList(items.filter(notNull).map((item) => `o_${item.key}`));
  }, [items, setOrderedList]);

  const selectPreview = useCallback(
    (key: string) => {
      updateList();
      setPreviewKey(`o_${key}`);
    },
    [setPreviewKey, updateList]
  );

  let defaultProjection =
    defaultProjectionProp ||
    (!onPositionChange && (sessionStorage.getItem('defaultOccurrenceProjection') as ProjectionName)) ||
    config?.maps?.mapStyles?.defaultProjection ||
    supportedProjections[0];
  if (!supportedProjections.includes(defaultProjection)) {
    defaultProjection = supportedProjections[0];
  }
  const [projection, setProjection] = useState<ProjectionName>(defaultProjection);

  let defaultStyle =
    defaultStyleProp ||
    (!onPositionChange && sessionStorage.getItem('defaultOccurrenceLayer')) ||
    config?.maps?.mapStyles?.defaultMapStyle ||
    'BRIGHT';
  if (!mapStyles?.[defaultProjection]?.includes(defaultStyle)) {
    defaultStyle = mapStyles?.[defaultProjection]?.[0] ?? 'BRIGHT';
  }

  const [layerOptions] = useState<LayerOptions>(mapStyles);
  const [layerId, setLayerId] = useState<string>(defaultStyle);
  const [latestEvent, broadcastEvent] = useState<MapEvent | undefined>();
  const [searchingLocation, setLocationSearch] = useState<boolean>(false);
  const [basemapOptions, setBasemapOptions] = useState<BasemapOptions | undefined>();
  const [drawingTool, setDrawingTool] = useState<'DRAW' | 'DELETE' | 'SELECT' | null>(null);
  const { toast } = useToast();
  const [mapLoading, setMapLoading] = useState<boolean>(false);
  const [showErrorMessage, setShowErrorMessage] = useState<boolean>(false);
  const [viewportBBox, setViewportBBox] = useState<BoundingBox | null>(null);
  const [dismissedExtentKey, setDismissedExtentKey] = useState<string | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // A stable key for the current data extent so we can remember whether the
  // user already dismissed the suggestion for this particular result set.
  const dataBBoxKey = dataBBox
    ? `${dataBBox.top},${dataBBox.bottom},${dataBBox.left},${dataBBox.right}`
    : null;

  const handleViewportChange = useCallback(
    (bbox: BoundingBox) => {
      setViewportBBox(bbox);
      onViewportChange?.(bbox, projection);
    },
    [onViewportChange, projection]
  );

  const zoomToDataExtent = useCallback(() => {
    if (dataBBox) broadcastEvent({ type: 'ZOOM_TO_EXTENT', bbox: dataBBox });
  }, [dataBBox]);

  // the map reports its first viewport when it is ready to take events
  const initialZoomDone = useRef(false);
  useEffect(() => {
    if (!zoomToDataOnLoad || initialZoomDone.current || !viewportBBox) return;
    initialZoomDone.current = true;
    broadcastEvent(
      dataBBox
        ? { type: 'ZOOM_TO_EXTENT', bbox: dataBBox }
        : { type: 'ZOOM_TO', lat: 0, lng: 0, zoom: 0 }
    );
  }, [zoomToDataOnLoad, dataBBox, viewportBBox]);

  const dismissExtentSuggestion = useCallback(() => {
    setDismissedExtentKey(dataBBoxKey);
  }, [dataBBoxKey]);

  const updateLoading = useCallback((loading: boolean) => {
    setMapLoading(loading);
  }, []);

  const failedTileHandler = useCallback(() => {
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Show the div
    setShowErrorMessage(true);

    // Set a new timeout to hide it after 3 seconds
    timeoutRef.current = setTimeout(() => {
      setShowErrorMessage(false);
    }, 3000);
  }, []);

  // Cleanup timeout on component unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const { width, height, ref } = useResizeDetector({
    handleHeight: true,
    refreshMode: 'debounce',
    refreshRate: 1000,
  });

  // close listbox if overlays change
  useDeepCompareEffectNoCheck(() => {
    showList(false);
  }, [overlays, showList]);

  useEffect(() => {
    const mapStyles = getMapStyles({
      apiKeys: config?.apiKeys,
      language: locale.mapTileLocale || 'en',
    });
    let mapStyleOverwrites: BasemapOptions = {};
    if (config?.maps?.addMapStyles) {
      mapStyleOverwrites = config.maps.addMapStyles({
        apiKeys: config.apiKeys,
        mapStyleServer: MAP_STYLES,
        pixelRatio,
        language: config?.maps?.locale || 'en',
        mapComponents: {
          OpenlayersMap: MapComponentOL,
          MapLibreMap: MapComponentML,
        },
      });
    }
    const newBaseMapOptions = Object.assign({}, mapStyles, mapStyleOverwrites);
    setBasemapOptions(newBaseMapOptions);
  }, [config, locale]);

  const eventListener = useCallback(
    (event: MapEvent) => {
      if (onFeaturesChange && event.type === 'EXPLORE_AREA') {
        if (['PLATE_CAREE', 'MERCATOR'].indexOf(projection) < 0) {
          toast({
            title: 'This action is not supported in polar projections',
            variant: 'destructive',
          });
          return;
        }
        const { bbox } = event;
        if (!bbox) return;

        const wkt = boundingBoxToWKT(bbox);
        onFeaturesChange({ features: [wkt] });
      }
    },
    [onFeaturesChange, projection, toast]
  );

  const getUserLocation = useCallback(() => {
    if (hasGeoLocation) {
      setLocationSearch(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocationSearch(false);
          const { latitude, longitude } = position.coords;
          broadcastEvent({ type: 'ZOOM_TO', lat: latitude, lng: longitude, zoom: 11 });
        },
        () => {
          toast({
            title: formatMessage({
              id: 'map.failedToGetUserLocation.title',
              defaultMessage: 'Unable to get location.',
            }),
            description: formatMessage({
              id: 'map.failedToGetUserLocation.message',
              defaultMessage: 'Check browser settings.',
            }),
            variant: 'destructive',
          });
          setLocationSearch(false);
        }
      );
    }
  }, [toast, formatMessage]);

  const toggleDrawingTool = useCallback((type: 'DRAW' | 'DELETE' | 'SELECT') => {
    setDrawingTool((current) => (current === type ? null : type));
  }, []);

  const menuLayerOptions = layerOptions?.[projection]?.map((currentLayerId) => {
    const layerStyle = getStyle({
      styles: basemapOptions || {},
      projection,
      type: currentLayerId,
      lookup: styleLookup,
    });
    const labelKey = layerStyle?.labelKey;
    const isSelected = currentLayerId === layerId;
    return (
      <DropdownMenuItem
        key={currentLayerId}
        onSelect={(event) => {
          setLayerId(currentLayerId);
          if (!onPositionChange) sessionStorage.setItem('defaultOccurrenceLayer', currentLayerId);
          event.preventDefault();
        }}
      >
        <span className="g-flex g-items-center g-gap-2">
          <span className="g-w-4">{isSelected ? '✓' : ''}</span>
          <FormattedMessage id={labelKey || 'unknown'} defaultMessage={labelKey} />
        </span>
      </DropdownMenuItem>
    );
  });

  const projectionMenuOptions = projectionOptions.map((proj: ProjectionName) => {
    const isSelected = proj === projection;
    return (
      <DropdownMenuItem
        key={proj}
        onSelect={(event) => {
          setProjection(proj);
          if (!onPositionChange) sessionStorage.setItem('defaultOccurrenceProjection', proj);
          event.preventDefault();
        }}
      >
        <span className="g-flex g-items-center g-gap-2">
          <span className="g-w-4">{isSelected ? '✓' : ''}</span>
          <FormattedMessage id={`map.projections.${proj}`} defaultMessage={proj} />
        </span>
      </DropdownMenuItem>
    );
  });

  const toolVisibility = parseToolsConfig(tools);

  const mapConfiguration = getStyle({
    styles: basemapOptions || {},
    projection,
    type: layerId,
    lookup: styleLookup,
    layerOptions,
  });

  if (!basemapOptions || !mapConfiguration) return null;

  const MapComponent = mapConfiguration?.component || MapComponentOL;

  const notPolarProjection = ['PLATE_CAREE', 'MERCATOR'].indexOf(projection) >= 0;

  // Suggest zooming to the data when the current viewport has little/no overlap
  // with the data extent. The overlap heuristic relies on lat/lng bounding
  // boxes, which are only meaningful in the non-polar projections.
  const showExtentSuggestion =
    notPolarProjection &&
    !!dataBBox &&
    !!viewportBBox &&
    dataBBoxKey !== dismissedExtentKey &&
    getOverlapScore(viewportBBox, dataBBox) < LOW_OVERLAP_THRESHOLD;

  return (
    <div className={cn(`g-flex-auto g-h-96 g-relative g-z-10`, className)} style={style} ref={ref}>
      {listVisible && (
        <div className="gbif-resultList g-z-20 g-absolute g-start-0 g-top-0 g-m-2 g-w-96 g-max-w-full g-max-h-[calc(100%-2rem)] g-h-full">
          <ErrorBoundary type="CARD">
            <ListBox
              onCloseRequest={() => showList(false)}
              onClick={({ index }: { index: number }) => {
                const itemKey = items[index]?.key;
                if (typeof itemKey !== 'undefined') {
                  selectPreview(`${itemKey}`);
                }
              }}
              data={pointData}
              error={pointError}
              loading={pointLoading}
            />
          </ErrorBoundary>
        </div>
      )}
      {showErrorMessage && (
        <div className="g-z-10 g-absolute g-start-0 g-bottom-0 g-end-0 g-pointer-events-none">
          <div className="g-p-2 g-bg-slate-800 g-text-slate-100 g-inline-block g-m-2 g-rounded g-text-sm">
            <BsLightningFill style={{ color: 'orange' }} />{' '}
            <FormattedMessage
              id="error.partialMapFailure"
              defaultMessage="Some tiles failed to load"
            />
          </div>
        </div>
      )}
      {showExtentSuggestion && (
        <div className="g-z-20 g-absolute g-start-0 g-bottom-0 g-end-0 g-flex g-justify-center">
          <div className="g-flex g-items-center g-gap-3 g-p-2 g-ps-3 g-m-2 g-rounded g-text-sm g-bg-slate-800 g-text-slate-100 g-shadow-lg">
            <span>
              <FormattedMessage
                id="map.noDataInView"
                defaultMessage="There is little data in the current view."
              />
            </span>
            <button
              type="button"
              className="g-font-medium g-underline g-whitespace-nowrap hover:g-text-white"
              onClick={() => {
                zoomToDataExtent();
                dismissExtentSuggestion();
              }}
            >
              <FormattedMessage id="map.zoomToData" defaultMessage="Zoom to data extent" />
            </button>
            <button
              type="button"
              className="g-p-1 g-rounded hover:g-bg-slate-700"
              onClick={dismissExtentSuggestion}
              aria-label={formatMessage({ id: 'intl.close', defaultMessage: 'Close' })}
            >
              <MdClose />
            </button>
          </div>
        </div>
      )}
      <div className="g-z-10 g-absolute g-start-0 g-top-0 g-end-0">
        <StripeLoader active={mapLoading || loading} className="g-w-full" />
      </div>
      {toolVisibility && (
        <div className="mapControls g-flex g-absolute g-bg-white g-z-10 g-border g-border-solid g-m-2 g-end-0 g-items-center">
          {toolVisibility.zoom && (
            <>
              <MenuButton onClick={() => broadcastEvent({ type: 'ZOOM_IN' })}>
                <MdZoomIn />
              </MenuButton>
              <MenuButton onClick={() => broadcastEvent({ type: 'ZOOM_OUT' })}>
                <MdZoomOut />
              </MenuButton>
              {dataBBox && (
                <SimpleTooltip
                  asChild
                  title={
                    <FormattedMessage id="map.zoomToData" defaultMessage="Zoom to data extent" />
                  }
                >
                  <MenuButton onClick={zoomToDataExtent} className="g-hidden sm:g-inline-flex">
                    <ZoomToDataIcon />
                  </MenuButton>
                </SimpleTooltip>
              )}
            </>
          )}
          {toolVisibility.location && userLocationEnabled && (
            <MenuButton loading={searchingLocation} onClick={getUserLocation}>
              <MdMyLocation />
            </MenuButton>
          )}
          {toolVisibility.draw && notPolarProjection && (
            <>
              <ToolSeparator />
              <SimpleTooltip
                asChild
                title={
                  <FormattedMessage id="map.filterByView" defaultMessage="Use view as filter" />
                }
              >
                <MenuButton
                  onClick={() => broadcastEvent({ type: 'EXPLORE_AREA' })}
                  className="g-p-2"
                >
                  <ExploreAreaIcon />
                </MenuButton>
              </SimpleTooltip>
              <SimpleTooltip
                asChild
                title={<FormattedMessage id="map.drawPolygon" defaultMessage="Draw polygon" />}
              >
                <MenuButton
                  onClick={() => toggleDrawingTool('DRAW')}
                  className={cn('g-p-2', drawingTool === 'DRAW' && 'g-bg-primary g-text-white')}
                >
                  <DrawIcon />
                </MenuButton>
              </SimpleTooltip>
              {!!features && features.length > 0 && (
                <>
                  {MapComponent === MapComponentML && (
                    <SimpleTooltip
                      asChild
                      title={
                        <FormattedMessage
                          id="map.selectPolygon"
                          defaultMessage="Select/edit polygon"
                        />
                      }
                    >
                      <MenuButton
                        onClick={() => toggleDrawingTool('SELECT')}
                        className={cn(
                          'g-p-2',
                          drawingTool === 'SELECT' && 'g-bg-primary g-text-white'
                        )}
                      >
                        <ModifyPolygonIcon />
                      </MenuButton>
                    </SimpleTooltip>
                  )}
                  <SimpleTooltip
                    asChild
                    title={
                      <FormattedMessage id="map.deletePolygon" defaultMessage="Delete polygon" />
                    }
                  >
                    <MenuButton
                      onClick={() => toggleDrawingTool('DELETE')}
                      className={cn(
                        'g-p-2',
                        drawingTool === 'DELETE' && 'g-bg-primary g-text-white'
                      )}
                    >
                      <MdDeleteOutline />
                    </MenuButton>
                  </SimpleTooltip>
                </>
              )}
              <ToolSeparator />
            </>
          )}

          {toolVisibility.projection && projectionOptions.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <MenuButton>
                  <MdLanguage />
                </MenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{projectionMenuOptions}</DropdownMenuContent>
            </DropdownMenu>
          )}

          {toolVisibility.layer && (layerOptions?.[projection]?.length ?? 0) > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <MenuButton>
                  <MdOutlineLayers />
                </MenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{menuLayerOptions}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
      <MapComponent
        mapConfig={mapConfiguration.mapConfig}
        latestEvent={latestEvent}
        defaultMapSettings={defaultMapSettings}
        onPositionChange={onPositionChange}
        overlays={overlays}
        className={cn(
          'mapComponent g-relative [&>canvas:focus]:g-outline-none g-border g-border-solid g-border-slate-200 g-rounded g-flex g-flex-col g-h-full g-flex-auto g-z-0',
          mapClassName
        )}
        onLoading={updateLoading}
        onTileError={failedTileHandler}
        onViewportChange={handleViewportChange}
        onMapClick={() => showList(false)}
        onPointClick={
          pointSelection
            ? (data: PointClickData) => {
                loadPointData(data);
              }
            : undefined
        }
        listener={eventListener}
        registerPredicate={onOverlayTileError}
        containerHeight={height}
        containerWidth={width}
        drawingTool={drawingTool}
        onDrawingToolChange={setDrawingTool}
        features={features}
        onFeaturesChange={onFeaturesChange}
      />
    </div>
  );
}

function ToolSeparator() {
  return <div className="g-h-6 g-border-e g-border-solid g-border-slate-200"></div>;
}
