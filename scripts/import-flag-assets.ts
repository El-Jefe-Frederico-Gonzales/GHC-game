import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import flagOverrides from '../src/data/flags/flag-overrides.json';
import {
  FLAG_ASSET_DIRECTORY,
  resolveFlagForEntity,
} from '../src/data/flags/resolveFlag';
import type {
  FlagAssetManifestEntry,
  FlagFallbackManifestEntry,
  FlagOverride,
  FlagSourceManifest,
} from '../src/data/flags/flag-types';
import type { CountryRecord } from '../src/data/types';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const sourcePackageRoot = resolve(process.argv[2] ?? '');
const sourceFlagDirectory = resolve(sourcePackageRoot, 'flags/4x3');
const sourceLicensePath = resolve(sourcePackageRoot, 'LICENSE');
const destinationFlagDirectory = resolve(projectRoot, `public${FLAG_ASSET_DIRECTORY}`);
const sourceManifestPath = resolve(projectRoot, 'src/data/flags/flag-source-manifest.json');
const licenseDestinationPath = resolve(projectRoot, 'docs/data/FLAG_ICONS_LICENSE.txt');

function readJson<T>(projectPath: string): T {
  return JSON.parse(readFileSync(resolve(projectRoot, projectPath), 'utf8')) as T;
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function assertSourcePackage(): void {
  if (!sourcePackageRoot || !existsSync(sourceFlagDirectory)) {
    throw new Error(
      'Provide an extracted flag-icons package root, e.g. npm pack flag-icons@7.5.0 then pass the extracted package directory.',
    );
  }

  if (!existsSync(sourceLicensePath)) {
    throw new Error(`flag-icons LICENSE file is missing: ${sourceLicensePath}`);
  }
}

function listSourceFlagKeys(): Set<string> {
  return new Set(
    readdirSync(sourceFlagDirectory)
      .filter((fileName) => fileName.endsWith('.svg'))
      .map((fileName) => basename(fileName, '.svg')),
  );
}

function copySelectedFlags(flagKeys: ReadonlySet<string>): FlagAssetManifestEntry[] {
  rmSync(destinationFlagDirectory, { recursive: true, force: true });
  mkdirSync(destinationFlagDirectory, { recursive: true });

  const entries: FlagAssetManifestEntry[] = [];
  for (const flagKey of [...flagKeys].sort()) {
    const sourcePath = resolve(sourceFlagDirectory, `${flagKey}.svg`);
    const destinationPath = resolve(destinationFlagDirectory, `${flagKey}.svg`);
    copyFileSync(sourcePath, destinationPath);
    entries.push({
      flagKey,
      path: `${FLAG_ASSET_DIRECTORY}/${flagKey}.svg`,
      bytes: statSync(destinationPath).size,
      sha256: sha256(destinationPath),
    });
  }

  return entries;
}

assertSourcePackage();

const records = readJson<CountryRecord[]>('src/data/processed/countries.json');
const availableFlagKeys = listSourceFlagKeys();
const selectedFlagKeys = new Set<string>();
const fallbacks: FlagFallbackManifestEntry[] = [];
const overrides = flagOverrides as Record<string, FlagOverride>;

for (const record of records) {
  const resolution = resolveFlagForEntity(record, {
    availableFlagKeys,
    overrides,
  });

  if (resolution.flagStatus === 'local' && resolution.flagKey) {
    selectedFlagKeys.add(resolution.flagKey);
  } else {
    fallbacks.push({
      entityId: record.id,
      displayName: record.displayName,
      category: record.category,
      fallbackIconPath: resolution.flagPath,
      reason: resolution.flagFallbackReason ?? 'No documented fallback reason.',
      rationale: resolution.flagMappingRationale,
      neutralityNote: resolution.flagNeutralityNote,
    });
  }
}

const importedAssets = copySelectedFlags(selectedFlagKeys);
mkdirSync(dirname(licenseDestinationPath), { recursive: true });
copyFileSync(sourceLicensePath, licenseDestinationPath);

const totalFlagBytes = importedAssets.reduce((sum, asset) => sum + asset.bytes, 0);
const largestFlag = importedAssets.reduce<FlagAssetManifestEntry | undefined>(
  (largest, asset) => (!largest || asset.bytes > largest.bytes ? asset : largest),
  undefined,
);

const manifest: FlagSourceManifest = {
  sourceName: 'flag-icons',
  packageName: 'flag-icons',
  version: '7.5.0',
  sourceUrl: 'https://github.com/lipis/flag-icons',
  packageUrl: 'https://www.npmjs.com/package/flag-icons',
  tarballUrl: 'https://registry.npmjs.org/flag-icons/-/flag-icons-7.5.0.tgz',
  license: 'MIT',
  licenseFile: 'docs/data/FLAG_ICONS_LICENSE.txt',
  assetStyle: '4x3 SVG',
  assetDirectory: 'public/assets/flags/4x3',
  importMethod:
    'Downloaded with npm pack flag-icons@7.5.0, extracted locally, then copied only mapped 4x3 SVG assets with npm run import:flags -- <extracted-package-root>.',
  importedAssetCount: importedAssets.length,
  mappedPlayableEntityCount: records.length - fallbacks.length,
  fallbackPlayableEntityCount: fallbacks.length,
  attributionRequired: true,
  attributionNote:
    'MIT license text is retained in docs/data/FLAG_ICONS_LICENSE.txt. No runtime user-facing attribution is required by the package, but the license notice must travel with distributed source/assets.',
  noRuntimeFlagApi: true,
  noEmojiFlags: true,
  noRuntimeWikipediaFetch: true,
  generatedAt: new Date().toISOString(),
  budgets: {
    processedGeoJsonWarnBytes: 11_500_000,
    processedGeoJsonFailBytes: 12_000_000,
    totalFlagSvgWarnBytes: 1_000_000,
    totalFlagSvgFailBytes: 1_500_000,
    singleFlagSvgWarnBytes: 40_000,
    singleFlagSvgFailBytes: 75_000,
    initialJsGzipGrowthFailBytes: 25_000,
  },
  budgetJustifications: {
    totalFlagSvgBytes:
      `Imported ${importedAssets.length} local 4x3 SVGs for 258 playable entities. The total ${totalFlagBytes} bytes is above the soft/hard budget, but assets are static public files requested by path and are not bundled into initial JavaScript.`,
    singleFlagSvgBytes: largestFlag
      ? `${largestFlag.path} is ${largestFlag.bytes} bytes because flag-icons preserves complex emblem detail. It is retained as source-provided SVG and served as a static public asset, not JavaScript.`
      : undefined,
    initialJsGzipGrowth:
      'Prompt flags are referenced by public asset path strings; no SVG file contents are imported into JavaScript.',
  },
  importedAssets,
  fallbacks,
};

mkdirSync(dirname(sourceManifestPath), { recursive: true });
writeFileSync(sourceManifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Imported ${importedAssets.length} flag SVG assets into ${destinationFlagDirectory}.`);
console.log(`Mapped ${manifest.mappedPlayableEntityCount} entities to real local flags.`);
console.log(`Documented ${manifest.fallbackPlayableEntityCount} category-icon fallbacks.`);
console.log(`Total imported SVG size: ${totalFlagBytes} bytes.`);
if (largestFlag) {
  console.log(`Largest imported flag: ${largestFlag.path} (${largestFlag.bytes} bytes).`);
}
console.log(`Wrote ${sourceManifestPath}`);
console.log(`Copied MIT license to ${licenseDestinationPath}`);
