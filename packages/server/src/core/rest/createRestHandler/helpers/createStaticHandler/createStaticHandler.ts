import type { MockServerSettings, RequestOptions } from '@/utils/types';

import { getBaseUrl, trimTrailingSlashes } from '@/utils/helpers';

import { findFile } from '../findFile';
import { staticResponse } from './staticResponse';

const STATIC_METHODS = ['GET', 'HEAD'];
const INDEX_FILE = 'index.html';

const matchesPrefix = (segments: string[], prefixSegments: string[]) =>
  segments.length >= prefixSegments.length &&
  prefixSegments.every((segment, index) => segments[index] === segment);

const isUnsafePathSegment = (segment: string) =>
  segment.startsWith('.') ||
  segment.includes('/') ||
  segment.includes('\\') ||
  segment.includes('\0');

export const createStaticHandler = ({ baseUrl, staticPath = [] }: MockServerSettings) => {
  const mounts = [staticPath].flat().map((entry) => {
    const entryPrefix = typeof entry === 'string' ? '' : entry.prefix;
    const entryPath = typeof entry === 'string' ? entry : entry.path;
    const prefix = getBaseUrl(baseUrl, entryPrefix);

    return {
      prefixSegments: prefix ? prefix.slice(1).split('/') : [],
      root: trimTrailingSlashes(entryPath).slice(1) || '.'
    };
  });

  return async (request: Request, options?: RequestOptions) => {
    if (!mounts.length || !STATIC_METHODS.includes(request.method)) {
      return;
    }

    const { pathname, search } = new URL(request.url);
    const hasTrailingSlash = pathname.endsWith('/');
    let segments: string[];

    try {
      segments = pathname.slice(1).split('/').map(decodeURIComponent);
    } catch {
      return new Response(null, { status: 400 });
    }

    for (const { prefixSegments, root } of mounts) {
      if (!matchesPrefix(segments, prefixSegments)) continue;

      const relativeSegments = segments.slice(prefixSegments.length);
      if (relativeSegments.some(isUnsafePathSegment)) continue;

      const path = `${root}/${relativeSegments.join('/')}`;
      if (!hasTrailingSlash && relativeSegments.length) {
        const file = await findFile(path, options);
        if (file) return staticResponse(request, file);
      }

      const index = await findFile(`${trimTrailingSlashes(path)}/${INDEX_FILE}`, options);
      if (!index) continue;
      if (hasTrailingSlash) return staticResponse(request, index);

      const location = `${pathname.replace(/^\/+/, '/')}/${search}`;
      return new Response(null, { status: 301, headers: { Location: location } });
    }
  };
};
