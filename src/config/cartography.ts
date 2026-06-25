export const WEB_MERCATOR_MAX_LATITUDE = 85.051129;

export const RELIEF_PILOT_CONFIG = {
  enabledByDefault: true,
  sourceId: 'relief-pilot',
  layerId: 'relief-pilot-raster',
  assetPath: '/assets/cartography/relief-pilot.png',
  generatedFrom: 'Natural Earth 1:10m Natural Earth I with Shaded Relief and Water medium raster sidecar version 2.0.0 (NE1_LR_LC_SR_W), pre-rendered cartographic land/ocean relief resampled offline to Web Mercator EPSG:3857',
  sourceDownloadUrl: 'https://naturalearth.s3.amazonaws.com/10m_raster/NE1_LR_LC_SR_W.zip',
  sourceZipSha256: '8e30c15d49bc73223a36eaeffc07fd49998e658e373a5498f276f5d26bfd1d0a',
  outputSha256: 'e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094',
  outputDimensions: { width: 1800, height: 1800 },
  projection: 'EPSG:3857 Web Mercator square world visual grid',
  imageCoordinates: [
    [-180, WEB_MERCATOR_MAX_LATITUDE],
    [180, WEB_MERCATOR_MAX_LATITUDE],
    [180, -WEB_MERCATOR_MAX_LATITUDE],
    [-180, -WEB_MERCATOR_MAX_LATITUDE],
  ] as [[number, number], [number, number], [number, number], [number, number]],
  desktopOpacity: 0.42,
  mobileOpacity: 0.22,
  reducedDataOpacity: 0.14,
  mobileMaxWidthPx: 640,
  budgets: {
    preferredMaxBytes: 5 * 1024 * 1024,
    warnBytes: 8 * 1024 * 1024,
    failBytes: 10 * 1024 * 1024,
    totalPilotFailBytes: 15 * 1024 * 1024,
  },
} as const;

export function reliefPilotOpacityForViewport(
  viewportWidth: number,
  prefersReducedData = false,
): number {
  if (prefersReducedData) {
    return RELIEF_PILOT_CONFIG.reducedDataOpacity;
  }

  return viewportWidth <= RELIEF_PILOT_CONFIG.mobileMaxWidthPx
    ? RELIEF_PILOT_CONFIG.mobileOpacity
    : RELIEF_PILOT_CONFIG.desktopOpacity;
}

export function reliefPilotEnabledFromOverride(
  override?: boolean,
): boolean {
  return override ?? RELIEF_PILOT_CONFIG.enabledByDefault;
}
