import type { WsFrame } from '@/utils/types';

export const createWsFrame = (raw: string | Uint8Array): WsFrame =>
  typeof raw === 'string' ? { isBinary: false, raw } : { isBinary: true, raw };
