import { z } from 'zod';

import type { Comparator } from '@/utils/types';

import { isComparator } from '@/utils/helpers';

export const propertyMatchSchema = z.union([
  z.custom<Comparator>(isComparator),
  z.record(
    z.string(),
    z.union([
      z.boolean(),
      z.number(),
      z.string(),
      z.custom<Comparator>(isComparator),
      z.array(z.union([z.boolean(), z.number(), z.string()]))
    ])
  )
]);

export const bodyMatchSchema = z.union([
  z.custom<Comparator>(isComparator),
  z.string(),
  z.record(z.string(), z.unknown()),
  z.array(z.unknown())
]);

export const variablesMatchSchema = z.union([
  z.custom<Comparator>(isComparator),
  z.record(z.string(), z.unknown())
]);
