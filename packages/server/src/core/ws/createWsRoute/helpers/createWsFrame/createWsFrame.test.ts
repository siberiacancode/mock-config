import { describe, expect, it } from 'vitest';

import { createWsFrame } from './createWsFrame';

describe('createWsFrame', () => {
  it('Should keep a text frame as a string', () => {
    expect(createWsFrame('ping')).toStrictEqual({
      isBinary: false,
      raw: 'ping'
    });
  });

  it('Should keep a binary frame as a Uint8Array', () => {
    const payload = new Uint8Array([0, 1, 254]);

    expect(createWsFrame(payload)).toStrictEqual({ isBinary: true, raw: payload });
  });

  it('Should not parse a json text frame', () => {
    expect(createWsFrame('{"type":"ping"}').raw).toBe('{"type":"ping"}');
  });

  it('Should not decode a binary frame that is not valid utf-8', () => {
    const payload = new Uint8Array([255, 254, 253]);

    expect(createWsFrame(payload).raw).toBe(payload);
  });
});
