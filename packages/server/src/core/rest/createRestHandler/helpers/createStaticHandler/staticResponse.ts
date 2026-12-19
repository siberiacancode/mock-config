import { lookup } from 'mrmime';

import type { ResolvedFile } from '../findFile';

import { contentTag, matchesTag, notModified } from '../../../../http/cache';
import { parseRange } from './range';

export const staticResponse = async (request: Request, file: ResolvedFile) => {
  const { path, size, read } = file;
  const tag = 'tag' in file ? file.tag : await contentTag(file.bytes);
  const headers = new Headers({ 'Accept-Ranges': 'bytes', ETag: tag });
  if (matchesTag(request, tag)) return notModified(headers);

  const range = parseRange(request.headers.get('range'), size);
  if (range === 'unsatisfiable') {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  headers.set('Content-Type', lookup(path) ?? 'application/octet-stream');
  if (range) {
    headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    headers.set('Content-Length', String(range.end - range.start + 1));
  } else {
    headers.set('Content-Length', String(size));
  }

  const init = { headers, status: range ? 206 : 200 };
  if (request.method === 'HEAD') return new Response(null, init);

  const body = await read(range);
  if (!body) return new Response(null, { status: 404 });
  return new Response(body, init);
};
