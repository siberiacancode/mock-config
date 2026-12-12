export const isPathWithinBaseUrl = (path: string, baseUrl: string) =>
  path === baseUrl || path.startsWith(`${baseUrl}/`);
