import { join } from 'pathe';

const WINDOWS_LONG_PATH_PREFIX = /^\\\\\?\\/;

export const urlJoin = (...paths: string[]) =>
  join(...paths.map((path) => path.replace(WINDOWS_LONG_PATH_PREFIX, '').replaceAll('\\', '/')));
