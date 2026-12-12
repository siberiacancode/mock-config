const TRAILING_SLASHES = /\/+$/;

export const trimTrailingSlashes = (url: string) => url.replace(TRAILING_SLASHES, '');

export const normalizeUrl = (url: string) => trimTrailingSlashes(url) || '/';
