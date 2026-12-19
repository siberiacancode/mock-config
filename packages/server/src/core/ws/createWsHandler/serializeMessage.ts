export const serializeMessage = (data: unknown): string | Uint8Array | undefined => {
  if (data === undefined || typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }

  return JSON.stringify(data);
};
