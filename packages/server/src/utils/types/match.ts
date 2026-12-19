import type { IS_COMPARATOR_SYMBOL } from '@/utils/constants';

export type Comparator<Actual = unknown, Expected = unknown> = ((
  actual: Actual,
  expected: Expected
) => boolean) & {
  [IS_COMPARATOR_SYMBOL]: true;
};

type PropertyValue = boolean | number | string | (boolean | number | string)[];
type PropertyConditions = Record<string, Comparator<PropertyValue> | PropertyValue>;
export type PropertyMatch = Comparator<PropertyConditions> | PropertyConditions;

type QueryCondition =
  | boolean
  | number
  | string
  | QueryCondition[]
  | { [key: string]: QueryCondition };
type QueryConditions = Record<string, Comparator<QueryCondition> | QueryCondition>;
export type QueryMatch = Comparator<QueryConditions> | QueryConditions;

type BodyValue = string | Record<string, unknown> | unknown[];
export type BodyMatch = BodyValue | Comparator<BodyValue>;

type VariablesValue = Record<string, unknown>;
export type VariablesMatch = Comparator<VariablesValue> | VariablesValue;

export type WsRawMatch = (raw: string | Uint8Array) => boolean;
export type WsIsBinaryMatch = boolean | Comparator<boolean>;

export type WsCloseCodeMatch = number | Comparator<number>;
export type WsCloseReasonMatch = string | Comparator<string>;

export type WsErrorCodeMatch = string | Comparator<string>;
export type WsErrorMessageMatch = string | Comparator<string>;
