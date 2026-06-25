import { describe, expect, it } from 'vitest';

import {
  CANONICAL_DATA_VERSION,
  CANONICAL_ROOT_STORAGE_KEY,
  CANONICAL_STORAGE_SCHEMA_VERSION,
  canonicalEntityIdFromLegacyRuntimeId,
  migratePreviousErrors,
  type PreviousErrorRecord,
  type StorageMigrationPlan,
} from '../../src/data/canonical/storageMigration';

function record(subjectId: string, overrides: Partial<PreviousErrorRecord> = {}): PreviousErrorRecord {
  return {
    modeId: 'place_this_country',
    subjectKind: 'entity',
    subjectId,
    attempts: 2,
    misses: 1,
    lastMissedAtMs: 10,
    ...overrides,
  };
}

function plan(): StorageMigrationPlan {
  return {
    validModeIds: new Set(['place_this_country', 'place_this_capital', 'country_to_capital', 'flag_to_country']),
    validSubjectIds: new Set([
      'geo-ent-fra',
      'geo-ent-deu',
      'geo-ent-merged',
      'geo-ent-display',
      'geo-cap-place-renamed',
      'geo-cap-place-shared',
      'geo-cap-assignment-new-target',
    ]),
    idRedirects: new Map([
      ['old-fra', 'geo-ent-fra'],
      ['old-capital-renamed', 'geo-cap-place-renamed'],
    ]),
    idMerges: new Map([
      ['old-a', 'geo-ent-merged'],
      ['old-b', 'geo-ent-merged'],
      ['old-capital-duplicate-a', 'geo-cap-place-shared'],
      ['old-capital-duplicate-b', 'geo-cap-place-shared'],
    ]),
    changedAssignmentTargets: new Map([
      ['old-capital-assignment-target', 'geo-cap-assignment-new-target'],
    ]),
    retiredIds: new Set(['old-retired']),
    splitReviewIds: new Map([
      ['old-split', ['geo-ent-fra', 'geo-ent-deu']],
      ['old-capital-split', ['geo-cap-place-north', 'geo-cap-place-south']],
    ]),
    legacyDisplayNameToSubjectIds: new Map([
      ['displayland', ['geo-ent-display']],
      ['ambiguous', ['geo-ent-fra', 'geo-ent-deu']],
    ]),
  };
}

describe('canonical previous-error storage migration', () => {
  it('declares storage and canonical data versions independently', () => {
    expect(CANONICAL_ROOT_STORAGE_KEY).toBe('geography-app:root-state:v1');
    expect(CANONICAL_STORAGE_SCHEMA_VERSION).toBe(1);
    expect(CANONICAL_DATA_VERSION).toBe('canonical-2026-06-24-foundation-v1');
  });

  it('creates app-owned entity IDs from legacy runtime IDs', () => {
    expect(canonicalEntityIdFromLegacyRuntimeId('fra')).toBe('geo-ent-fra');
  });

  it('migrates one-to-one redirects and unambiguous legacy display-name keys', () => {
    const result = migratePreviousErrors([
      record('old-fra'),
      record('Displayland'),
    ], plan());

    expect(result.previousErrors.map((entry) => entry.subjectId).sort()).toEqual([
      'geo-ent-display',
      'geo-ent-fra',
    ]);
    expect(result.quarantine).toEqual([]);
    expect(result.migrationsApplied).toEqual(['id-redirect', 'legacy-display-name']);
  });

  it('merges stale subjects into one canonical subject without silent data loss', () => {
    const result = migratePreviousErrors([
      record('old-a', { attempts: 2, misses: 1, lastMissedAtMs: 10 }),
      record('old-b', { attempts: 3, misses: 2, lastMissedAtMs: 50 }),
    ], plan());

    expect(result.previousErrors).toEqual([
      {
        modeId: 'place_this_country',
        subjectKind: 'entity',
        subjectId: 'geo-ent-merged',
        attempts: 5,
        misses: 3,
        lastMissedAtMs: 50,
      },
    ]);
    expect(result.migrationsApplied).toEqual(['aggregate-merge', 'id-merge']);
  });

  it('quarantines retirements, splits, stale modes, stale subjects, ambiguous names, and invalid records', () => {
    const result = migratePreviousErrors([
      record('old-retired'),
      record('old-split'),
      record('geo-ent-fra', { modeId: 'legacy_capital_mode' as PreviousErrorRecord['modeId'] }),
      record('does-not-exist'),
      record('Ambiguous'),
      { nope: true },
    ], plan());

    expect(result.previousErrors).toEqual([]);
    expect(result.quarantine.map((entry) => entry.reasonCode)).toEqual([
      'retired-without-successor',
      'split-requires-review',
      'stale-mode-id',
      'stale-subject-id',
      'ambiguous-legacy-display-name',
      'invalid-record',
    ]);
  });

  it('migrates renamed and merged capital places without silent data loss', () => {
    const result = migratePreviousErrors([
      record('old-capital-renamed', { subjectKind: 'capital-place', modeId: 'place_this_capital' }),
      record('old-capital-duplicate-a', { subjectKind: 'capital-place', modeId: 'place_this_capital', attempts: 2, misses: 1 }),
      record('old-capital-duplicate-b', { subjectKind: 'capital-place', modeId: 'place_this_capital', attempts: 3, misses: 2 }),
    ], plan());

    expect(result.previousErrors).toEqual([
      {
        modeId: 'place_this_capital',
        subjectKind: 'capital-place',
        subjectId: 'geo-cap-place-renamed',
        attempts: 2,
        misses: 1,
        lastMissedAtMs: 10,
      },
      {
        modeId: 'place_this_capital',
        subjectKind: 'capital-place',
        subjectId: 'geo-cap-place-shared',
        attempts: 5,
        misses: 3,
        lastMissedAtMs: 10,
      },
    ]);
    expect(result.quarantine).toEqual([]);
    expect(result.migrationsApplied).toEqual(['aggregate-merge', 'id-merge', 'id-redirect']);
  });

  it('quarantines split and unknown capital-place records for review', () => {
    const result = migratePreviousErrors([
      record('old-capital-split', { subjectKind: 'capital-place', modeId: 'place_this_capital' }),
      record('unknown-capital-record', { subjectKind: 'capital-place', modeId: 'place_this_capital' }),
    ], plan());

    expect(result.previousErrors).toEqual([]);
    expect(result.quarantine.map((entry) => entry.reasonCode)).toEqual([
      'split-requires-review',
      'stale-subject-id',
    ]);
    expect(result.quarantine[0]?.candidateSubjectIds).toEqual([
      'geo-cap-place-north',
      'geo-cap-place-south',
    ]);
  });

  it('quarantines retired capital assignments and migrates changed assignment targets explicitly', () => {
    const result = migratePreviousErrors([
      record('old-retired', { subjectKind: 'capital-assignment', modeId: 'country_to_capital' }),
      record('old-capital-assignment-target', { subjectKind: 'capital-assignment', modeId: 'country_to_capital' }),
    ], plan());

    expect(result.previousErrors).toEqual([
      {
        modeId: 'country_to_capital',
        subjectKind: 'capital-assignment',
        subjectId: 'geo-cap-assignment-new-target',
        attempts: 2,
        misses: 1,
        lastMissedAtMs: 10,
      },
    ]);
    expect(result.quarantine.map((entry) => entry.reasonCode)).toEqual([
      'retired-without-successor',
    ]);
    expect(result.migrationsApplied).toEqual(['capital-assignment-target-change']);
  });
});
