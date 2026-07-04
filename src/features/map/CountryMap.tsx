import { useEffect, useMemo, useRef } from 'react';
import type { FeatureCollection, LineString, Point } from 'geojson';
import maplibregl, {
  type FilterSpecification,
  type GeoJSONSource,
  type Map as MapLibreMap,
  type Marker,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import { RELIEF_PILOT_CONFIG, reliefPilotEnabledFromOverride, reliefPilotOpacityForViewport } from '../../config/cartography';
import type { CountryDataset } from '../../data/types';
import { publicAssetUrl } from '../../lib/assets/publicAssetUrl';
import type { LonLat } from '../../lib/geo/coordinates';
import type { MapAnswerInput } from '../game/answer';

const MAP_CENTER: [number, number] = [8, 18];
const MAP_ZOOM = 1.15;
const SOURCE_ID = 'countries';
const SMALL_PLACE_SOURCE_ID = 'small-place-points';
const RELIEF_SOURCE_ID = RELIEF_PILOT_CONFIG.sourceId;
const RELIEF_LAYER_ID = RELIEF_PILOT_CONFIG.layerId;
const FILL_LAYER_ID = 'country-fill';
const BORDER_LAYER_ID = 'country-border';
const SMALL_PLACE_LAYER_ID = 'small-place-point';
const TARGET_LAYER_ID = 'country-target';
const SELECTED_LAYER_ID = 'country-selected';
const SELECTED_OUTLINE_LAYER_ID = 'country-selected-outline';
const CONNECTOR_SOURCE_ID = 'answer-connector';
const CONNECTOR_LAYER_ID = 'answer-connector-line';

const EMPTY_FILTER: FilterSpecification = ['==', ['get', 'id'], '__none__'];
const LOCAL_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'ocean-background',
      type: 'background',
      paint: { 'background-color': '#c9e7ee' },
    },
  ],
};

interface CountryMapProps {
  dataset: CountryDataset;
  targetId?: string;
  targetCueId?: string;
  focusTargetId?: string;
  focusKey?: string;
  targetPoint?: LonLat;
  feedbackTargetPoint?: LonLat;
  correctTargetName?: string;
  selectedCountryId?: string;
  selectedPointLabel?: string;
  selectedPoint?: LonLat;
  feedbackTone?: 'correct' | 'wrong';
  showCorrectAfterMistake?: boolean;
  showRepresentativePoints?: boolean;
  onCountryClick: (input: MapAnswerInput) => void;
}

interface HighlightState {
  targetId?: string;
  targetCueId?: string;
  selectedCountryId?: string;
  feedbackTone?: 'correct' | 'wrong';
  showCorrectAfterMistake: boolean;
}

function filterForCountry(countryId?: string): FilterSpecification {
  return countryId ? ['==', ['get', 'id'], countryId] : EMPTY_FILTER;
}

function nearestLongitude(lon: number, referenceLon: number): number {
  let candidate = lon;
  while (candidate - referenceLon > 180) {
    candidate -= 360;
  }
  while (candidate - referenceLon < -180) {
    candidate += 360;
  }
  return candidate;
}

function extendBoundsWithCoordinate(
  bounds: maplibregl.LngLatBounds,
  coordinate: readonly number[],
  referenceLon: number,
): void {
  bounds.extend([
    nearestLongitude(coordinate[0] ?? 0, referenceLon),
    coordinate[1] ?? 0,
  ]);
}

function extendBoundsWithGeometry(
  bounds: maplibregl.LngLatBounds,
  geometry: CountryDataset['geometry']['features'][number]['geometry'],
  referenceLon: number,
): void {
  if (geometry.type === 'Polygon') {
    for (const ring of geometry.coordinates) {
      for (const coordinate of ring) {
        extendBoundsWithCoordinate(bounds, coordinate, referenceLon);
      }
    }
    return;
  }

  for (const polygon of geometry.coordinates) {
    for (const ring of polygon) {
      for (const coordinate of ring) {
        extendBoundsWithCoordinate(bounds, coordinate, referenceLon);
      }
    }
  }
}

function boundsForCountry(
  dataset: CountryDataset,
  countryId: string | undefined,
  referenceLon: number,
): maplibregl.LngLatBounds | null {
  if (!countryId) {
    return null;
  }
  const feature = dataset.geometryById.get(countryId);
  if (!feature) {
    return null;
  }

  const bounds = new maplibregl.LngLatBounds();
  extendBoundsWithGeometry(bounds, feature.geometry, referenceLon);
  return bounds.isEmpty() ? null : bounds;
}

function mergeBounds(
  target: maplibregl.LngLatBounds,
  source: maplibregl.LngLatBounds | null,
): void {
  if (!source) {
    return;
  }
  target.extend(source.getSouthWest());
  target.extend(source.getNorthEast());
}

function focusCountryOnMap(
  map: MapLibreMap,
  container: HTMLDivElement,
  dataset: CountryDataset,
  countryId: string | undefined,
  focusKey: string | undefined,
): boolean {
  if (!countryId) {
    delete container.dataset.focusedTargetId;
    delete container.dataset.focusRequestKey;
    return false;
  }

  const bounds = boundsForCountry(dataset, countryId, map.getCenter().lng);
  if (!bounds) {
    delete container.dataset.focusedTargetId;
    delete container.dataset.focusRequestKey;
    return false;
  }

  map.stop();
  map.setRenderWorldCopies(true);
  container.dataset.worldCopies = 'true';
  map.fitBounds(bounds, {
    padding: {
      top: 150,
      right: 180,
      bottom: 260,
      left: 180,
    },
    duration: 650,
    maxZoom: 3.25,
  });
  container.dataset.focusedTargetId = countryId;
  container.dataset.focusRequestKey = focusKey ?? countryId;
  return true;
}

function createSmallPlacePoints(dataset: CountryDataset): FeatureCollection<Point> {
  const features: FeatureCollection<Point>['features'] = [];

  for (const country of dataset.records) {
    if (!country.includeInMvp) {
      continue;
    }

    features.push({
      type: 'Feature',
      id: country.id,
      properties: {
        id: country.id,
        displayName: country.displayName,
        category: country.category,
      },
      geometry: {
        type: 'Point',
        coordinates: [country.representativePoint.lon, country.representativePoint.lat],
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

function nearestRepresentativePointId(
  map: MapLibreMap,
  points: FeatureCollection<Point>,
  screenPoint: { x: number; y: number },
  maxDistancePx = 12,
): string | undefined {
  let nearest: { id: string; distanceSquared: number } | undefined;
  const maxDistanceSquared = maxDistancePx ** 2;

  for (const feature of points.features) {
    const [lon, lat] = feature.geometry.coordinates;
    const projected = map.project([lon, lat]);
    const distanceSquared = (projected.x - screenPoint.x) ** 2
      + (projected.y - screenPoint.y) ** 2;
    if (
      distanceSquared <= maxDistanceSquared &&
      (!nearest || distanceSquared < nearest.distanceSquared)
    ) {
      const id = feature.properties?.id;
      if (typeof id === 'string') {
        nearest = { id, distanceSquared };
      }
    }
  }

  return nearest?.id;
}

function updateHighlights(
  map: MapLibreMap,
  container: HTMLDivElement,
  state: HighlightState,
): void {
  if (!map.getLayer(TARGET_LAYER_ID)) {
    return;
  }

  const revealCorrectTarget = state.feedbackTone === 'wrong'
    && state.showCorrectAfterMistake
    && state.targetId !== undefined;
  const highlightedTargetId = revealCorrectTarget
    ? state.targetId
    : state.targetCueId;
  const targetTone = revealCorrectTarget
    ? 'target'
    : state.targetCueId
      ? state.feedbackTone ?? 'target'
      : undefined;
  map.setFilter(
    TARGET_LAYER_ID,
    filterForCountry(highlightedTargetId),
  );
  map.setPaintProperty(
    TARGET_LAYER_ID,
    'fill-color',
    targetTone === 'correct'
      ? '#2fba6a'
      : targetTone === 'wrong'
        ? '#e00016'
        : '#f0b44d',
  );
  map.setPaintProperty(
    TARGET_LAYER_ID,
    'fill-opacity',
    targetTone === 'correct' || targetTone === 'wrong' ? 0.62 : 0.52,
  );
  map.setFilter(SELECTED_LAYER_ID, filterForCountry(state.selectedCountryId));
  map.setFilter(SELECTED_OUTLINE_LAYER_ID, filterForCountry(state.selectedCountryId));
  map.setPaintProperty(
    SELECTED_LAYER_ID,
    'fill-color',
    state.feedbackTone === 'correct'
      ? '#2fba6a'
      : state.feedbackTone === 'wrong'
        ? '#e00016'
        : '#4388c7',
  );

  if (highlightedTargetId && targetTone) {
    container.dataset.highlightedTargetId = highlightedTargetId;
    container.dataset.highlightTone = targetTone;
    if (state.targetCueId) {
      container.dataset.targetCueId = state.targetCueId;
      container.dataset.targetCueVisible = 'true';
    } else {
      delete container.dataset.targetCueId;
      delete container.dataset.targetCueVisible;
    }
  } else {
    delete container.dataset.highlightedTargetId;
    delete container.dataset.highlightTone;
    delete container.dataset.targetCueId;
    delete container.dataset.targetCueVisible;
  }

  if (revealCorrectTarget && state.targetId) {
    container.dataset.correctTargetVisible = 'true';
  } else {
    delete container.dataset.correctTargetVisible;
  }
  if (state.selectedCountryId) {
    container.dataset.highlightedSelectedId = state.selectedCountryId;
  } else {
    delete container.dataset.highlightedSelectedId;
  }
}

function updateMapDiagnostics(
  map: MapLibreMap,
  container: HTMLDivElement,
  targetPoint?: LonLat,
): void {
  const center = map.getCenter();
  container.dataset.mapCenterLng = String(center.lng);
  container.dataset.mapCenterLat = String(center.lat);
  const oceanLongitude = -30 + 360 * Math.round((center.lng + 30) / 360);
  const oceanScreenPoint = map.project([oceanLongitude, 0]);
  container.dataset.oceanScreenX = String(oceanScreenPoint.x);
  container.dataset.oceanScreenY = String(oceanScreenPoint.y);
  if (!targetPoint) {
    delete container.dataset.targetScreenX;
    delete container.dataset.targetScreenY;
    return;
  }

  const nearestWorldLongitude = targetPoint.lon
    + 360 * Math.round((center.lng - targetPoint.lon) / 360);
  const screenPoint = map.project([nearestWorldLongitude, targetPoint.lat]);
  container.dataset.targetScreenX = String(screenPoint.x);
  container.dataset.targetScreenY = String(screenPoint.y);
}

function emptyConnector(): FeatureCollection<LineString> {
  return { type: 'FeatureCollection', features: [] };
}

function prefersReducedData(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }

  return window.matchMedia('(prefers-reduced-data: reduce)').matches;
}

function currentViewportWidth(): number {
  if (typeof window === 'undefined') {
    return Number.POSITIVE_INFINITY;
  }

  return window.innerWidth;
}

function reliefRuntimeState(): { enabled: boolean; opacity: number } {
  const override = typeof window === 'undefined'
    ? undefined
    : window.__GEOGRAPHY_APP_CARTOGRAPHY__?.reliefEnabled;
  const enabled = reliefPilotEnabledFromOverride(override);

  return {
    enabled,
    opacity: enabled
      ? reliefPilotOpacityForViewport(currentViewportWidth(), prefersReducedData())
      : 0,
  };
}

function clearConnector(
  map: MapLibreMap,
  container: HTMLDivElement,
): void {
  const source = map.getSource(CONNECTOR_SOURCE_ID) as GeoJSONSource | undefined;
  if (!source) {
    return;
  }

  source.setData(emptyConnector());
  delete container.dataset.connectorVisible;
  delete container.dataset.connectorFromLon;
  delete container.dataset.connectorFromLat;
  delete container.dataset.connectorToLon;
  delete container.dataset.connectorToLat;
}

function setConnector(
  map: MapLibreMap,
  container: HTMLDivElement,
  from: LonLat,
  to: LonLat,
): void {
  const source = map.getSource(CONNECTOR_SOURCE_ID) as GeoJSONSource | undefined;
  if (!source) {
    return;
  }

  const nearestTargetLongitude = to.lon
    + 360 * Math.round((from.lon - to.lon) / 360);
  source.setData({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [from.lon, from.lat],
            [nearestTargetLongitude, to.lat],
          ],
        },
      },
    ],
  });
  container.dataset.connectorVisible = 'true';
  container.dataset.connectorFromLon = String(from.lon);
  container.dataset.connectorFromLat = String(from.lat);
  container.dataset.connectorToLon = String(to.lon);
  container.dataset.connectorToLat = String(to.lat);
}

export function CountryMap({
  dataset,
  targetId,
  targetCueId,
  focusTargetId,
  focusKey,
  targetPoint,
  feedbackTargetPoint,
  correctTargetName,
  selectedCountryId,
  selectedPointLabel,
  selectedPoint,
  feedbackTone,
  showCorrectAfterMistake = false,
  showRepresentativePoints = true,
  onCountryClick,
}: CountryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const correctTargetMarkerRef = useRef<Marker | null>(null);
  const onCountryClickRef = useRef(onCountryClick);
  const highlightRef = useRef<HighlightState>({ showCorrectAfterMistake: false });
  const targetPointRef = useRef<LonLat | undefined>(undefined);
  const focusTargetIdRef = useRef<string | undefined>(focusTargetId);
  const focusKeyRef = useRef<string | undefined>(focusKey);
  const appliedFocusRequestRef = useRef<string | undefined>(undefined);
  const showRepresentativePointsRef = useRef(showRepresentativePoints);
  const smallPlacePoints = useMemo(() => createSmallPlacePoints(dataset), [dataset]);

  useEffect(() => {
    onCountryClickRef.current = onCountryClick;
  }, [onCountryClick]);

  useEffect(() => {
    const state = {
      targetId,
      targetCueId,
      selectedCountryId,
      feedbackTone,
      showCorrectAfterMistake,
    };
    highlightRef.current = state;
    const map = mapRef.current;
    const container = containerRef.current;
    if (map && container) {
      updateHighlights(map, container, state);
      clearConnector(map, container);
    }
  }, [feedbackTone, selectedCountryId, showCorrectAfterMistake, targetCueId, targetId]);

  useEffect(() => {
    targetPointRef.current = targetPoint;
    const map = mapRef.current;
    const container = containerRef.current;
    if (map && container) {
      updateMapDiagnostics(map, container, targetPoint);
      clearConnector(map, container);
    }
  }, [targetPoint]);

  useEffect(() => {
    focusTargetIdRef.current = focusTargetId;
    focusKeyRef.current = focusKey;
  }, [focusKey, focusTargetId]);

  useEffect(() => {
    showRepresentativePointsRef.current = showRepresentativePoints;
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container || !map.getLayer(SMALL_PLACE_LAYER_ID)) {
      return;
    }

    map.setPaintProperty(
      SMALL_PLACE_LAYER_ID,
      'circle-opacity',
      showRepresentativePoints
        ? ['interpolate', ['linear'], ['zoom'], 1, 0.58, 5, 0.88]
        : 0,
    );
    map.setPaintProperty(
      SMALL_PLACE_LAYER_ID,
      'circle-stroke-opacity',
      showRepresentativePoints ? 1 : 0,
    );
    container.dataset.representativePointsVisible = String(showRepresentativePoints);
  }, [showRepresentativePoints]);

  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container || !focusTargetId) {
      return;
    }

    const focusRequestKey = `${focusKey ?? 'unkeyed'}:${focusTargetId}`;
    if (appliedFocusRequestRef.current === focusRequestKey) {
      return;
    }

    const applyFocus = () => {
      if (appliedFocusRequestRef.current === focusRequestKey) {
        return;
      }
      if (focusCountryOnMap(map, container, dataset, focusTargetId, focusRequestKey)) {
        appliedFocusRequestRef.current = focusRequestKey;
      }
    };

    if (map.loaded()) {
      applyFocus();
      return;
    }

    map.once('idle', applyFocus);
    return () => {
      map.off('idle', applyFocus);
    };
  }, [dataset, focusKey, focusTargetId]);

  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) {
      return;
    }

    markerRef.current?.remove();
    markerRef.current = null;
    if (!selectedPoint) {
      map.setRenderWorldCopies(true);
      container.dataset.worldCopies = 'true';
      delete container.dataset.selectedLon;
      delete container.dataset.selectedLat;
      delete container.dataset.selectionLabel;
      clearConnector(map, container);
      return;
    }

    const markerElement = document.createElement('div');
    markerElement.className = 'map-selection-marker';
    markerElement.setAttribute('aria-hidden', 'true');
    if (feedbackTone) {
      markerElement.classList.add('map-selection-marker--locked');
    }
    if (selectedPointLabel) {
      const labelElement = document.createElement('span');
      labelElement.className = 'map-selection-label';
      labelElement.textContent = selectedPointLabel;
      markerElement.append(labelElement);
      container.dataset.selectionLabel = selectedPointLabel;
    } else {
      delete container.dataset.selectionLabel;
    }
    markerRef.current = new maplibregl.Marker({
      element: markerElement,
      anchor: 'center',
    })
      .setLngLat([selectedPoint.lon, selectedPoint.lat])
      .addTo(map);
    container.dataset.selectedLon = String(selectedPoint.lon);
    container.dataset.selectedLat = String(selectedPoint.lat);
    if (
      feedbackTone === 'wrong' &&
      showCorrectAfterMistake &&
      feedbackTargetPoint
    ) {
      setConnector(map, container, selectedPoint, feedbackTargetPoint);
      const feedbackBounds = new maplibregl.LngLatBounds(
        [selectedPoint.lon, selectedPoint.lat],
        [selectedPoint.lon, selectedPoint.lat],
      );
      mergeBounds(feedbackBounds, boundsForCountry(dataset, selectedCountryId, selectedPoint.lon));
      mergeBounds(feedbackBounds, boundsForCountry(dataset, targetId, selectedPoint.lon));
      feedbackBounds.extend([
        nearestLongitude(feedbackTargetPoint.lon, selectedPoint.lon),
        feedbackTargetPoint.lat,
      ]);
      map.setRenderWorldCopies(false);
      container.dataset.worldCopies = 'false';
      map.fitBounds(feedbackBounds, {
        padding: {
          top: 170,
          right: 170,
          bottom: 250,
          left: 170,
        },
        duration: 520,
        maxZoom: 4.1,
      });
    } else {
      map.setRenderWorldCopies(true);
      container.dataset.worldCopies = 'true';
      clearConnector(map, container);
    }
  }, [
    dataset,
    feedbackTargetPoint,
    feedbackTone,
    selectedCountryId,
    selectedPoint,
    selectedPointLabel,
    showCorrectAfterMistake,
    targetId,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) {
      return;
    }

    correctTargetMarkerRef.current?.remove();
    correctTargetMarkerRef.current = null;
    if (
      feedbackTone !== 'wrong'
      || !showCorrectAfterMistake
      || !feedbackTargetPoint
      || !correctTargetName
    ) {
      delete container.dataset.correctTargetLabelVisible;
      return;
    }

    const markerElement = document.createElement('div');
    markerElement.className = 'map-correct-target-marker';
    markerElement.setAttribute('aria-hidden', 'true');
    const labelElement = document.createElement('span');
    labelElement.className = 'map-correct-target-label';
    labelElement.textContent = correctTargetName;
    markerElement.append(labelElement);

    correctTargetMarkerRef.current = new maplibregl.Marker({
      element: markerElement,
      anchor: 'center',
    })
      .setLngLat([feedbackTargetPoint.lon, feedbackTargetPoint.lat])
      .addTo(map);
    container.dataset.correctTargetLabelVisible = 'true';
  }, [correctTargetName, feedbackTargetPoint, feedbackTone, showCorrectAfterMistake]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const map = new maplibregl.Map({
      container,
      style: LOCAL_STYLE,
      center: MAP_CENTER,
      zoom: MAP_ZOOM,
      minZoom: 0.75,
      maxZoom: 9,
      renderWorldCopies: true,
      attributionControl: false,
    });
    mapRef.current = map;
    container.dataset.worldCopies = 'true';
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'Made with Natural Earth',
      }),
      'bottom-left',
    );

    map.on('load', () => {
      map.addSource(SOURCE_ID, { type: 'geojson', data: dataset.geometry });
      map.addSource(SMALL_PLACE_SOURCE_ID, { type: 'geojson', data: smallPlacePoints });
      map.addSource(CONNECTOR_SOURCE_ID, { type: 'geojson', data: emptyConnector() });
      const relief = reliefRuntimeState();
      container.dataset.reliefAvailable = 'true';
      container.dataset.reliefEnabled = String(relief.enabled);
      container.dataset.reliefOpacity = String(relief.opacity);
      container.dataset.reliefAsset = RELIEF_PILOT_CONFIG.assetPath;
      container.dataset.reliefLayerBefore = FILL_LAYER_ID;
      container.dataset.clickLayers = `${SMALL_PLACE_LAYER_ID},${FILL_LAYER_ID}`;
      if (relief.enabled) {
        map.addSource(RELIEF_SOURCE_ID, {
          type: 'image',
          url: publicAssetUrl(RELIEF_PILOT_CONFIG.assetPath),
          coordinates: RELIEF_PILOT_CONFIG.imageCoordinates,
        });
        map.addLayer({
          id: RELIEF_LAYER_ID,
          type: 'raster',
          source: RELIEF_SOURCE_ID,
          paint: {
            'raster-opacity': relief.opacity,
            'raster-fade-duration': 0,
          },
        });
      }
      map.addLayer({
        id: FILL_LAYER_ID,
        type: 'fill',
        source: SOURCE_ID,
        paint: {
          'fill-color': [
            'case',
            ['boolean', ['get', 'includeInMvp'], false],
            '#f4f1df',
            '#d8ddd5',
          ],
          'fill-opacity': 0.88,
        },
      });
      map.addLayer({
        id: BORDER_LAYER_ID,
        type: 'line',
        source: SOURCE_ID,
        paint: {
          'line-color': '#47685b',
          'line-opacity': 0.65,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.45, 5, 1.2],
        },
      });
      map.addLayer({
        id: SMALL_PLACE_LAYER_ID,
        type: 'circle',
        source: SMALL_PLACE_SOURCE_ID,
        minzoom: 1.1,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.5, 5, 5],
          'circle-color': [
            'match',
            ['get', 'category'],
            'disputed',
            '#b43a32',
            'special',
            '#24586a',
            '#355f53',
          ],
          'circle-stroke-color': '#fffdf5',
          'circle-stroke-width': 1.5,
          'circle-stroke-opacity': showRepresentativePointsRef.current ? 1 : 0,
          'circle-opacity': showRepresentativePointsRef.current
            ? ['interpolate', ['linear'], ['zoom'], 1, 0.58, 5, 0.88]
            : 0,
        },
      });
      map.addLayer({
        id: SELECTED_LAYER_ID,
        type: 'fill',
        source: SOURCE_ID,
        filter: EMPTY_FILTER,
        paint: { 'fill-color': '#4388c7', 'fill-opacity': 0.58 },
      });
      map.addLayer({
        id: TARGET_LAYER_ID,
        type: 'fill',
        source: SOURCE_ID,
        filter: EMPTY_FILTER,
        paint: {
          'fill-color': '#f0b44d',
          'fill-opacity': 0.78,
        },
      });
      map.addLayer({
        id: CONNECTOR_LAYER_ID,
        type: 'line',
        source: CONNECTOR_SOURCE_ID,
        paint: {
          'line-color': '#d71920',
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.4, 6, 4],
          'line-dasharray': [1.5, 1],
          'line-opacity': 0.9,
        },
      });
      map.addLayer({
        id: SELECTED_OUTLINE_LAYER_ID,
        type: 'line',
        source: SOURCE_ID,
        filter: EMPTY_FILTER,
        paint: {
          'line-color': '#174f86',
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 4],
          'line-opacity': 0.95,
        },
      });
      updateHighlights(map, container, highlightRef.current);
      updateMapDiagnostics(map, container, targetPointRef.current);
      clearConnector(map, container);
      container.dataset.mapReady = 'true';
      container.dataset.representativePointTargets = String(smallPlacePoints.features.length);
      container.dataset.representativePointsVisible = String(showRepresentativePointsRef.current);

      if (focusTargetIdRef.current) {
        const focusRequestKey = `${focusKeyRef.current ?? 'initial'}:${focusTargetIdRef.current}`;
        if (focusCountryOnMap(map, container, dataset, focusTargetIdRef.current, focusRequestKey)) {
          appliedFocusRequestRef.current = focusRequestKey;
        }
      }

      const showPointer = () => {
        map.getCanvas().style.cursor = 'pointer';
      };
      const clearPointer = () => {
        map.getCanvas().style.cursor = '';
      };
      map.on('mousemove', FILL_LAYER_ID, showPointer);
      map.on('mouseleave', FILL_LAYER_ID, clearPointer);
      map.on('mousemove', SMALL_PLACE_LAYER_ID, showPointer);
      map.on('mouseleave', SMALL_PLACE_LAYER_ID, clearPointer);
      map.on('moveend', () => {
        updateMapDiagnostics(map, container, targetPointRef.current);
      });
    });

    map.on('click', (event) => {
      const layers = [SMALL_PLACE_LAYER_ID, FILL_LAYER_ID].filter((layerId) => map.getLayer(layerId));
      const features = map.queryRenderedFeatures(event.point, { layers });
      const clickedId = features[0]?.properties?.id
        ?? nearestRepresentativePointId(map, smallPlacePoints, event.point);

      onCountryClickRef.current({
        kind: 'map-selection',
        coordinate: { lon: event.lngLat.lng, lat: event.lngLat.lat },
        clickedCountryId: typeof clickedId === 'string' ? clickedId : undefined,
      });
    });

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      correctTargetMarkerRef.current?.remove();
      correctTargetMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [dataset, smallPlacePoints]);

  return (
    <div
      ref={containerRef}
      className="country-map"
      role="application"
      aria-label="Interactive wrapping world map. Zoom, pan, and select a country or territory."
      data-testid="country-map"
    />
  );
}
