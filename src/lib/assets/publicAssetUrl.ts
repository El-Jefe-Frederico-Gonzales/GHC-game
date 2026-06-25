function viteBaseUrl(): string {
  const meta = import.meta as ImportMeta & { env?: { BASE_URL?: string } };
  return meta.env?.BASE_URL ?? '/';
}

export function publicAssetUrl(path: string, baseUrl = viteBaseUrl()): string {
  if (/^(?:https?:|data:)/i.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (baseUrl === '/' || baseUrl.length === 0) {
    return normalizedPath;
  }

  return `${baseUrl.replace(/\/$/, '')}${normalizedPath}`;
}
