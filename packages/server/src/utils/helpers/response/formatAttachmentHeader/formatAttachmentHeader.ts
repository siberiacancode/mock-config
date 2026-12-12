const FILENAME_PATTERNS = {
  LINE_BREAKS: /[\r\n]/g,
  OUTSIDE_PRINTABLE_ASCII: /[^\x20-\x7E]/gu,
  QUOTED_STRING_SPECIAL_CHARS: /["\\]/g,
  EXTRA_FILENAME_CHARS_TO_ENCODE: /['()*]/g
};

const EXTRA_ENCODED_CHARS: Record<string, string> = {
  "'": '%27',
  '(': '%28',
  ')': '%29',
  '*': '%2A'
};

export const formatAttachmentHeader = (filename: string) => {
  const name = filename.replace(FILENAME_PATTERNS.LINE_BREAKS, '');
  const fallback = name.replace(FILENAME_PATTERNS.OUTSIDE_PRINTABLE_ASCII, '_');
  const escaped = fallback.replace(FILENAME_PATTERNS.QUOTED_STRING_SPECIAL_CHARS, '\\$&');
  const disposition = `attachment; filename="${escaped}"`;

  if (fallback === name) return disposition;

  // encodeURIComponent leaves '()* unescaped, but filename* requires percent-encoding them.
  const encoded = encodeURIComponent(name).replace(
    FILENAME_PATTERNS.EXTRA_FILENAME_CHARS_TO_ENCODE,
    (char) => EXTRA_ENCODED_CHARS[char]
  );

  return `${disposition}; filename*=UTF-8''${encoded}`;
};
