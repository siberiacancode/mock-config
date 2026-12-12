import type { MockServerComponent, MockServerConfig, MockServerSettings } from '@/utils/types';

export const mock = (
  first: MockServerComponent | MockServerSettings,
  ...components: MockServerComponent[]
): MockServerConfig => {
  if (typeof first !== 'object' || first === null) {
    throw new TypeError('Expected server settings or a mock component');
  }

  if ('configs' in first) return { settings: {}, components: [first, ...components] };

  return { settings: first, components };
};
