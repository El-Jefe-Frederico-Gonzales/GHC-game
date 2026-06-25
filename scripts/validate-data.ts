import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { FeatureCollection, Point } from 'geojson';

import type {
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
} from '../src/data/types';
import type { CanonicalDataset } from '../src/data/canonical/types';
import {
  validateGeographyData,
  type GeographyValidationIssue,
} from './lib/geography-data-validator';
import {
  type NaturalEarthPopulatedPlaceProperties,
  validateCanonicalDataset,
  writeCanonicalOutputs,
} from './lib/canonical-foundation';
import type { NaturalEarthCountryProperties } from './lib/natural-earth-country';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

function readJson<T>(projectPath: string): T {
  return JSON.parse(readFileSync(resolve(projectRoot, projectPath), 'utf8')) as T;
}

function printIssues(label: string, issues: GeographyValidationIssue[]): void {
  if (issues.length === 0) {
    return;
  }
  console.error(`${label} (${issues.length}):`);
  for (const validationIssue of issues) {
    console.error(`- ${validationIssue.message}`);
  }
}

try {
  const records = readJson<CountryRecord[]>('src/data/processed/countries.json');
  const geometry = readJson<
    FeatureCollection<CountryGeometry, CountryFeatureProperties>
  >('src/data/processed/countries.geojson');
  const manifest = readJson<CountryDatasetManifest>(
    'src/data/processed/country-manifest.json',
  );
  const packageJson = readJson<{
    dependencies?: Record<string, unknown>;
    devDependencies?: Record<string, unknown>;
  }>('package.json');
  const flagSourceManifest = readJson<
    Parameters<typeof validateGeographyData>[0]['flagSourceManifest']
  >('src/data/flags/flag-source-manifest.json');
  const flagOverrides = readJson<
    Parameters<typeof validateGeographyData>[0]['flagOverrides']
  >('src/data/flags/flag-overrides.json');
  const rawSourcePath = resolve(
    projectRoot,
    'src/data/raw/natural-earth-5.1.1-10m/ne_10m_admin_0_countries.geojson',
  );
  const rawSourceText = readFileSync(rawSourcePath, 'utf8');
  const rawSource = JSON.parse(rawSourceText) as FeatureCollection<
    CountryGeometry,
    NaturalEarthCountryProperties
  >;
  const rawCapitalSource = readJson<FeatureCollection<Point, NaturalEarthPopulatedPlaceProperties>>(
    'src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson',
  );
  if (rawCapitalSource.features.length === 0) {
    throw new Error('Natural Earth populated places capital source is empty.');
  }
  const report = validateGeographyData({
    records,
    geometry,
    manifest,
    rawSource,
    rawSourceSha256: createHash('sha256').update(rawSourceText).digest('hex'),
    projectRoot,
    packageJson,
    flagSourceManifest,
    flagOverrides,
    requireFlagDocumentation: true,
  });

  if (report.warnings.length > 0) {
    console.log(`Warnings (${report.warnings.length}):`);
    for (const warning of report.warnings) {
      console.log(`- ${warning.message}`);
    }
  }

  if (report.errors.length > 0) {
    printIssues('Validation errors', report.errors);
    throw new Error(
      `Geography data validation failed with ${report.errors.length} actionable error${report.errors.length === 1 ? '' : 's'}.`,
    );
  }

  console.log(
    `Validated ${report.stats.entityCount} metadata records against ${report.stats.geometryCount} geometry features.`,
  );
  console.log(
    `${report.stats.playableEntityCount} entities are eligible across all local pools.`,
  );
  console.log(
    `Pool counts: Countries ${report.stats.poolCounts.countries}; Countries + dependencies ${report.stats.poolCounts.countries_dependencies}; All ${report.stats.poolCounts.all}.`,
  );
  console.log(
    `Flag metadata: ${records.filter((record) => record.flagStatus === 'local').length} real local flags; ${records.filter((record) => record.flagStatus === 'fallback').length} documented fallbacks.`,
  );
  console.log(
    `Validated ${report.stats.polygonCount} polygon parts across ${report.stats.multiPolygonCount} MultiPolygon features and ${report.stats.ringCount} closed rings.`,
  );
  console.log('Geography data validation passed.');

  const canonicalDataset = readJson<CanonicalDataset>('src/data/canonical/canonical-data.json');
  const canonicalReport = validateCanonicalDataset(canonicalDataset);
  writeCanonicalOutputs(canonicalDataset, canonicalReport, projectRoot);
  const canonicalErrors = canonicalReport.issues.filter((issue) => issue.severity === 'error');
  const canonicalBlockers = canonicalReport.issues.filter((issue) => issue.severity === 'blocker');
  const canonicalWarnings = canonicalReport.issues.filter((issue) => issue.severity === 'warning');
  if (canonicalWarnings.length > 0) {
    console.log(`Canonical warnings (${canonicalWarnings.length}):`);
    for (const warning of canonicalWarnings) {
      console.log(`- [${warning.code}] ${warning.message}`);
    }
  }
  if (canonicalBlockers.length > 0) {
    console.log(`Canonical readiness blockers (${canonicalBlockers.length}):`);
    for (const blocker of canonicalBlockers) {
      console.log(`- [${blocker.code}] ${blocker.message}`);
    }
  }
  if (canonicalErrors.length > 0) {
    console.error(`Canonical validation errors (${canonicalErrors.length}):`);
    for (const canonicalError of canonicalErrors) {
      console.error(`- [${canonicalError.code}] ${canonicalError.message}`);
    }
    throw new Error(
      `Canonical data validation failed with ${canonicalErrors.length} structural error${canonicalErrors.length === 1 ? '' : 's'}.`,
    );
  }
  console.log(
    `Canonical foundation: ${canonicalReport.counts.activeEntities} active entities, ${canonicalReport.counts.geometryBindings} geometry bindings, ${canonicalReport.counts.representativePoints} representative points.`,
  );
  console.log(
    `Canonical mode eligibility: ${Object.entries(canonicalReport.counts.modeEligibility)
      .map(([modeId, counts]) => `${modeId} ${counts.eligible}/${counts.candidates}`)
      .join('; ')}.`,
  );
  console.log(
    canonicalBlockers.length > 0
      ? 'Canonical foundation validation passed structurally; full mode/settings readiness remains blocked until reported blockers are resolved.'
      : 'Canonical foundation validation passed structurally with no unresolved readiness blockers.',
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
