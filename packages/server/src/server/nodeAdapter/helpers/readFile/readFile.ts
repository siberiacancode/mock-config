import { readFile as readBytes, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

import type { ReadFile } from '@/utils/types';

const MISSING_FILE_ERROR_CODES = ['ENOENT', 'ENOTDIR', 'ENAMETOOLONG'];

export const readFile: ReadFile = async (path) => {
  try {
    const filename = resolve(path);
    const fileStats = await stat(filename);

    if (!fileStats.isFile()) {
      return null;
    }

    return await readBytes(filename);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;

    if (code && MISSING_FILE_ERROR_CODES.includes(code)) {
      return null;
    }

    throw error;
  }
};
