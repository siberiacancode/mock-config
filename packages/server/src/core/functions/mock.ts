import type { MockServerComponent, MockServerConfig, MockServerSettings } from '@/utils/types';

import { mockArgumentsSchema, withValidation } from '@/utils/validate';

const createConfig = (
  first: MockServerComponent | MockServerSettings,
  ...components: MockServerComponent[]
): MockServerConfig => {
  if ('configs' in first) return { settings: {}, components: [first, ...components] };

  return { settings: first, components };
};

export const mock = withValidation('mock', mockArgumentsSchema, createConfig);
