import type { CountryId, GeographyEntityCategory } from '../types';

export type FlagKey = string;

export interface FlagOverride {
  flagKey?: FlagKey;
  fallbackIconPath?: string;
  fallbackReason?: string;
  rationale: string;
  neutralityNote?: string;
}

export interface FlagResolution {
  entityId: CountryId;
  flagPath: string;
  iconPath: string;
  flagStatus: 'local' | 'fallback';
  flagKey?: FlagKey;
  flagSource?: string;
  flagFallbackReason?: string;
  flagMappingRationale: string;
  flagNeutralityNote?: string;
}

export interface FlagAssetManifestEntry {
  flagKey: FlagKey;
  path: string;
  bytes: number;
  sha256: string;
}

export interface FlagFallbackManifestEntry {
  entityId: CountryId;
  displayName: string;
  category: GeographyEntityCategory;
  fallbackIconPath: string;
  reason: string;
  rationale: string;
  neutralityNote?: string;
}

export interface FlagSourceManifest {
  sourceName: string;
  packageName: string;
  version: string;
  sourceUrl: string;
  packageUrl: string;
  tarballUrl: string;
  license: string;
  licenseFile: string;
  assetStyle: '4x3 SVG';
  assetDirectory: string;
  importMethod: string;
  importedAssetCount: number;
  mappedPlayableEntityCount: number;
  fallbackPlayableEntityCount: number;
  attributionRequired: boolean;
  attributionNote: string;
  noRuntimeFlagApi: boolean;
  noEmojiFlags: boolean;
  noRuntimeWikipediaFetch: boolean;
  generatedAt: string;
  budgets: {
    processedGeoJsonWarnBytes: number;
    processedGeoJsonFailBytes: number;
    totalFlagSvgWarnBytes: number;
    totalFlagSvgFailBytes: number;
    singleFlagSvgWarnBytes: number;
    singleFlagSvgFailBytes: number;
    initialJsGzipGrowthFailBytes: number;
  };
  budgetJustifications: {
    totalFlagSvgBytes?: string;
    singleFlagSvgBytes?: string;
    initialJsGzipGrowth?: string;
  };
  importedAssets: FlagAssetManifestEntry[];
  fallbacks: FlagFallbackManifestEntry[];
}
