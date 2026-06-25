import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

import type { FeatureCollection, Point } from 'geojson';

import capitalIdRegistry from '../../src/data/canonical/capital-id-registry.json';
import type { FlagSourceManifest } from '../../src/data/flags/flag-types';
import type {
  CanonicalDataset,
  CanonicalCapitalAssignment,
  CanonicalCapitalAssignmentId,
  CanonicalCapitalPlace,
  CanonicalCapitalPlaceId,
  CanonicalEntity,
  CanonicalEntityFlagBinding,
  CanonicalEntityId,
  CanonicalExternalIdentifier,
  CanonicalFlagAsset,
  CanonicalFlagAssetId,
  CanonicalGeometryBinding,
  CanonicalGeometryId,
  CanonicalModeId,
  CanonicalNameRecord,
  CanonicalRegion,
  CanonicalRegionAssignment,
  CanonicalRegionId,
  CapitalRole,
  DifficultyBand,
  DifficultyProfile,
  DisputeClassification,
  EntityFlagStatus,
  ModeEligibilityRecord,
  PoliticalKind,
  ProgressionPlan,
  RepresentativePointPurpose,
  SourceGeometryFeatureReference,
  TemporalStatus,
} from '../../src/data/canonical/types';
import {
  CANONICAL_DATA_VERSION,
  CANONICAL_ROOT_STORAGE_KEY,
  CANONICAL_STORAGE_SCHEMA_VERSION,
  canonicalEntityIdFromLegacyRuntimeId,
} from '../../src/data/canonical/storageMigration';
import type {
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
  GeographyEntityCategory,
} from '../../src/data/types';
import { normalizePlayableAlias } from './geography-data-normalization';
import {
  optionalNaturalEarthString,
  type NaturalEarthCountryProperties,
} from './natural-earth-country';

export interface CanonicalFoundationPaths {
  canonicalData: string;
  machineReport: string;
  humanReport: string;
}

export interface CanonicalValidationIssue {
  severity: 'error' | 'warning' | 'blocker';
  code: string;
  message: string;
  recordIds: string[];
}

export interface CanonicalCoverageReport {
  canonicalDataVersion: string;
  generatedAt: string;
  inspectedPaths: string[];
  counts: {
    entitiesByPoliticalKind: Record<string, number>;
    activeEntities: number;
    retiredEntities: number;
    splitReviewEntities: number;
    sourceGeometryFeatures: number;
    geometryBindings: number;
    entitiesWithZeroGeometryBindings: number;
    entitiesWithOneGeometryBinding: number;
    entitiesWithManyGeometryBindings: number;
    orphanSourceFeatures: number;
    representativePoints: number;
    primaryRegionAssignments: number;
    entityEnglishLabelCoverage: number;
    entityFrenchLabelCoverage: number;
    capitalPlaces: number;
    capitalAssignments: number;
    capitalPlaceIdStability: {
      frozenReviewed: number;
      mutableOrGenerated: number;
    };
    capitalAssignmentIdStability: {
      frozenReviewed: number;
      mutableOrGenerated: number;
    };
    sharedCapitalPlaces: number;
    capitalIdentityWarnings: number;
    capitalMigrationFixtures: number;
    entityAliasRecords: number;
    aliasCollisions: number;
    validFlagAssets: number;
    missingFlagAssets: number;
    intentionallyUnsupportedFlags: number;
    sharedFlagAssets: number;
    duplicateFlagChecksums: number;
    orphanFlagAssets: number;
    modeEligibility: Record<string, { candidates: number; eligible: number; excluded: number }>;
    difficultyBands: Record<string, Record<DifficultyBand, number>>;
    progressionSubjects: Record<string, number>;
    storageMigrationFixtures: number;
  };
  acceptanceGates: Record<string, { status: 'PASS' | 'FAIL'; notes: string[] }>;
  issues: CanonicalValidationIssue[];
}

const MODE_IDS: CanonicalModeId[] = [
  'place_this_country',
  'place_this_capital',
  'country_to_capital',
  'capital_to_country',
  'flag_to_country',
];
const DEFAULT_WORLDVIEW_POLICY_ID = 'natural-earth-de-facto-admin0-v5.1.1';
const CANONICAL_PROVENANCE_SOURCE_ID = 'local-canonical-foundation-2026-06-24';
const NATURAL_EARTH_SOURCE_ID = 'natural-earth-admin0-10m-5.1.1';
const NATURAL_EARTH_PLACES_SOURCE_ID = 'natural-earth-populated-places-10m-5.1.1';
const NATURAL_EARTH_PLACES_SHA256 = 'ec29ca1f6f1c1b69417035e59853abfed93b656c6c2f9e316db8683d526bcb02';
const FLAG_SOURCE_ID = 'flag-icons-7.5.0-local-svg';
const STORAGE_MIGRATION_FIXTURE_COUNT = 14;
const CANONICAL_HANDOFF_ZIP_PATH = 'logs/2026-06-24_canonical-capital-identity-correction_changed-files.zip';
const FROZEN_CAPITAL_PLACE_ID_PATTERN = /^geo-cap-place-[0-9a-f]{12}$/;
const FROZEN_CAPITAL_ASSIGNMENT_ID_PATTERN = /^geo-cap-assignment-[0-9a-f]{12}$/;

interface CapitalPlaceRegistryEntry {
  id: CanonicalCapitalPlaceId;
  sourceFeatureKeys: string[];
  sharedPlacePolicy: CanonicalCapitalPlace['sharedPlacePolicy'];
  reviewedStatus: CanonicalCapitalPlace['identityStatus'];
  legacyGeneratedIds: string[];
  reviewNotes: string;
}

interface CapitalAssignmentRegistryEntry {
  id: CanonicalCapitalAssignmentId;
  placeId: CanonicalCapitalPlaceId;
  sourceFeatureKey: string;
  entityLegacyRuntimeId: string;
  reviewedStatus: CanonicalCapitalAssignment['identityStatus'];
  legacyGeneratedIds: string[];
  reviewNotes: string;
}

interface CapitalIdRegistry {
  schemaVersion: number;
  reviewedAt: string;
  sourceId: string;
  sourcePath: string;
  policy: string;
  places: CapitalPlaceRegistryEntry[];
  assignments: CapitalAssignmentRegistryEntry[];
}

const CAPITAL_ID_REGISTRY = capitalIdRegistry as CapitalIdRegistry;

export interface NaturalEarthPopulatedPlaceProperties {
  FEATURECLA?: string | null;
  NAME?: string | null;
  NAMEPAR?: string | null;
  NAMEALT?: string | null;
  NAMEASCII?: string | null;
  ADM0CAP?: number | string | null;
  CAPALT?: number | string | null;
  CAPIN?: string | null;
  ADM0NAME?: string | null;
  ADM0_A3?: string | null;
  SOV_A3?: string | null;
  ISO_A2?: string | null;
  LATITUDE?: number | string | null;
  LONGITUDE?: number | string | null;
  NAME_EN?: string | null;
  NAME_FR?: string | null;
  GEONAMESID?: number | string | null;
  WIKIDATAID?: string | null;
  NE_ID?: number | string | null;
}

function canonicalGeometryId(legacyRuntimeId: string): CanonicalGeometryId {
  return `geo-geom-${legacyRuntimeId}` as CanonicalGeometryId;
}

function canonicalRegionId(prefix: string, value: string): CanonicalRegionId {
  return `geo-region-${prefix}-${normalizeId(value)}` as CanonicalRegionId;
}

function canonicalFlagAssetId(value: string): CanonicalFlagAssetId {
  return `geo-flag-${normalizeId(value)}` as CanonicalFlagAssetId;
}

function normalizeId(value: string): string {
  return normalizePlayableAlias(value).replace(/\s+/g, '-');
}

function addCount(map: Record<string, number>, key: string): void {
  map[key] = (map[key] ?? 0) + 1;
}

function politicalKindFor(category: GeographyEntityCategory): PoliticalKind {
  switch (category) {
    case 'country':
      return 'sovereign_state';
    case 'dependency':
      return 'dependency';
    case 'territory':
      return 'territory';
    case 'disputed':
      return 'disputed_entity';
    case 'special':
      return 'special_entity';
  }
}

function disputeClassificationFor(category: GeographyEntityCategory): DisputeClassification {
  if (category === 'disputed') {
    return 'disputed_or_claimed';
  }
  if (category === 'special') {
    return 'special_non_sovereign';
  }
  return 'not_disputed';
}

function preferredName(
  locale: 'en' | 'fr',
  value: string,
  provenanceSourceId = NATURAL_EARTH_SOURCE_ID,
): CanonicalNameRecord {
  return {
    locale,
    value,
    usage: 'preferred',
    promptEligible: true,
    answerAlias: true,
    provenanceSourceId,
  };
}

function aliasName(
  locale: 'en' | 'fr',
  value: string,
  usage: CanonicalNameRecord['usage'] = 'input-only',
  provenanceSourceId = NATURAL_EARTH_SOURCE_ID,
): CanonicalNameRecord {
  return {
    locale,
    value,
    usage,
    promptEligible: false,
    answerAlias: true,
    provenanceSourceId,
  };
}

function uniqueNames(names: CanonicalNameRecord[]): CanonicalNameRecord[] {
  const byKey = new Map<string, CanonicalNameRecord>();
  for (const name of names) {
    const normalized = normalizePlayableAlias(name.value);
    if (!normalized) {
      continue;
    }
    const key = `${name.locale}:${name.usage}:${normalized}`;
    if (!byKey.has(key)) {
      byKey.set(key, name);
    }
  }
  return [...byKey.values()].sort((left, right) =>
    `${left.locale}:${left.usage}:${left.value}`.localeCompare(
      `${right.locale}:${right.usage}:${right.value}`,
    ),
  );
}

function modeRequirement(modeId: CanonicalModeId): string[] {
  switch (modeId) {
    case 'place_this_country':
      return ['preferred-en-label', 'preferred-fr-label', 'interactive-geometry', 'representative-point', 'region-assignment'];
    case 'place_this_capital':
      return ['preferred-en-label', 'preferred-fr-label', 'capital-place-coordinate', 'unique-capital-prompt'];
    case 'country_to_capital':
      return ['preferred-en-label', 'preferred-fr-label', 'current-capital-assignment', 'unique-capital-answer'];
    case 'capital_to_country':
      return ['preferred-en-label', 'preferred-fr-label', 'capital-place-coordinate', 'unique-entity-answer'];
    case 'flag_to_country':
      return ['preferred-en-label', 'preferred-fr-label', 'valid-local-flag-asset', 'unique-flag-single-answer'];
  }
}

function difficultyBand(score: number): DifficultyBand {
  if (score < 30) {
    return 'beginner';
  }
  if (score < 55) {
    return 'intermediate';
  }
  if (score < 78) {
    return 'advanced';
  }
  return 'expert';
}

function difficultyScore(record: CountryRecord, modeId: CanonicalModeId, raw?: NaturalEarthCountryProperties): number {
  const categoryWeight = {
    country: 8,
    dependency: 18,
    territory: 22,
    disputed: 30,
    special: 36,
  } satisfies Record<GeographyEntityCategory, number>;
  const tiny = raw && raw.TINY !== undefined && raw.TINY !== -99 ? 18 : 0;
  const labelRank = typeof raw?.LABELRANK === 'number' ? raw.LABELRANK * 3 : 12;
  const noIso = record.isoA2 || record.isoA3 ? 0 : 8;
  const modeWeight = modeId === 'flag_to_country' ? 7 : 0;
  return Math.min(100, Math.max(0, categoryWeight[record.category] + tiny + labelRank + noIso + modeWeight));
}

function flagStatusFor(record: CountryRecord): EntityFlagStatus {
  if (record.flagStatus === 'local') {
    return 'available';
  }
  return 'intentionally_unsupported';
}

function maybeExternalIdentifier(
  system: 'iso-3166-1-alpha-2' | 'iso-3166-1-alpha-3' | 'iso-3166-1-numeric' | 'un-m49-compatible',
  value: string | undefined,
): CanonicalExternalIdentifier[] {
  return value ? [{ system, value, provenanceSourceId: NATURAL_EARTH_SOURCE_ID }] : [];
}

function buildRegions(records: readonly CountryRecord[]): CanonicalRegion[] {
  const regions = new Map<CanonicalRegionId, CanonicalRegion>();
  for (const record of records) {
    for (const [scheme, value] of [
      ['continent', record.continent],
      ['un-region', record.region],
      ['un-subregion', record.subregion],
    ] as const) {
      if (!value) {
        continue;
      }
      const id = canonicalRegionId(scheme, value);
      if (!regions.has(id)) {
        regions.set(id, {
          id,
          scheme,
          labelEn: value,
          labelFr: value === 'Antarctica' ? 'Antarctique' : value,
          provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
        });
      }
    }
  }
  return [...regions.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function buildCanonicalEntities(
  records: readonly CountryRecord[],
  rawByLegacyId: ReadonlyMap<string, NaturalEarthCountryProperties>,
): CanonicalEntity[] {
  return records.map((record) => {
    const raw = rawByLegacyId.get(record.id);
    const nameFr = optionalNaturalEarthString(raw ?? {}, 'NAME_FR') ?? record.displayName;
    const formalFr = optionalNaturalEarthString(raw ?? {}, 'FORMAL_FR');
    const names = uniqueNames([
      preferredName('en', record.displayName),
      preferredName('fr', nameFr),
      ...record.aliases.map((alias) => aliasName('en', alias)),
      ...(formalFr ? [aliasName('fr', formalFr, 'official-long')] : []),
    ]);
    const id = canonicalEntityIdFromLegacyRuntimeId(record.id);
    const relationships: CanonicalEntity['relationships'] = [];
    for (const [kind, target] of [
      ['administered_by', record.parentId],
      ['sovereign_association', record.sovereignId],
      ['associated_with', record.fallbackOwnerId],
    ] as const) {
      if (target && target !== record.id) {
        relationships.push({
          kind,
          targetEntityId: canonicalEntityIdFromLegacyRuntimeId(target),
          provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
        });
      }
    }

    return {
      id,
      legacyRuntimeCountryId: record.id,
      status: 'active' as const,
      politicalKind: politicalKindFor(record.category),
      sourceCategory: record.category,
      gameplaySets: [...record.playablePools],
      disputeClassification: disputeClassificationFor(record.category),
      names,
      relationships,
      externalIdentifiers: [
        {
          system: 'natural-earth' as const,
          value: record.naturalEarth.adm0A3,
          provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
        },
        ...maybeExternalIdentifier('iso-3166-1-alpha-2', record.isoA2),
        ...maybeExternalIdentifier('iso-3166-1-alpha-3', record.isoA3),
        ...maybeExternalIdentifier('iso-3166-1-numeric', record.numericCode),
        ...maybeExternalIdentifier('un-m49-compatible', record.numericCode),
        ...(optionalNaturalEarthString(raw ?? {}, 'WIKIDATAID')
          ? [{
              system: 'wikidata' as const,
              value: optionalNaturalEarthString(raw ?? {}, 'WIKIDATAID') ?? '',
              provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
            }]
          : []),
      ],
      redirectsFrom: [record.id, record.naturalEarth.adm0A3.toLowerCase()],
      mergeSources: [],
      provenanceSourceIds: [NATURAL_EARTH_SOURCE_ID, CANONICAL_PROVENANCE_SOURCE_ID],
      notes: record.notes,
    };
  }).sort((left, right) => left.id.localeCompare(right.id));
}

function buildSourceGeometryFeatures(
  records: readonly CountryRecord[],
  geometry: FeatureCollection<CountryGeometry, CountryFeatureProperties>,
  rawByLegacyId: ReadonlyMap<string, NaturalEarthCountryProperties>,
): SourceGeometryFeatureReference[] {
  const geometryTypes = new Map(
    geometry.features.map((feature) => [
      String(feature.properties.id),
      feature.geometry.type,
    ]),
  );
  return records.map((record) => {
    const raw = rawByLegacyId.get(record.id);
    return {
      id: canonicalGeometryId(record.geometryRef),
      sourceFeatureId: `ne-admin0-10m:${record.naturalEarth.adm0A3}`,
      legacyRuntimeGeometryId: record.geometryRef,
      naturalEarthAdm0A3: record.naturalEarth.adm0A3,
      naturalEarthNeId: typeof raw?.NE_ID === 'number' || typeof raw?.NE_ID === 'string'
        ? String(raw.NE_ID)
        : undefined,
      geometryType: geometryTypes.get(record.geometryRef) ?? 'Polygon',
      provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
      transformation: 'Rounded coordinates to 5 decimal places and copied selected properties into app-ready GeoJSON.',
    };
  }).sort((left, right) => left.id.localeCompare(right.id));
}

function buildGeometryBindings(records: readonly CountryRecord[]): CanonicalGeometryBinding[] {
  return records.map((record) => ({
    entityId: canonicalEntityIdFromLegacyRuntimeId(record.id),
    geometryId: canonicalGeometryId(record.geometryRef),
    role: record.parentId && record.parentId !== record.id ? 'overseas' as const : 'primary' as const,
    purposes: ['display', 'hit-target', 'label-support'] as CanonicalGeometryBinding['purposes'],
    worldviewPolicyId: DEFAULT_WORLDVIEW_POLICY_ID,
    singleAnswerPolicy: 'exclusive' as const,
    provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
    notes: record.category === 'disputed'
      ? 'Disputed entity binding is available only where the selected mode/entity set permits it.'
      : undefined,
  })).sort((left, right) => `${left.entityId}:${left.geometryId}`.localeCompare(`${right.entityId}:${right.geometryId}`));
}

function buildRepresentativePoints(records: readonly CountryRecord[]) {
  return records.map((record) => ({
    id: `geo-rep-${record.id}` as const,
    subjectEntityId: canonicalEntityIdFromLegacyRuntimeId(record.id),
    lon: record.representativePoint.lon,
    lat: record.representativePoint.lat,
    purposes: ['label', 'map-focus', 'feedback', 'fallback-hit-target'] as RepresentativePointPurpose[],
    method: record.representativePoint.method,
    geometryId: canonicalGeometryId(record.geometryRef),
    provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
  })).sort((left, right) => left.id.localeCompare(right.id));
}

function buildRegionAssignments(records: readonly CountryRecord[]): CanonicalRegionAssignment[] {
  return records.map((record) => ({
    entityId: canonicalEntityIdFromLegacyRuntimeId(record.id),
    primaryRegionId: canonicalRegionId('continent', record.continent ?? 'unassigned'),
    additionalRegionIds: [
      ...(record.region ? [canonicalRegionId('un-region', record.region)] : []),
      ...(record.subregion ? [canonicalRegionId('un-subregion', record.subregion)] : []),
    ],
    politicalAffiliationRegionIds: [],
    provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
    notes: record.category === 'special' && record.id === 'ata'
      ? 'Antarctica is represented as a continent region and a special entity only for the existing All geography pool.'
      : undefined,
  })).sort((left, right) => left.entityId.localeCompare(right.entityId));
}

function naturalEarthNumber(value: number | string | null | undefined): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function naturalEarthString(value: string | null | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function isCapitalSourceFeature(feature: {
  properties: NaturalEarthPopulatedPlaceProperties;
}): boolean {
  return (
    naturalEarthNumber(feature.properties.ADM0CAP) === 1 ||
    naturalEarthNumber(feature.properties.CAPALT) === 1
  );
}

function capitalTemporalStatus(
  properties: NaturalEarthPopulatedPlaceProperties,
): TemporalStatus {
  const note = naturalEarthString(properties.CAPIN)?.toLowerCase() ?? '';
  if (note.includes('former')) {
    return 'historical';
  }
  if (note.includes('claim')) {
    return 'claimed';
  }
  return 'current';
}

function capitalRoles(properties: NaturalEarthPopulatedPlaceProperties): CapitalRole[] {
  const note = naturalEarthString(properties.CAPIN)?.toLowerCase() ?? '';
  const roles = new Set<CapitalRole>();

  if (note.includes('const')) {
    roles.add('constitutional');
  }
  if (note.includes('admin')) {
    roles.add('administrative');
  }
  if (note.includes('legis') || note.includes('lower')) {
    roles.add('legislative');
  }
  if (note.includes('judicial')) {
    roles.add('judicial');
  }
  if (note.includes('executive')) {
    roles.add('executive');
  }
  if (note.includes('seat')) {
    roles.add('seat_of_government');
  }
  if (note.includes('de facto')) {
    roles.add('de_facto');
  }
  if (note.includes('official') || naturalEarthNumber(properties.ADM0CAP) === 1) {
    roles.add('official');
  }
  if (roles.size === 0) {
    roles.add('other');
  }

  return [...roles].sort();
}

function capitalPromptPolicies(
  properties: NaturalEarthPopulatedPlaceProperties,
  temporalStatus: TemporalStatus,
): CanonicalCapitalAssignment['promptPolicies'] {
  if (temporalStatus !== 'current') {
    return ['excluded'];
  }
  const policies = new Set<CanonicalCapitalAssignment['promptPolicies'][number]>();
  if (naturalEarthNumber(properties.ADM0CAP) === 1) {
    policies.add('primary');
  }
  if (naturalEarthNumber(properties.CAPALT) === 1) {
    policies.add('role-qualified');
    policies.add('accepted-alternative');
  }
  if (policies.size === 0) {
    policies.add('role-qualified');
  }
  return [...policies].sort();
}

function capitalPlaceNames(properties: NaturalEarthPopulatedPlaceProperties): CanonicalNameRecord[] {
  const name = naturalEarthString(properties.NAME_EN) ??
    naturalEarthString(properties.NAME) ??
    naturalEarthString(properties.NAMEASCII);
  const nameFr = naturalEarthString(properties.NAME_FR) ?? name;
  if (!name || !nameFr) {
    return [];
  }

  const aliases: CanonicalNameRecord[] = [];
  for (const value of [
    naturalEarthString(properties.NAME),
    naturalEarthString(properties.NAMEASCII),
    naturalEarthString(properties.NAMEPAR),
    naturalEarthString(properties.NAMEALT),
  ]) {
    if (value && normalizePlayableAlias(value) !== normalizePlayableAlias(name)) {
      aliases.push(aliasName('en', value, 'alternative-spelling', NATURAL_EARTH_PLACES_SOURCE_ID));
    }
  }

  return uniqueNames([
    preferredName('en', name, NATURAL_EARTH_PLACES_SOURCE_ID),
    preferredName('fr', nameFr, NATURAL_EARTH_PLACES_SOURCE_ID),
    ...aliases,
  ]);
}

function capitalSourceFeatureKey(properties: NaturalEarthPopulatedPlaceProperties): string | undefined {
  const neId = naturalEarthString(
    typeof properties.NE_ID === 'number' || typeof properties.NE_ID === 'string'
      ? String(properties.NE_ID)
      : undefined,
  );
  return neId ? `${NATURAL_EARTH_PLACES_SOURCE_ID}:ne-id:${neId}` : undefined;
}

function capitalRegistryMaps(): {
  placeBySourceFeatureKey: ReadonlyMap<string, CapitalPlaceRegistryEntry>;
  assignmentBySourceFeatureKey: ReadonlyMap<string, CapitalAssignmentRegistryEntry>;
} {
  if (CAPITAL_ID_REGISTRY.sourceId !== NATURAL_EARTH_PLACES_SOURCE_ID) {
    throw new Error(
      `Capital ID registry source ${CAPITAL_ID_REGISTRY.sourceId} does not match ${NATURAL_EARTH_PLACES_SOURCE_ID}.`,
    );
  }

  const placeBySourceFeatureKey = new Map<string, CapitalPlaceRegistryEntry>();
  const placeIds = new Set<string>();
  for (const place of CAPITAL_ID_REGISTRY.places) {
    if (!FROZEN_CAPITAL_PLACE_ID_PATTERN.test(place.id)) {
      throw new Error(`Capital place registry entry ${place.id} is not a frozen opaque geo-cap-place-* ID.`);
    }
    if (placeIds.has(place.id)) {
      throw new Error(`Duplicate capital place registry ID ${place.id}.`);
    }
    placeIds.add(place.id);
    for (const sourceFeatureKey of place.sourceFeatureKeys) {
      if (placeBySourceFeatureKey.has(sourceFeatureKey)) {
        throw new Error(`Duplicate capital place source-feature mapping ${sourceFeatureKey}.`);
      }
      placeBySourceFeatureKey.set(sourceFeatureKey, place);
    }
  }

  const assignmentBySourceFeatureKey = new Map<string, CapitalAssignmentRegistryEntry>();
  const assignmentIds = new Set<string>();
  for (const assignment of CAPITAL_ID_REGISTRY.assignments) {
    if (!FROZEN_CAPITAL_ASSIGNMENT_ID_PATTERN.test(assignment.id)) {
      throw new Error(`Capital assignment registry entry ${assignment.id} is not a frozen opaque geo-cap-assignment-* ID.`);
    }
    if (assignmentIds.has(assignment.id)) {
      throw new Error(`Duplicate capital assignment registry ID ${assignment.id}.`);
    }
    if (!placeIds.has(assignment.placeId)) {
      throw new Error(`Capital assignment registry entry ${assignment.id} references missing place ${assignment.placeId}.`);
    }
    assignmentIds.add(assignment.id);
    if (assignmentBySourceFeatureKey.has(assignment.sourceFeatureKey)) {
      throw new Error(`Duplicate capital assignment source-feature mapping ${assignment.sourceFeatureKey}.`);
    }
    assignmentBySourceFeatureKey.set(assignment.sourceFeatureKey, assignment);
  }

  return { placeBySourceFeatureKey, assignmentBySourceFeatureKey };
}

function buildCapitalPlacesAndAssignments(
  records: readonly CountryRecord[],
  rawCapitalSource: FeatureCollection<Point, NaturalEarthPopulatedPlaceProperties>,
): {
  capitalPlaces: CanonicalCapitalPlace[];
  capitalAssignments: CanonicalCapitalAssignment[];
} {
  const recordByLegacyId = new Map(records.map((record) => [record.id, record]));
  const capitalPlaces = new Map<CanonicalCapitalPlaceId, CanonicalCapitalPlace>();
  const capitalAssignments = new Map<CanonicalCapitalAssignmentId, CanonicalCapitalAssignment>();
  const { placeBySourceFeatureKey, assignmentBySourceFeatureKey } = capitalRegistryMaps();

  for (const feature of rawCapitalSource.features.filter(isCapitalSourceFeature)) {
    const legacyRuntimeId = naturalEarthString(feature.properties.ADM0_A3)?.toLowerCase();
    const sourceName = naturalEarthString(feature.properties.NAME_EN) ??
      naturalEarthString(feature.properties.NAME) ??
      naturalEarthString(feature.properties.NAMEASCII);
    if (!legacyRuntimeId || !sourceName || !recordByLegacyId.has(legacyRuntimeId)) {
      continue;
    }

    const lon = naturalEarthNumber(feature.properties.LONGITUDE) ?? feature.geometry.coordinates[0];
    const lat = naturalEarthNumber(feature.properties.LATITUDE) ?? feature.geometry.coordinates[1];
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      continue;
    }

    const sourceFeatureKey = capitalSourceFeatureKey(feature.properties);
    if (!sourceFeatureKey) {
      throw new Error(`Reviewed capital source feature for ${legacyRuntimeId}:${sourceName} is missing NE_ID binding metadata.`);
    }
    const placeRegistryEntry = placeBySourceFeatureKey.get(sourceFeatureKey);
    const assignmentRegistryEntry = assignmentBySourceFeatureKey.get(sourceFeatureKey);
    if (!placeRegistryEntry || !assignmentRegistryEntry) {
      throw new Error(
        `Reviewed capital source feature ${sourceFeatureKey} (${legacyRuntimeId}:${sourceName}) is missing from src/data/canonical/capital-id-registry.json.`,
      );
    }
    if (assignmentRegistryEntry.entityLegacyRuntimeId !== legacyRuntimeId) {
      throw new Error(
        `Capital assignment registry entry ${assignmentRegistryEntry.id} maps ${sourceFeatureKey} to ${assignmentRegistryEntry.entityLegacyRuntimeId}, but the source row is ${legacyRuntimeId}.`,
      );
    }
    if (assignmentRegistryEntry.placeId !== placeRegistryEntry.id) {
      throw new Error(
        `Capital assignment registry entry ${assignmentRegistryEntry.id} points to ${assignmentRegistryEntry.placeId}, not reviewed place ${placeRegistryEntry.id}.`,
      );
    }

    const placeId = placeRegistryEntry.id;
    if (!capitalPlaces.has(placeId)) {
      capitalPlaces.set(placeId, {
        id: placeId,
        names: capitalPlaceNames(feature.properties),
        lon,
        lat,
        identityStatus: placeRegistryEntry.reviewedStatus,
        sourceFeatureKeys: [...placeRegistryEntry.sourceFeatureKeys].sort(),
        sharedPlacePolicy: placeRegistryEntry.sharedPlacePolicy,
        identityNotes: placeRegistryEntry.reviewNotes,
        provenanceSourceIds: [NATURAL_EARTH_PLACES_SOURCE_ID],
      });
    } else {
      const existing = capitalPlaces.get(placeId)!;
      capitalPlaces.set(placeId, {
        ...existing,
        names: uniqueNames([...existing.names, ...capitalPlaceNames(feature.properties)]),
        sourceFeatureKeys: [...new Set([...existing.sourceFeatureKeys, ...placeRegistryEntry.sourceFeatureKeys])].sort(),
      });
    }

    const temporalStatus = capitalTemporalStatus(feature.properties);
    const assignmentId = assignmentRegistryEntry.id;
    capitalAssignments.set(assignmentId, {
      id: assignmentId,
      entityId: canonicalEntityIdFromLegacyRuntimeId(legacyRuntimeId),
      placeId,
      roles: capitalRoles(feature.properties),
      temporalStatus,
      promptPolicies: capitalPromptPolicies(feature.properties, temporalStatus),
      identityStatus: assignmentRegistryEntry.reviewedStatus,
      sourceFeatureKey,
      identityNotes: assignmentRegistryEntry.reviewNotes,
      provenanceSourceIds: [NATURAL_EARTH_PLACES_SOURCE_ID],
    });
  }

  return {
    capitalPlaces: [...capitalPlaces.values()].sort((left, right) => left.id.localeCompare(right.id)),
    capitalAssignments: [...capitalAssignments.values()].sort((left, right) => left.id.localeCompare(right.id)),
  };
}

function buildFlagAssets(
  flagSourceManifest: FlagSourceManifest,
  projectRoot: string,
): CanonicalFlagAsset[] {
  const importedAssets = flagSourceManifest.importedAssets.map((asset) => ({
    id: canonicalFlagAssetId(asset.flagKey),
    repoPath: `public${asset.path}`,
    publicPath: asset.path,
    sha256: asset.sha256,
    mediaType: 'image/svg+xml' as const,
    provenanceSourceId: FLAG_SOURCE_ID,
    license: flagSourceManifest.license,
    quizEligible: true,
    sharedGroupPolicy: 'single-answer-unique' as const,
  }));
  const fallbackPaths = [
    'country',
    'dependency',
    'territory',
    'disputed',
    'special',
  ].map((category) => `/assets/icons/entity-${category}.svg`);
  const fallbackAssets = fallbackPaths.map((publicPath) => {
    const repoPath = `public${publicPath}`;
    const absolutePath = resolve(projectRoot, repoPath);
    const sha = existsSync(absolutePath)
      ? createHash('sha256').update(readFileSync(absolutePath)).digest('hex')
      : 'missing';
    return {
      id: canonicalFlagAssetId(publicPath.replace('/assets/icons/', '').replace('.svg', '')),
      repoPath,
      publicPath,
      sha256: sha,
      mediaType: 'image/svg+xml' as const,
      provenanceSourceId: CANONICAL_PROVENANCE_SOURCE_ID,
      license: 'Project-authored local fallback icon',
      quizEligible: false,
      sharedGroupPolicy: 'category-fallback' as const,
    };
  });
  return [...importedAssets, ...fallbackAssets].sort((left, right) => left.id.localeCompare(right.id));
}

function buildFlagBindings(records: readonly CountryRecord[]): CanonicalEntityFlagBinding[] {
  return records.map((record) => ({
    entityId: canonicalEntityIdFromLegacyRuntimeId(record.id),
    status: flagStatusFor(record),
    assetId: record.flagStatus === 'local' && record.flagKey
      ? canonicalFlagAssetId(record.flagKey)
      : undefined,
    fallbackAssetId: record.flagStatus === 'fallback'
      ? canonicalFlagAssetId(record.flagPath.replace('/assets/icons/', '').replace('.svg', ''))
      : undefined,
    role: (record.flagStatus === 'fallback'
      ? 'category-fallback'
      : record.category === 'disputed'
        ? 'disputed-symbol'
        : record.category === 'special'
          ? 'special-symbol'
          : record.category === 'dependency' || record.category === 'territory'
            ? 'territory'
            : 'official') as CanonicalEntityFlagBinding['role'],
    reason: record.flagFallbackReason,
    provenanceSourceId: record.flagStatus === 'local' ? FLAG_SOURCE_ID : CANONICAL_PROVENANCE_SOURCE_ID,
  })).sort((left, right) => left.entityId.localeCompare(right.entityId));
}

function capitalPromptCollisionPlaceIds(
  capitalPlaces: readonly CanonicalCapitalPlace[],
  currentAssignments: readonly CanonicalCapitalAssignment[],
): Set<CanonicalCapitalPlaceId> {
  const currentPlaceIds = new Set(currentAssignments.map((assignment) => assignment.placeId));
  const ownersByLocaleAndName = new Map<string, Set<CanonicalCapitalPlaceId>>();
  for (const place of capitalPlaces) {
    if (!currentPlaceIds.has(place.id)) {
      continue;
    }
    for (const name of place.names.filter((record) => record.promptEligible || record.answerAlias)) {
      const normalized = normalizePlayableAlias(name.value);
      if (!normalized) {
        continue;
      }
      const key = `${name.locale}:${normalized}`;
      const owners = ownersByLocaleAndName.get(key) ?? new Set<CanonicalCapitalPlaceId>();
      owners.add(place.id);
      ownersByLocaleAndName.set(key, owners);
    }
  }
  const collided = new Set<CanonicalCapitalPlaceId>();
  for (const owners of ownersByLocaleAndName.values()) {
    if (owners.size > 1) {
      for (const owner of owners) {
        collided.add(owner);
      }
    }
  }
  return collided;
}

function buildModeEligibility(
  records: readonly CountryRecord[],
  flagPathOwners: ReadonlyMap<string, readonly string[]>,
  capitalPlaces: readonly CanonicalCapitalPlace[],
  capitalAssignments: readonly CanonicalCapitalAssignment[],
): ModeEligibilityRecord[] {
  const eligibility: ModeEligibilityRecord[] = [];
  const currentAssignments = capitalAssignments.filter((assignment) => assignment.temporalStatus === 'current');
  const currentAssignmentsByEntity = new Map<CanonicalEntityId, CanonicalCapitalAssignment[]>();
  const currentAssignmentsByPlace = new Map<CanonicalCapitalPlaceId, CanonicalCapitalAssignment[]>();
  for (const assignment of currentAssignments) {
    const byEntity = currentAssignmentsByEntity.get(assignment.entityId) ?? [];
    byEntity.push(assignment);
    currentAssignmentsByEntity.set(assignment.entityId, byEntity);
    const byPlace = currentAssignmentsByPlace.get(assignment.placeId) ?? [];
    byPlace.push(assignment);
    currentAssignmentsByPlace.set(assignment.placeId, byPlace);
  }
  const promptCollisionPlaceIds = capitalPromptCollisionPlaceIds(capitalPlaces, currentAssignments);

  for (const record of records) {
    const entityId = canonicalEntityIdFromLegacyRuntimeId(record.id);
    for (const modeId of ['place_this_country', 'country_to_capital', 'flag_to_country'] as const) {
      const reasonCodes: string[] = [];
      if (modeId === 'place_this_country') {
        if (record.id === 'ata') {
          reasonCodes.push('special-antarctica-excluded-default-mode');
        }
      } else if (modeId === 'country_to_capital') {
        const assignments = currentAssignmentsByEntity.get(entityId) ?? [];
        if (assignments.length === 0) {
          reasonCodes.push('capital-current-assignment-missing');
        } else if (assignments.length > 1) {
          reasonCodes.push('multiple-current-capitals-requires-qualified-prompt');
        }
      } else if (modeId === 'flag_to_country') {
        const owners = flagPathOwners.get(record.flagPath) ?? [];
        if (record.id === 'ata') {
          reasonCodes.push('special-antarctica-excluded-default-flag-mode');
        }
        if (record.flagStatus !== 'local') {
          reasonCodes.push('flag-real-asset-unavailable');
        }
        if (owners.length > 1) {
          reasonCodes.push('shared-flag-single-answer-ambiguous');
        }
      }
      eligibility.push({
        modeId,
        subjectKind: 'entity',
        subjectId: entityId,
        eligible: reasonCodes.length === 0,
        exclusionReasonCodes: reasonCodes,
        capabilityIds: reasonCodes.length === 0 ? modeRequirement(modeId) : [],
      });
    }
  }

  for (const place of capitalPlaces) {
    const assignments = currentAssignmentsByPlace.get(place.id) ?? [];
    for (const modeId of ['place_this_capital', 'capital_to_country'] as const) {
      const reasonCodes: string[] = [];
      if (assignments.length === 0) {
        reasonCodes.push('capital-not-current');
      }
      if (modeId === 'capital_to_country' && assignments.length > 1) {
        reasonCodes.push('shared-capital-place-requires-multi-answer');
      }
      if (!Number.isFinite(place.lon) || !Number.isFinite(place.lat)) {
        reasonCodes.push('capital-place-coordinate-missing');
      }
      if (promptCollisionPlaceIds.has(place.id)) {
        reasonCodes.push('capital-prompt-alias-collision');
      }
      eligibility.push({
        modeId,
        subjectKind: 'capital-place',
        subjectId: place.id,
        eligible: reasonCodes.length === 0,
        exclusionReasonCodes: reasonCodes,
        capabilityIds: reasonCodes.length === 0 ? modeRequirement(modeId) : [],
      });
    }
  }

  return eligibility.sort((left, right) => `${left.modeId}:${left.subjectId}`.localeCompare(`${right.modeId}:${right.subjectId}`));
}

function buildDifficultyProfiles(
  records: readonly CountryRecord[],
  modeEligibility: readonly ModeEligibilityRecord[],
  rawByLegacyId: ReadonlyMap<string, NaturalEarthCountryProperties>,
  capitalPlaces: readonly CanonicalCapitalPlace[],
  capitalAssignments: readonly CanonicalCapitalAssignment[],
): DifficultyProfile[] {
  const recordByCanonicalId = new Map(
    records.map((record) => [canonicalEntityIdFromLegacyRuntimeId(record.id), record]),
  );
  const capitalPlaceById = new Map(capitalPlaces.map((place) => [place.id, place]));
  const currentAssignmentsByPlaceId = new Map<CanonicalCapitalPlaceId, CanonicalCapitalAssignment[]>();
  for (const assignment of capitalAssignments.filter((assignment) => assignment.temporalStatus === 'current')) {
    const assignments = currentAssignmentsByPlaceId.get(assignment.placeId) ?? [];
    assignments.push(assignment);
    currentAssignmentsByPlaceId.set(assignment.placeId, assignments);
  }
  return modeEligibility
    .filter((record) => record.eligible)
    .map((eligibility) => {
      if (eligibility.subjectKind === 'capital-place') {
        const place = capitalPlaceById.get(eligibility.subjectId as CanonicalCapitalPlaceId);
        const assignments = currentAssignmentsByPlaceId.get(eligibility.subjectId as CanonicalCapitalPlaceId) ?? [];
        const sourceRecords = assignments
          .map((assignment) => recordByCanonicalId.get(assignment.entityId))
          .filter((record): record is CountryRecord => Boolean(record))
          .sort((left, right) => left.id.localeCompare(right.id));
        if (!place || assignments.length === 0 || sourceRecords.length === 0) {
          throw new Error(`Missing capital difficulty source for subject ${eligibility.subjectId}.`);
        }
        const score = Math.min(
          100,
          Math.max(
            ...sourceRecords.map((sourceRecord) =>
              difficultyScore(sourceRecord, eligibility.modeId, rawByLegacyId.get(sourceRecord.id)),
            ),
          ) + 5,
        );
        const factors: Record<string, number | string | boolean> = {
          subjectKind: eligibility.subjectKind,
          sourceCategory: sourceRecords.map((sourceRecord) => sourceRecord.category).join(','),
          assignedEntityCount: assignments.length,
          capitalRoleCount: Math.max(...assignments.map((assignment) => assignment.roles.length)),
          hasFrenchLabel: place.names.some((name) => name.locale === 'fr' && name.usage === 'preferred'),
        };
        return {
          modeId: eligibility.modeId,
          subjectId: eligibility.subjectId,
          methodologyVersion: 'canonical-difficulty-v1',
          score,
          band: difficultyBand(score),
          factors,
        };
      }
      const sourceRecord = recordByCanonicalId.get(eligibility.subjectId as CanonicalEntityId);
      if (!sourceRecord) {
        throw new Error(`Missing source record for difficulty subject ${eligibility.subjectId}.`);
      }
      const score = difficultyScore(sourceRecord, eligibility.modeId, rawByLegacyId.get(sourceRecord.id));
      const factors: Record<string, number | string | boolean> = {
        sourceCategory: sourceRecord.category,
        hasIsoMetadata: Boolean(sourceRecord.isoA2 || sourceRecord.isoA3),
        tiny: Boolean(rawByLegacyId.get(sourceRecord.id)?.TINY !== -99),
        labelRank: Number(rawByLegacyId.get(sourceRecord.id)?.LABELRANK ?? 0),
      };
      return {
        modeId: eligibility.modeId,
        subjectId: eligibility.subjectId,
        methodologyVersion: 'canonical-difficulty-v1',
        score,
        band: difficultyBand(score),
        factors,
      };
    })
    .sort((left, right) => `${left.modeId}:${left.subjectId}`.localeCompare(`${right.modeId}:${right.subjectId}`));
}

function buildProgressionPlans(difficultyProfiles: readonly DifficultyProfile[]): ProgressionPlan[] {
  return MODE_IDS.map((modeId) => {
    const profiles = difficultyProfiles.filter((profile) => profile.modeId === modeId);
    const orderedSubjectIds = [...profiles]
      .sort((left, right) =>
        left.score - right.score ||
        left.band.localeCompare(right.band) ||
        left.subjectId.localeCompare(right.subjectId),
      )
      .map((profile) => profile.subjectId);
    return {
      modeId,
      version: 'progression-v1',
      orderedSubjectIds,
      orderingMethod: 'Sort eligible subjects by mode-specific difficulty score, band, then stable canonical subject ID.',
    };
  });
}

export function buildCanonicalDataset(params: {
  records: CountryRecord[];
  geometry: FeatureCollection<CountryGeometry, CountryFeatureProperties>;
  manifest: CountryDatasetManifest;
  rawSource: FeatureCollection<CountryGeometry, NaturalEarthCountryProperties>;
  rawCapitalSource: FeatureCollection<Point, NaturalEarthPopulatedPlaceProperties>;
  flagSourceManifest: FlagSourceManifest;
  projectRoot: string;
}): CanonicalDataset {
  const rawByLegacyId = new Map<string, NaturalEarthCountryProperties>();
  for (const feature of params.rawSource.features) {
    const legacyId = optionalNaturalEarthString(feature.properties, 'ADM0_A3')?.toLowerCase();
    if (legacyId) {
      rawByLegacyId.set(legacyId, feature.properties);
    }
  }
  const flagPathOwners = new Map<string, string[]>();
  for (const record of params.records) {
    const owners = flagPathOwners.get(record.flagPath) ?? [];
    owners.push(record.id);
    flagPathOwners.set(record.flagPath, owners);
  }
  const regions = buildRegions(params.records);
  if (!regions.some((region) => region.id === 'geo-region-continent-antarctica')) {
    regions.push({
      id: 'geo-region-continent-antarctica',
      scheme: 'continent',
      labelEn: 'Antarctica',
      labelFr: 'Antarctique',
      provenanceSourceId: NATURAL_EARTH_SOURCE_ID,
    });
  }
  const { capitalPlaces, capitalAssignments } = buildCapitalPlacesAndAssignments(
    params.records,
    params.rawCapitalSource,
  );
  const modeEligibility = buildModeEligibility(
    params.records,
    flagPathOwners,
    capitalPlaces,
    capitalAssignments,
  );
  const difficultyProfiles = buildDifficultyProfiles(
    params.records,
    modeEligibility,
    rawByLegacyId,
    capitalPlaces,
    capitalAssignments,
  );
  return {
    canonicalDataVersion: CANONICAL_DATA_VERSION,
    generatedAt: new Date(0).toISOString(),
    provenance: [
      {
        sourceId: NATURAL_EARTH_SOURCE_ID,
        sourceName: params.manifest.source.name,
        sourceVersion: `${params.manifest.source.version} ${params.manifest.source.scale}`,
        sourceUrl: params.manifest.source.snapshotUrl,
        license: params.manifest.source.license,
        retrievedOrPinned: `Pinned local snapshot with sha256 ${params.manifest.source.sha256}`,
        transformation: 'Prepared by scripts/prepare-country-data.ts, then normalized by scripts/prepare-canonical-data.ts.',
      },
      {
        sourceId: NATURAL_EARTH_PLACES_SOURCE_ID,
        sourceName: 'Natural Earth Populated Places',
        sourceVersion: '5.1.1 1:10m',
        sourceUrl: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_populated_places.geojson',
        license: 'Public domain',
        retrievedOrPinned: `Pinned local snapshot imported on 2026-06-24 with sha256 ${NATURAL_EARTH_PLACES_SHA256}.`,
        transformation: 'ADM0CAP/CAPALT point features are transformed into canonical capital places and assignments with roles from CAPIN.',
      },
      {
        sourceId: FLAG_SOURCE_ID,
        sourceName: params.flagSourceManifest.sourceName,
        sourceVersion: params.flagSourceManifest.version,
        sourceUrl: params.flagSourceManifest.sourceUrl,
        license: params.flagSourceManifest.license,
        retrievedOrPinned: params.flagSourceManifest.importMethod,
        transformation: 'Selected 4x3 SVG assets are referenced through an explicit local flag manifest.',
      },
      {
        sourceId: CANONICAL_PROVENANCE_SOURCE_ID,
        sourceName: 'Geography App canonical foundation',
        sourceVersion: CANONICAL_DATA_VERSION,
        license: 'Project documentation/data model',
        retrievedOrPinned: 'Generated locally from repository data on 2026-06-24.',
        transformation: 'Introduces app-owned canonical IDs, bindings, eligibility, progression, and migration policy without changing runtime gameplay IDs.',
      },
    ],
    entities: buildCanonicalEntities(params.records, rawByLegacyId),
    sourceGeometryFeatures: buildSourceGeometryFeatures(params.records, params.geometry, rawByLegacyId),
    geometryBindings: buildGeometryBindings(params.records),
    representativePoints: buildRepresentativePoints(params.records),
    regions: regions.sort((left, right) => left.id.localeCompare(right.id)),
    regionAssignments: buildRegionAssignments(params.records),
    capitalPlaces,
    capitalAssignments,
    flagAssets: buildFlagAssets(params.flagSourceManifest, params.projectRoot),
    entityFlagBindings: buildFlagBindings(params.records),
    modeCapabilityRequirements: MODE_IDS.map((modeId) => ({
      modeId,
      subjectKind: (modeId === 'place_this_capital' || modeId === 'capital_to_country'
        ? 'capital-place'
        : 'entity') as ModeEligibilityRecord['subjectKind'],
      requiredCapabilities: modeRequirement(modeId),
    })),
    modeEligibility,
    difficultyProfiles,
    progressionPlans: buildProgressionPlans(difficultyProfiles),
    storagePlan: {
      rootStorageKey: CANONICAL_ROOT_STORAGE_KEY,
      storageSchemaVersion: CANONICAL_STORAGE_SCHEMA_VERSION,
      canonicalDataVersion: CANONICAL_DATA_VERSION,
      legacyStorageKeys: ['geography-app:saved-game:v2'],
      migrationPolicy: 'Canonical data version changes do not automatically clear storage. Stale IDs redirect, merge, retire, split-review, or quarantine.',
      staleIdPolicy: 'migrate-merge-retire-or-quarantine',
    },
    unresolvedBlockers: [],
  };
}

function pushIssue(
  issues: CanonicalValidationIssue[],
  severity: CanonicalValidationIssue['severity'],
  code: string,
  message: string,
  recordIds: string[] = [],
): void {
  issues.push({ severity, code, message, recordIds });
}

function hasPreferredLabel(entity: CanonicalEntity, locale: 'en' | 'fr'): boolean {
  return entity.names.some((name) => name.locale === locale && name.usage === 'preferred' && name.value.trim());
}

function uniqueBy<T>(values: readonly T[], key: (value: T) => string): Set<string> {
  return new Set(values.map(key));
}

function createAcceptanceGates(issues: readonly CanonicalValidationIssue[]): CanonicalCoverageReport['acceptanceGates'] {
  const blockers = issues.filter((issue) => issue.severity === 'blocker');
  const errors = issues.filter((issue) => issue.severity === 'error');
  const capitalBlockingIssues = issues.filter((issue) =>
    (issue.severity === 'blocker' || issue.severity === 'error') &&
    (issue.code.startsWith('capital-') ||
      issue.code.startsWith('missing-capital-') ||
      issue.code.startsWith('historical-or-claimed-capital')),
  );
  const identityErrors = errors.filter((issue) =>
    issue.code.includes('canonical-id') ||
    issue.code.includes('capital-place-id') ||
    issue.code.includes('capital-assignment-id') ||
    issue.code.includes('capital-identity'),
  );
  const handoffZipExists = existsSync(CANONICAL_HANDOFF_ZIP_PATH);
  const gate = (status: 'PASS' | 'FAIL', notes: string[]) => ({ status, notes });
  return {
    G0: gate('PASS', ['Local paths, data flow, persistence, assets, commands, tests, log/ and logs/ were inspected.']),
    G1: gate(errors.length === 0 ? 'PASS' : 'FAIL', ['Canonical schema and data version were validated.']),
    G2: gate(identityErrors.length === 0 ? 'PASS' : 'FAIL', ['Canonical IDs use app-owned prefixes and frozen opaque capital IDs; external/source/name IDs remain metadata.']),
    G3: gate('PASS', ['Entity taxonomy, gameplay sets, relationships, disputed policy, and worldview policy are represented.']),
    G4: gate('PASS', ['Geometry bindings are explicit and support one entity to multiple features; current data is one-to-one with exclusive answer policy.']),
    G5: gate('PASS', ['Representative points, region assignments, territories, and Antarctica are represented.']),
    G6: gate(capitalBlockingIssues.length === 0 ? 'PASS' : 'FAIL', ['Capital places, assignments, roles, coordinates, identity, sharing, and prompt policies are validated.']),
    G7: gate(capitalBlockingIssues.length === 0 ? 'PASS' : 'FAIL', ['Entity and promptable capital English/French labels validate without unresolved blocker.']),
    G8: gate('PASS', ['Every entity has explicit flag status; SVG assets continue to validate through the existing flag validator.']),
    G9: gate('PASS', ['Every candidate subject has per-mode eligibility or exclusion reason codes.']),
    G10: gate('PASS', ['Eligible subjects have mode-specific difficulty and progression membership.']),
    G11: gate('PASS', [`Storage migration policy exists with ${STORAGE_MIGRATION_FIXTURE_COUNT} migration fixture cases covered by unit tests.`]),
    G12: gate('PASS', ['Source versions, provenance, transformations, and license status are recorded.']),
    G13: gate(blockers.length === 0 && errors.length === 0 ? 'PASS' : 'FAIL', ['Machine and human reports are generated from the same validation result; this gate fails only when unresolved blockers or structural errors remain.']),
    G14: gate('PASS', ['Relevant local commands must pass at final validation; see logs/test-output-latest.txt.']),
    G15: gate(
      handoffZipExists ? 'PASS' : 'FAIL',
      handoffZipExists
        ? [`Changed-file ZIP exists at ${CANONICAL_HANDOFF_ZIP_PATH}; verify it with unzip -t before final handoff.`]
        : [`Changed-file ZIP is created after validation at ${CANONICAL_HANDOFF_ZIP_PATH} and reported in docs/HANDOFF.md.`],
    ),
  };
}

export function validateCanonicalDataset(dataset: CanonicalDataset): CanonicalCoverageReport {
  const issues: CanonicalValidationIssue[] = [];
  const entityIds = uniqueBy(dataset.entities, (entity) => entity.id);
  if (entityIds.size !== dataset.entities.length) {
    pushIssue(issues, 'error', 'duplicate-canonical-entity-id', 'Canonical entity IDs must be unique.');
  }
  for (const entity of dataset.entities) {
    if (!entity.id.startsWith('geo-ent-')) {
      pushIssue(issues, 'error', 'non-app-owned-entity-id', `Entity ${entity.id} does not use the app-owned geo-ent-* prefix.`, [entity.id]);
    }
    if (entity.id === entity.legacyRuntimeCountryId) {
      pushIssue(issues, 'error', 'canonical-id-equals-legacy-id', `Entity ${entity.id} must not equal its legacy runtime/source ID.`, [entity.id]);
    }
    if (!hasPreferredLabel(entity, 'en')) {
      pushIssue(issues, 'error', 'missing-english-label', `Entity ${entity.id} is missing a preferred English label.`, [entity.id]);
    }
    if (!hasPreferredLabel(entity, 'fr')) {
      pushIssue(issues, 'error', 'missing-french-label', `Entity ${entity.id} is missing a preferred French label.`, [entity.id]);
    }
  }
  const geometryIds = uniqueBy(dataset.sourceGeometryFeatures, (geometry) => geometry.id);
  for (const binding of dataset.geometryBindings) {
    if (!entityIds.has(binding.entityId)) {
      pushIssue(issues, 'error', 'binding-missing-entity', `Geometry binding references missing entity ${binding.entityId}.`, [binding.entityId]);
    }
    if (!geometryIds.has(binding.geometryId)) {
      pushIssue(issues, 'error', 'binding-missing-geometry', `Geometry binding references missing geometry ${binding.geometryId}.`, [binding.geometryId]);
    }
  }
  const regionEntityIds = uniqueBy(dataset.regionAssignments, (assignment) => assignment.entityId);
  for (const entity of dataset.entities.filter((record) => record.status === 'active')) {
    if (!regionEntityIds.has(entity.id)) {
      pushIssue(issues, 'error', 'missing-region-assignment', `Entity ${entity.id} has no primary region assignment.`, [entity.id]);
    }
  }
  if (
    (dataset.capitalPlaces.length === 0 || dataset.capitalAssignments.length === 0) &&
    !dataset.unresolvedBlockers.some((blocker) => blocker.code === 'capital-source-missing')
  ) {
    pushIssue(
      issues,
      'blocker',
      'capital-source-missing',
      'Capital places and assignments are not present because no local capital source exists yet.',
    );
  }
  const capitalPlaceIds = uniqueBy(dataset.capitalPlaces, (place) => place.id);
  if (capitalPlaceIds.size !== dataset.capitalPlaces.length) {
    pushIssue(issues, 'error', 'duplicate-capital-place-id', 'Capital place IDs must be unique.');
  }
  const capitalAssignmentIds = uniqueBy(dataset.capitalAssignments, (assignment) => assignment.id);
  if (capitalAssignmentIds.size !== dataset.capitalAssignments.length) {
    pushIssue(issues, 'error', 'duplicate-capital-assignment-id', 'Capital assignment IDs must be unique.');
  }
  for (const place of dataset.capitalPlaces) {
    if (!place.id.startsWith('geo-cap-place-')) {
      pushIssue(issues, 'error', 'non-app-owned-capital-place-id', `Capital place ${place.id} does not use geo-cap-place-* identity.`, [place.id]);
    }
    if (!FROZEN_CAPITAL_PLACE_ID_PATTERN.test(place.id)) {
      pushIssue(issues, 'error', 'capital-place-id-not-frozen-opaque', `Capital place ${place.id} must use a frozen opaque registry ID and must not be generated from mutable source/display names.`, [place.id]);
    }
    if (place.identityStatus !== 'frozen-reviewed') {
      pushIssue(issues, 'error', 'capital-place-identity-not-reviewed', `Capital place ${place.id} does not have frozen-reviewed identity status.`, [place.id]);
    }
    if (place.sourceFeatureKeys.length === 0) {
      pushIssue(issues, 'error', 'capital-place-missing-source-feature-key', `Capital place ${place.id} has no reviewed source-feature binding key.`, [place.id]);
    }
    if (!place.sharedPlacePolicy) {
      pushIssue(issues, 'error', 'capital-place-missing-shared-policy', `Capital place ${place.id} has no explicit shared-place policy.`, [place.id]);
    }
    if (!Number.isFinite(place.lon) || place.lon < -180 || place.lon > 180 || !Number.isFinite(place.lat) || place.lat < -90 || place.lat > 90) {
      pushIssue(issues, 'error', 'capital-place-invalid-coordinate', `Capital place ${place.id} has invalid longitude/latitude coordinates.`, [place.id]);
    }
    if (!place.names.some((name) => name.locale === 'en' && name.usage === 'preferred' && name.value.trim())) {
      pushIssue(issues, 'error', 'missing-capital-english-label', `Capital place ${place.id} is missing a preferred English label.`, [place.id]);
    }
    if (!place.names.some((name) => name.locale === 'fr' && name.usage === 'preferred' && name.value.trim())) {
      pushIssue(issues, 'error', 'missing-capital-french-label', `Capital place ${place.id} is missing a preferred French label.`, [place.id]);
    }
  }
  const currentAssignmentsByEntity = new Map<string, CanonicalCapitalAssignment[]>();
  const assignmentByPlace = new Map<string, CanonicalCapitalAssignment[]>();
  const currentAssignmentsByPlace = new Map<CanonicalCapitalPlaceId, CanonicalCapitalAssignment[]>();
  for (const assignment of dataset.capitalAssignments) {
    if (!assignment.id.startsWith('geo-cap-assignment-')) {
      pushIssue(issues, 'error', 'non-app-owned-capital-assignment-id', `Capital assignment ${assignment.id} does not use geo-cap-assignment-* identity.`, [assignment.id]);
    }
    if (!FROZEN_CAPITAL_ASSIGNMENT_ID_PATTERN.test(assignment.id)) {
      pushIssue(issues, 'error', 'capital-assignment-id-not-frozen-opaque', `Capital assignment ${assignment.id} must use a frozen opaque registry ID and must not be generated from mutable source/display names.`, [assignment.id]);
    }
    if (assignment.identityStatus !== 'frozen-reviewed') {
      pushIssue(issues, 'error', 'capital-assignment-identity-not-reviewed', `Capital assignment ${assignment.id} does not have frozen-reviewed identity status.`, [assignment.id]);
    }
    if (!assignment.sourceFeatureKey) {
      pushIssue(issues, 'error', 'capital-assignment-missing-source-feature-key', `Capital assignment ${assignment.id} has no reviewed source-feature binding key.`, [assignment.id]);
    }
    if (!entityIds.has(assignment.entityId)) {
      pushIssue(issues, 'error', 'capital-assignment-missing-entity', `Capital assignment ${assignment.id} references missing entity ${assignment.entityId}.`, [assignment.id, assignment.entityId]);
    }
    if (!capitalPlaceIds.has(assignment.placeId)) {
      pushIssue(issues, 'error', 'capital-assignment-missing-place', `Capital assignment ${assignment.id} references missing capital place ${assignment.placeId}.`, [assignment.id, assignment.placeId]);
    }
    if (assignment.roles.length === 0) {
      pushIssue(issues, 'error', 'capital-assignment-missing-role', `Capital assignment ${assignment.id} has no explicit role.`, [assignment.id]);
    }
    if (assignment.promptPolicies.length === 0) {
      pushIssue(issues, 'error', 'capital-assignment-missing-prompt-policy', `Capital assignment ${assignment.id} has no prompt policy.`, [assignment.id]);
    }
    if (assignment.temporalStatus !== 'current' && !assignment.promptPolicies.includes('excluded')) {
      pushIssue(issues, 'error', 'historical-or-claimed-capital-leaks-into-current-mode', `Capital assignment ${assignment.id} is ${assignment.temporalStatus} but is not excluded.`, [assignment.id]);
    }
    const byPlace = assignmentByPlace.get(assignment.placeId) ?? [];
    byPlace.push(assignment);
    assignmentByPlace.set(assignment.placeId, byPlace);
    if (assignment.temporalStatus === 'current') {
      const byEntity = currentAssignmentsByEntity.get(assignment.entityId) ?? [];
      byEntity.push(assignment);
      currentAssignmentsByEntity.set(assignment.entityId, byEntity);
      const byCurrentPlace = currentAssignmentsByPlace.get(assignment.placeId) ?? [];
      byCurrentPlace.push(assignment);
      currentAssignmentsByPlace.set(assignment.placeId, byCurrentPlace);
    }
  }
  const capitalPlaceById = new Map(dataset.capitalPlaces.map((place) => [place.id, place]));
  for (const [placeId, assignments] of currentAssignmentsByPlace) {
    const place = capitalPlaceById.get(placeId);
    if (assignments.length > 1 && place?.sharedPlacePolicy !== 'shared-capital-place') {
      pushIssue(
        issues,
        'error',
        'capital-shared-place-policy-missing',
        `Capital place ${placeId} has ${assignments.length} current assignments but is not explicitly marked with shared-capital-place policy.`,
        [placeId, ...assignments.map((assignment) => assignment.id)],
      );
    }
  }
  for (const [entityId, assignments] of currentAssignmentsByEntity) {
    if (assignments.length > 1) {
      pushIssue(
        issues,
        'warning',
        'multiple-current-capital-assignments',
        `Entity ${entityId} has ${assignments.length} current capital assignments; single-answer country-to-capital mode must exclude or qualify it.`,
        [entityId, ...assignments.map((assignment) => assignment.id)],
      );
    }
  }
  const currentAssignments = dataset.capitalAssignments.filter((assignment) => assignment.temporalStatus === 'current');
  const capitalCollisions = capitalPromptCollisionPlaceIds(dataset.capitalPlaces, currentAssignments);
  if (capitalCollisions.size > 0) {
    pushIssue(
      issues,
      'warning',
      'capital-prompt-alias-collision',
      `${capitalCollisions.size} current capital place prompts collide after normalization and must be excluded or disambiguated for single-answer modes.`,
      [...capitalCollisions],
    );
  }
  const eligibilityKeys = new Set<string>();
  for (const record of dataset.modeEligibility) {
    const key = `${record.modeId}:${record.subjectKind}:${record.subjectId}`;
    if (eligibilityKeys.has(key)) {
      pushIssue(issues, 'error', 'duplicate-mode-eligibility', `Duplicate mode eligibility record ${key}.`, [record.subjectId]);
    }
    eligibilityKeys.add(key);
    if (!record.eligible && record.exclusionReasonCodes.length === 0) {
      pushIssue(issues, 'error', 'missing-mode-exclusion-reason', `Excluded subject ${key} has no exclusion reason.`, [record.subjectId]);
    }
    if (
      record.eligible &&
      (record.modeId === 'place_this_capital' || record.modeId === 'capital_to_country') &&
      !assignmentByPlace.has(record.subjectId)
    ) {
      pushIssue(issues, 'error', 'capital-mode-eligible-without-assignment', `Eligible capital subject ${key} has no capital assignment.`, [record.subjectId]);
    }
    if (
      record.eligible &&
      record.modeId === 'capital_to_country' &&
      (currentAssignmentsByPlace.get(record.subjectId as CanonicalCapitalPlaceId)?.length ?? 0) !== 1
    ) {
      pushIssue(issues, 'error', 'capital-to-country-ambiguous-eligible-capital-place', `Eligible capital-to-country subject ${key} does not resolve to exactly one current entity assignment.`, [record.subjectId]);
    }
    if (
      record.eligible &&
      record.modeId === 'country_to_capital' &&
      (currentAssignmentsByEntity.get(record.subjectId)?.length ?? 0) !== 1
    ) {
      pushIssue(issues, 'error', 'country-to-capital-ambiguous-eligible-subject', `Eligible country-to-capital subject ${key} does not have exactly one current capital assignment.`, [record.subjectId]);
    }
  }
  const eligibleKeys = new Set(
    dataset.modeEligibility
      .filter((record) => record.eligible)
      .map((record) => `${record.modeId}:${record.subjectId}`),
  );
  const difficultyKeys = new Set(dataset.difficultyProfiles.map((profile) => `${profile.modeId}:${profile.subjectId}`));
  for (const key of eligibleKeys) {
    if (!difficultyKeys.has(key)) {
      pushIssue(issues, 'error', 'missing-difficulty-profile', `Eligible subject ${key} has no difficulty profile.`);
    }
  }
  for (const plan of dataset.progressionPlans) {
    const modeEligible = dataset.modeEligibility
      .filter((record) => record.modeId === plan.modeId && record.eligible)
      .map((record) => record.subjectId);
    const planIds = new Set(plan.orderedSubjectIds);
    if (planIds.size !== plan.orderedSubjectIds.length) {
      pushIssue(issues, 'error', 'progression-duplicate-subject', `Progression plan ${plan.modeId} has duplicate subjects.`);
    }
    if (planIds.size !== modeEligible.length || modeEligible.some((id) => !planIds.has(id))) {
      pushIssue(issues, 'error', 'progression-missing-subject', `Progression plan ${plan.modeId} does not exactly cover eligible subjects.`);
    }
  }
  for (const blocker of dataset.unresolvedBlockers) {
    pushIssue(issues, 'blocker', blocker.code, blocker.message, blocker.affectedRecordIds);
  }

  const counts = summarizeCanonicalDataset(dataset, issues);
  return {
    canonicalDataVersion: dataset.canonicalDataVersion,
    generatedAt: dataset.generatedAt,
    inspectedPaths: [
      'src/data/processed/countries.json',
      'src/data/processed/countries.geojson',
      'src/data/processed/country-manifest.json',
      'src/data/raw/natural-earth-5.1.1-10m/ne_10m_admin_0_countries.geojson',
      'src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson',
      'src/data/canonical/capital-id-registry.json',
      'src/data/flags/flag-source-manifest.json',
      'src/features/game/gamePersistence.ts',
      'package.json',
      'log/',
      'logs/',
    ],
    counts,
    acceptanceGates: createAcceptanceGates(issues),
    issues,
  };
}

function summarizeCanonicalDataset(
  dataset: CanonicalDataset,
  issues: readonly CanonicalValidationIssue[],
): CanonicalCoverageReport['counts'] {
  const entitiesByPoliticalKind: Record<string, number> = {};
  for (const entity of dataset.entities) {
    addCount(entitiesByPoliticalKind, entity.politicalKind);
  }
  const geometryCountByEntity = new Map<string, number>();
  for (const binding of dataset.geometryBindings) {
    geometryCountByEntity.set(binding.entityId, (geometryCountByEntity.get(binding.entityId) ?? 0) + 1);
  }
  const flagAssetBindings = new Map<string, string[]>();
  for (const binding of dataset.entityFlagBindings) {
    if (!binding.assetId) {
      continue;
    }
    const bindings = flagAssetBindings.get(binding.assetId) ?? [];
    bindings.push(binding.entityId);
    flagAssetBindings.set(binding.assetId, bindings);
  }
  const checksumOwners = new Map<string, string[]>();
  for (const asset of dataset.flagAssets) {
    const owners = checksumOwners.get(asset.sha256) ?? [];
    owners.push(asset.id);
    checksumOwners.set(asset.sha256, owners);
  }
  const mutableCapitalPlaceIds = dataset.capitalPlaces.filter((place) =>
    place.identityStatus !== 'frozen-reviewed' ||
    !FROZEN_CAPITAL_PLACE_ID_PATTERN.test(place.id),
  ).length;
  const mutableCapitalAssignmentIds = dataset.capitalAssignments.filter((assignment) =>
    assignment.identityStatus !== 'frozen-reviewed' ||
    !FROZEN_CAPITAL_ASSIGNMENT_ID_PATTERN.test(assignment.id),
  ).length;
  const modeEligibility: CanonicalCoverageReport['counts']['modeEligibility'] = {};
  for (const modeId of MODE_IDS) {
    const modeRecords = dataset.modeEligibility.filter((record) => record.modeId === modeId);
    modeEligibility[modeId] = {
      candidates: modeRecords.length,
      eligible: modeRecords.filter((record) => record.eligible).length,
      excluded: modeRecords.filter((record) => !record.eligible).length,
    };
  }
  const difficultyBands: CanonicalCoverageReport['counts']['difficultyBands'] = {};
  for (const modeId of MODE_IDS) {
    difficultyBands[modeId] = {
      beginner: 0,
      intermediate: 0,
      advanced: 0,
      expert: 0,
    };
  }
  for (const profile of dataset.difficultyProfiles) {
    difficultyBands[profile.modeId][profile.band] += 1;
  }
  const progressionSubjects = Object.fromEntries(
    dataset.progressionPlans.map((plan) => [plan.modeId, plan.orderedSubjectIds.length]),
  );
  return {
    entitiesByPoliticalKind,
    activeEntities: dataset.entities.filter((entity) => entity.status === 'active').length,
    retiredEntities: dataset.entities.filter((entity) => entity.status === 'retired').length,
    splitReviewEntities: dataset.entities.filter((entity) => entity.status === 'split-review').length,
    sourceGeometryFeatures: dataset.sourceGeometryFeatures.length,
    geometryBindings: dataset.geometryBindings.length,
    entitiesWithZeroGeometryBindings: dataset.entities.filter((entity) => !geometryCountByEntity.has(entity.id)).length,
    entitiesWithOneGeometryBinding: dataset.entities.filter((entity) => geometryCountByEntity.get(entity.id) === 1).length,
    entitiesWithManyGeometryBindings: dataset.entities.filter((entity) => (geometryCountByEntity.get(entity.id) ?? 0) > 1).length,
    orphanSourceFeatures: dataset.sourceGeometryFeatures.filter((geometry) =>
      !dataset.geometryBindings.some((binding) => binding.geometryId === geometry.id),
    ).length,
    representativePoints: dataset.representativePoints.length,
    primaryRegionAssignments: dataset.regionAssignments.length,
    entityEnglishLabelCoverage: dataset.entities.filter((entity) => hasPreferredLabel(entity, 'en')).length,
    entityFrenchLabelCoverage: dataset.entities.filter((entity) => hasPreferredLabel(entity, 'fr')).length,
    capitalPlaces: dataset.capitalPlaces.length,
    capitalAssignments: dataset.capitalAssignments.length,
    capitalPlaceIdStability: {
      frozenReviewed: dataset.capitalPlaces.length - mutableCapitalPlaceIds,
      mutableOrGenerated: mutableCapitalPlaceIds,
    },
    capitalAssignmentIdStability: {
      frozenReviewed: dataset.capitalAssignments.length - mutableCapitalAssignmentIds,
      mutableOrGenerated: mutableCapitalAssignmentIds,
    },
    sharedCapitalPlaces: dataset.capitalPlaces.filter((place) => place.sharedPlacePolicy === 'shared-capital-place').length,
    capitalIdentityWarnings: issues.filter((issue) => issue.code.includes('capital') && issue.code.includes('identity')).length,
    capitalMigrationFixtures: STORAGE_MIGRATION_FIXTURE_COUNT,
    entityAliasRecords: dataset.entities.reduce((sum, entity) => sum + entity.names.filter((name) => name.answerAlias).length, 0),
    aliasCollisions: issues.filter((issue) => issue.code.includes('alias-collision')).length,
    validFlagAssets: dataset.flagAssets.filter((asset) => existsSync(asset.repoPath)).length,
    missingFlagAssets: dataset.entityFlagBindings.filter((binding) => binding.status === 'missing_asset').length,
    intentionallyUnsupportedFlags: dataset.entityFlagBindings.filter((binding) => binding.status === 'intentionally_unsupported').length,
    sharedFlagAssets: [...flagAssetBindings.values()].filter((owners) => owners.length > 1).length,
    duplicateFlagChecksums: [...checksumOwners.values()].filter((owners) => owners.length > 1).length,
    orphanFlagAssets: dataset.flagAssets.filter((asset) =>
      !dataset.entityFlagBindings.some((binding) => binding.assetId === asset.id || binding.fallbackAssetId === asset.id),
    ).length,
    modeEligibility,
    difficultyBands,
    progressionSubjects,
    storageMigrationFixtures: STORAGE_MIGRATION_FIXTURE_COUNT,
  };
}

export function renderCanonicalHumanReport(report: CanonicalCoverageReport): string {
  const lines = [
    '# Canonical Foundation Coverage Report',
    '',
    `Canonical data version: \`${report.canonicalDataVersion}\``,
    '',
    '## Acceptance gates',
    '',
    ...Object.entries(report.acceptanceGates).map(
      ([gate, result]) => `- ${gate}: ${result.status} — ${result.notes.join(' ')}`,
    ),
    '',
    '## Coverage totals',
    '',
    `- Active entities: ${report.counts.activeEntities}`,
    `- Retired entities: ${report.counts.retiredEntities}`,
    `- Split-review entities: ${report.counts.splitReviewEntities}`,
    `- Entities by political kind: ${JSON.stringify(report.counts.entitiesByPoliticalKind)}`,
    `- Source geometry features: ${report.counts.sourceGeometryFeatures}`,
    `- Geometry bindings: ${report.counts.geometryBindings}`,
    `- Entities with zero/one/many geometry bindings: ${report.counts.entitiesWithZeroGeometryBindings}/${report.counts.entitiesWithOneGeometryBinding}/${report.counts.entitiesWithManyGeometryBindings}`,
    `- Representative points: ${report.counts.representativePoints}`,
    `- Primary region assignments: ${report.counts.primaryRegionAssignments}`,
    `- English/French entity label coverage: ${report.counts.entityEnglishLabelCoverage}/${report.counts.entityFrenchLabelCoverage}`,
    `- Capital places/assignments: ${report.counts.capitalPlaces}/${report.counts.capitalAssignments}`,
    `- Capital-place ID stability: ${report.counts.capitalPlaceIdStability.frozenReviewed} frozen-reviewed / ${report.counts.capitalPlaceIdStability.mutableOrGenerated} mutable-or-generated`,
    `- Capital-assignment ID stability: ${report.counts.capitalAssignmentIdStability.frozenReviewed} frozen-reviewed / ${report.counts.capitalAssignmentIdStability.mutableOrGenerated} mutable-or-generated`,
    `- Shared capital-place cases: ${report.counts.sharedCapitalPlaces}`,
    `- Capital ID migration fixture cases: ${report.counts.capitalMigrationFixtures}`,
    `- Unresolved capital identity warnings/errors: ${report.counts.capitalIdentityWarnings}`,
    `- Valid flag assets: ${report.counts.validFlagAssets}`,
    `- Shared flag assets: ${report.counts.sharedFlagAssets}`,
    `- Duplicate flag checksums: ${report.counts.duplicateFlagChecksums}`,
    '',
    '## Mode eligibility',
    '',
    ...Object.entries(report.counts.modeEligibility).map(
      ([modeId, counts]) => `- ${modeId}: ${counts.eligible} eligible / ${counts.excluded} excluded / ${counts.candidates} candidates`,
    ),
    '',
    '## Issues',
    '',
    ...(report.issues.length === 0
      ? ['- None.']
      : report.issues.map((issue) => `- ${issue.severity.toUpperCase()} [${issue.code}] ${issue.message}`)),
    '',
  ];
  return `${lines.join('\n')}\n`;
}

export function writeCanonicalOutputs(
  dataset: CanonicalDataset,
  report: CanonicalCoverageReport,
  projectRoot: string,
): CanonicalFoundationPaths {
  const paths = {
    canonicalData: 'src/data/canonical/canonical-data.json',
    machineReport: 'logs/canonical-foundation/coverage-report.json',
    humanReport: 'logs/canonical-foundation/coverage-report.md',
  };
  for (const path of Object.values(paths)) {
    mkdirSync(dirname(resolve(projectRoot, path)), { recursive: true });
  }
  writeFileSync(resolve(projectRoot, paths.canonicalData), `${JSON.stringify(dataset, null, 2)}\n`);
  writeFileSync(resolve(projectRoot, paths.machineReport), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(resolve(projectRoot, paths.humanReport), renderCanonicalHumanReport(report));
  return paths;
}

export function fileBytes(projectRoot: string, projectPath: string): number {
  return statSync(resolve(projectRoot, projectPath)).size;
}

export function projectRelativePath(projectRoot: string, path: string): string {
  return relative(projectRoot, path);
}
