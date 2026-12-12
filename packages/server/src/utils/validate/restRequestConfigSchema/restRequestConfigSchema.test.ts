import { describe, expect, it } from 'vitest';

import { getMostSpecificPathFromError } from '../getMostSpecificPathFromError';
import { getValidationMessageFromPath } from '../getValidationMessageFromPath';
import { restRequestConfigSchema } from './restRequestConfigSchema';

describe('restRequestConfigSchema', () => {
  it('Should reject a route without data', () => {
    const config = { kind: 'rest', method: 'get', path: '/users' };

    const parseResult = restRequestConfigSchema.safeParse(config);

    expect(parseResult.success).toBe(false);

    if (!parseResult.success) {
      const path = getMostSpecificPathFromError(parseResult.error);
      const validationMessage = getValidationMessageFromPath(path);

      expect(validationMessage).toBe('');
    }
  });

  it.each([
    { name: 'inline data', data: {} },
    { name: 'a handler', data: () => ({ ok: true }) }
  ])('Should accept a route with $name', ({ data }) => {
    const config = { kind: 'rest', method: 'get', path: '/users', data };

    const parseResult = restRequestConfigSchema.safeParse(config);

    expect(parseResult.success).toBe(true);
  });
});
