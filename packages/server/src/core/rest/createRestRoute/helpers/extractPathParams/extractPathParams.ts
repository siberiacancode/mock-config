import type { RestRequestArtifact } from '@/utils/types';

import { normalizeUrl } from '@/utils/helpers';

import { compileStringPath } from '../compileStringPath/compileStringPath';

export const extractPathParams = (artifact: RestRequestArtifact, path: string) => {
  if (artifact.path instanceof RegExp) return {};

  const fullPath = normalizeUrl(artifact.baseUrl + artifact.path);
  const groups = compileStringPath(fullPath).exec(path)?.groups;
  if (!groups) return {};

  return Object.fromEntries(
    Object.entries(groups).map(([name, value]) => [name, decodeURIComponent(value)])
  );
};
