import { describe, expect, it } from 'vitest';

import { isPathWithinBaseUrl } from './isPathWithinBaseUrl';

describe('isPathWithinBaseUrl', () => {
  it('Should match route configuration by baseUrl', () => {
    expect(isPathWithinBaseUrl('/chat', '/chat')).toBe(true);
  });

  it('Should match route configuration by baseUrl prefix', () => {
    expect(isPathWithinBaseUrl('/chat/room-1', '/chat')).toBe(true);
  });

  it('Should not match when path differs from baseUrl', () => {
    expect(isPathWithinBaseUrl('/other', '/chat')).toBe(false);
  });
});
