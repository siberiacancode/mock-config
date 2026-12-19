import { open, stat } from 'node:fs/promises';
import { addAbortSignal, Readable } from 'node:stream';

import type { ByteRange, StatFile } from '@/utils/types';

const MISSING_FILE_ERROR_CODES = ['ENOENT', 'ENOTDIR', 'ENAMETOOLONG', 'EISDIR'];

const missingFile = (error: NodeJS.ErrnoException) => {
  if (error.code && MISSING_FILE_ERROR_CODES.includes(error.code)) return null;
  throw error;
};

export const statFile: StatFile = async (path) => {
  const info = await stat(path, { bigint: true }).catch(missingFile);
  if (!info?.isFile()) return null;

  return {
    size: Number(info.size),
    version: `${info.ino}-${info.size}-${info.mtimeNs}-${info.ctimeNs}`
  };
};

export const createFileReader =
  (signal: AbortSignal) => async (path: string, range?: ByteRange) => {
    signal.throwIfAborted();

    const file = await open(path, 'r').catch(missingFile);
    if (!file) return null;

    const stream = file.createReadStream(range);

    // ✅ important: toWeb must listen for errors before addAbortSignal can replay an abort during open().
    const body = Readable.toWeb(stream) as ReadableStream<Uint8Array>;
    addAbortSignal(signal, stream);

    return body;
  };
