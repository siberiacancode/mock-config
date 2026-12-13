import type { GraphQLRequestArtifact, GraphqlTransportWsRequestArtifact } from '@/utils/types';

import { prepareGraphQLIdentifier } from '@/utils/helpers';

export const prepareGraphQLRequestArtifacts = <
  Artifact extends GraphQLRequestArtifact | GraphqlTransportWsRequestArtifact
>(
  requestArtifacts: Artifact[]
) =>
  requestArtifacts
    .map((artifact) => ({ ...artifact, identifier: prepareGraphQLIdentifier(artifact.identifier) }))
    .sort((first, second) => second.weight - first.weight);
