import type { IncomingMessage } from 'node:http';

import { describe, expect, it } from 'vitest';

import type { PlainObject } from '@/utils/types';

import { equals } from '../../../../entities';
import { isConnectionRequestMatched } from './isConnectionRequestMatched';

const createRequest = (value: PlainObject = {}) =>
  ({
    headers: {},
    cookies: {},
    queries: {},
    ...value
  }) as unknown as IncomingMessage;

describe('isConnectionRequestMatched', () => {
  it('Should match route configuration without entities', () => {
    expect(isConnectionRequestMatched(createRequest(), undefined)).toBe(true);
  });

  it('Should match by headers', () => {
    const request = createRequest({ headers: { key: 'value' } });

    expect(
      isConnectionRequestMatched(request, {
        headers: { key: 'value' }
      })
    ).toBe(true);
    expect(
      isConnectionRequestMatched(request, {
        headers: { key: 'other' }
      })
    ).toBe(false);
  });

  it('Should be case-insensitive for header keys', () => {
    expect(
      isConnectionRequestMatched(createRequest({ headers: { uppercase: 'value' } }), {
        headers: { UPPERCASE: 'value' }
      })
    ).toBe(true);
  });

  it('Should match by cookies', () => {
    const request = createRequest({ cookies: { token: 'value' } });

    expect(
      isConnectionRequestMatched(request, {
        cookies: { token: 'value' }
      })
    ).toBe(true);
    expect(
      isConnectionRequestMatched(request, {
        cookies: { token: 'other' }
      })
    ).toBe(false);
  });

  it('Should match by queries', () => {
    const request = createRequest({ queries: { room: 'public' } });

    expect(
      isConnectionRequestMatched(request, {
        queries: { room: 'public' }
      })
    ).toBe(true);
    expect(
      isConnectionRequestMatched(request, {
        queries: { room: 'private' }
      })
    ).toBe(false);
  });

  it('Should match by comparator', () => {
    const request = createRequest({ queries: { room: 'public' } });

    expect(
      isConnectionRequestMatched(request, {
        queries: { room: equals('public') }
      })
    ).toBe(true);
    expect(
      isConnectionRequestMatched(request, {
        queries: equals({ room: 'public' })
      })
    ).toBe(true);
  });

  it('Should match only when every entity is matched', () => {
    const request = createRequest({
      headers: { key: 'value' },
      queries: { room: 'public' }
    });

    expect(
      isConnectionRequestMatched(request, {
        headers: { key: 'value' },
        queries: { room: 'public' }
      })
    ).toBe(true);
    expect(
      isConnectionRequestMatched(request, {
        headers: { key: 'value' },
        queries: { room: 'private' }
      })
    ).toBe(false);
  });
});
