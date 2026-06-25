import { describe, expect, it } from 'vitest';

import {
  isValidLonLat,
  normalizeLongitude,
  normalizeWrappedCoordinate,
} from '../../src/lib/geo/coordinates';

describe('isValidLonLat', () => {
  it.each([
    { lon: 0, lat: 0 },
    { lon: -180, lat: -90 },
    { lon: 180, lat: 90 },
  ])('accepts the valid coordinate $lon, $lat', (coordinate) => {
    expect(isValidLonLat(coordinate)).toBe(true);
  });

  it.each([
    { lon: -180.01, lat: 0 },
    { lon: 180.01, lat: 0 },
    { lon: 0, lat: -90.01 },
    { lon: 0, lat: 90.01 },
    { lon: Number.NaN, lat: 0 },
    { lon: 0, lat: Number.POSITIVE_INFINITY },
  ])('rejects the invalid coordinate $lon, $lat', (coordinate) => {
    expect(isValidLonLat(coordinate)).toBe(false);
  });
});

describe('wrapped map coordinates', () => {
  it.each([
    [361, 1],
    [-359, 1],
    [540, 180],
    [-540, -180],
  ])('normalizes longitude %s to %s', (longitude, expected) => {
    expect(normalizeLongitude(longitude)).toBe(expected);
  });

  it('preserves latitude while normalizing a repeated world copy', () => {
    expect(normalizeWrappedCoordinate({ lon: 721, lat: 42 })).toEqual({ lon: 1, lat: 42 });
  });
});
