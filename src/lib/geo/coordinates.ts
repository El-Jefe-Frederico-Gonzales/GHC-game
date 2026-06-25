export interface LonLat {
  lon: number;
  lat: number;
}

export function isValidLonLat({ lon, lat }: LonLat): boolean {
  return (
    Number.isFinite(lon) &&
    Number.isFinite(lat) &&
    lon >= -180 &&
    lon <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function normalizeLongitude(longitude: number): number {
  if (!Number.isFinite(longitude)) {
    return longitude;
  }

  const wrapped = ((longitude + 180) % 360 + 360) % 360 - 180;
  return wrapped === -180 && longitude > 0 ? 180 : wrapped;
}

export function normalizeWrappedCoordinate(coordinate: LonLat): LonLat {
  return { lon: normalizeLongitude(coordinate.lon), lat: coordinate.lat };
}
