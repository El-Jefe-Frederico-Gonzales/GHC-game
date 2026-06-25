import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import type { FeatureCollection } from 'geojson';

import type {
  FlagOverride,
  FlagSourceManifest,
} from '../../src/data/flags/flag-types';
import type {
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
  CountryStatus,
  GeographyEntityCategory,
  PlayablePoolId,
} from '../../src/data/types';
import { isValidLonLat } from '../../src/lib/geo/coordinates';
import { isPointInsideCountry } from '../../src/lib/geo/countryGeometry';
import {
  naturalEarthIsoMetadata,
  normalizeNaturalEarthStatus,
  optionalNaturalEarthString,
  type NaturalEarthCountryProperties,
} from './natural-earth-country';
import { normalizePlayableAlias } from './geography-data-normalization';

export interface GeographyValidationInput {
  records: CountryRecord[];
  geometry: FeatureCollection<CountryGeometry, CountryFeatureProperties>;
  manifest: CountryDatasetManifest;
  rawSource: FeatureCollection<CountryGeometry, NaturalEarthCountryProperties>;
  rawSourceSha256: string;
  projectRoot?: string;
  packageJson?: {
    dependencies?: Record<string, unknown>;
    devDependencies?: Record<string, unknown>;
  };
  flagSourceManifest?: FlagSourceManifest;
  flagOverrides?: Record<string, FlagOverride>;
  requireFlagDocumentation?: boolean;
}

export interface GeographyValidationIssue {
  code: string;
  message: string;
}

export interface GeographyValidationReport {
  errors: GeographyValidationIssue[];
  warnings: GeographyValidationIssue[];
  stats: {
    entityCount: number;
    playableEntityCount: number;
    geometryCount: number;
    polygonCount: number;
    multiPolygonCount: number;
    ringCount: number;
    poolCounts: Record<PlayablePoolId, number>;
  };
}

export interface GeographyValidationPolicy {
  allowedDuplicatePlayableAliases?: ReadonlySet<string>;
}

const ISO_A2_PATTERN = /^[A-Z]{2}$/;
const ISO_A3_PATTERN = /^[A-Z]{3}$/;
const NUMERIC_CODE_PATTERN = /^\d{3}$/;
const STABLE_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const SOURCE_SHA256_PATTERN = /^[a-f0-9]{64}$/;
const COUNTRY_STATUSES = new Set<CountryStatus>([
  'country',
  'dependency',
  'territory',
  'disputed',
  'special',
]);
const ENTITY_CATEGORIES = new Set<GeographyEntityCategory>([
  'country',
  'dependency',
  'territory',
  'disputed',
  'special',
]);
const PLAYABLE_POOLS: PlayablePoolId[] = [
  'countries',
  'countries_dependencies',
  'all',
];
const PLAYABLE_POOL_SET = new Set<PlayablePoolId>(PLAYABLE_POOLS);
const REPRESENTATIVE_POINT_METHODS = new Set([
  'source-label',
  'manual',
  'pointOnFeature',
  'centroid-adjusted',
]);
const REGIONAL_INDICATOR_PATTERN = /[\u{1F1E6}-\u{1F1FF}]/u;
const EXTERNAL_URL_PATTERN = /^(?:https?:\/\/|data:)|cdn/i;
const LOCAL_FLAG_PATH_PATTERN = /^\/assets\/flags\/4x3\/[a-z0-9-]+\.svg$/;
const CATEGORY_FALLBACK_PATH_PATTERN = /^\/assets\/icons\/entity-(country|dependency|territory|disputed|special)\.svg$/;
const FLAG_API_DEPENDENCY_PATTERN = /flagcdn|flag-icon|country-flag|flagpack|twemoji/i;
const EXTERNAL_REFERENCE_PATTERN = /^(?:https?:)?\/\//i;
const DANGEROUS_REFERENCE_PATTERN = /^(?:javascript:|data:)/i;

function issue(code: string, message: string): GeographyValidationIssue {
  return { code, message: `[${code}] ${message}` };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function expectedPoolsFor(category: GeographyEntityCategory): PlayablePoolId[] {
  switch (category) {
    case 'country':
      return ['countries', 'countries_dependencies', 'all'];
    case 'dependency':
    case 'territory':
      return ['countries_dependencies', 'all'];
    case 'disputed':
    case 'special':
      return ['all'];
  }
}

function samePools(actual: readonly PlayablePoolId[], expected: readonly PlayablePoolId[]): boolean {
  return actual.length === expected.length && expected.every((pool) => actual.includes(pool));
}

function validateNoRegionalIndicators(
  value: unknown,
  fieldPath: string,
  entityId: string,
  errors: GeographyValidationIssue[],
): void {
  if (typeof value === 'string' && REGIONAL_INDICATOR_PATTERN.test(value)) {
    errors.push(
      issue(
        'emoji-flag-disallowed',
        `entity ${entityId}: ${fieldPath} must not contain Unicode regional indicator / emoji flag characters.`,
      ),
    );
  }
}

function sha256(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

function svgSafetyIssue(
  code: string,
  assetPath: string,
  detail: string,
): GeographyValidationIssue {
  return issue(code, `flag source manifest: asset ${assetPath} ${detail}`);
}

function isUnsafeExternalReference(value: string): boolean {
  const normalized = value.trim().replace(/^['"]|['"]$/g, '');
  if (!normalized || normalized.startsWith('#')) {
    return false;
  }

  return (
    DANGEROUS_REFERENCE_PATTERN.test(normalized) ||
    EXTERNAL_REFERENCE_PATTERN.test(normalized) ||
    /^(?:https?:\/\/|\/\/)/i.test(normalized)
  );
}

export function validateSvgAssetSafety(
  svgText: string,
  assetPath: string,
): GeographyValidationIssue[] {
  const errors: GeographyValidationIssue[] = [];

  if (/<\s*script\b/i.test(svgText)) {
    errors.push(svgSafetyIssue('unsafe-flag-svg-script', assetPath, 'must not contain <script>.'));
  }
  if (/<\s*foreignObject\b/i.test(svgText)) {
    errors.push(
      svgSafetyIssue(
        'unsafe-flag-svg-foreign-object',
        assetPath,
        'must not contain <foreignObject>.',
      ),
    );
  }
  if (/\son[a-z]+\s*=/i.test(svgText)) {
    errors.push(
      svgSafetyIssue(
        'unsafe-flag-svg-event-handler',
        assetPath,
        'must not contain event-handler attributes such as onload or onclick.',
      ),
    );
  }
  if (/javascript:/i.test(svgText)) {
    errors.push(
      svgSafetyIssue(
        'unsafe-flag-svg-javascript-url',
        assetPath,
        'must not contain javascript: references.',
      ),
    );
  }
  if (/data:/i.test(svgText)) {
    errors.push(
      svgSafetyIssue(
        'unsafe-flag-svg-data-uri',
        assetPath,
        'must not contain data: URI references.',
      ),
    );
  }
  if (/@import\b/i.test(svgText)) {
    errors.push(
      svgSafetyIssue(
        'unsafe-flag-svg-css-import',
        assetPath,
        'must not contain CSS @import.',
      ),
    );
  }

  for (const match of svgText.matchAll(/\b(?:xlink:)?href\s*=\s*(["'])(.*?)\1/gi)) {
    const reference = match[2];
    if (isUnsafeExternalReference(reference)) {
      errors.push(
        svgSafetyIssue(
          'unsafe-flag-svg-external-reference',
          assetPath,
          `must not contain external href/xlink:href references; received ${JSON.stringify(reference)}.`,
        ),
      );
    }
  }

  for (const match of svgText.matchAll(/\b(?:src)\s*=\s*(["'])(.*?)\1/gi)) {
    const reference = match[2];
    if (isUnsafeExternalReference(reference)) {
      errors.push(
        svgSafetyIssue(
          'unsafe-flag-svg-external-reference',
          assetPath,
          `must not contain external image/source references; received ${JSON.stringify(reference)}.`,
        ),
      );
    }
  }

  for (const match of svgText.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) {
    const reference = match[2].trim();
    if (reference && !reference.startsWith('#')) {
      errors.push(
        svgSafetyIssue(
          'unsafe-flag-svg-external-reference',
          assetPath,
          `must not contain non-fragment url(...) references; received ${JSON.stringify(reference)}.`,
        ),
      );
    }
  }

  return errors;
}

function validateLocalPublicAssetPath(
  value: unknown,
  field: 'flagPath' | 'iconPath',
  entityId: string,
  projectRoot: string,
  expectedPattern: RegExp,
  expectedDescription: string,
  errors: GeographyValidationIssue[],
): void {
  if (!isNonEmptyString(value)) {
    errors.push(issue(`missing-${field}`, `entity ${entityId}: ${field} is required.`));
    return;
  }
  if (EXTERNAL_URL_PATTERN.test(value)) {
    errors.push(
      issue(
        'external-flag-url',
        `entity ${entityId}: ${field} must be a local project asset and must not use http(s), data URIs, or CDN paths; received ${JSON.stringify(value)}.`,
      ),
    );
    return;
  }
  if (!value.startsWith('/')) {
    errors.push(
      issue(
        'invalid-icon-path',
        `entity ${entityId}: ${field} must be an absolute local public path such as /assets/icons/name.svg.`,
      ),
    );
    return;
  }
  if (!expectedPattern.test(value)) {
    errors.push(
      issue(
        'invalid-flag-path',
        `entity ${entityId}: ${field} must point to ${expectedDescription}; received ${JSON.stringify(value)}.`,
      ),
    );
    return;
  }
  const publicPath = resolve(projectRoot, 'public', value.slice(1));
  if (!existsSync(publicPath)) {
    errors.push(
      issue(
        'missing-flag-asset',
        `entity ${entityId}: ${field} points to ${value}, but ${publicPath} does not exist.`,
      ),
    );
    return;
  }
  if (statSync(publicPath).isFile() && !publicPath.endsWith('.svg')) {
    errors.push(
      issue(
        'invalid-flag-extension',
        `entity ${entityId}: ${field} must point to a .svg asset.`,
      ),
    );
  }
}

function samePosition(first: unknown, last: unknown): boolean {
  return (
    Array.isArray(first) &&
    Array.isArray(last) &&
    first.length >= 2 &&
    last.length >= 2 &&
    first[0] === last[0] &&
    first[1] === last[1]
  );
}

function validateRing(
  ring: unknown,
  geometryId: string,
  ringPath: string,
  errors: GeographyValidationIssue[],
): number {
  if (!Array.isArray(ring)) {
    errors.push(
      issue(
        'invalid-ring',
        `geometry ${geometryId} ${ringPath}: ring must be an array of positions.`,
      ),
    );
    return 0;
  }

  if (ring.length < 4) {
    errors.push(
      issue(
        'ring-too-short',
        `geometry ${geometryId} ${ringPath}: ring has ${ring.length} positions; at least 4 are required.`,
      ),
    );
  }

  for (let positionIndex = 0; positionIndex < ring.length; positionIndex += 1) {
    const position: unknown = ring[positionIndex];
    if (
      !Array.isArray(position) ||
      position.length < 2 ||
      typeof position[0] !== 'number' ||
      typeof position[1] !== 'number' ||
      !isValidLonLat({ lon: position[0], lat: position[1] })
    ) {
      errors.push(
        issue(
          'invalid-coordinate',
          `geometry ${geometryId} ${ringPath} position ${positionIndex}: expected finite [longitude, latitude] within [-180, 180] and [-90, 90].`,
        ),
      );
    }
  }

  if (ring.length > 0 && !samePosition(ring[0], ring.at(-1))) {
    errors.push(
      issue(
        'open-ring',
        `geometry ${geometryId} ${ringPath}: first and last [longitude, latitude] positions must match.`,
      ),
    );
  }

  return 1;
}

function validatePolygonCoordinates(
  polygon: unknown,
  geometryId: string,
  polygonPath: string,
  errors: GeographyValidationIssue[],
): number {
  if (!Array.isArray(polygon) || polygon.length === 0) {
    errors.push(
      issue(
        'empty-polygon',
        `geometry ${geometryId} ${polygonPath}: polygon must contain at least one linear ring.`,
      ),
    );
    return 0;
  }

  return polygon.reduce<number>(
    (count, ring, ringIndex) =>
      count +
      validateRing(
        ring,
        geometryId,
        `${polygonPath} ring ${ringIndex}`,
        errors,
      ),
    0,
  );
}

function validateGeometryCoordinates(
  geometry: unknown,
  geometryId: string,
  errors: GeographyValidationIssue[],
): { polygonCount: number; multiPolygonCount: number; ringCount: number } {
  if (!geometry || typeof geometry !== 'object' || !('type' in geometry)) {
    errors.push(
      issue('missing-geometry', `geometry ${geometryId}: geometry object is missing.`),
    );
    return { polygonCount: 0, multiPolygonCount: 0, ringCount: 0 };
  }

  const candidate = geometry as { type?: unknown; coordinates?: unknown };
  if (candidate.type === 'Polygon') {
    return {
      polygonCount: 1,
      multiPolygonCount: 0,
      ringCount: validatePolygonCoordinates(
        candidate.coordinates,
        geometryId,
        'polygon 0',
        errors,
      ),
    };
  }

  if (candidate.type === 'MultiPolygon') {
    if (!Array.isArray(candidate.coordinates) || candidate.coordinates.length === 0) {
      errors.push(
        issue(
          'empty-multipolygon',
          `geometry ${geometryId}: MultiPolygon must contain at least one polygon.`,
        ),
      );
      return { polygonCount: 0, multiPolygonCount: 1, ringCount: 0 };
    }

    const ringCount = candidate.coordinates.reduce<number>(
      (count, polygon, polygonIndex) =>
        count +
        validatePolygonCoordinates(
          polygon,
          geometryId,
          `polygon ${polygonIndex}`,
          errors,
        ),
      0,
    );
    return {
      polygonCount: candidate.coordinates.length,
      multiPolygonCount: 1,
      ringCount,
    };
  }

  errors.push(
    issue(
      'unsupported-geometry',
      `geometry ${geometryId}: expected Polygon or MultiPolygon, received ${String(candidate.type)}.`,
    ),
  );
  return { polygonCount: 0, multiPolygonCount: 0, ringCount: 0 };
}

function validateOptionalCode(
  value: unknown,
  pattern: RegExp,
  field: string,
  entityId: string,
  format: string,
  errors: GeographyValidationIssue[],
): void {
  if (value !== undefined && (typeof value !== 'string' || !pattern.test(value))) {
    errors.push(
      issue(
        `invalid-${field}`,
        `entity ${entityId}: ${field} must ${format}; received ${JSON.stringify(value)}.`,
      ),
    );
  }
}

function validateUniqueOptionalCodes(
  records: CountryRecord[],
  field: 'isoA2' | 'isoA3' | 'numericCode',
  errors: GeographyValidationIssue[],
): void {
  const owners = new Map<string, string>();
  for (const record of records) {
    const value = record[field];
    if (!value) {
      continue;
    }
    const priorOwner = owners.get(value);
    if (priorOwner && priorOwner !== record.id) {
      errors.push(
        issue(
          `duplicate-${field}`,
          `entities ${priorOwner} and ${record.id}: ${field} ${value} is duplicated.`,
        ),
      );
    } else {
      owners.set(value, record.id);
    }
  }
}

function readProjectTextIfExists(projectRoot: string, projectPath: string): string | undefined {
  const absolutePath = resolve(projectRoot, projectPath);
  return existsSync(absolutePath) ? readFileSync(absolutePath, 'utf8') : undefined;
}

function listSourceFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }

  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(path));
    } else if (entry.isFile() && /\.(?:ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

function validateNoBulkFlagImports(
  projectRoot: string,
  errors: GeographyValidationIssue[],
): void {
  for (const filePath of listSourceFiles(resolve(projectRoot, 'src'))) {
    const text = readFileSync(filePath, 'utf8');
    if (/^\s*import\s+.*(?:assets\/flags|flag-icons)/m.test(text)) {
      errors.push(
        issue(
          'flag-assets-imported-into-js',
          `${filePath}: flag SVGs must be referenced as static public assets, not imported into the JavaScript bundle.`,
        ),
      );
    }
  }
}

function validateFlagDocumentation(
  projectRoot: string,
  errors: GeographyValidationIssue[],
): void {
  const requiredDocuments = [
    'docs/data/FLAG_SOURCES.md',
    'docs/data/FLAG_MAPPING_POLICY.md',
    'docs/data/FLAG_ICONS_LICENSE.txt',
  ];

  for (const projectPath of requiredDocuments) {
    const text = readProjectTextIfExists(projectRoot, projectPath);
    if (!text) {
      errors.push(
        issue(
          'missing-flag-documentation',
          `${projectPath}: flag source, mapping policy, and license documentation are required.`,
        ),
      );
      continue;
    }
    if (
      projectPath.endsWith('.md') &&
      !/flag-icons|runtime flag API|emoji flags|sovereignty/i.test(text)
    ) {
      errors.push(
        issue(
          'incomplete-flag-documentation',
          `${projectPath}: documentation must cover source, no runtime flag API, no emoji flags, and neutrality/sovereignty caveats.`,
        ),
      );
    }
  }
}

function validateFlagSourceManifest(
  manifest: FlagSourceManifest | undefined,
  records: readonly CountryRecord[],
  projectRoot: string,
  errors: GeographyValidationIssue[],
  warnings: GeographyValidationIssue[],
): void {
  if (!manifest) {
    errors.push(
      issue(
        'missing-flag-source-manifest',
        'src/data/flags/flag-source-manifest.json is required for local flag source/license validation.',
      ),
    );
    return;
  }

  for (const [field, value] of Object.entries({
    sourceName: manifest.sourceName,
    packageName: manifest.packageName,
    version: manifest.version,
    sourceUrl: manifest.sourceUrl,
    packageUrl: manifest.packageUrl,
    tarballUrl: manifest.tarballUrl,
    license: manifest.license,
    licenseFile: manifest.licenseFile,
    assetDirectory: manifest.assetDirectory,
    importMethod: manifest.importMethod,
  })) {
    if (!isNonEmptyString(value)) {
      errors.push(
        issue(
          'incomplete-flag-source-manifest',
          `flag source manifest: ${field} is required.`,
        ),
      );
    }
  }

  if (manifest.sourceName !== 'flag-icons' || manifest.packageName !== 'flag-icons') {
    errors.push(
      issue(
        'unexpected-flag-source',
        'flag source manifest: Prompt 005B-B expects the reviewed local flag-icons source unless a later review approves another source.',
      ),
    );
  }
  if (manifest.license !== 'MIT') {
    errors.push(issue('flag-license-policy', 'flag source manifest: license must be MIT for flag-icons.'));
  }
  if (manifest.assetStyle !== '4x3 SVG') {
    errors.push(issue('flag-asset-style-policy', 'flag source manifest: assetStyle must be 4x3 SVG.'));
  }
  if (manifest.assetDirectory !== 'public/assets/flags/4x3') {
    errors.push(
      issue(
        'flag-asset-directory-policy',
        'flag source manifest: imported assets must live under public/assets/flags/4x3.',
      ),
    );
  }
  if (!manifest.noRuntimeFlagApi || !manifest.noEmojiFlags || !manifest.noRuntimeWikipediaFetch) {
    errors.push(
      issue(
        'flag-source-runtime-policy',
        'flag source manifest must explicitly confirm no runtime flag API, no emoji flags, and no runtime Wikipedia fetching.',
      ),
    );
  }

  const importedAssets = Array.isArray(manifest.importedAssets)
    ? manifest.importedAssets
    : [];
  const flagKeyOwners = new Map<string, string>();
  let totalFlagBytes = 0;
  for (const asset of importedAssets) {
    if (!isNonEmptyString(asset.flagKey)) {
      errors.push(issue('invalid-flag-asset-entry', 'flag source manifest: each imported asset needs a flagKey.'));
      continue;
    }
    if (!LOCAL_FLAG_PATH_PATTERN.test(asset.path)) {
      errors.push(
        issue(
          'invalid-flag-asset-path',
          `flag source manifest: asset ${asset.flagKey} path must be under /assets/flags/4x3 and end in .svg.`,
        ),
      );
      continue;
    }
    const priorOwner = flagKeyOwners.get(asset.flagKey);
    if (priorOwner) {
      errors.push(
        issue(
          'duplicate-flag-asset',
          `flag source manifest: flag key ${asset.flagKey} is duplicated by ${priorOwner} and ${asset.path}.`,
        ),
      );
    }
    flagKeyOwners.set(asset.flagKey, asset.path);
    const publicPath = resolve(projectRoot, 'public', asset.path.slice(1));
    if (!existsSync(publicPath)) {
      errors.push(
        issue(
          'missing-manifest-flag-asset',
          `flag source manifest: asset ${asset.path} does not exist.`,
        ),
      );
      continue;
    }
    const assetBytes = readFileSync(publicPath);
    const bytes = assetBytes.byteLength;
    totalFlagBytes += bytes;
    if (asset.bytes !== bytes) {
      errors.push(
        issue(
          'flag-asset-size-mismatch',
          `flag source manifest: asset ${asset.path} records ${asset.bytes} bytes but file is ${bytes} bytes.`,
        ),
      );
    }
    const currentSha256 = sha256(assetBytes);
    if (asset.sha256 !== currentSha256) {
      errors.push(
        issue(
          'flag-asset-checksum-mismatch',
          `flag source manifest: asset ${asset.path} records sha256 ${asset.sha256} but file hash is ${currentSha256}.`,
        ),
      );
    }
    errors.push(...validateSvgAssetSafety(assetBytes.toString('utf8'), asset.path));
    if (bytes > manifest.budgets.singleFlagSvgFailBytes) {
      const message = `flag source manifest: asset ${asset.path} is ${bytes} bytes, above single SVG fail budget ${manifest.budgets.singleFlagSvgFailBytes}.`;
      if (manifest.budgetJustifications.singleFlagSvgBytes) {
        warnings.push(issue('oversized-flag-asset', `${message} Justification recorded.`));
      } else {
        errors.push(issue('oversized-flag-asset', `${message} Add a justification or reduce/import fewer assets.`));
      }
    } else if (bytes > manifest.budgets.singleFlagSvgWarnBytes) {
      warnings.push(
        issue(
          'large-flag-asset',
          `flag source manifest: asset ${asset.path} is ${bytes} bytes, above warning budget ${manifest.budgets.singleFlagSvgWarnBytes}.`,
        ),
      );
    }
  }

  if (totalFlagBytes > manifest.budgets.totalFlagSvgFailBytes) {
    const message = `flag source manifest: imported flags total ${totalFlagBytes} bytes, above fail budget ${manifest.budgets.totalFlagSvgFailBytes}.`;
    if (manifest.budgetJustifications.totalFlagSvgBytes) {
      warnings.push(issue('total-flag-size-over-budget', `${message} Justification recorded.`));
    } else {
      errors.push(issue('total-flag-size-over-budget', `${message} Add a justification or reduce imported assets.`));
    }
  } else if (totalFlagBytes > manifest.budgets.totalFlagSvgWarnBytes) {
    warnings.push(
      issue(
        'total-flag-size-warning',
        `flag source manifest: imported flags total ${totalFlagBytes} bytes, above warning budget ${manifest.budgets.totalFlagSvgWarnBytes}.`,
      ),
    );
  }

  const realFlagRecords = records.filter((record) => record.flagStatus === 'local');
  const fallbackRecords = records.filter((record) => record.flagStatus === 'fallback');
  if (manifest.importedAssetCount !== importedAssets.length) {
    errors.push(
      issue(
        'flag-manifest-import-count-mismatch',
        `flag source manifest: importedAssetCount ${manifest.importedAssetCount} differs from importedAssets length ${importedAssets.length}.`,
      ),
    );
  }
  if (manifest.mappedPlayableEntityCount !== realFlagRecords.length) {
    errors.push(
      issue(
        'flag-manifest-mapped-count-mismatch',
        `flag source manifest: mappedPlayableEntityCount ${manifest.mappedPlayableEntityCount} differs from ${realFlagRecords.length} records with real local flags.`,
      ),
    );
  }
  if (manifest.fallbackPlayableEntityCount !== fallbackRecords.length) {
    errors.push(
      issue(
        'flag-manifest-fallback-count-mismatch',
        `flag source manifest: fallbackPlayableEntityCount ${manifest.fallbackPlayableEntityCount} differs from ${fallbackRecords.length} records with documented fallbacks.`,
      ),
    );
  }
}

export function validateGeographyData(
  input: GeographyValidationInput,
  policy: GeographyValidationPolicy = {},
): GeographyValidationReport {
  const errors: GeographyValidationIssue[] = [];
  const warnings: GeographyValidationIssue[] = [];
  const allowedDuplicateAliases = policy.allowedDuplicatePlayableAliases ?? new Set();
  const records = Array.isArray(input.records) ? input.records : [];
  const geometryFeatures = Array.isArray(input.geometry?.features)
    ? input.geometry.features
    : [];
  const rawFeatures = Array.isArray(input.rawSource?.features)
    ? input.rawSource.features
    : [];
  const projectRoot = input.projectRoot ?? process.cwd();

  if (!Array.isArray(input.records) || input.records.length === 0) {
    errors.push(issue('empty-metadata', 'dataset: country metadata must be a non-empty array.'));
  }
  if (input.geometry?.type !== 'FeatureCollection') {
    errors.push(
      issue('invalid-feature-collection', 'dataset: processed geometry must be a FeatureCollection.'),
    );
  }
  if (input.rawSource?.type !== 'FeatureCollection') {
    errors.push(
      issue('invalid-raw-source', 'dataset: raw Natural Earth source must be a FeatureCollection.'),
    );
  }

  const rawById = new Map<string, NaturalEarthCountryProperties>();
  for (const feature of rawFeatures) {
    const rawId = optionalNaturalEarthString(feature.properties, 'ADM0_A3')?.toLowerCase();
    if (!rawId) {
      errors.push(
        issue('missing-source-id', 'raw geometry: Natural Earth ADM0_A3 is missing.'),
      );
      continue;
    }
    if (rawById.has(rawId)) {
      errors.push(issue('duplicate-source-id', `raw entity ${rawId}: ADM0_A3 is duplicated.`));
    }
    rawById.set(rawId, feature.properties);
  }

  const recordsById = new Map<string, CountryRecord>();
  const aliasOwners = new Map<string, Map<string, string>>();
  for (const record of records) {
    const entityId = isNonEmptyString(record?.id) ? record.id : '<missing>';
    if (!isNonEmptyString(record?.id)) {
      errors.push(issue('missing-entity-id', 'entity <missing>: stable internal ID is required.'));
    } else if (!STABLE_ID_PATTERN.test(record.id)) {
      errors.push(
        issue(
          'invalid-entity-id',
          `entity ${record.id}: stable ID must be lower-case ASCII letters, digits, underscores, or hyphens.`,
        ),
      );
    }
    if (recordsById.has(entityId)) {
      errors.push(issue('duplicate-entity-id', `entity ${entityId}: metadata ID is duplicated.`));
    } else {
      recordsById.set(entityId, record);
    }

    if (!isNonEmptyString(record?.name)) {
      errors.push(issue('missing-name', `entity ${entityId}: name must be non-empty.`));
    }
    if (!isNonEmptyString(record?.displayName)) {
      errors.push(
        issue('missing-display-name', `entity ${entityId}: displayName must be non-empty.`),
      );
    }
    validateNoRegionalIndicators(record?.name, 'name', entityId, errors);
    validateNoRegionalIndicators(record?.displayName, 'displayName', entityId, errors);
    if (!ENTITY_CATEGORIES.has(record?.category)) {
      errors.push(
        issue(
          'invalid-category',
          `entity ${entityId}: category must be country, dependency, territory, disputed, or special.`,
        ),
      );
    }
    if (!COUNTRY_STATUSES.has(record?.status)) {
      errors.push(
        issue(
          'invalid-status',
          `entity ${entityId}: status must match the supported entity categories.`,
        ),
      );
    }
    if (record?.status !== record?.category) {
      errors.push(
        issue(
          'status-category-mismatch',
          `entity ${entityId}: status ${String(record?.status)} must match category ${String(record?.category)}.`,
        ),
      );
    }
    if (typeof record?.includeInMvp !== 'boolean') {
      errors.push(
        issue('invalid-playable-flag', `entity ${entityId}: includeInMvp must be boolean.`),
      );
    }
    if (!Array.isArray(record?.playablePools)) {
      errors.push(
        issue('invalid-playable-pools', `entity ${entityId}: playablePools must be an array.`),
      );
    } else {
      const invalidPools = record.playablePools.filter((pool) => !PLAYABLE_POOL_SET.has(pool));
      if (invalidPools.length > 0) {
        errors.push(
          issue(
            'unknown-playable-pool',
            `entity ${entityId}: unsupported playablePools entries ${invalidPools.join(', ')}.`,
          ),
        );
      }
      if (
        ENTITY_CATEGORIES.has(record.category) &&
        !samePools(record.playablePools, expectedPoolsFor(record.category))
      ) {
        errors.push(
          issue(
            'playable-pool-mismatch',
            `entity ${entityId}: category ${record.category} must derive pools ${expectedPoolsFor(record.category).join(', ')}.`,
          ),
        );
      }
      if (record.includeInMvp !== (record.playablePools.length > 0)) {
        errors.push(
          issue(
            'playable-flag-pool-mismatch',
            `entity ${entityId}: includeInMvp must match whether playablePools is non-empty.`,
          ),
        );
      }
    }
    validateNoRegionalIndicators(record?.flagPath, 'flagPath', entityId, errors);
    validateNoRegionalIndicators(record?.iconPath, 'iconPath', entityId, errors);
    if (record?.flagStatus !== 'local' && record?.flagStatus !== 'fallback') {
      errors.push(
        issue(
          'invalid-flag-status',
          `entity ${entityId}: flagStatus must be local or fallback.`,
        ),
      );
    } else if (record.flagStatus === 'local') {
      validateLocalPublicAssetPath(
        record.flagPath,
        'flagPath',
        entityId,
        projectRoot,
        LOCAL_FLAG_PATH_PATTERN,
        '/assets/flags/4x3/<flag-key>.svg',
        errors,
      );
      if (!isNonEmptyString(record.flagKey)) {
        errors.push(
          issue(
            'missing-flag-key',
            `entity ${entityId}: real local flag records require flagKey.`,
          ),
        );
      } else if (record.flagPath !== `/assets/flags/4x3/${record.flagKey}.svg`) {
        errors.push(
          issue(
            'flag-key-path-mismatch',
            `entity ${entityId}: flagKey ${record.flagKey} must resolve to ${record.flagPath}.`,
          ),
        );
      }
      if (!isNonEmptyString(record.flagSource)) {
        errors.push(
          issue(
            'missing-flag-source',
            `entity ${entityId}: real local flag records require flagSource.`,
          ),
        );
      }
    } else if (record.flagStatus === 'fallback') {
      validateLocalPublicAssetPath(
        record.flagPath,
        'flagPath',
        entityId,
        projectRoot,
        CATEGORY_FALLBACK_PATH_PATTERN,
        '/assets/icons/entity-<category>.svg documented fallback',
        errors,
      );
      if (!isNonEmptyString(record.flagFallbackReason)) {
        errors.push(
          issue(
            'missing-flag-fallback-reason',
            `entity ${entityId}: category fallback flags require an explicit fallbackReason.`,
          ),
        );
      } else {
        warnings.push(
          issue(
            'documented-flag-fallback',
            `entity ${entityId}: uses documented fallback icon because ${record.flagFallbackReason}`,
          ),
        );
      }
    }
    validateLocalPublicAssetPath(
      record?.iconPath,
      'iconPath',
      entityId,
      projectRoot,
      CATEGORY_FALLBACK_PATH_PATTERN,
      '/assets/icons/entity-<category>.svg category fallback',
      errors,
    );
    if (!isNonEmptyString(record?.flagMappingRationale)) {
      errors.push(
        issue(
          'missing-flag-mapping-rationale',
          `entity ${entityId}: flag mapping requires a rationale.`,
        ),
      );
    }
    if (record?.category === 'disputed' && !isNonEmptyString(record.flagNeutralityNote)) {
      warnings.push(
        issue(
          'missing-disputed-flag-neutrality-note',
          `entity ${entityId}: disputed entity flag mapping should include a neutrality note.`,
        ),
      );
    }

    validateOptionalCode(
      record?.isoA2,
      ISO_A2_PATTERN,
      'isoA2',
      entityId,
      'be exactly two upper-case ASCII letters',
      errors,
    );
    validateOptionalCode(
      record?.isoA3,
      ISO_A3_PATTERN,
      'isoA3',
      entityId,
      'be exactly three upper-case ASCII letters',
      errors,
    );
    validateOptionalCode(
      record?.numericCode,
      NUMERIC_CODE_PATTERN,
      'numericCode',
      entityId,
      'be exactly three digits (ISO 3166-1 numeric / UN M49-compatible metadata)',
      errors,
    );

    if (!Array.isArray(record?.aliases)) {
      errors.push(issue('invalid-aliases', `entity ${entityId}: aliases must be an array.`));
    } else {
      const localAliases = new Set<string>();
      const playableAliases = [record.displayName, ...record.aliases];
      for (const alias of record.aliases) {
        validateNoRegionalIndicators(alias, 'aliases', entityId, errors);
        if (!isNonEmptyString(alias)) {
          errors.push(
            issue('empty-alias', `entity ${entityId}: aliases must contain non-empty strings.`),
          );
        }
      }

      if (record.includeInMvp) {
        for (const alias of playableAliases) {
          if (!isNonEmptyString(alias)) {
            continue;
          }
          const normalizedAlias = normalizePlayableAlias(alias);
          if (!normalizedAlias) {
            errors.push(
              issue(
                'empty-normalized-alias',
                `entity ${entityId}: alias ${JSON.stringify(alias)} normalizes to an empty value.`,
              ),
            );
            continue;
          }
          if (localAliases.has(normalizedAlias)) {
            errors.push(
              issue(
                'duplicate-local-alias',
                `entity ${entityId}: multiple playable names normalize to ${JSON.stringify(normalizedAlias)}.`,
              ),
            );
            continue;
          }
          localAliases.add(normalizedAlias);
          const owners = aliasOwners.get(normalizedAlias) ?? new Map<string, string>();
          owners.set(entityId, alias);
          aliasOwners.set(normalizedAlias, owners);
        }
      }
    }

    if (!isNonEmptyString(record?.geometryRef)) {
      errors.push(
        issue(
          'missing-geometry-reference',
          `entity ${entityId}: ${record?.includeInMvp ? 'playable entity' : 'rendered source entity'} requires a geometryRef.`,
        ),
      );
    }

    const representativePoint = record?.representativePoint;
    if (!representativePoint || typeof representativePoint !== 'object') {
      if (record?.includeInMvp) {
        errors.push(
          issue(
            'missing-representative-point',
            `entity ${entityId}: playable entity requires a representative point.`,
          ),
        );
      }
    } else if (
      !isValidLonLat({
        lon: representativePoint.lon,
        lat: representativePoint.lat,
      })
    ) {
      errors.push(
        issue(
          'invalid-representative-point',
          `entity ${entityId}: representative point must provide finite longitude then latitude within valid ranges; received [${String(representativePoint.lon)}, ${String(representativePoint.lat)}].`,
        ),
      );
    } else if (!REPRESENTATIVE_POINT_METHODS.has(representativePoint.method)) {
      errors.push(
        issue(
          'invalid-representative-point-method',
          `entity ${entityId}: unsupported representative-point method ${JSON.stringify(representativePoint.method)}.`,
        ),
      );
    }

    if (
      (record?.category === 'dependency' ||
        record?.category === 'territory' ||
        record?.category === 'disputed' ||
        record?.category === 'special') &&
      !isNonEmptyString(record?.notes)
    ) {
      errors.push(
        issue(
          'missing-status-note',
          `entity ${entityId}: ${record.category} entity requires source classification notes.`,
        ),
      );
    }
    if (!record?.naturalEarth || typeof record.naturalEarth !== 'object') {
      errors.push(
        issue('missing-natural-earth-metadata', `entity ${entityId}: naturalEarth metadata is required.`),
      );
    } else if (record.naturalEarth.adm0A3?.toLowerCase() !== entityId) {
      errors.push(
        issue(
          'natural-earth-id-mismatch',
          `entity ${entityId}: naturalEarth.adm0A3 must match the stable ID.`,
        ),
      );
    }

    const sourceProperties = rawById.get(entityId);
    if (!sourceProperties) {
      errors.push(
        issue(
          'missing-source-entity',
          `entity ${entityId}: no raw Natural Earth feature has matching ADM0_A3.`,
        ),
      );
    } else {
      const expectedStatus = normalizeNaturalEarthStatus(sourceProperties);
      if (record.status !== expectedStatus && !isNonEmptyString(record.notes)) {
        errors.push(
          issue(
            'source-status-mismatch',
            `entity ${entityId}: status ${record.status} does not match normalized Natural Earth status ${expectedStatus}; document an explicit local policy note if this is intentional.`,
          ),
        );
      }
      const sourceCodes = naturalEarthIsoMetadata(sourceProperties);
      for (const field of ['isoA2', 'isoA3', 'numericCode'] as const) {
        if (record[field] !== sourceCodes[field]) {
          errors.push(
            issue(
              'source-code-mismatch',
              `entity ${entityId}: ${field} ${JSON.stringify(record[field])} does not match source value ${JSON.stringify(sourceCodes[field])}.`,
            ),
          );
        }
      }
    }
  }

  if (input.flagOverrides) {
    for (const [entityId, override] of Object.entries(input.flagOverrides)) {
      const record = recordsById.get(entityId);
      if (!record) {
        errors.push(
          issue(
            'unknown-flag-override-entity',
            `flag override ${entityId}: no metadata entity exists for this override.`,
          ),
        );
        continue;
      }
      if (!isNonEmptyString(override.rationale)) {
        errors.push(
          issue(
            'missing-flag-override-rationale',
            `flag override ${entityId}: rationale is required.`,
          ),
        );
      }
      if (override.flagKey && override.fallbackIconPath) {
        errors.push(
          issue(
            'conflicting-flag-override',
            `flag override ${entityId}: provide either flagKey or fallbackIconPath, not both.`,
          ),
        );
      }
      if (override.flagKey && record.flagKey !== override.flagKey.toLowerCase()) {
        errors.push(
          issue(
            'flag-override-record-mismatch',
            `flag override ${entityId}: flagKey ${override.flagKey} does not match generated record flagKey ${String(record.flagKey)}.`,
          ),
        );
      }
      if (override.fallbackIconPath && record.flagPath !== override.fallbackIconPath) {
        errors.push(
          issue(
            'flag-fallback-record-mismatch',
            `flag override ${entityId}: fallbackIconPath ${override.fallbackIconPath} does not match generated record flagPath ${record.flagPath}.`,
          ),
        );
      }
      if (
        (record.category === 'disputed' || record.category === 'special') &&
        !isNonEmptyString(override.neutralityNote)
      ) {
        warnings.push(
          issue(
            'flag-override-neutrality-note',
            `flag override ${entityId}: ${record.category} entity should include a neutrality note.`,
          ),
        );
      }
    }
  }

  for (const [normalizedAlias, owners] of aliasOwners) {
    if (owners.size > 1 && !allowedDuplicateAliases.has(normalizedAlias)) {
      const ownerList = [...owners.entries()]
        .map(([entityId, alias]) => `${entityId} (${JSON.stringify(alias)})`)
        .join(', ');
      errors.push(
        issue(
          'duplicate-playable-alias',
          `playable alias ${JSON.stringify(normalizedAlias)} is shared by ${ownerList}; add an explicit policy exception only if intentional.`,
        ),
      );
    }
  }

  validateUniqueOptionalCodes(records, 'isoA2', errors);
  validateUniqueOptionalCodes(records, 'isoA3', errors);
  validateUniqueOptionalCodes(records, 'numericCode', errors);

  for (const record of records) {
    for (const [field, fallbackId] of [
      ['fallbackOwnerId', record.fallbackOwnerId],
      ['fallbackParentId', record.fallbackParentId],
      ['parentId', record.parentId],
      ['sovereignId', record.sovereignId],
    ] as const) {
      if (!fallbackId) {
        continue;
      }
      if (!recordsById.has(fallbackId)) {
        errors.push(
          issue(
            'unresolved-related-entity',
            `entity ${record.id}: ${field} ${JSON.stringify(fallbackId)} does not match an existing entity.`,
          ),
        );
      }
    }

    if (
      (record.fallbackOwnerId || record.fallbackParentId) &&
      record.playablePools.includes('countries') &&
      record.category !== 'country'
    ) {
      errors.push(
        issue(
          'fallback-enabled-in-country-pool',
          `entity ${record.id}: fallback metadata is only needed when the entity is disabled in narrower pools.`,
        ),
      );
    }
  }

  const antarctica = recordsById.get('ata');
  if (!antarctica) {
    errors.push(issue('missing-antarctica', 'entity ata: Antarctica must be present.'));
  } else {
    if (antarctica.category !== 'special') {
      errors.push(issue('antarctica-category', 'entity ata: Antarctica must use category special.'));
    }
    if (!samePools(antarctica.playablePools, ['all'])) {
      errors.push(
        issue(
          'antarctica-pool',
          'entity ata: Antarctica must be excluded from Countries and Countries + dependencies and included in All only.',
        ),
      );
    }
  }

  for (const record of records) {
    if (
      record.category === 'disputed' &&
      (
        record.playablePools.includes('countries') ||
        record.playablePools.includes('countries_dependencies') ||
        !record.playablePools.includes('all')
      )
    ) {
      errors.push(
        issue(
          'disputed-pool-policy',
          `entity ${record.id}: disputed entities must be playable only in the All pool.`,
        ),
      );
    }
    if (
      (record.category === 'dependency' || record.category === 'territory') &&
      (
        record.playablePools.includes('countries') ||
        !record.playablePools.includes('countries_dependencies') ||
        !record.playablePools.includes('all')
      )
    ) {
      errors.push(
        issue(
          'territory-pool-policy',
          `entity ${record.id}: dependencies and territories must be excluded from Countries and included in Countries + dependencies and All.`,
        ),
      );
    }
  }

  const geometryById = new Map<string, (typeof geometryFeatures)[number]>();
  let polygonCount = 0;
  let multiPolygonCount = 0;
  let ringCount = 0;
  for (const feature of geometryFeatures) {
    const propertyId = feature?.properties?.id;
    const featureId = typeof feature?.id === 'string' ? feature.id : propertyId;
    const geometryId = isNonEmptyString(featureId) ? featureId : '<missing>';

    if (!isNonEmptyString(feature?.id) || !isNonEmptyString(propertyId)) {
      errors.push(
        issue(
          'missing-geometry-id',
          `geometry ${geometryId}: both feature.id and properties.id are required.`,
        ),
      );
    } else if (feature.id !== propertyId) {
      errors.push(
        issue(
          'geometry-id-mismatch',
          `geometry ${geometryId}: feature.id ${JSON.stringify(feature.id)} differs from properties.id ${JSON.stringify(propertyId)}.`,
        ),
      );
    }

    if (geometryById.has(geometryId)) {
      errors.push(
        issue('duplicate-geometry-id', `geometry ${geometryId}: feature ID is duplicated.`),
      );
    } else {
      geometryById.set(geometryId, feature);
    }

    const record = recordsById.get(geometryId);
    if (!record) {
      errors.push(
        issue(
          'orphan-geometry',
          `geometry ${geometryId}: no metadata entity references this feature; remove it or add explicit source metadata.`,
        ),
      );
    } else {
      if (feature.properties.displayName !== record.displayName) {
        errors.push(
          issue(
            'geometry-display-name-mismatch',
            `geometry ${geometryId}: properties.displayName does not match entity metadata.`,
          ),
        );
      }
      if (feature.properties.status !== record.status) {
        errors.push(
          issue(
            'geometry-status-mismatch',
            `geometry ${geometryId}: properties.status does not match entity status ${record.status}.`,
          ),
        );
      }
      if (feature.properties.category !== record.category) {
        errors.push(
          issue(
            'geometry-category-mismatch',
            `geometry ${geometryId}: properties.category does not match entity category ${record.category}.`,
          ),
        );
      }
      if (feature.properties.includeInMvp !== record.includeInMvp) {
        errors.push(
          issue(
            'geometry-playable-mismatch',
            `geometry ${geometryId}: properties.includeInMvp does not match entity metadata.`,
          ),
        );
      }
      if (
        !Array.isArray(feature.properties.playablePools) ||
        !samePools(feature.properties.playablePools, record.playablePools)
      ) {
        errors.push(
          issue(
            'geometry-playable-pools-mismatch',
            `geometry ${geometryId}: properties.playablePools does not match entity metadata.`,
          ),
        );
      }
    }

    const geometryStats = validateGeometryCoordinates(
      feature?.geometry,
      geometryId,
      errors,
    );
    polygonCount += geometryStats.polygonCount;
    multiPolygonCount += geometryStats.multiPolygonCount;
    ringCount += geometryStats.ringCount;
  }

  for (const record of records) {
    const feature = geometryById.get(record.geometryRef);
    if (!feature) {
      errors.push(
        issue(
          'unresolved-geometry-reference',
          `entity ${record.id}: geometryRef ${JSON.stringify(record.geometryRef)} does not match an existing feature.`,
        ),
      );
      continue;
    }

    const representativePoint = record.representativePoint;
    if (
      record.includeInMvp &&
      representativePoint &&
      isValidLonLat(representativePoint)
    ) {
      try {
        if (!isPointInsideCountry(representativePoint, feature.geometry)) {
          warnings.push(
            issue(
              'representative-point-outside-geometry',
              `entity ${record.id}: representative point [${representativePoint.lon}, ${representativePoint.lat}] is outside geometry ${record.geometryRef}; verify the source label point or document an intentional multi-part placement.`,
            ),
          );
        }
      } catch {
        errors.push(
          issue(
            'representative-point-check-failed',
            `entity ${record.id}: point-in-polygon check failed for geometry ${record.geometryRef}.`,
          ),
        );
      }
    }
  }

  for (const rawId of rawById.keys()) {
    if (!recordsById.has(rawId)) {
      errors.push(
        issue(
          'orphan-source-entity',
          `raw entity ${rawId}: no processed metadata record exists.`,
        ),
      );
    }
  }

  const playableRecords = records.filter((record) => record.includeInMvp);
  const poolCounts: Record<PlayablePoolId, number> = {
    countries: records.filter((record) => record.playablePools.includes('countries')).length,
    countries_dependencies: records.filter((record) =>
      record.playablePools.includes('countries_dependencies'),
    ).length,
    all: records.filter((record) => record.playablePools.includes('all')).length,
  };
  if (records.length !== geometryFeatures.length) {
    errors.push(
      issue(
        'metadata-geometry-count-mismatch',
        `dataset: ${records.length} metadata records differ from ${geometryFeatures.length} geometry features.`,
      ),
    );
  }
  if (input.manifest?.categoryId !== 'countries') {
    errors.push(
      issue('invalid-category-id', 'manifest: categoryId must remain the stable value countries.'),
    );
  }
  if (input.manifest?.featureCount !== records.length) {
    errors.push(
      issue(
        'manifest-feature-count-mismatch',
        `manifest: featureCount ${String(input.manifest?.featureCount)} differs from ${records.length} metadata records.`,
      ),
    );
  }
  if (input.manifest?.includedInMvpCount !== playableRecords.length) {
    errors.push(
      issue(
        'manifest-playable-count-mismatch',
        `manifest: includedInMvpCount ${String(input.manifest?.includedInMvpCount)} differs from ${playableRecords.length} playable entities.`,
      ),
    );
  }
  for (const pool of PLAYABLE_POOLS) {
    if (input.manifest?.poolCounts?.[pool] !== poolCounts[pool]) {
      errors.push(
        issue(
          'manifest-pool-count-mismatch',
          `manifest: poolCounts.${pool} ${String(input.manifest?.poolCounts?.[pool])} differs from ${poolCounts[pool]} records.`,
        ),
      );
    }
  }

  if (!Array.isArray(input.manifest?.generatedFiles) || input.manifest.generatedFiles.length === 0) {
    errors.push(
      issue('missing-generated-files', 'manifest: generatedFiles must list app-ready output files and byte sizes.'),
    );
  }

  const excludedIds = new Set(
    Array.isArray(input.manifest?.excludedFromMvp)
      ? input.manifest.excludedFromMvp.map((record) => record.id)
      : [],
  );
  for (const record of records) {
    if (!record.includeInMvp && !excludedIds.has(record.id)) {
      errors.push(
        issue(
          'manifest-missing-exclusion',
          `entity ${record.id}: non-playable entity is absent from manifest.excludedFromMvp.`,
        ),
      );
    }
    if (record.includeInMvp && excludedIds.has(record.id)) {
      errors.push(
        issue(
          'manifest-unexpected-exclusion',
          `entity ${record.id}: playable entity is incorrectly listed in manifest.excludedFromMvp.`,
        ),
      );
    }
  }

  if (!SOURCE_SHA256_PATTERN.test(input.manifest?.source?.sha256 ?? '')) {
    errors.push(
      issue('invalid-source-checksum', 'manifest: source.sha256 must be 64 lower-case hex characters.'),
    );
  } else if (input.manifest.source.sha256 !== input.rawSourceSha256) {
    errors.push(
      issue(
        'source-checksum-mismatch',
        `manifest: source.sha256 ${input.manifest.source.sha256} differs from the current raw-source checksum ${input.rawSourceSha256}.`,
      ),
    );
  }

  const limitations = Array.isArray(input.manifest?.limitations)
    ? input.manifest.limitations
    : [];
  if (!limitations.some((limitation) => /microstate|small island/i.test(limitation))) {
    errors.push(
      issue(
        'missing-microstate-policy',
        'manifest: limitations must document microstate/small-island coverage or click handling.',
      ),
    );
  }
  if (!limitations.some((limitation) => /1:10m|10m/i.test(limitation))) {
    errors.push(
      issue(
        'missing-detail-policy',
        'manifest: limitations must document the 1:10m source/detail policy.',
      ),
    );
  }

  validateFlagSourceManifest(
    input.flagSourceManifest,
    records,
    projectRoot,
    errors,
    warnings,
  );
  if (input.requireFlagDocumentation) {
    validateFlagDocumentation(projectRoot, errors);
  }
  validateNoBulkFlagImports(projectRoot, errors);

  const dependencies = {
    ...input.packageJson?.dependencies,
    ...input.packageJson?.devDependencies,
  };
  for (const dependencyName of Object.keys(dependencies)) {
    if (FLAG_API_DEPENDENCY_PATTERN.test(dependencyName)) {
      errors.push(
        issue(
          'external-flag-api-dependency',
          `package dependency ${dependencyName} looks like an external flag/icon package; Prompt 005B requires local assets or approved local fallbacks.`,
        ),
      );
    }
    if (/wikipedia|wikimedia/i.test(dependencyName)) {
      errors.push(
        issue(
          'runtime-wikipedia-dependency',
          `package dependency ${dependencyName} looks like a runtime Wikipedia/Wikimedia dependency; Wikipedia may be reference-only.`,
        ),
      );
    }
  }

  return {
    errors,
    warnings,
    stats: {
      entityCount: records.length,
      playableEntityCount: playableRecords.length,
      geometryCount: geometryFeatures.length,
      polygonCount,
      multiPolygonCount,
      ringCount,
      poolCounts,
    },
  };
}
