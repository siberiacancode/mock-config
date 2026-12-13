import type { GraphqlTransportWsRequestArtifact } from '@/utils/types';

import { prepareGraphQLIdentifier } from '@/utils/helpers';

export const prepareWsRequestArtifacts = (requestArtifacts: GraphqlTransportWsRequestArtifact[]) =>
  requestArtifacts
    .map((artifact) => ({ ...artifact, identifier: prepareGraphQLIdentifier(artifact.identifier) }))
    .toSorted((first, second) => second.weight - first.weight);
