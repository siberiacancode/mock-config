export type PlainObject = Record<string, any>;

export type Primitive = bigint | boolean | number | string | symbol | null | undefined;

export type Headers = Record<string, string | string[] | undefined>;
export type Query = Record<string, string | string[]>;
export type Params = Record<string, string>;
export type Cookies = Record<string, string>;

export type Data =
  | boolean
  | number
  | string
  | any[]
  | Record<any, any>
  | Uint8Array
  | null
  | undefined
  | void;
