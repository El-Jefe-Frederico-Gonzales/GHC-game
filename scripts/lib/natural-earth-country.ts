import type { GeographyEntityCategory } from '../../src/data/types';

export interface NaturalEarthCountryProperties {
  [key: string]: unknown;
}

export interface NaturalEarthIsoMetadata {
  isoA2?: string;
  isoA3?: string;
  numericCode?: string;
}

const ISO_A2_PATTERN = /^[A-Z]{2}$/;
const ISO_A3_PATTERN = /^[A-Z]{3}$/;
const NUMERIC_CODE_PATTERN = /^\d{3}$/;

export function optionalNaturalEarthString(
  properties: NaturalEarthCountryProperties,
  key: string,
): string | undefined {
  const value = properties[key];
  return typeof value === 'string' && value.trim() && value !== '-99'
    ? value.trim()
    : undefined;
}

export function naturalEarthIsoMetadata(
  properties: NaturalEarthCountryProperties,
): NaturalEarthIsoMetadata {
  const isoA2 = optionalNaturalEarthString(properties, 'ISO_A2');
  const isoA3 = optionalNaturalEarthString(properties, 'ISO_A3');
  const numericCode = optionalNaturalEarthString(properties, 'ISO_N3');

  return {
    isoA2: isoA2 && ISO_A2_PATTERN.test(isoA2) ? isoA2 : undefined,
    isoA3: isoA3 && ISO_A3_PATTERN.test(isoA3) ? isoA3 : undefined,
    numericCode:
      numericCode &&
      NUMERIC_CODE_PATTERN.test(numericCode) &&
      (
        (isoA2 && ISO_A2_PATTERN.test(isoA2)) ||
        (isoA3 && ISO_A3_PATTERN.test(isoA3))
      )
        ? numericCode
        : undefined,
  };
}

const DISPUTE_PATTERN = /\bdisputed\b|\bclaimed by\b|\bself admin\b|\bpartial self-admin\b/i;

export function normalizeNaturalEarthCategory(
  properties: NaturalEarthCountryProperties,
): GeographyEntityCategory {
  const adm0A3 = optionalNaturalEarthString(properties, 'ADM0_A3')?.toLowerCase();
  const sourceType = optionalNaturalEarthString(properties, 'TYPE');
  const sourceNotes = [
    optionalNaturalEarthString(properties, 'NOTE_ADM0'),
    optionalNaturalEarthString(properties, 'NOTE_BRK'),
  ]
    .filter((value): value is string => Boolean(value))
    .join(' ');

  if (adm0A3 === 'ata') {
    return 'special';
  }
  if (sourceType === 'Lease') {
    return 'special';
  }
  if (sourceNotes && DISPUTE_PATTERN.test(sourceNotes)) {
    return 'disputed';
  }
  if (
    sourceType === 'Disputed' ||
    sourceType === 'Indeterminate'
  ) {
    return 'disputed';
  }
  if (sourceType === 'Dependency') {
    return 'dependency';
  }
  if (sourceType === 'Country' && sourceNotes.trim()) {
    return 'territory';
  }
  if (
    sourceType === 'Sovereign country' ||
    sourceType === 'Country' ||
    sourceType === 'Sovereignty'
  ) {
    return 'country';
  }
  return 'special';
}

export const normalizeNaturalEarthStatus = normalizeNaturalEarthCategory;

export function describeNaturalEarthStatus(
  properties: NaturalEarthCountryProperties,
): string {
  const sourceType = optionalNaturalEarthString(properties, 'TYPE') ?? 'Unknown';
  const sourceNotes = [
    optionalNaturalEarthString(properties, 'NOTE_ADM0'),
    optionalNaturalEarthString(properties, 'NOTE_BRK'),
  ].filter((value): value is string => Boolean(value));
  const uniqueNotes = [...new Set(sourceNotes)];
  const conciseNotes = uniqueNotes.filter(
    (note) =>
      !uniqueNotes.some(
        (otherNote) => otherNote !== note && otherNote.includes(note),
      ),
  );

  return conciseNotes.length > 0
    ? `Natural Earth source classification: ${sourceType}. Source notes: ${conciseNotes.join('; ')}.`
    : `Natural Earth source classification: ${sourceType}.`;
}
