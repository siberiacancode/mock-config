import { stringifySetCookie } from 'cookie';

import type { Data, RestParams } from '@/utils/types';

import { STATUSES_WITHOUT_BODY } from '@/utils/constants';
import { formatAttachmentHeader } from '@/utils/helpers';

export const responseHelpers: Pick<RestParams, 'attachment' | 'clearCookie' | 'setCookie'> = {
  attachment(response, filename) {
    response.headers.set('Content-Disposition', formatAttachmentHeader(filename));
  },

  setCookie(response, name, value, options) {
    response.headers.append(
      'Set-Cookie',
      stringifySetCookie(name, value, { path: '/', ...options })
    );
  },

  clearCookie(response, name, options) {
    response.headers.append(
      'Set-Cookie',
      stringifySetCookie(name, '', {
        path: '/',
        ...options,
        expires: new Date(0),
        maxAge: 0
      })
    );
  }
};

export const createDataResponse = (data: Data, status = 200) =>
  data === undefined || STATUSES_WITHOUT_BODY.includes(status)
    ? new Response(null, { status })
    : Response.json(data, { status });

export const cancelResponseBody = ({ body }: Response) => {
  if (!body || body.locked) return;
  void body.cancel().catch(() => {});
};
