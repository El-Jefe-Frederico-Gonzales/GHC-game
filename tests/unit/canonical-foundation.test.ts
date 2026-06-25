import { describe, expect, it } from 'vitest';

import capitalIdRegistry from '../../src/data/canonical/capital-id-registry.json';
import canonicalData from '../../src/data/canonical/canonical-data.json';
import type { CanonicalDataset } from '../../src/data/canonical/types';
import { validateCanonicalDataset } from '../../scripts/lib/canonical-foundation';

const dataset = canonicalData as unknown as CanonicalDataset;

describe('canonical foundation dataset', () => {
  it('uses app-owned canonical IDs and keeps legacy/source IDs as metadata', () => {
    expect(dataset.canonicalDataVersion).toBe('canonical-2026-06-24-foundation-v1');
    expect(dataset.entities).toHaveLength(258);
    expect(dataset.entities.every((entity) => entity.id.startsWith('geo-ent-'))).toBe(true);
    expect(dataset.entities.every((entity) => entity.id !== entity.legacyRuntimeCountryId)).toBe(true);
    expect(dataset.entities.every((entity) => entity.redirectsFrom.includes(entity.legacyRuntimeCountryId))).toBe(true);
    expect(
      dataset.entities.every((entity) =>
        entity.externalIdentifiers.some((identifier) =>
          identifier.system === 'natural-earth' &&
          identifier.value.toLowerCase() !== entity.id,
        ),
      ),
    ).toBe(true);
  });

  it('separates canonical entities from source geometry bindings', () => {
    expect(dataset.sourceGeometryFeatures).toHaveLength(258);
    expect(dataset.geometryBindings).toHaveLength(258);
    expect(dataset.geometryBindings.every((binding) => binding.purposes.includes('display'))).toBe(true);
    expect(dataset.geometryBindings.every((binding) => binding.purposes.includes('hit-target'))).toBe(true);
    expect(dataset.geometryBindings.every((binding) => binding.singleAnswerPolicy === 'exclusive')).toBe(true);
    expect(new Set(dataset.geometryBindings.map((binding) => binding.entityId)).size).toBe(258);
  });

  it('supports one canonical entity mapped to multiple source geometry features', () => {
    const sourceBinding = dataset.geometryBindings[0];
    const sourceGeometry = dataset.sourceGeometryFeatures.find((geometry) =>
      geometry.id === sourceBinding.geometryId,
    );
    expect(sourceGeometry).toBeDefined();

    const fixture = structuredClone(dataset) as CanonicalDataset;
    fixture.sourceGeometryFeatures.push({
      ...sourceGeometry!,
      id: 'geo-geom-fixture-detached-island',
      sourceFeatureId: 'fixture:detached-island',
      legacyRuntimeGeometryId: 'fixture-detached-island',
      transformation: 'Unit-test fixture proving one entity can bind to multiple source geometries.',
    });
    fixture.geometryBindings.push({
      ...sourceBinding,
      geometryId: 'geo-geom-fixture-detached-island',
      role: 'detached',
      purposes: ['display', 'hit-target'],
      notes: 'Unit-test fixture only.',
    });

    const report = validateCanonicalDataset(fixture);
    expect(report.issues.filter((issue) => issue.severity === 'error')).toHaveLength(0);
    expect(report.counts.entitiesWithManyGeometryBindings).toBe(1);
  });

  it('has bilingual labels, regions, representative points, and explicit Antarctica policy', () => {
    expect(dataset.entities.every((entity) =>
      entity.names.some((name) => name.locale === 'en' && name.usage === 'preferred'),
    )).toBe(true);
    expect(dataset.entities.every((entity) =>
      entity.names.some((name) => name.locale === 'fr' && name.usage === 'preferred'),
    )).toBe(true);
    expect(dataset.regionAssignments).toHaveLength(258);
    expect(dataset.representativePoints).toHaveLength(258);

    const antarctica = dataset.entities.find((entity) => entity.legacyRuntimeCountryId === 'ata');
    expect(antarctica).toMatchObject({
      id: 'geo-ent-ata',
      politicalKind: 'special_entity',
      gameplaySets: ['all'],
    });
    expect(
      dataset.modeEligibility.find((record) =>
        record.modeId === 'place_this_country' && record.subjectId === 'geo-ent-ata',
      ),
    ).toMatchObject({
      eligible: false,
      exclusionReasonCodes: ['special-antarctica-excluded-default-mode'],
    });
  });

  it('derives mode eligibility, difficulty, and progression without a global playable flag', () => {
    const placeMode = dataset.modeEligibility.filter((record) => record.modeId === 'place_this_country');
    const countryToCapitalMode = dataset.modeEligibility.filter((record) => record.modeId === 'country_to_capital');
    const placeCapitalMode = dataset.modeEligibility.filter((record) => record.modeId === 'place_this_capital');
    const capitalToCountryMode = dataset.modeEligibility.filter((record) => record.modeId === 'capital_to_country');
    const flagMode = dataset.modeEligibility.filter((record) => record.modeId === 'flag_to_country');

    expect(placeMode.filter((record) => record.eligible)).toHaveLength(257);
    expect(countryToCapitalMode.filter((record) => record.eligible)).toHaveLength(183);
    expect(placeCapitalMode.filter((record) => record.eligible)).toHaveLength(211);
    expect(capitalToCountryMode.filter((record) => record.eligible)).toHaveLength(211);
    expect(countryToCapitalMode.some((record) => record.exclusionReasonCodes.includes('capital-source-missing'))).toBe(false);
    expect(flagMode.filter((record) => record.eligible)).toHaveLength(238);
    expect(dataset.difficultyProfiles.every((profile) => profile.methodologyVersion === 'canonical-difficulty-v1')).toBe(true);

    for (const plan of dataset.progressionPlans) {
      const eligibleIds = dataset.modeEligibility
        .filter((record) => record.modeId === plan.modeId && record.eligible)
        .map((record) => record.subjectId);
      expect(new Set(plan.orderedSubjectIds).size).toBe(plan.orderedSubjectIds.length);
      expect(new Set(plan.orderedSubjectIds)).toEqual(new Set(eligibleIds));
    }
  });

  it('populates capital places and assignments from the local Natural Earth places source', () => {
    const registryPlaceIds = new Set(capitalIdRegistry.places.map((place) => place.id));
    const registryAssignmentIds = new Set(capitalIdRegistry.assignments.map((assignment) => assignment.id));
    expect(dataset.capitalPlaces).toHaveLength(214);
    expect(dataset.capitalAssignments).toHaveLength(214);
    expect(dataset.unresolvedBlockers).toHaveLength(0);
    expect(dataset.capitalPlaces.every((place) => /^geo-cap-place-[0-9a-f]{12}$/.test(place.id))).toBe(true);
    expect(dataset.capitalAssignments.every((assignment) => /^geo-cap-assignment-[0-9a-f]{12}$/.test(assignment.id))).toBe(true);
    expect(dataset.capitalPlaces.every((place) => registryPlaceIds.has(place.id))).toBe(true);
    expect(dataset.capitalAssignments.every((assignment) => registryAssignmentIds.has(assignment.id))).toBe(true);
    expect(dataset.capitalPlaces.every((place) =>
      place.identityStatus === 'frozen-reviewed' &&
      place.sourceFeatureKeys.length > 0 &&
      place.sharedPlacePolicy === 'single-assignment',
    )).toBe(true);
    expect(dataset.capitalAssignments.every((assignment) =>
      assignment.identityStatus === 'frozen-reviewed' &&
      assignment.sourceFeatureKey.startsWith('natural-earth-populated-places-10m-5.1.1:ne-id:'),
    )).toBe(true);
    expect(dataset.capitalPlaces.every((place) =>
      place.names.some((name) => name.locale === 'en' && name.usage === 'preferred') &&
      place.names.some((name) => name.locale === 'fr' && name.usage === 'preferred'),
    )).toBe(true);

    const southAfrica = dataset.entities.find((entity) => entity.legacyRuntimeCountryId === 'zaf');
    expect(southAfrica).toBeDefined();
    const southAfricaAssignments = dataset.capitalAssignments.filter((assignment) =>
      assignment.entityId === southAfrica!.id && assignment.temporalStatus === 'current',
    );
    expect(southAfricaAssignments).toHaveLength(3);
    expect(new Set(southAfricaAssignments.flatMap((assignment) => assignment.roles))).toEqual(
      new Set(['judicial', 'administrative', 'legislative', 'official']),
    );
  });

  it('supports reviewed shared capital places without row-order capital-to-country resolution', () => {
    const fixture = structuredClone(dataset) as CanonicalDataset;
    const sharedPlace = fixture.capitalPlaces[0];
    const originalAssignment = fixture.capitalAssignments.find((assignment) =>
      assignment.placeId === sharedPlace.id &&
      assignment.temporalStatus === 'current',
    );
    const secondEntity = fixture.entities.find((entity) => entity.id !== originalAssignment?.entityId);
    expect(originalAssignment).toBeDefined();
    expect(secondEntity).toBeDefined();

    sharedPlace.sharedPlacePolicy = 'shared-capital-place';
    sharedPlace.sharedWithEntityIds = [originalAssignment!.entityId, secondEntity!.id].sort();
    fixture.capitalAssignments.push({
      ...originalAssignment!,
      id: 'geo-cap-assignment-abcdef123456',
      entityId: secondEntity!.id,
      sourceFeatureKey: 'unit-test:shared-capital-second-assignment',
      identityNotes: 'Unit-test fixture proving one place can intentionally serve multiple entities.',
    });
    fixture.modeEligibility = fixture.modeEligibility.map((record) =>
      record.modeId === 'capital_to_country' && record.subjectId === sharedPlace.id
        ? {
            ...record,
            eligible: false,
            exclusionReasonCodes: ['shared-capital-place-requires-multi-answer'],
            capabilityIds: [],
          }
        : record,
    );
    fixture.difficultyProfiles = fixture.difficultyProfiles.filter((profile) =>
      !(profile.modeId === 'capital_to_country' && profile.subjectId === sharedPlace.id),
    );
    fixture.progressionPlans = fixture.progressionPlans.map((plan) =>
      plan.modeId === 'capital_to_country'
        ? {
            ...plan,
            orderedSubjectIds: plan.orderedSubjectIds.filter((subjectId) => subjectId !== sharedPlace.id),
          }
        : plan,
    );

    const report = validateCanonicalDataset(fixture);
    expect(report.issues.filter((issue) => issue.severity === 'error')).toHaveLength(0);
    expect(
      report.counts.modeEligibility.capital_to_country.excluded,
    ).toBe(dataset.modeEligibility.filter((record) =>
      record.modeId === 'capital_to_country' && !record.eligible,
    ).length + 1);

    const unreviewedSharedFixture = structuredClone(dataset) as CanonicalDataset;
    const place = unreviewedSharedFixture.capitalPlaces[0];
    const assignment = unreviewedSharedFixture.capitalAssignments.find((candidate) =>
      candidate.placeId === place.id &&
      candidate.temporalStatus === 'current',
    )!;
    const otherEntity = unreviewedSharedFixture.entities.find((entity) => entity.id !== assignment.entityId)!;
    unreviewedSharedFixture.capitalAssignments.push({
      ...assignment,
      id: 'geo-cap-assignment-fedcba654321',
      entityId: otherEntity.id,
      sourceFeatureKey: 'unit-test:missing-shared-policy',
    });
    const unreviewedReport = validateCanonicalDataset(unreviewedSharedFixture);
    expect(unreviewedReport.issues.some((issue) =>
      issue.code === 'capital-shared-place-policy-missing',
    )).toBe(true);
    expect(unreviewedReport.issues.some((issue) =>
      issue.code === 'capital-to-country-ambiguous-eligible-capital-place',
    )).toBe(true);
  });
});
