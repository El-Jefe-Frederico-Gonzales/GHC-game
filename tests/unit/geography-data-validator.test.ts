import { describe, expect, it } from 'vitest';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';

import type {
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
} from '../../src/data/types';
import type { FlagSourceManifest } from '../../src/data/flags/flag-types';
import {
  validateGeographyData,
  validateSvgAssetSafety,
  type GeographyValidationInput,
} from '../../scripts/lib/geography-data-validator';
import {
  normalizeNaturalEarthStatus,
  type NaturalEarthCountryProperties,
} from '../../scripts/lib/natural-earth-country';

function square(minimum: number): Polygon {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [minimum, minimum],
        [minimum + 2, minimum],
        [minimum + 2, minimum + 2],
        [minimum, minimum + 2],
        [minimum, minimum],
      ],
    ],
  };
}

function makeValidInput(): GeographyValidationInput {
  const alphaGeometry = square(0);
  const betaGeometry: MultiPolygon = {
    type: 'MultiPolygon',
    coordinates: [square(10).coordinates],
  };
  const antarcticaGeometry = square(20);
  const records: CountryRecord[] = [
    {
      id: 'aaa',
      isoA2: 'AA',
      isoA3: 'AAA',
      numericCode: '001',
      name: 'Alpha',
      displayName: 'Alpha',
      aliases: ['Alpha Republic'],
      category: 'country',
      status: 'country',
      includeInMvp: true,
      playablePools: ['countries', 'countries_dependencies', 'all'],
      naturalEarth: { adm0A3: 'AAA', type: 'Sovereign country' },
      representativePoint: { lon: 1, lat: 1, method: 'manual' },
      geometryRef: 'aaa',
      flagPath: '/assets/flags/4x3/fr.svg',
      iconPath: '/assets/icons/entity-country.svg',
      flagStatus: 'local',
      flagKey: 'fr',
      flagSource: 'flag-icons@7.5.0',
      flagMappingRationale: 'Fixture real flag mapping.',
    },
    {
      id: 'bbb',
      isoA2: 'BB',
      isoA3: 'BBB',
      numericCode: '002',
      name: 'Beta Territory',
      displayName: 'Beta',
      aliases: [],
      category: 'dependency',
      status: 'dependency',
      includeInMvp: true,
      playablePools: ['countries_dependencies', 'all'],
      sovereignId: 'aaa',
      fallbackOwnerId: 'aaa',
      naturalEarth: { adm0A3: 'BBB', sovA3: 'AAA', type: 'Dependency' },
      representativePoint: { lon: 11, lat: 11, method: 'manual' },
      geometryRef: 'bbb',
      flagPath: '/assets/icons/entity-dependency.svg',
      iconPath: '/assets/icons/entity-dependency.svg',
      flagStatus: 'fallback',
      flagFallbackReason: 'Fixture dependency has no local real flag.',
      flagMappingRationale: 'Fixture fallback mapping.',
      notes: 'Natural Earth source classification: Dependency.',
    },
    {
      id: 'ata',
      isoA2: 'AQ',
      isoA3: 'ATA',
      numericCode: '010',
      name: 'Antarctica',
      displayName: 'Antarctica',
      aliases: [],
      category: 'special',
      status: 'special',
      includeInMvp: true,
      playablePools: ['all'],
      naturalEarth: { adm0A3: 'ATA', type: 'Indeterminate' },
      representativePoint: { lon: 21, lat: 21, method: 'manual' },
      geometryRef: 'ata',
      flagPath: '/assets/flags/4x3/aq.svg',
      iconPath: '/assets/icons/entity-special.svg',
      flagStatus: 'local',
      flagKey: 'aq',
      flagSource: 'flag-icons@7.5.0',
      flagMappingRationale: 'Fixture Antarctica symbol mapping.',
      flagNeutralityNote: 'Fixture special symbol is not a sovereignty statement.',
      notes: 'Natural Earth source classification: Indeterminate. Treaty-governed special entity.',
    },
  ];
  const geometry: FeatureCollection<CountryGeometry, CountryFeatureProperties> = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'aaa',
        properties: {
          id: 'aaa',
          displayName: 'Alpha',
          category: 'country',
          status: 'country',
          includeInMvp: true,
          playablePools: ['countries', 'countries_dependencies', 'all'],
        },
        geometry: alphaGeometry,
      },
      {
        type: 'Feature',
        id: 'bbb',
        properties: {
          id: 'bbb',
          displayName: 'Beta',
          category: 'dependency',
          status: 'dependency',
          includeInMvp: true,
          playablePools: ['countries_dependencies', 'all'],
        },
        geometry: betaGeometry,
      },
      {
        type: 'Feature',
        id: 'ata',
        properties: {
          id: 'ata',
          displayName: 'Antarctica',
          category: 'special',
          status: 'special',
          includeInMvp: true,
          playablePools: ['all'],
        },
        geometry: antarcticaGeometry,
      },
    ],
  };
  const rawSource: FeatureCollection<
    CountryGeometry,
    NaturalEarthCountryProperties
  > = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          ADM0_A3: 'AAA',
          TYPE: 'Sovereign country',
          ISO_A2: 'AA',
          ISO_A3: 'AAA',
          ISO_N3: '001',
        },
        geometry: alphaGeometry,
      },
      {
        type: 'Feature',
        properties: {
          ADM0_A3: 'BBB',
          TYPE: 'Dependency',
          ISO_A2: 'BB',
          ISO_A3: 'BBB',
          ISO_N3: '002',
        },
        geometry: betaGeometry,
      },
      {
        type: 'Feature',
        properties: {
          ADM0_A3: 'ATA',
          TYPE: 'Indeterminate',
          ISO_A2: 'AQ',
          ISO_A3: 'ATA',
          ISO_N3: '010',
        },
        geometry: antarcticaGeometry,
      },
    ],
  };
  const manifest: CountryDatasetManifest = {
    categoryId: 'countries',
    source: {
      name: 'Fixture',
      version: '1',
      scale: 'test',
      url: 'local',
      snapshotUrl: 'local',
      license: 'test',
      boundaryPerspective: 'fixture',
      sha256: 'a'.repeat(64),
    },
    featureCount: 3,
    includedInMvpCount: 3,
    poolCounts: {
      countries: 1,
      countries_dependencies: 2,
      all: 3,
    },
    excludedFromMvp: [],
    generatedFiles: [
      { path: 'src/data/processed/countries.geojson', bytes: 100 },
      { path: 'src/data/processed/countries.json', bytes: 100 },
    ],
    limitations: ['The 1:10m source documents microstates and small island click handling.'],
  };
  const flagSourceManifest: FlagSourceManifest = {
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
    importMethod: 'Fixture import.',
    importedAssetCount: 2,
    mappedPlayableEntityCount: 2,
    fallbackPlayableEntityCount: 1,
    attributionRequired: true,
    attributionNote: 'Fixture keeps MIT license.',
    noRuntimeFlagApi: true,
    noEmojiFlags: true,
    noRuntimeWikipediaFetch: true,
    generatedAt: '2026-06-24T00:00:00.000Z',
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
      initialJsGzipGrowth: 'Fixture uses public asset paths.',
    },
    importedAssets: [
      {
        flagKey: 'aq',
        path: '/assets/flags/4x3/aq.svg',
        bytes: 2782,
        sha256: '1cdfb7443088d61a5747d4d7538d3c5bef85cd1f7ec649f5e44e8e4029cefb07',
      },
      {
        flagKey: 'fr',
        path: '/assets/flags/4x3/fr.svg',
        bytes: 231,
        sha256: '8cdacc8d79bcf210cdca2777a2c0de1f9e5862526877bd3026c9d59ecdcd4578',
      },
    ],
    fallbacks: [
      {
        entityId: 'bbb',
        displayName: 'Beta',
        category: 'dependency',
        fallbackIconPath: '/assets/icons/entity-dependency.svg',
        reason: 'Fixture dependency has no local real flag.',
        rationale: 'Fixture fallback mapping.',
      },
    ],
  };

  return {
    records,
    geometry,
    manifest,
    rawSource,
    rawSourceSha256: 'a'.repeat(64),
    flagSourceManifest,
  };
}

function issueCodes(input: GeographyValidationInput): string[] {
  return validateGeographyData(input).errors.map((validationIssue) =>
    validationIssue.code,
  );
}

describe('geography data validator', () => {
  it('accepts valid typed metadata, Polygon/MultiPolygon geometry, and source identity', () => {
    const report = validateGeographyData(makeValidInput());

    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([
      expect.objectContaining({ code: 'documented-flag-fallback' }),
    ]);
    expect(report.stats).toMatchObject({
      entityCount: 3,
      playableEntityCount: 3,
      geometryCount: 3,
      polygonCount: 3,
      multiPolygonCount: 1,
      ringCount: 3,
    });
  });

  it('reports actionable code, alias, and geometry-reference failures', () => {
    const input = structuredClone(makeValidInput());
    input.records[1].isoA2 = 'B';
    input.records[1].aliases = ['Álpha'];
    input.records[1].geometryRef = 'missing-beta';

    const report = validateGeographyData(input);
    expect(report.errors.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        'invalid-isoA2',
        'duplicate-playable-alias',
        'unresolved-geometry-reference',
      ]),
    );
    expect(report.errors.map(({ message }) => message).join('\n')).toContain(
      'entity bbb',
    );
  });

  it('detects coordinate ranges, short/open rings, and missing geometry', () => {
    const input = structuredClone(makeValidInput());
    const alpha = input.geometry.features[0].geometry as Polygon;
    alpha.coordinates[0] = [
      [181, 0],
      [2, 0],
      [2, 2],
    ];
    input.geometry.features.pop();

    expect(issueCodes(input)).toEqual(
      expect.arrayContaining([
        'ring-too-short',
        'invalid-coordinate',
        'open-ring',
        'unresolved-geometry-reference',
        'metadata-geometry-count-mismatch',
      ]),
    );
  });

  it('enforces category/status and source-derived dispute classifications', () => {
    const input = structuredClone(makeValidInput());
    input.records[1].status = 'country';
    input.geometry.features[1].properties.status = 'country';

    expect(issueCodes(input)).toContain('status-category-mismatch');
    expect(
      normalizeNaturalEarthStatus({
        TYPE: 'Sovereign country',
        NOTE_BRK: 'Self admin.; Claimed by another entity',
      }),
    ).toBe('disputed');
  });

  it('warns when a valid representative point lies outside its geometry', () => {
    const input = structuredClone(makeValidInput());
    input.records[0].representativePoint = {
      lon: 8,
      lat: 8,
      method: 'manual',
    };

    const report = validateGeographyData(input);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'representative-point-outside-geometry',
        }),
      ]),
    );
  });

  it('enforces local icon assets and rejects emoji flag metadata', () => {
    const input = structuredClone(makeValidInput());
    input.records[0].displayName = 'Alpha 🇦🇦';
    input.records[0].flagPath = 'https://example.invalid/flag.svg';

    expect(issueCodes(input)).toEqual(
      expect.arrayContaining([
        'emoji-flag-disallowed',
        'external-flag-url',
      ]),
    );
  });

  it('fails fallback flag records without a documented reason', () => {
    const input = structuredClone(makeValidInput());
    delete input.records[1].flagFallbackReason;

    expect(issueCodes(input)).toContain('missing-flag-fallback-reason');
  });

  it('fails when an imported flag asset checksum differs from the manifest', () => {
    const input = structuredClone(makeValidInput());
    if (!input.flagSourceManifest) {
      throw new Error('Fixture is missing a flag source manifest.');
    }
    input.flagSourceManifest.importedAssets[0].sha256 = '0'.repeat(64);

    expect(issueCodes(input)).toContain('flag-asset-checksum-mismatch');
  });

  it('rejects unsafe imported SVG constructs', () => {
    const issues = validateSvgAssetSafety(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><image href="https://example.invalid/x.png" /></svg>',
      '/assets/flags/4x3/unsafe.svg',
    );

    expect(issues.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        'unsafe-flag-svg-script',
        'unsafe-flag-svg-event-handler',
        'unsafe-flag-svg-external-reference',
      ]),
    );
  });

  it('reports the affected asset path for unsafe url references', () => {
    const issues = validateSvgAssetSafety(
      '<svg><rect fill="url(https://example.invalid/x.svg#id)" /></svg>',
      '/assets/flags/4x3/unsafe.svg',
    );

    expect(issues).toEqual([
      expect.objectContaining({
        code: 'unsafe-flag-svg-external-reference',
        message: expect.stringContaining('/assets/flags/4x3/unsafe.svg'),
      }),
    ]);
    expect(issues[0].message).toContain('https://example.invalid/x.svg#id');
  });

  it('allows SVG namespaces and internal fragment references', () => {
    expect(
      validateSvgAssetSafety(
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><path id="stripe" /></defs><use href="#stripe" /><use xlink:href="#stripe" /><rect fill="url(#stripe)" /></svg>',
        '/assets/flags/4x3/safe.svg',
      ),
    ).toEqual([]);
  });

  it('enforces Antarctica and pool metadata rules', () => {
    const input = structuredClone(makeValidInput());
    const antarctica = input.records.find((record) => record.id === 'ata');
    if (!antarctica) {
      throw new Error('Fixture is missing Antarctica.');
    }
    antarctica.category = 'country';
    antarctica.status = 'country';
    antarctica.playablePools = ['countries', 'countries_dependencies', 'all'];

    expect(issueCodes(input)).toEqual(
      expect.arrayContaining([
        'antarctica-category',
        'antarctica-pool',
      ]),
    );
  });
});
