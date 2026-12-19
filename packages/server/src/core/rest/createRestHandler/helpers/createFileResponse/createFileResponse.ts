import { lookup } from 'mrmime';

import type { RequestOptions } from '@/utils/types';

import { STATUSES_WITHOUT_BODY } from '@/utils/constants';
import { formatAttachmentHeader } from '@/utils/helpers';

import { isJsonResponse } from '../../../../http/cache';
import { findFile } from '../findFile';

const DEFAULT_CONTENT_TYPE = 'application/octet-stream';

export const createFileResponse = async (
  path: string,
  status: number,
  options?: RequestOptions
) => {
  const file = await findFile(path, options);
  if (!file) return new Response(null, { status: 404 });

  const filename = path.replaceAll('\\', '/').split('/').at(-1)!;
  const headers = new Headers({
    'Content-Type': lookup(filename) ?? DEFAULT_CONTENT_TYPE,
    'Content-Disposition': formatAttachmentHeader(filename)
  });

  if (STATUSES_WITHOUT_BODY.includes(status)) return new Response(null, { status, headers });

  const body = await file.read();
  if (body === null) return new Response(null, { status: 404 });

  const response = new Response(body, { status, headers });
  if ('tag' in file && status === 200 && isJsonResponse(response)) {
    response.headers.set('ETag', file.tag);
  }

  return response;
};
