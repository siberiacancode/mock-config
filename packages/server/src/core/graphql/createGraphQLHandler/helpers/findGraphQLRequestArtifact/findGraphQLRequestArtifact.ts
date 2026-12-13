import type { ParsedGraphQLOperation } from '@/utils/helpers';
import type { GraphQLRequestArtifact, GraphqlTransportWsRequestArtifact } from '@/utils/types';

export const findGraphQLRequestArtifact = <
  Artifact extends GraphQLRequestArtifact | GraphqlTransportWsRequestArtifact
>({
  artifacts,
  path,
  operation,
  matches
}: {
  artifacts: Artifact[];
  path: string;
  operation: ParsedGraphQLOperation;
  matches: (artifact: Artifact) => boolean;
}) => {
  const values = [operation.document, operation.operationName, operation.eventName];
  return artifacts.find((artifact) => {
    if (artifact.baseUrl !== path || artifact.operationType !== operation.operationType)
      return false;

    const { identifier } = artifact;
    const matchesIdentifier = values.some((value) => {
      if (value === undefined) return false;
      if (identifier instanceof RegExp) return new RegExp(identifier).test(value);

      return identifier === value;
    });

    return matchesIdentifier && matches(artifact);
  });
};
