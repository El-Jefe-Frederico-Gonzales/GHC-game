import flagOverridesJson from './flag-overrides.json';
import type { CountryId, GeographyEntityCategory } from '../types';
import type { FlagOverride, FlagResolution } from './flag-types';

export interface FlagResolvableEntity {
  id: CountryId;
  isoA2?: string;
  displayName: string;
  category: GeographyEntityCategory;
}

export interface FlagResolutionOptions {
  availableFlagKeys?: ReadonlySet<string>;
  overrides?: Readonly<Record<string, FlagOverride>>;
}

export const FLAG_ASSET_DIRECTORY = '/assets/flags/4x3';

export const CATEGORY_FALLBACK_ICON_PATHS: Record<GeographyEntityCategory, string> = {
  country: '/assets/icons/entity-country.svg',
  dependency: '/assets/icons/entity-dependency.svg',
  territory: '/assets/icons/entity-territory.svg',
  disputed: '/assets/icons/entity-disputed.svg',
  special: '/assets/icons/entity-special.svg',
};

export const DEFAULT_FLAG_OVERRIDES = flagOverridesJson as Record<string, FlagOverride>;

function assertAvailableFlagKey(
  entity: FlagResolvableEntity,
  flagKey: string,
  availableFlagKeys: ReadonlySet<string> | undefined,
): void {
  if (availableFlagKeys && !availableFlagKeys.has(flagKey)) {
    throw new Error(
      `entity ${entity.id}: flag key ${flagKey} for ${entity.displayName} has no imported 4x3 SVG asset.`,
    );
  }
}

function localFlagResolution(
  entity: FlagResolvableEntity,
  flagKey: string,
  rationale: string,
  neutralityNote: string | undefined,
  availableFlagKeys: ReadonlySet<string> | undefined,
): FlagResolution {
  assertAvailableFlagKey(entity, flagKey, availableFlagKeys);

  return {
    entityId: entity.id,
    flagPath: `${FLAG_ASSET_DIRECTORY}/${flagKey}.svg`,
    iconPath: CATEGORY_FALLBACK_ICON_PATHS[entity.category],
    flagStatus: 'local',
    flagKey,
    flagSource: 'flag-icons@7.5.0',
    flagMappingRationale: rationale,
    flagNeutralityNote: neutralityNote,
  };
}

export function resolveFlagForEntity(
  entity: FlagResolvableEntity,
  options: FlagResolutionOptions = {},
): FlagResolution {
  const overrides = options.overrides ?? DEFAULT_FLAG_OVERRIDES;
  const override = overrides[entity.id];

  if (override?.flagKey) {
    return localFlagResolution(
      entity,
      override.flagKey.toLowerCase(),
      override.rationale,
      override.neutralityNote,
      options.availableFlagKeys,
    );
  }

  if (entity.isoA2) {
    const flagKey = entity.isoA2.toLowerCase();
    return localFlagResolution(
      entity,
      flagKey,
      `Mapped from reliable ISO alpha-2 metadata ${entity.isoA2}.`,
      undefined,
      options.availableFlagKeys,
    );
  }

  if (override?.fallbackIconPath && override.fallbackReason) {
    return {
      entityId: entity.id,
      flagPath: override.fallbackIconPath,
      iconPath: CATEGORY_FALLBACK_ICON_PATHS[entity.category],
      flagStatus: 'fallback',
      flagFallbackReason: override.fallbackReason,
      flagMappingRationale: override.rationale,
      flagNeutralityNote: override.neutralityNote,
    };
  }

  throw new Error(
    `entity ${entity.id}: ${entity.displayName} has no ISO alpha-2 flag key and no documented flag fallback override.`,
  );
}
