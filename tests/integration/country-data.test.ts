import { describe, expect, it, vi } from 'vitest';

import {
  createCountryDataset,
  loadCountryDataset,
} from '../../src/data/categories/countries';
import manifest from '../../src/data/processed/country-manifest.json';
import geometryText from '../../src/data/processed/countries.geojson?raw';
import records from '../../src/data/processed/countries.json';
import flagSourceManifest from '../../src/data/flags/flag-source-manifest.json';
import type {
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
} from '../../src/data/types';
import type { FeatureCollection } from 'geojson';

describe('country category data', () => {
  it('maps every geometry feature to normalized metadata', () => {
    const geometry = JSON.parse(geometryText) as FeatureCollection<
      CountryGeometry,
      CountryFeatureProperties
    >;
    const dataset = createCountryDataset(
      geometry,
      records as CountryRecord[],
      manifest as CountryDatasetManifest,
    );

    expect(dataset.records).toHaveLength(258);
    expect(dataset.manifest.includedInMvpCount).toBe(258);
    expect(dataset.manifest.poolCounts).toEqual({
      countries: 194,
      countries_dependencies: 237,
      all: 258,
    });
    expect(dataset.geometryById.get('fji')?.geometry.type).toBe('MultiPolygon');
    expect(dataset.recordsById.get('ata')).toMatchObject({
      category: 'special',
      playablePools: ['all'],
      flagPath: '/assets/flags/4x3/aq.svg',
      iconPath: '/assets/icons/entity-special.svg',
      flagStatus: 'local',
    });
    expect(dataset.geometryById.get('ata')?.geometry.type).toBe('MultiPolygon');
    expect(dataset.recordsById.get('pri')?.playablePools).toEqual([
      'countries_dependencies',
      'all',
    ]);
    expect(dataset.recordsById.get('psx')?.playablePools).toEqual(['all']);
    expect(dataset.recordsById.get('fra')?.displayName).toBe('France');
  });

  it('exposes valid flag metadata for every pool and key review spot checks', () => {
    const dataset = createCountryDataset(
      JSON.parse(geometryText) as FeatureCollection<
        CountryGeometry,
        CountryFeatureProperties
      >,
      records as CountryRecord[],
      manifest as CountryDatasetManifest,
    );
    const manifestFlags = flagSourceManifest as {
      importedAssetCount: number;
      mappedPlayableEntityCount: number;
      fallbackPlayableEntityCount: number;
    };

    expect(manifestFlags).toMatchObject({
      importedAssetCount: 239,
      mappedPlayableEntityCount: 239,
      fallbackPlayableEntityCount: 19,
    });

    for (const poolId of ['countries', 'countries_dependencies', 'all'] as const) {
      const poolRecords = dataset.records.filter((record) =>
        record.playablePools.includes(poolId),
      );
      expect(poolRecords.length).toBe(dataset.manifest.poolCounts[poolId]);
      expect(poolRecords.every((record) => record.flagPath.endsWith('.svg'))).toBe(true);
      expect(poolRecords.every((record) => !/^https?:|^data:/i.test(record.flagPath))).toBe(true);
    }

    expect(dataset.recordsById.get('fra')).toMatchObject({
      flagPath: '/assets/flags/4x3/fr.svg',
      flagKey: 'fr',
    });
    expect(dataset.recordsById.get('usa')).toMatchObject({
      flagPath: '/assets/flags/4x3/us.svg',
      flagKey: 'us',
    });
    expect(dataset.recordsById.get('gbr')).toMatchObject({
      flagPath: '/assets/flags/4x3/gb.svg',
      flagKey: 'gb',
    });
    expect(dataset.recordsById.get('psx')).toMatchObject({
      flagPath: '/assets/flags/4x3/ps.svg',
      flagNeutralityNote: expect.stringContaining('not a sovereignty statement'),
    });
    expect(dataset.recordsById.get('sah')).toMatchObject({
      flagPath: '/assets/flags/4x3/eh.svg',
      flagNeutralityNote: expect.stringContaining('not a sovereignty statement'),
    });
    expect(dataset.recordsById.get('kos')).toMatchObject({
      flagPath: '/assets/flags/4x3/xk.svg',
      flagNeutralityNote: expect.stringContaining('not a sovereignty statement'),
    });
    expect(dataset.recordsById.get('ata')).toMatchObject({
      flagPath: '/assets/flags/4x3/aq.svg',
      flagNeutralityNote: expect.stringContaining('not a sovereignty statement'),
    });
    expect(dataset.recordsById.get('pri')).toMatchObject({
      flagPath: '/assets/flags/4x3/pr.svg',
      flagStatus: 'local',
    });
    expect(dataset.recordsById.get('wsb')).toMatchObject({
      flagPath: '/assets/icons/entity-dependency.svg',
      flagStatus: 'fallback',
      flagFallbackReason: expect.stringContaining('No reliable entity-specific'),
    });
  });

  it('keeps generated flag metadata free of emoji flags and external URLs', () => {
    const serializedRecords = JSON.stringify(records);

    expect(serializedRecords).not.toMatch(/[\u{1F1E6}-\u{1F1FF}]/u);
    expect(serializedRecords).not.toMatch(/https?:\/\/|data:/i);
  });

  it('shares one geometry request across concurrent dataset consumers', async () => {
    const fetcher = vi.fn(async () =>
      new Response(geometryText, {
        status: 200,
        headers: { 'content-type': 'application/geo+json' },
      }),
    );

    const [first, second] = await Promise.all([
      loadCountryDataset(fetcher),
      loadCountryDataset(fetcher),
    ]);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(first).toBe(second);
    expect(first.geometry.features).toHaveLength(258);
  });

  it('evicts a failed request so the dataset can be retried', async () => {
    let attempt = 0;
    const fetcher = vi.fn(async () => {
      attempt += 1;
      return attempt === 1
        ? new Response('temporarily unavailable', { status: 503 })
        : new Response(geometryText, { status: 200 });
    });

    await expect(loadCountryDataset(fetcher)).rejects.toThrow(
      'Map entity geometry failed to load (503).',
    );
    await expect(loadCountryDataset(fetcher)).resolves.toMatchObject({
      records: expect.any(Array),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
