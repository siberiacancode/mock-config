interface HealthResponse {
  status: 'ok';
}

export const healthResponse = { status: 'ok' } satisfies HealthResponse;
