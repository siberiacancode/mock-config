import type { parseGraphQLQuery } from '@/utils/helpers';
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
  operation: NonNullable<ReturnType<typeof parseGraphQLQuery>>;
  matches: (artifact: Artifact) => boolean;
}) => {
  const values = [operation.document, operation.operationName, operation.eventName];
  return artifacts.find((artifact) => {
    if (artifact.baseUrl !== path || artifact.operationType !== operation.operationType)
      return false;

    const { identifier } = artifact;
    const identified = values.some(
      (value) =>
        value !== undefined &&
        (identifier instanceof RegExp ? new RegExp(identifier).test(value) : identifier === value)
    );
    return identified && matches(artifact);
  });
};
