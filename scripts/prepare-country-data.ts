import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Feature, FeatureCollection } from 'geojson';

import { uniqueNormalizedAliases } from './lib/geography-data-normalization';
import flagOverrides from '../src/data/flags/flag-overrides.json';
import {
  FLAG_ASSET_DIRECTORY,
  resolveFlagForEntity,
} from '../src/data/flags/resolveFlag';
import type { FlagOverride } from '../src/data/flags/flag-types';
import {
  describeNaturalEarthStatus,
  naturalEarthIsoMetadata,
  normalizeNaturalEarthCategory,
  optionalNaturalEarthString,
  type NaturalEarthCountryProperties,
} from './lib/natural-earth-country';
import type {
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
  GeographyEntityCategory,
  PlayablePoolId,
} from '../src/data/types';

interface SourceProperties extends NaturalEarthCountryProperties {
  [key: string]: unknown;
}

interface EntityOverride {
  category?: GeographyEntityCategory;
  fallbackOwnerId?: string;
  fallbackParentId?: string;
  notes?: string;
}

interface SourceRow {
  id: string;
  properties: SourceProperties;
  geometry: CountryGeometry;
  category: GeographyEntityCategory;
  override?: EntityOverride;
}

type CoordinatePosition = [number, number, ...number[]];

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const defaultSource = resolve(
  projectRoot,
  'src/data/raw/natural-earth-5.1.1-10m/ne_10m_admin_0_countries.geojson',
);
const sourcePath = resolve(process.argv[2] ?? defaultSource);
const overridePath = resolve(projectRoot, 'src/data/overrides/geography-entity-overrides.json');
const outputDirectory = resolve(projectRoot, 'src/data/processed');
const geometryOutput = resolve(outputDirectory, 'countries.geojson');
const metadataOutput = resolve(outputDirectory, 'countries.json');
const manifestOutput = resolve(outputDirectory, 'country-manifest.json');
const flagAssetDirectory = resolve(projectRoot, `public${FLAG_ASSET_DIRECTORY}`);

function requiredString(properties: SourceProperties, key: string): string {
  const value = optionalNaturalEarthString(properties, key);
  if (!value) {
    throw new Error(`Natural Earth feature is missing ${key}.`);
  }
  return value;
}

function requiredNumber(properties: SourceProperties, key: string): number {
  const value = properties[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Natural Earth feature is missing numeric ${key}.`);
  }
  return value;
}

function relativeProjectPath(path: string): string {
  return relative(projectRoot, path);
}

function playablePoolsFor(category: GeographyEntityCategory): PlayablePoolId[] {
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

function optionalLowerId(value: string | undefined): string | undefined {
  return value ? value.toLowerCase() : undefined;
}

function roundCoordinate(value: number): number {
  return Math.round(value * 100_000) / 100_000;
}

function roundPosition(position: CoordinatePosition): CoordinatePosition {
  const [lon, lat, ...rest] = position;
  return [roundCoordinate(lon), roundCoordinate(lat), ...rest];
}

function roundGeometry(geometry: CountryGeometry): CountryGeometry {
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geometry.coordinates.map((ring) =>
        ring.map((position) => roundPosition(position as CoordinatePosition)),
      ),
    };
  }

  return {
    type: 'MultiPolygon',
    coordinates: geometry.coordinates.map((polygon) =>
      polygon.map((ring) =>
        ring.map((position) => roundPosition(position as CoordinatePosition)),
      ),
    ),
  };
}

function uniqueNotes(notes: Array<string | undefined>): string | undefined {
  const filtered = notes
    .filter((note): note is string => Boolean(note?.trim()))
    .map((note) => note.trim());
  return filtered.length > 0 ? [...new Set(filtered)].join(' ') : undefined;
}

function normalizeOverride(value: unknown): Record<string, EntityOverride> {
  if (!value || typeof value !== 'object') {
    return {};
  }

  const normalized: Record<string, EntityOverride> = {};
  for (const [id, override] of Object.entries(value)) {
    if (!override || typeof override !== 'object') {
      continue;
    }
    const candidate = override as Record<string, unknown>;
    normalized[id.toLowerCase()] = {
      category: typeof candidate.category === 'string'
        ? candidate.category as GeographyEntityCategory
        : undefined,
      fallbackOwnerId: optionalLowerId(
        typeof candidate.fallbackOwnerId === 'string'
          ? candidate.fallbackOwnerId
          : undefined,
      ),
      fallbackParentId: optionalLowerId(
        typeof candidate.fallbackParentId === 'string'
          ? candidate.fallbackParentId
          : undefined,
      ),
      notes: typeof candidate.notes === 'string' ? candidate.notes : undefined,
    };
  }
  return normalized;
}

function generatedFileEntries(
  geometryText: string,
  metadataText: string,
  manifestText: string,
): Array<{ path: string; bytes: number }> {
  return [
    {
      path: relativeProjectPath(geometryOutput),
      bytes: Buffer.byteLength(geometryText),
    },
    {
      path: relativeProjectPath(metadataOutput),
      bytes: Buffer.byteLength(metadataText),
    },
    {
      path: relativeProjectPath(manifestOutput),
      bytes: Buffer.byteLength(manifestText),
    },
  ];
}

function readAvailableFlagKeys(): Set<string> {
  if (!existsSync(flagAssetDirectory)) {
    throw new Error(
      `Flag asset directory does not exist: ${flagAssetDirectory}. Run npm run import:flags first.`,
    );
  }

  return new Set(
    readdirSync(flagAssetDirectory)
      .filter((fileName) => fileName.endsWith('.svg'))
      .map((fileName) => fileName.replace(/\.svg$/, '')),
  );
}

const sourceText = readFileSync(sourcePath, 'utf8');
const source = JSON.parse(sourceText) as FeatureCollection<CountryGeometry, SourceProperties>;
const overrides = normalizeOverride(JSON.parse(readFileSync(overridePath, 'utf8')));
const availableFlagKeys = readAvailableFlagKeys();
const flagMappingOverrides = flagOverrides as Record<string, FlagOverride>;

if (source.type !== 'FeatureCollection' || !Array.isArray(source.features)) {
  throw new Error('Natural Earth source must be a GeoJSON FeatureCollection.');
}

const rows: SourceRow[] = [];
const seenIds = new Set<string>();

for (const sourceFeature of source.features) {
  const geometryType: string = sourceFeature.geometry.type;
  if (geometryType !== 'Polygon' && geometryType !== 'MultiPolygon') {
    throw new Error(`Unsupported geometry type: ${geometryType}`);
  }

  const properties = sourceFeature.properties;
  const id = requiredString(properties, 'ADM0_A3').toLowerCase();
  if (seenIds.has(id)) {
    throw new Error(`Duplicate country ID: ${id}`);
  }
  seenIds.add(id);

  const override = overrides[id];
  rows.push({
    id,
    properties,
    geometry: roundGeometry(sourceFeature.geometry),
    category: override?.category ?? normalizeNaturalEarthCategory(properties),
    override,
  });
}

const sovereignCodeToCountryId = new Map<string, string>();
for (const row of rows) {
  if (row.category !== 'country') {
    continue;
  }
  for (const code of [
    optionalNaturalEarthString(row.properties, 'SOV_A3'),
    optionalNaturalEarthString(row.properties, 'ADM0_A3'),
    optionalNaturalEarthString(row.properties, 'BRK_A3'),
  ]) {
    if (code && code !== '-99') {
      sovereignCodeToCountryId.set(code, row.id);
    }
  }
}

const records: CountryRecord[] = [];
const features: Array<Feature<CountryGeometry, CountryFeatureProperties>> = [];

for (const row of rows) {
  const { id, properties, category, override } = row;
  const displayName = optionalNaturalEarthString(properties, 'NAME_EN')
    ?? requiredString(properties, 'NAME');
  const sourceType = optionalNaturalEarthString(properties, 'TYPE');
  const sourceSovA3 = optionalNaturalEarthString(properties, 'SOV_A3');
  const sourceBrkA3 = optionalNaturalEarthString(properties, 'BRK_A3');
  const sourceOwnerId = sourceSovA3 ? sovereignCodeToCountryId.get(sourceSovA3) : undefined;
  const sourceOwnerDifferentFromSelf = sourceOwnerId && sourceOwnerId !== id
    ? sourceOwnerId
    : undefined;
  const playablePools = playablePoolsFor(category);
  const fallbackOwnerId = override?.fallbackOwnerId ?? sourceOwnerDifferentFromSelf;
  const fallbackParentId = override?.fallbackParentId;
  const isoMetadata = naturalEarthIsoMetadata(properties);
  const sourceNotes = describeNaturalEarthStatus(properties);
  const notes = uniqueNotes([sourceNotes, override?.notes]);
  const flagResolution = resolveFlagForEntity(
    {
      id,
      isoA2: isoMetadata.isoA2,
      displayName,
      category,
    },
    {
      availableFlagKeys,
      overrides: flagMappingOverrides,
    },
  );

  records.push({
    id,
    ...isoMetadata,
    name: requiredString(properties, 'ADMIN'),
    displayName,
    aliases: uniqueNormalizedAliases(
      [
        optionalNaturalEarthString(properties, 'ADMIN'),
        optionalNaturalEarthString(properties, 'NAME_LONG'),
        optionalNaturalEarthString(properties, 'FORMAL_EN'),
        optionalNaturalEarthString(properties, 'BRK_NAME'),
      ],
      displayName,
    ),
    continent: optionalNaturalEarthString(properties, 'CONTINENT'),
    region: optionalNaturalEarthString(properties, 'REGION_UN'),
    subregion: optionalNaturalEarthString(properties, 'SUBREGION'),
    category,
    status: category,
    includeInMvp: playablePools.length > 0,
    playablePools,
    parentId: fallbackParentId ?? sourceOwnerDifferentFromSelf,
    sovereignId: sourceOwnerDifferentFromSelf,
    fallbackOwnerId,
    fallbackParentId,
    naturalEarth: {
      adm0A3: requiredString(properties, 'ADM0_A3'),
      sovA3: sourceSovA3,
      brkA3: sourceBrkA3,
      type: sourceType,
      admin: optionalNaturalEarthString(properties, 'ADMIN'),
      nameLong: optionalNaturalEarthString(properties, 'NAME_LONG'),
    },
    representativePoint: {
      lon: requiredNumber(properties, 'LABEL_X'),
      lat: requiredNumber(properties, 'LABEL_Y'),
      method: 'source-label',
    },
    geometryRef: id,
    flagPath: flagResolution.flagPath,
    iconPath: flagResolution.iconPath,
    flagStatus: flagResolution.flagStatus,
    flagKey: flagResolution.flagKey,
    flagSource: flagResolution.flagSource,
    flagFallbackReason: flagResolution.flagFallbackReason,
    flagMappingRationale: flagResolution.flagMappingRationale,
    flagNeutralityNote: flagResolution.flagNeutralityNote,
    notes,
  });

  features.push({
    type: 'Feature',
    id,
    properties: {
      id,
      displayName,
      category,
      status: category,
      includeInMvp: playablePools.length > 0,
      playablePools,
    },
    geometry: row.geometry,
  });
}

records.sort((left, right) => left.displayName.localeCompare(right.displayName));

const processedGeometry: FeatureCollection<CountryGeometry, CountryFeatureProperties> = {
  type: 'FeatureCollection',
  features,
};
const poolCounts: Record<PlayablePoolId, number> = {
  countries: records.filter((record) => record.playablePools.includes('countries')).length,
  countries_dependencies: records.filter((record) =>
    record.playablePools.includes('countries_dependencies'),
  ).length,
  all: records.filter((record) => record.playablePools.includes('all')).length,
};
const includedCount = records.filter((record) => record.includeInMvp).length;
const geometryText = `${JSON.stringify(processedGeometry)}\n`;
const metadataText = `${JSON.stringify(records, null, 2)}\n`;
const manifestBase = {
  categoryId: 'countries' as const,
  source: {
    name: 'Natural Earth Admin 0 – Countries',
    version: '5.1.1',
    scale: '1:10m',
    url: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/',
    snapshotUrl:
      'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_admin_0_countries.geojson',
    license: 'Public domain',
    boundaryPerspective: 'Natural Earth de facto boundaries',
    sha256: createHash('sha256').update(sourceText).digest('hex'),
  },
  featureCount: features.length,
  includedInMvpCount: includedCount,
  poolCounts,
  excludedFromMvp: records
    .filter((record) => !record.includeInMvp)
    .map((record) => ({ id: record.id, displayName: record.displayName })),
  generatedFiles: [] as Array<{ path: string; bytes: number }>,
  limitations: [
    'The 1:10m scale materially improves Pacific, Caribbean, microstate, island, and dependency coverage compared with 1:110m, but it is still a generalized cartographic source.',
    'The source uses de facto boundaries and includes dependencies, territories, disputed entities, leases, and Antarctica.',
    'Representative points use Natural Earth label coordinates and local generated small-place click targets.',
    'Flags are local static SVG assets from flag-icons 7.5.0 when reliable; documented category fallback icons are used only when no reliable entity-specific flag asset is available.',
  ],
};
let manifestText = `${JSON.stringify(manifestBase, null, 2)}\n`;
let manifest = {
  ...manifestBase,
  generatedFiles: generatedFileEntries(geometryText, metadataText, manifestText),
};
manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
manifest = {
  ...manifest,
  generatedFiles: generatedFileEntries(geometryText, metadataText, manifestText),
};
manifestText = `${JSON.stringify(manifest, null, 2)}\n`;

mkdirSync(dirname(geometryOutput), { recursive: true });
writeFileSync(geometryOutput, geometryText);
writeFileSync(metadataOutput, metadataText);
writeFileSync(manifestOutput, manifestText);

console.log(`Prepared ${features.length} Admin-0 features.`);
console.log(`Countries pool: ${poolCounts.countries} entities.`);
console.log(`Countries + dependencies pool: ${poolCounts.countries_dependencies} entities.`);
console.log(`All pool: ${poolCounts.all} entities.`);
console.log(`Real local flags: ${records.filter((record) => record.flagStatus === 'local').length} entities.`);
console.log(`Documented flag fallbacks: ${records.filter((record) => record.flagStatus === 'fallback').length} entities.`);
console.log(`Wrote ${geometryOutput}`);
console.log(`Wrote ${metadataOutput}`);
console.log(`Wrote ${manifestOutput}`);
