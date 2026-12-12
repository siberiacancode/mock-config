import type { RestRequestArtifact } from '@/utils/types';

import { normalizeUrl } from '@/utils/helpers';

import { comparePathPriority } from '../comparePathPriority/comparePathPriority';

const getArtifactFullPath = ({ baseUrl, path }: RestRequestArtifact) =>
  typeof path === 'string' ? normalizeUrl(baseUrl + path) : path;

export const prepareRestRequestArtifacts = (requestArtifacts: RestRequestArtifact[]) =>
  requestArtifacts.toSorted(
    (first, second) =>
      comparePathPriority(getArtifactFullPath(first), getArtifactFullPath(second)) ||
      second.weight - first.weight
  );
