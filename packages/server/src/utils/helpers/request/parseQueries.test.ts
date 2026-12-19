import { describe, expect, it } from 'vitest';

import { parseQueries } from './parseQueries';

describe('parseQueries', () => {
  it('Should decode bracketed keys and preserve nested arrays of objects', () => {
    const query = new URLSearchParams({
      'users[0][name]': 'Ann Lee',
      'users[1][name]': 'Bob',
      'tags[]': 'C++'
    });

    expect(parseQueries(`?${query}`)).toEqual({
      users: [{ name: 'Ann Lee' }, { name: 'Bob' }],
      tags: ['C++']
    });
  });

  it('Should preserve repeated keys beyond the default parameter limit', () => {
    const values = Array.from({ length: 1001 }, (_, index) => String(index));
    const query = values.map((value) => `id=${value}`).join('&');

    expect(parseQueries(`?${query}`).id).toEqual(values);
  });
});
