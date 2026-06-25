import { describe, expect, it } from 'vitest';

import { resolveFlagForEntity } from '../../src/data/flags/resolveFlag';
import type { FlagOverride } from '../../src/data/flags/flag-types';

const availableFlagKeys = new Set(['fr', 'gb', 'xk']);

describe('resolveFlagForEntity', () => {
  it('maps reliable ISO alpha-2 metadata to a local 4x3 SVG path', () => {
    expect(
      resolveFlagForEntity(
        {
          id: 'fra',
          displayName: 'France',
          isoA2: 'FR',
          category: 'country',
        },
        { availableFlagKeys, overrides: {} },
      ),
    ).toMatchObject({
      flagStatus: 'local',
      flagKey: 'fr',
      flagPath: '/assets/flags/4x3/fr.svg',
    });
  });

  it('uses explicit entity overrides for non-ISO or ambiguous mappings', () => {
    const overrides: Record<string, FlagOverride> = {
      kos: {
        flagKey: 'xk',
        rationale: 'Fixture Kosovo override.',
        neutralityNote: 'Fixture symbol is not a sovereignty statement.',
      },
    };

    expect(
      resolveFlagForEntity(
        {
          id: 'kos',
          displayName: 'Kosovo',
          category: 'disputed',
        },
        { availableFlagKeys, overrides },
      ),
    ).toMatchObject({
      flagStatus: 'local',
      flagKey: 'xk',
      flagPath: '/assets/flags/4x3/xk.svg',
      flagNeutralityNote: 'Fixture symbol is not a sovereignty statement.',
    });
  });

  it('returns a documented category fallback when no reliable real flag exists', () => {
    const overrides: Record<string, FlagOverride> = {
      wsb: {
        fallbackIconPath: '/assets/icons/entity-dependency.svg',
        fallbackReason: 'Fixture has no reliable 4x3 SVG flag asset.',
        rationale: 'Fixture fallback policy.',
      },
    };

    expect(
      resolveFlagForEntity(
        {
          id: 'wsb',
          displayName: 'Akrotiri Sovereign Base Area',
          category: 'dependency',
        },
        { availableFlagKeys, overrides },
      ),
    ).toMatchObject({
      flagStatus: 'fallback',
      flagPath: '/assets/icons/entity-dependency.svg',
      flagFallbackReason: 'Fixture has no reliable 4x3 SVG flag asset.',
    });
  });

  it('fails a missing flag when there is no documented fallback override', () => {
    expect(() =>
      resolveFlagForEntity(
        {
          id: 'missing',
          displayName: 'Missing Flag Land',
          category: 'territory',
        },
        { availableFlagKeys, overrides: {} },
      ),
    ).toThrow('no ISO alpha-2 flag key and no documented flag fallback override');
  });

  it('fails when a mapped flag key has no imported asset', () => {
    expect(() =>
      resolveFlagForEntity(
        {
          id: 'gbr',
          displayName: 'United Kingdom',
          isoA2: 'GB',
          category: 'country',
        },
        { availableFlagKeys: new Set(['fr']), overrides: {} },
      ),
    ).toThrow('has no imported 4x3 SVG asset');
  });
});
