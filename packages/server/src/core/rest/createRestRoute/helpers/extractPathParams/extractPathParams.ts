import type { RestCandidate } from '../matchRestRequestArtifacts/matchRestRequestArtifacts';

export const extractPathParams = ({ artifact, captures }: RestCandidate) => {
  try {
    const entries = artifact.paramNames.map((name, index) => {
      const value = captures[index + 1];
      return [name, decodeURIComponent(value)] as const;
    });
    return Object.fromEntries(entries);
  } catch (error) {
    if (error instanceof URIError) return;
    throw error;
  }
};
