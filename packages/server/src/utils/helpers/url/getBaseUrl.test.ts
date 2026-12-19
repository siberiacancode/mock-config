import { describe, expect, it } from 'vitest';

import { getBaseUrl } from './getBaseUrl';

describe('getBaseUrl', () => {
  it.each([
    ['/', '/', ''],
    ['/api/', '/users/', '/api/users'],
    ['/api//v1/', '/users//active/', '/api//v1/users//active']
  ])(
    'Should combine %s and %s without normalizing internal slashes',
    (server, component, expected) => {
      expect(getBaseUrl(server, component)).toBe(expected);
    }
  );
});
