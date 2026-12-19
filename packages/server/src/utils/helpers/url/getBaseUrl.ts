import { trimTrailingSlashes } from './normalizeUrl/normalizeUrl';

export const getBaseUrl = (server = '', component = '') => {
  const prefix = trimTrailingSlashes(server);
  return trimTrailingSlashes(prefix + component);
};
