import { lookup } from 'mrmime';

import type { RequestOptions } from '@/utils/types';

import { STATUSES_WITHOUT_BODY } from '@/utils/constants';
import { formatAttachmentHeader } from '@/utils/helpers';

const DEFAULT_CONTENT_TYPE = 'application/octet-stream';

export const createFileResponse = async (
  path: string,
  {
    attachment = false,
    readFile,
    status = 200
  }: RequestOptions & { attachment?: boolean; status?: number }
) => {
  if (!readFile) {
    throw new Error('The current runtime does not support reading files');
  }

  const bytes = await readFile(path);

  if (bytes === null) {
    return new Response(null, { status: 404 });
  }

  const filename = path.replaceAll('\\', '/').split('/').at(-1)!;
  const headers = new Headers({
    'Content-Type': lookup(filename) ?? DEFAULT_CONTENT_TYPE
  });

  if (attachment) {
    headers.set('Content-Disposition', formatAttachmentHeader(filename));
  }

  const body = STATUSES_WITHOUT_BODY.includes(status) ? null : bytes;

  return new Response(body, { status, headers });
};
