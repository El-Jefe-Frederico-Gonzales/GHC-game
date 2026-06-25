import type { CountryId, CountryRecord, PlayablePoolId } from './types';

export const PLAYABLE_POOL_OPTIONS = [
  {
    id: 'countries',
    label: 'Countries',
    description: 'Sovereign countries only.',
  },
  {
    id: 'countries_dependencies',
    label: 'Countries + dependencies',
    description: 'Countries plus dependencies and non-sovereign territories.',
  },
  {
    id: 'all',
    label: 'All',
    description: 'Countries, dependencies, territories, disputed entities, and special entities.',
  },
] as const satisfies ReadonlyArray<{
  id: PlayablePoolId;
  label: string;
  description: string;
}>;

export const DEFAULT_PLAYABLE_POOL_ID: PlayablePoolId = 'countries';

export function isCountryInPlayablePool(
  record: CountryRecord,
  poolId: PlayablePoolId,
): boolean {
  return record.playablePools.includes(poolId);
}

export function countriesForPlayablePool(
  records: readonly CountryRecord[],
  poolId: PlayablePoolId,
): CountryRecord[] {
  return records.filter((record) => isCountryInPlayablePool(record, poolId));
}

export function resolveClickedCountryIdForPool(
  clickedCountryId: CountryId | undefined,
  recordsById: ReadonlyMap<CountryId, CountryRecord>,
  poolId: PlayablePoolId,
): CountryId | undefined {
  if (!clickedCountryId) {
    return undefined;
  }

  const clicked = recordsById.get(clickedCountryId);
  if (!clicked) {
    return undefined;
  }

  if (isCountryInPlayablePool(clicked, poolId)) {
    return clicked.id;
  }

  for (const fallbackId of [clicked.fallbackOwnerId, clicked.fallbackParentId]) {
    if (!fallbackId) {
      continue;
    }
    const fallback = recordsById.get(fallbackId);
    if (fallback && isCountryInPlayablePool(fallback, poolId)) {
      return fallback.id;
    }
  }

  return undefined;
}
