import { trimTrailingSlashes } from './normalizeUrl/normalizeUrl';
import { urlJoin } from './urlJoin/urlJoin';

export const getBaseUrl = (server = '', component = '') => {
  if (!server && !component) return '';

  return trimTrailingSlashes(urlJoin(server, component));
};
