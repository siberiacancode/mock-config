import type { RestRequestArtifact } from '@/utils/types';

import { isPathWithinBaseUrl, normalizeUrl } from '@/utils/helpers';

import { compileStringPath } from '../compileStringPath/compileStringPath';

interface MatchRestRequestArtifactsParams {
  artifacts: RestRequestArtifact[];
  meta: {
    method: string;
    path: string;
  };
}

export const matchRestRequestArtifacts = ({ artifacts, meta }: MatchRestRequestArtifactsParams) =>
  artifacts.filter((artifact) => {
    if (artifact.method !== meta.method) return false;

    if (!isPathWithinBaseUrl(meta.path, artifact.baseUrl)) return false;

    if (artifact.path instanceof RegExp) {
      const tail = meta.path.slice(artifact.baseUrl.length);
      if (!tail) return false;
      return new RegExp(artifact.path).test(tail);
    }

    return compileStringPath(normalizeUrl(artifact.baseUrl + artifact.path)).test(meta.path);
  });
