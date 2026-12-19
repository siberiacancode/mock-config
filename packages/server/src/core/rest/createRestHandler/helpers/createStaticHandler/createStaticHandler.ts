import type { MockServerSettings, RequestOptions } from '@/utils/types';

import { getBaseUrl, trimTrailingSlashes } from '@/utils/helpers';

import { createFileResponse } from '../createFileResponse/createFileResponse';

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

    const { pathname } = new URL(request.url);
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

      const relativePath = relativeSegments.join('/');
      const filePath = pathname.endsWith('/') ? `${relativePath}${INDEX_FILE}` : relativePath;
      if (!filePath) continue;

      const response = await createFileResponse(`${root}/${filePath}`, {
        readFile: options?.readFile
      });

      if (response.ok) {
        return request.method === 'HEAD' ? new Response(null, response) : response;
      }
    }
  };
};
