import { describe, expect, it } from 'vitest';
import type { Polygon } from 'geojson';

import {
  distanceInKilometers,
  formatDistanceKm,
  isPointInsideCountry,
} from '../../src/lib/geo/countryGeometry';

const square: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ],
  ],
};

describe('country geometry utilities', () => {
  it('detects points inside and outside a country polygon', () => {
    expect(isPointInsideCountry({ lon: 1, lat: 1 }, square)).toBe(true);
    expect(isPointInsideCountry({ lon: 3, lat: 1 }, square)).toBe(false);
  });

  it('calculates and formats a geodesic distance', () => {
    const distance = distanceInKilometers(
      { lon: 0, lat: 0 },
      { lon: 1, lat: 0 },
    );

    expect(distance).toBeCloseTo(111.2, 0);
    expect(formatDistanceKm(distance)).toBe('111 km');
  });
});
