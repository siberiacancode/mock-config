import { z } from 'zod';

export const hostSchema = z.string().min(1);
