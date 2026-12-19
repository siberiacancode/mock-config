import { parse } from 'qs-esm';

import type { Query } from '@/utils/types';

export const parseQueries = (search: string): Query =>
  parse(search, {
    ignoreQueryPrefix: true,
    parameterLimit: Infinity,
    // ✅ important: Allow all repeated keys without allocating large sparse arrays for numeric indices.
    arrayLimit: search.length
  }) as Query;
