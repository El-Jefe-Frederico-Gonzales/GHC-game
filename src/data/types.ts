import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';

export type CountryId = string;
export type GeographyEntityCategory =
  | 'country'
  | 'dependency'
  | 'territory'
  | 'disputed'
  | 'special';
export type CountryStatus = GeographyEntityCategory;
export type PlayablePoolId = 'countries' | 'countries_dependencies' | 'all';
export type IconStatus = 'local' | 'fallback';
export type CountryGeometry = Polygon | MultiPolygon;

export interface CountryRecord {
  id: CountryId;
  isoA2?: string;
  isoA3?: string;
  numericCode?: string;
  name: string;
  displayName: string;
  aliases: string[];
  continent?: string;
  region?: string;
  subregion?: string;
  category: GeographyEntityCategory;
  status: CountryStatus;
  includeInMvp: boolean;
  playablePools: PlayablePoolId[];
  parentId?: CountryId;
  sovereignId?: CountryId;
  fallbackOwnerId?: CountryId;
  fallbackParentId?: CountryId;
  naturalEarth: {
    adm0A3: string;
    sovA3?: string;
    brkA3?: string;
    type?: string;
    admin?: string;
    nameLong?: string;
  };
  representativePoint: {
    lon: number;
    lat: number;
    method: 'source-label' | 'manual' | 'pointOnFeature' | 'centroid-adjusted';
  };
  geometryRef: string;
  flagPath: string;
  iconPath: string;
  flagStatus: IconStatus;
  flagKey?: string;
  flagSource?: string;
  flagFallbackReason?: string;
  flagMappingRationale: string;
  flagNeutralityNote?: string;
  notes?: string;
}

export interface CountryFeatureProperties {
  id: CountryId;
  displayName: string;
  category: GeographyEntityCategory;
  status: CountryStatus;
  includeInMvp: boolean;
  playablePools: PlayablePoolId[];
}

export interface CountryDatasetManifest {
  categoryId: 'countries';
  source: {
    name: string;
    version: string;
    scale: string;
    url: string;
    snapshotUrl: string;
    license: string;
    boundaryPerspective: string;
    sha256: string;
  };
  featureCount: number;
  includedInMvpCount: number;
  poolCounts: Record<PlayablePoolId, number>;
  excludedFromMvp: Array<{ id: CountryId; displayName: string }>;
  generatedFiles: Array<{ path: string; bytes: number }>;
  limitations: string[];
}

export interface CountryDataset {
  records: CountryRecord[];
  recordsById: ReadonlyMap<CountryId, CountryRecord>;
  geometryById: ReadonlyMap<
    CountryId,
    Feature<CountryGeometry, CountryFeatureProperties>
  >;
  geometry: FeatureCollection<CountryGeometry, CountryFeatureProperties>;
  manifest: CountryDatasetManifest;
}
