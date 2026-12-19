import { isPathWithinBaseUrl } from '@/utils/helpers';

import type { PreparedRestRoute } from '../prepareRestRequestArtifacts/prepareRestRequestArtifacts';

interface MatchRestRequestArtifactsParams {
  artifacts: PreparedRestRoute[];
  meta: {
    method: string;
    path: string;
  };
}

export interface RestCandidate {
  artifact: PreparedRestRoute;
  captures: RegExpExecArray;
}

export const matchRestRequestArtifacts = ({ artifacts, meta }: MatchRestRequestArtifactsParams) => {
  const candidates: RestCandidate[] = [];

  for (const artifact of artifacts) {
    if (artifact.method !== meta.method) continue;
    if (!isPathWithinBaseUrl(meta.path, artifact.baseUrl)) continue;

    const path =
      artifact.path instanceof RegExp ? meta.path.slice(artifact.baseUrl.length) : meta.path;
    if (!path) continue;

    // ✅ important: RegExp routes can have global or sticky flags and are reused across requests.
    artifact.pattern.lastIndex = 0;
    const captures = artifact.pattern.exec(path);
    if (captures) candidates.push({ artifact, captures });
  }

  return candidates;
};
