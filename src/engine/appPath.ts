const BASE_URL = '/';

export function resolveAssetPath(path = ''): string {
  return path.startsWith('/') ? path : BASE_URL + path.replace(/^\/+/, '');
}

export function normalizeRoutePath(path = ''): string {
  return '/' + path.replace(/^\/+/, '');
}

// Preserve short export aliases expected by coreRuntime
export { resolveAssetPath as n, normalizeRoutePath as t };
