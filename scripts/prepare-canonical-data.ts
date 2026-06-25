import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { FeatureCollection, Point } from 'geojson';

import type { FlagSourceManifest } from '../src/data/flags/flag-types';
import type {
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
} from '../src/data/types';
import {
  buildCanonicalDataset,
  type NaturalEarthPopulatedPlaceProperties,
  validateCanonicalDataset,
  writeCanonicalOutputs,
} from './lib/canonical-foundation';
import type { NaturalEarthCountryProperties } from './lib/natural-earth-country';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

function readJson<T>(projectPath: string): T {
  return JSON.parse(readFileSync(resolve(projectRoot, projectPath), 'utf8')) as T;
}

const records = readJson<CountryRecord[]>('src/data/processed/countries.json');
const geometry = readJson<FeatureCollection<CountryGeometry, CountryFeatureProperties>>(
  'src/data/processed/countries.geojson',
);
const manifest = readJson<CountryDatasetManifest>('src/data/processed/country-manifest.json');
const rawSource = readJson<FeatureCollection<CountryGeometry, NaturalEarthCountryProperties>>(
  'src/data/raw/natural-earth-5.1.1-10m/ne_10m_admin_0_countries.geojson',
);
const rawCapitalSource = readJson<FeatureCollection<Point, NaturalEarthPopulatedPlaceProperties>>(
  'src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson',
);
const flagSourceManifest = readJson<FlagSourceManifest>(
  'src/data/flags/flag-source-manifest.json',
);

const dataset = buildCanonicalDataset({
  records,
  geometry,
  manifest,
  rawSource,
  rawCapitalSource,
  flagSourceManifest,
  projectRoot,
});
const report = validateCanonicalDataset(dataset);
const paths = writeCanonicalOutputs(dataset, report, projectRoot);

console.log(`Prepared canonical dataset ${dataset.canonicalDataVersion}.`);
console.log(`Canonical entities: ${dataset.entities.length}.`);
console.log(`Canonical geometry bindings: ${dataset.geometryBindings.length}.`);
console.log(`Capital places: ${dataset.capitalPlaces.length}.`);
console.log(`Mode eligibility records: ${dataset.modeEligibility.length}.`);
console.log(`Difficulty profiles: ${dataset.difficultyProfiles.length}.`);
console.log(`Progression plans: ${dataset.progressionPlans.length}.`);
console.log(`Wrote ${resolve(projectRoot, paths.canonicalData)}`);
console.log(`Wrote ${resolve(projectRoot, paths.machineReport)}`);
console.log(`Wrote ${resolve(projectRoot, paths.humanReport)}`);
