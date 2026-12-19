export interface DatabaseConfig {
  data: `${string}.json` | Record<string, unknown>;
  routes?: `${string}.json` | Record<`/${string}`, `/${string}`>;
}

export type ShallowDatabase = Record<string, unknown>;

export type NestedDatabaseId = number | string;
export type NestedDatabase = Record<string, { id: NestedDatabaseId; [key: string]: unknown }[]>;

export type StorageIndex = number | string;
export interface Storage {
  delete: (key: StorageIndex | StorageIndex[]) => void;
  read: (key?: StorageIndex | StorageIndex[]) => any;
  write: (key: StorageIndex | StorageIndex[], value: unknown) => void;
}
