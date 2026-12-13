import type { GraphQLRequestArtifact } from '@/utils/types';

import { prepareGraphQLIdentifier } from '@/utils/helpers';

export const prepareGraphQLRequestArtifacts = (requestArtifacts: GraphQLRequestArtifact[]) =>
  requestArtifacts
    .map((artifact) => ({ ...artifact, identifier: prepareGraphQLIdentifier(artifact.identifier) }))
    .toSorted((first, second) => second.weight - first.weight);
