import { z } from 'zod';

export const stringForwardSlashSchema = z.string().startsWith('/');
