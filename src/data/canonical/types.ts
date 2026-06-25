import type { CountryId, GeographyEntityCategory, PlayablePoolId } from '../types';

export type CanonicalDataVersion = string;
export type CanonicalEntityId = `geo-ent-${string}`;
export type CanonicalGeometryId = `geo-geom-${string}`;
export type CanonicalRegionId = `geo-region-${string}`;
export type CanonicalCapitalPlaceId = `geo-cap-place-${string}`;
export type CanonicalCapitalAssignmentId = `geo-cap-assignment-${string}`;
export type CanonicalFlagAssetId = `geo-flag-${string}`;
export type CanonicalModeId =
  | 'place_this_country'
  | 'place_this_capital'
  | 'country_to_capital'
  | 'capital_to_country'
  | 'flag_to_country';

export type CanonicalEntityStatus = 'active' | 'retired' | 'split-review';
export type PoliticalKind =
  | 'sovereign_state'
  | 'dependency'
  | 'territory'
  | 'disputed_entity'
  | 'special_entity';
export type DisputeClassification =
  | 'not_disputed'
  | 'disputed_or_claimed'
  | 'special_non_sovereign';
export type CanonicalRelationshipKind =
  | 'administered_by'
  | 'sovereign_association'
  | 'constituent_of'
  | 'part_of'
  | 'claimed_by'
  | 'associated_with';
export type GeometryBindingRole =
  | 'primary'
  | 'detached'
  | 'island'
  | 'overseas'
  | 'shared'
  | 'claimed'
  | 'visual-only'
  | 'excluded';
export type GeometryBindingPurpose =
  | 'display'
  | 'hit-target'
  | 'context'
  | 'claim-overlay'
  | 'label-support';
export type RepresentativePointPurpose =
  | 'label'
  | 'map-focus'
  | 'feedback'
  | 'fallback-hit-target';
export type CapitalRole =
  | 'official'
  | 'constitutional'
  | 'administrative'
  | 'seat_of_government'
  | 'executive'
  | 'legislative'
  | 'judicial'
  | 'de_facto'
  | 'ceremonial'
  | 'other';
export type TemporalStatus = 'current' | 'historical' | 'claimed';
export type CapitalIdentityStatus = 'frozen-reviewed';
export type CapitalSharedPlacePolicy = 'single-assignment' | 'shared-capital-place';
export type FlagBindingRole = 'official' | 'territory' | 'disputed-symbol' | 'special-symbol' | 'category-fallback';
export type EntityFlagStatus =
  | 'available'
  | 'none_expected'
  | 'missing_asset'
  | 'intentionally_unsupported';
export type DifficultyBand = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export interface SourceProvenance {
  sourceId: string;
  sourceName: string;
  sourceVersion: string;
  sourceUrl?: string;
  license: string;
  retrievedOrPinned: string;
  transformation: string;
}

export interface CanonicalExternalIdentifier {
  system: 'natural-earth' | 'iso-3166-1-alpha-2' | 'iso-3166-1-alpha-3' | 'iso-3166-1-numeric' | 'un-m49-compatible' | 'wikidata' | 'flag-icons';
  value: string;
  provenanceSourceId: string;
}

export interface CanonicalNameRecord {
  locale: 'en' | 'fr';
  value: string;
  usage:
    | 'preferred'
    | 'preferred-short'
    | 'official-long'
    | 'common'
    | 'endonym'
    | 'alternative-spelling'
    | 'historical'
    | 'input-only'
    | 'legacy-migration';
  promptEligible: boolean;
  answerAlias: boolean;
  provenanceSourceId: string;
}

export interface CanonicalRelationship {
  kind: CanonicalRelationshipKind;
  targetEntityId: CanonicalEntityId;
  provenanceSourceId: string;
  note?: string;
}

export interface CanonicalEntity {
  id: CanonicalEntityId;
  legacyRuntimeCountryId: CountryId;
  status: CanonicalEntityStatus;
  politicalKind: PoliticalKind;
  sourceCategory: GeographyEntityCategory;
  gameplaySets: PlayablePoolId[];
  disputeClassification: DisputeClassification;
  names: CanonicalNameRecord[];
  relationships: CanonicalRelationship[];
  externalIdentifiers: CanonicalExternalIdentifier[];
  redirectsFrom: string[];
  mergeSources: string[];
  retirement?: {
    reason: string;
    successorEntityId?: CanonicalEntityId;
  };
  splitReview?: {
    reason: string;
    candidateEntityIds: CanonicalEntityId[];
  };
  provenanceSourceIds: string[];
  notes?: string;
}

export interface SourceGeometryFeatureReference {
  id: CanonicalGeometryId;
  sourceFeatureId: string;
  legacyRuntimeGeometryId: CountryId;
  naturalEarthAdm0A3: string;
  naturalEarthNeId?: string;
  geometryType: 'Polygon' | 'MultiPolygon';
  provenanceSourceId: string;
  transformation: string;
}

export interface CanonicalGeometryBinding {
  entityId: CanonicalEntityId;
  geometryId: CanonicalGeometryId;
  role: GeometryBindingRole;
  purposes: GeometryBindingPurpose[];
  worldviewPolicyId: string;
  singleAnswerPolicy: 'exclusive' | 'shared-explicit' | 'visual-only' | 'excluded';
  provenanceSourceId: string;
  notes?: string;
}

export interface CanonicalRepresentativePoint {
  id: `geo-rep-${string}`;
  subjectEntityId: CanonicalEntityId;
  lon: number;
  lat: number;
  purposes: RepresentativePointPurpose[];
  method: 'source-label' | 'manual' | 'pointOnFeature' | 'centroid-adjusted';
  geometryId?: CanonicalGeometryId;
  provenanceSourceId: string;
}

export interface CanonicalRegion {
  id: CanonicalRegionId;
  scheme: 'continent' | 'un-region' | 'un-subregion' | 'world-bank-region';
  labelEn: string;
  labelFr: string;
  provenanceSourceId: string;
}

export interface CanonicalRegionAssignment {
  entityId: CanonicalEntityId;
  primaryRegionId: CanonicalRegionId;
  additionalRegionIds: CanonicalRegionId[];
  politicalAffiliationRegionIds: CanonicalRegionId[];
  provenanceSourceId: string;
  notes?: string;
}

export interface CanonicalCapitalPlace {
  id: CanonicalCapitalPlaceId;
  names: CanonicalNameRecord[];
  lon: number;
  lat: number;
  identityStatus: CapitalIdentityStatus;
  sourceFeatureKeys: string[];
  sharedPlacePolicy: CapitalSharedPlacePolicy;
  sharedWithEntityIds?: CanonicalEntityId[];
  identityNotes?: string;
  provenanceSourceIds: string[];
}

export interface CanonicalCapitalAssignment {
  id: CanonicalCapitalAssignmentId;
  entityId: CanonicalEntityId;
  placeId: CanonicalCapitalPlaceId;
  roles: CapitalRole[];
  temporalStatus: TemporalStatus;
  validFrom?: string;
  validTo?: string;
  promptPolicies: Array<'primary' | 'accepted-alternative' | 'role-qualified' | 'multi-answer' | 'disambiguated' | 'excluded'>;
  identityStatus: CapitalIdentityStatus;
  sourceFeatureKey: string;
  identityNotes?: string;
  provenanceSourceIds: string[];
}

export interface CanonicalFlagAsset {
  id: CanonicalFlagAssetId;
  repoPath: string;
  publicPath: string;
  sha256: string;
  mediaType: 'image/svg+xml';
  provenanceSourceId: string;
  license: string;
  quizEligible: boolean;
  sharedGroupPolicy: 'single-answer-unique' | 'shared-exclude' | 'multi-answer-required' | 'category-fallback';
}

export interface CanonicalEntityFlagBinding {
  entityId: CanonicalEntityId;
  status: EntityFlagStatus;
  assetId?: CanonicalFlagAssetId;
  fallbackAssetId?: CanonicalFlagAssetId;
  role?: FlagBindingRole;
  validFrom?: string;
  validTo?: string;
  reason?: string;
  provenanceSourceId: string;
}

export interface ModeCapabilityRequirement {
  modeId: CanonicalModeId;
  subjectKind: 'entity' | 'capital-place' | 'capital-assignment' | 'flag-asset';
  requiredCapabilities: string[];
}

export interface ModeEligibilityRecord {
  modeId: CanonicalModeId;
  subjectKind: 'entity' | 'capital-place' | 'capital-assignment' | 'flag-asset';
  subjectId: string;
  eligible: boolean;
  exclusionReasonCodes: string[];
  capabilityIds: string[];
}

export interface DifficultyProfile {
  modeId: CanonicalModeId;
  subjectId: string;
  methodologyVersion: string;
  score: number;
  band: DifficultyBand;
  factors: Record<string, number | string | boolean>;
  manualOverride?: {
    score: number;
    reason: string;
  };
}

export interface ProgressionPlan {
  modeId: CanonicalModeId;
  version: string;
  orderedSubjectIds: string[];
  orderingMethod: string;
}

export interface CanonicalStoragePlan {
  rootStorageKey: string;
  storageSchemaVersion: number;
  canonicalDataVersion: CanonicalDataVersion;
  legacyStorageKeys: string[];
  migrationPolicy: string;
  staleIdPolicy: 'migrate-merge-retire-or-quarantine';
}

export interface CanonicalDataset {
  canonicalDataVersion: CanonicalDataVersion;
  generatedAt: string;
  provenance: SourceProvenance[];
  entities: CanonicalEntity[];
  sourceGeometryFeatures: SourceGeometryFeatureReference[];
  geometryBindings: CanonicalGeometryBinding[];
  representativePoints: CanonicalRepresentativePoint[];
  regions: CanonicalRegion[];
  regionAssignments: CanonicalRegionAssignment[];
  capitalPlaces: CanonicalCapitalPlace[];
  capitalAssignments: CanonicalCapitalAssignment[];
  flagAssets: CanonicalFlagAsset[];
  entityFlagBindings: CanonicalEntityFlagBinding[];
  modeCapabilityRequirements: ModeCapabilityRequirement[];
  modeEligibility: ModeEligibilityRecord[];
  difficultyProfiles: DifficultyProfile[];
  progressionPlans: ProgressionPlan[];
  storagePlan: CanonicalStoragePlan;
  unresolvedBlockers: Array<{
    code: string;
    message: string;
    affectedRecordIds: string[];
  }>;
}
