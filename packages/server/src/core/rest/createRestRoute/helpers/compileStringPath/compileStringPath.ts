const PATTERNS = {
  SPECIAL_REGEX_CHARS: /[.*+?^${}()|[\]\\]/g,
  ESCAPED_DOUBLE_WILDCARD: /\\\*\\\*/g,
  ESCAPED_WILDCARD: /\\\*/g
};

const compilePathSegment = (segment: string) => {
  if (segment === '*') return '[^/]+';
  if (segment === '**') return '.*';

  return segment
    .replace(PATTERNS.SPECIAL_REGEX_CHARS, '\\$&')
    .replace(PATTERNS.ESCAPED_DOUBLE_WILDCARD, '.*')
    .replace(PATTERNS.ESCAPED_WILDCARD, '[^/]*');
};

export const compileStringPath = (path: string) => {
  const paramNames: string[] = [];
  const segments = path.split('/').map((segment) => {
    if (!segment.startsWith(':')) return compilePathSegment(segment);

    paramNames.push(segment.slice(1));
    return '([^/]+)';
  });

  return { paramNames, pattern: new RegExp(`^${segments.join('/')}$`) };
};
