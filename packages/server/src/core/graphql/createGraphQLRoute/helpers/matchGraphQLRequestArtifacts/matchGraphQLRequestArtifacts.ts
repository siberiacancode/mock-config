import type { GraphQLIdentifier } from '@/utils/types';

interface GraphQLArtifact {
  baseUrl: string;
  identifier: GraphQLIdentifier;
  operationType: string;
}

interface GraphQLMeta {
  document?: string;
  eventName?: string;
  operationName?: string;
  operationType: string;
  path: string;
}

export const matchGraphQLRequestArtifacts = <Artifact extends GraphQLArtifact>({
  artifacts,
  meta
}: {
  artifacts: Artifact[];
  meta: GraphQLMeta;
}) =>
  artifacts.filter((artifact) => {
    if (meta.path !== artifact.baseUrl || artifact.operationType !== meta.operationType)
      return false;

    const { identifier } = artifact;
    for (const value of [meta.document, meta.operationName, meta.eventName]) {
      if (value === undefined) continue;
      if (identifier instanceof RegExp ? new RegExp(identifier).test(value) : identifier === value)
        return true;
    }

    console.warn(`[mock-config] GraphQL artifact was skipped: ${JSON.stringify(artifact)}`);
    return false;
  });
