export function normalizePlayableAlias(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function uniqueNormalizedAliases(
  values: Array<string | undefined>,
  displayName: string,
): string[] {
  const aliasesByNormalizedValue = new Map<string, string>();
  aliasesByNormalizedValue.set(normalizePlayableAlias(displayName), displayName);

  for (const value of values) {
    if (!value) {
      continue;
    }
    const normalizedValue = normalizePlayableAlias(value);
    if (normalizedValue && !aliasesByNormalizedValue.has(normalizedValue)) {
      aliasesByNormalizedValue.set(normalizedValue, value);
    }
  }

  aliasesByNormalizedValue.delete(normalizePlayableAlias(displayName));
  return [...aliasesByNormalizedValue.values()].sort((left, right) =>
    left.localeCompare(right),
  );
}
