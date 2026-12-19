import type { Express } from 'express';

type Queries = Express['request']['query'];

declare global {
  namespace Express {
    interface Request {
      context: {
        broadcast: <Response>(response: Response) => void;
      };
      queries: Queries;
    }
  }
}
