import type { CanonicalDataVersion, CanonicalEntityId, CanonicalModeId } from './types';

export const CANONICAL_ROOT_STORAGE_KEY = 'geography-app:root-state:v1';
export const CANONICAL_STORAGE_SCHEMA_VERSION = 1;
export const CANONICAL_DATA_VERSION: CanonicalDataVersion = 'canonical-2026-06-24-foundation-v1';

export type PreviousErrorSubjectKind = 'entity' | 'capital-place' | 'capital-assignment' | 'flag-asset';

export interface PreviousErrorRecord {
  modeId: CanonicalModeId;
  subjectKind: PreviousErrorSubjectKind;
  subjectId: string;
  promptVariant?: string;
  attempts: number;
  misses: number;
  lastMissedAtMs?: number;
}

export interface CanonicalRootState {
  storageSchemaVersion: number;
  canonicalDataVersion: CanonicalDataVersion;
  settings: {
    modeId: CanonicalModeId;
    entitySetId: string;
    regionIds: string[];
  };
  previousErrors: PreviousErrorRecord[];
  migrationsApplied: string[];
  orphanedRecords: QuarantinedStorageRecord[];
}

export interface QuarantinedStorageRecord {
  reasonCode:
    | 'retired-without-successor'
    | 'split-requires-review'
    | 'stale-mode-id'
    | 'stale-subject-id'
    | 'ambiguous-legacy-display-name'
    | 'invalid-record';
  originalRecord: unknown;
  candidateSubjectIds?: string[];
}

export interface StorageMigrationPlan {
  validModeIds: ReadonlySet<string>;
  validSubjectIds: ReadonlySet<string>;
  idRedirects: ReadonlyMap<string, string>;
  idMerges: ReadonlyMap<string, string>;
  changedAssignmentTargets: ReadonlyMap<string, string>;
  retiredIds: ReadonlySet<string>;
  splitReviewIds: ReadonlyMap<string, string[]>;
  legacyDisplayNameToSubjectIds: ReadonlyMap<string, string[]>;
}

export interface StorageMigrationResult {
  previousErrors: PreviousErrorRecord[];
  quarantine: QuarantinedStorageRecord[];
  migrationsApplied: string[];
}

function isFiniteCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function aggregateKey(record: PreviousErrorRecord): string {
  return [
    record.modeId,
    record.subjectKind,
    record.subjectId,
    record.promptVariant ?? '',
  ].join('\u001f');
}

function normalizeLegacyDisplayName(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en');
}

function toPreviousErrorRecord(value: unknown): PreviousErrorRecord | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.modeId !== 'string' ||
    typeof candidate.subjectKind !== 'string' ||
    typeof candidate.subjectId !== 'string' ||
    !isFiniteCount(candidate.attempts) ||
    !isFiniteCount(candidate.misses)
  ) {
    return null;
  }

  return {
    modeId: candidate.modeId as CanonicalModeId,
    subjectKind: candidate.subjectKind as PreviousErrorSubjectKind,
    subjectId: candidate.subjectId,
    promptVariant: typeof candidate.promptVariant === 'string'
      ? candidate.promptVariant
      : undefined,
    attempts: candidate.attempts,
    misses: candidate.misses,
    lastMissedAtMs: typeof candidate.lastMissedAtMs === 'number'
      ? candidate.lastMissedAtMs
      : undefined,
  };
}

function resolveSubjectId(
  record: PreviousErrorRecord,
  plan: StorageMigrationPlan,
): { subjectId?: string; quarantine?: QuarantinedStorageRecord; migration?: string } {
  if (plan.idRedirects.has(record.subjectId)) {
    return {
      subjectId: plan.idRedirects.get(record.subjectId),
      migration: 'id-redirect',
    };
  }
  if (plan.idMerges.has(record.subjectId)) {
    return {
      subjectId: plan.idMerges.get(record.subjectId),
      migration: 'id-merge',
    };
  }
  if (record.subjectKind === 'capital-assignment' && plan.changedAssignmentTargets.has(record.subjectId)) {
    return {
      subjectId: plan.changedAssignmentTargets.get(record.subjectId),
      migration: 'capital-assignment-target-change',
    };
  }
  if (plan.retiredIds.has(record.subjectId)) {
    return {
      quarantine: {
        reasonCode: 'retired-without-successor',
        originalRecord: record,
      },
    };
  }
  if (plan.splitReviewIds.has(record.subjectId)) {
    return {
      quarantine: {
        reasonCode: 'split-requires-review',
        originalRecord: record,
        candidateSubjectIds: plan.splitReviewIds.get(record.subjectId),
      },
    };
  }
  if (plan.validSubjectIds.has(record.subjectId)) {
    return { subjectId: record.subjectId };
  }

  const legacyDisplayName = normalizeLegacyDisplayName(record.subjectId);
  const displayNameMatches = plan.legacyDisplayNameToSubjectIds.get(legacyDisplayName) ?? [];
  if (displayNameMatches.length === 1) {
    return {
      subjectId: displayNameMatches[0],
      migration: 'legacy-display-name',
    };
  }
  if (displayNameMatches.length > 1) {
    return {
      quarantine: {
        reasonCode: 'ambiguous-legacy-display-name',
        originalRecord: record,
        candidateSubjectIds: displayNameMatches,
      },
    };
  }

  return {
    quarantine: {
      reasonCode: 'stale-subject-id',
      originalRecord: record,
    },
  };
}

export function migratePreviousErrors(
  records: readonly unknown[],
  plan: StorageMigrationPlan,
): StorageMigrationResult {
  const migratedByKey = new Map<string, PreviousErrorRecord>();
  const quarantine: QuarantinedStorageRecord[] = [];
  const migrationsApplied = new Set<string>();

  for (const value of records) {
    const record = toPreviousErrorRecord(value);
    if (!record) {
      quarantine.push({ reasonCode: 'invalid-record', originalRecord: value });
      continue;
    }

    if (!plan.validModeIds.has(record.modeId)) {
      quarantine.push({ reasonCode: 'stale-mode-id', originalRecord: record });
      continue;
    }

    const resolution = resolveSubjectId(record, plan);
    if (resolution.quarantine) {
      quarantine.push(resolution.quarantine);
      continue;
    }
    if (!resolution.subjectId) {
      quarantine.push({ reasonCode: 'stale-subject-id', originalRecord: record });
      continue;
    }
    if (resolution.migration) {
      migrationsApplied.add(resolution.migration);
    }

    const migrated: PreviousErrorRecord = {
      ...record,
      subjectId: resolution.subjectId,
    };
    const key = aggregateKey(migrated);
    const existing = migratedByKey.get(key);
    if (!existing) {
      migratedByKey.set(key, migrated);
      continue;
    }
    migratedByKey.set(key, {
      ...existing,
      attempts: existing.attempts + migrated.attempts,
      misses: existing.misses + migrated.misses,
      lastMissedAtMs: Math.max(existing.lastMissedAtMs ?? 0, migrated.lastMissedAtMs ?? 0) || undefined,
    });
    migrationsApplied.add('aggregate-merge');
  }

  return {
    previousErrors: [...migratedByKey.values()].sort((left, right) =>
      aggregateKey(left).localeCompare(aggregateKey(right)),
    ),
    quarantine,
    migrationsApplied: [...migrationsApplied].sort(),
  };
}

export function canonicalEntityIdFromLegacyRuntimeId(legacyRuntimeId: string): CanonicalEntityId {
  return `geo-ent-${legacyRuntimeId}` as CanonicalEntityId;
}
