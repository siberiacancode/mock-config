import type { RestRequestArtifact } from '@/utils/types';

import { normalizeUrl } from '@/utils/helpers';

import { comparePathPriority } from '../comparePathPriority/comparePathPriority';
import { compileStringPath } from '../compileStringPath/compileStringPath';

export const prepareRestRoute = (artifact: RestRequestArtifact) => {
  const { baseUrl, path } = artifact;
  if (path instanceof RegExp) {
    return { ...artifact, fullPath: path, paramNames: [], pattern: new RegExp(path) };
  }

  const fullPath = normalizeUrl(baseUrl + path);
  return { ...artifact, fullPath, ...compileStringPath(fullPath) };
};

export type PreparedRestRoute = ReturnType<typeof prepareRestRoute>;

export const prepareRestRequestArtifacts = (artifacts: RestRequestArtifact[]) =>
  artifacts
    .map(prepareRestRoute)
    .sort(
      (first, second) =>
        comparePathPriority(first.fullPath, second.fullPath) || second.weight - first.weight
    );
