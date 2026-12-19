import type { IRouter } from 'express';

import type { DatabaseConfig, Storage } from '@/shared/types';

import {
  createNestedDatabaseRoutes,
  createRewrittenDatabaseRoutes,
  createShallowDatabaseRoutes,
  splitDatabaseByNesting
} from './helpers';
import { FileStorage, MemoryStorage } from './storages';

const isJsonFile = (data: DatabaseConfig['data']): data is `${string}.json` =>
  typeof data === 'string' && data.endsWith('.json');

const createStorage = (data: DatabaseConfig['data']): Storage =>
  isJsonFile(data) ? new FileStorage(data) : new MemoryStorage(data);

export const createDatabaseRoutes = (router: IRouter, { data, routes }: DatabaseConfig) => {
  if (routes) {
    const storage = createStorage(routes);
    createRewrittenDatabaseRoutes(router, storage.read());

    router.route('/__routes').get((_request, response) => {
      response.json(storage.read());
    });
  }

  const storage = createStorage(data);
  const { shallowDatabase, nestedDatabase } = splitDatabaseByNesting(storage.read());
  createShallowDatabaseRoutes(router, shallowDatabase, storage);
  createNestedDatabaseRoutes(router, nestedDatabase, storage);

  router.route('/__db').get((_request, response) => {
    response.json(storage.read());
  });

  return router;
};
