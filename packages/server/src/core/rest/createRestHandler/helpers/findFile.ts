import type { ByteRange, FileBody, FileBytes, MaybePromise, RequestOptions } from '@/utils/types';

export type ResolvedFile = {
  path: string;
  size: number;
  read: (range?: ByteRange) => MaybePromise<FileBody | null>;
} & ({ bytes: FileBytes } | { tag: string });

export const findFile = async (
  path: string,
  { readFile, statFile }: RequestOptions = {}
): Promise<ResolvedFile | undefined> => {
  if (!readFile) throw new Error('The current runtime does not support reading files');

  if (statFile) {
    const info = await statFile(path);
    if (!info) return;

    return {
      path,
      size: info.size,
      tag: `W/"${info.version}"`,
      read: readFile.bind(undefined, path)
    };
  }

  const bytes = await readFile(path);
  if (!bytes) return;

  return {
    path,
    size: bytes.byteLength,
    bytes,
    read: (range) => (range ? bytes.subarray(range.start, range.end + 1) : bytes)
  };
};
