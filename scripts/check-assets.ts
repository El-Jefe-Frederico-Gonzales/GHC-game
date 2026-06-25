import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

import { RELIEF_PILOT_CONFIG } from '../src/config/cartography';
import type { FlagSourceManifest } from '../src/data/flags/flag-types';
import type { CountryRecord } from '../src/data/types';

const projectRoot = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');

function readJson<T>(projectPath: string): T {
  return JSON.parse(readFileSync(resolve(projectRoot, projectPath), 'utf8')) as T;
}

function bytesLabel(bytes: number): string {
  return `${bytes.toLocaleString('en-US')} bytes`;
}

function walkFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }

  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files.sort();
}

function reportBudget(
  label: string,
  bytes: number,
  warnBytes: number,
  failBytes: number,
  justification?: string,
): { failed: boolean; message: string } {
  if (bytes > failBytes && !justification) {
    return {
      failed: true,
      message: `${label}: FAIL ${bytesLabel(bytes)} exceeds ${bytesLabel(failBytes)} without a documented justification.`,
    };
  }
  if (bytes > failBytes) {
    return {
      failed: false,
      message: `${label}: documented over-budget ${bytesLabel(bytes)} exceeds ${bytesLabel(failBytes)}. Justification: ${justification}`,
    };
  }
  if (bytes > warnBytes) {
    return {
      failed: false,
      message: `${label}: warning ${bytesLabel(bytes)} exceeds ${bytesLabel(warnBytes)}.`,
    };
  }
  return {
    failed: false,
    message: `${label}: OK ${bytesLabel(bytes)}.`,
  };
}

function fileSize(projectPath: string): number {
  return statSync(resolve(projectRoot, projectPath)).size;
}

const manifest = readJson<FlagSourceManifest>('src/data/flags/flag-source-manifest.json');
const records = readJson<CountryRecord[]>('src/data/processed/countries.json');
const processedGeoJsonBytes = fileSize('src/data/processed/countries.geojson');
const flagDirectory = resolve(projectRoot, manifest.assetDirectory);
const flagFiles = walkFiles(flagDirectory).filter((path) => extname(path) === '.svg');
const totalFlagBytes = flagFiles.reduce((sum, path) => sum + statSync(path).size, 0);
const largestFlag = flagFiles.reduce<{ path: string; bytes: number } | undefined>(
  (largest, path) => {
    const bytes = statSync(path).size;
    return !largest || bytes > largest.bytes ? { path, bytes } : largest;
  },
  undefined,
);
const mappedFlags = records.filter((record) => record.flagStatus === 'local').length;
const fallbackFlags = records.filter((record) => record.flagStatus === 'fallback').length;
const reliefAssetProjectPath = `public${RELIEF_PILOT_CONFIG.assetPath}`;
const reliefAssetPath = resolve(projectRoot, reliefAssetProjectPath);
const reliefAssetBytes = existsSync(reliefAssetPath) ? statSync(reliefAssetPath).size : 0;
const reliefAssetSha256 = existsSync(reliefAssetPath)
  ? createHash('sha256').update(readFileSync(reliefAssetPath)).digest('hex')
  : '';
const buildAssetFiles = walkFiles(resolve(projectRoot, 'dist/assets'));
const initialJsAssets = buildAssetFiles
  .filter((path) => extname(path) === '.js')
  .map((path) => {
    const bytes = statSync(path).size;
    return {
      path: path.replace(`${projectRoot}/`, ''),
      bytes,
      gzipBytes: gzipSync(readFileSync(path)).byteLength,
      containsInlineSvg: readFileSync(path, 'utf8').includes('<svg'),
    };
  });

const reports = [
  reportBudget(
    'Processed GeoJSON',
    processedGeoJsonBytes,
    manifest.budgets.processedGeoJsonWarnBytes,
    manifest.budgets.processedGeoJsonFailBytes,
  ),
  reportBudget(
    'Total imported flag SVG size',
    totalFlagBytes,
    manifest.budgets.totalFlagSvgWarnBytes,
    manifest.budgets.totalFlagSvgFailBytes,
    manifest.budgetJustifications.totalFlagSvgBytes,
  ),
  reportBudget(
    'Largest single flag SVG',
    largestFlag?.bytes ?? 0,
    manifest.budgets.singleFlagSvgWarnBytes,
    manifest.budgets.singleFlagSvgFailBytes,
    manifest.budgetJustifications.singleFlagSvgBytes,
  ),
  reportBudget(
    'Relief pilot raster',
    reliefAssetBytes,
    RELIEF_PILOT_CONFIG.budgets.warnBytes,
    RELIEF_PILOT_CONFIG.budgets.failBytes,
  ),
  reportBudget(
    'Total added relief pilot assets',
    reliefAssetBytes,
    RELIEF_PILOT_CONFIG.budgets.preferredMaxBytes,
    RELIEF_PILOT_CONFIG.budgets.totalPilotFailBytes,
  ),
];

console.log('Asset check summary');
console.log(`Processed GeoJSON: ${bytesLabel(processedGeoJsonBytes)}`);
console.log(`Imported flag SVG files: ${flagFiles.length}`);
console.log(`Total imported flag SVG size: ${bytesLabel(totalFlagBytes)}`);
console.log(
  `Largest imported flag SVG: ${largestFlag ? `${largestFlag.path.replace(`${projectRoot}/`, '')} (${bytesLabel(largestFlag.bytes)})` : 'none'}`,
);
console.log(`Mapped real local flags: ${mappedFlags}`);
console.log(`Documented fallback icons: ${fallbackFlags}`);
console.log(`Manifest imported asset count: ${manifest.importedAssetCount}`);
console.log(`Manifest mapped entity count: ${manifest.mappedPlayableEntityCount}`);
console.log(`Manifest fallback entity count: ${manifest.fallbackPlayableEntityCount}`);
console.log(`Relief pilot raster: ${reliefAssetProjectPath} (${bytesLabel(reliefAssetBytes)})`);
console.log(`Relief pilot dimensions: ${RELIEF_PILOT_CONFIG.outputDimensions.width}x${RELIEF_PILOT_CONFIG.outputDimensions.height}`);
console.log(`Relief pilot projection: ${RELIEF_PILOT_CONFIG.projection}`);
console.log(`Relief pilot SHA-256: ${reliefAssetSha256 || 'missing'}`);

if (initialJsAssets.length > 0) {
  console.log('Initial build JavaScript assets:');
  for (const asset of initialJsAssets) {
    console.log(
      `- ${asset.path}: ${bytesLabel(asset.bytes)} (${bytesLabel(asset.gzipBytes)} gzip), inline SVG: ${asset.containsInlineSvg ? 'yes' : 'no'}`,
    );
  }
} else {
  console.log('Initial build JavaScript assets: dist/assets has not been built yet.');
}

let failed = false;
for (const report of reports) {
  console.log(report.message);
  failed ||= report.failed;
}

if (initialJsAssets.some((asset) => asset.containsInlineSvg)) {
  console.error('Initial JavaScript contains inline SVG content; flags must remain static public assets.');
  failed = true;
}

if (flagFiles.length !== manifest.importedAssetCount) {
  console.error(
    `Flag file count mismatch: found ${flagFiles.length}, manifest says ${manifest.importedAssetCount}.`,
  );
  failed = true;
}

if (mappedFlags !== manifest.mappedPlayableEntityCount) {
  console.error(
    `Mapped flag count mismatch: records have ${mappedFlags}, manifest says ${manifest.mappedPlayableEntityCount}.`,
  );
  failed = true;
}

if (fallbackFlags !== manifest.fallbackPlayableEntityCount) {
  console.error(
    `Fallback count mismatch: records have ${fallbackFlags}, manifest says ${manifest.fallbackPlayableEntityCount}.`,
  );
  failed = true;
}

if (!existsSync(reliefAssetPath)) {
  console.error(`Relief pilot raster is missing: ${reliefAssetProjectPath}.`);
  failed = true;
}

if (RELIEF_PILOT_CONFIG.outputDimensions.width !== RELIEF_PILOT_CONFIG.outputDimensions.height) {
  console.error(
    'Relief pilot raster must be a square Web Mercator world grid; non-square dimensions suggest a crop-only equirectangular output.',
  );
  failed = true;
}

if (!/epsg:3857|web mercator/i.test(RELIEF_PILOT_CONFIG.projection)) {
  console.error('Relief pilot projection metadata must identify the offline Web Mercator / EPSG:3857 output.');
  failed = true;
}

if (reliefAssetSha256 && reliefAssetSha256 !== RELIEF_PILOT_CONFIG.outputSha256) {
  console.error(
    `Relief pilot SHA-256 mismatch: asset has ${reliefAssetSha256}, config says ${RELIEF_PILOT_CONFIG.outputSha256}.`,
  );
  failed = true;
}

if (RELIEF_PILOT_CONFIG.assetPath.match(/^(?:https?:|data:)/i)) {
  console.error('Relief pilot asset must be a local public asset path.');
  failed = true;
}

if (failed) {
  process.exitCode = 1;
} else {
  console.log('Asset checks passed.');
}
