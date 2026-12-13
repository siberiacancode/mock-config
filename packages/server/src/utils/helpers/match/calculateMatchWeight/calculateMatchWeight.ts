import { isPlainObject } from '../../is';

export const calculateMatchWeight = (match: object = {}) => {
  let weight = 0;

  for (const value of Object.values(match)) {
    weight += isPlainObject(value) ? Object.keys(value).length : 1;
  }

  return weight;
};
