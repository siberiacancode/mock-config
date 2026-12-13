import type { GraphqlTransportWsRequestArtifact } from '@/utils/types';

export const prepareWsRequestArtifacts = (requestArtifacts: GraphqlTransportWsRequestArtifact[]) =>
  requestArtifacts.toSorted((first, second) => second.weight - first.weight);
