const SEGMENT_PRIORITY = {
  STATIC: 0,
  PARAM: 1,
  WILDCARD: 2,
  MULTI_WILDCARD: 3
} as const;

const getSegmentPriority = (segment: string) => {
  if (segment.includes('**')) return SEGMENT_PRIORITY.MULTI_WILDCARD;
  if (segment.includes('*')) return SEGMENT_PRIORITY.WILDCARD;
  if (segment.startsWith(':')) return SEGMENT_PRIORITY.PARAM;
  return SEGMENT_PRIORITY.STATIC;
};

export const comparePathPriority = (firstPath: string | RegExp, secondPath: string | RegExp) => {
  const firstIsRegExp = firstPath instanceof RegExp;
  const secondIsRegExp = secondPath instanceof RegExp;

  if (firstIsRegExp && secondIsRegExp) return 0;
  if (firstIsRegExp) return 1;
  if (secondIsRegExp) return -1;

  const firstSegments = firstPath.split('/');
  const secondSegments = secondPath.split('/');
  const sharedLength = Math.min(firstSegments.length, secondSegments.length);

  for (let index = 0; index < sharedLength; index += 1) {
    const priorityDiff =
      getSegmentPriority(firstSegments[index]) - getSegmentPriority(secondSegments[index]);

    if (priorityDiff !== 0) return priorityDiff;
  }

  // Longer paths are more specific when one is a prefix of the other (e.g. /users/**/details before /users/**).
  return secondSegments.length - firstSegments.length;
};
