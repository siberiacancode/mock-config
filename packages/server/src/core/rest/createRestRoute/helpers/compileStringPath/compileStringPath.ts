const PATTERNS = {
  SPECIAL_REGEX_CHARS: /[.*+?^${}()|[\]\\]/g,
  ESCAPED_DOUBLE_WILDCARD: /\\\*\\\*/g,
  ESCAPED_WILDCARD: /\\\*/g
};

const compilePathSegment = (segment: string) => {
  if (segment.startsWith(':')) return `(?<${segment.slice(1)}>[^/]+)`;
  if (segment === '*') return '[^/]+';
  if (segment === '**') return '.*';

  return segment
    .replace(PATTERNS.SPECIAL_REGEX_CHARS, '\\$&')
    .replace(PATTERNS.ESCAPED_DOUBLE_WILDCARD, '.*')
    .replace(PATTERNS.ESCAPED_WILDCARD, '[^/]*');
};

export const compileStringPath = (path: string) =>
  new RegExp(`^${path.split('/').map(compilePathSegment).join('/')}$`);
