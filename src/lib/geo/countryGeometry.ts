import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import distance from '@turf/distance';

import type { CountryGeometry } from '../../data/types';
import type { LonLat } from './coordinates';

export function isPointInsideCountry(
  coordinate: LonLat,
  geometry: CountryGeometry,
): boolean {
  return booleanPointInPolygon([coordinate.lon, coordinate.lat], geometry);
}

export function distanceInKilometers(from: LonLat, to: LonLat): number {
  return distance([from.lon, from.lat], [to.lon, to.lat], {
    units: 'kilometers',
  });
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

function nearestPointOnSegment(
  point: LonLat,
  start: LonLat,
  end: LonLat,
): LonLat {
  const startLon = nearestLongitude(start.lon, point.lon);
  const endLon = nearestLongitude(end.lon, point.lon);
  const segmentLon = endLon - startLon;
  const segmentLat = end.lat - start.lat;
  const segmentLengthSquared = segmentLon * segmentLon + segmentLat * segmentLat;

  if (segmentLengthSquared === 0) {
    return { lon: startLon, lat: start.lat };
  }

  const rawT = (
    (point.lon - startLon) * segmentLon +
    (point.lat - start.lat) * segmentLat
  ) / segmentLengthSquared;
  const t = Math.max(0, Math.min(1, rawT));
  return {
    lon: startLon + t * segmentLon,
    lat: start.lat + t * segmentLat,
  };
}

function geometryRings(geometry: CountryGeometry): number[][][] {
  if (geometry.type === 'Polygon') {
    return geometry.coordinates;
  }
  return geometry.coordinates.flatMap((polygon) => polygon);
}

export interface GeometryDistanceResult {
  distanceMeters: number;
  distanceKm: number;
  nearestPoint: LonLat;
  inside: boolean;
}

export function distanceToCountryGeometry(
  coordinate: LonLat,
  geometry: CountryGeometry,
): GeometryDistanceResult {
  if (isPointInsideCountry(coordinate, geometry)) {
    return {
      distanceMeters: 0,
      distanceKm: 0,
      nearestPoint: coordinate,
      inside: true,
    };
  }

  let nearestPoint = coordinate;
  let nearestDistanceKm = Number.POSITIVE_INFINITY;
  for (const ring of geometryRings(geometry)) {
    for (let index = 1; index < ring.length; index += 1) {
      const start = ring[index - 1];
      const end = ring[index];
      if (!start || !end) {
        continue;
      }
      const candidate = nearestPointOnSegment(
        coordinate,
        { lon: start[0], lat: start[1] },
        { lon: end[0], lat: end[1] },
      );
      const candidateDistanceKm = distanceInKilometers(coordinate, candidate);
      if (candidateDistanceKm < nearestDistanceKm) {
        nearestDistanceKm = candidateDistanceKm;
        nearestPoint = candidate;
      }
    }
  }

  return {
    distanceMeters: nearestDistanceKm * 1_000,
    distanceKm: nearestDistanceKm,
    nearestPoint,
    inside: false,
  };
}

export function formatDistanceKm(distanceKm: number): string {
  if (distanceKm === 0) {
    return '0 km';
  }
  if (distanceKm < 1) {
    return '<1 km';
  }
  return `${Math.round(distanceKm).toLocaleString('en-US')} km`;
}
