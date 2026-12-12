import { stringifySetCookie } from 'cookie';

import type { RestParams } from '@/utils/types';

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
