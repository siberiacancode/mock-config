import { collectFields } from '../collectFields/collectFields';

export const parseRequestBody = async (request: Request) => {
  if (!request.body) return;

  // ✅ important: Reading the original stream would prevent the route handler from reading it again.
  const source = request.clone();
  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();

  if (
    contentType === 'multipart/form-data' ||
    contentType === 'application/x-www-form-urlencoded'
  ) {
    return collectFields(await source.formData());
  }

  if (contentType === 'application/json' || contentType?.endsWith('+json')) {
    const text = await source.text();
    return text ? JSON.parse(text) : undefined;
  }

  if (contentType?.startsWith('text/')) {
    return source.text();
  }

  const buffer = await source.arrayBuffer();
  return buffer.byteLength ? buffer : undefined;
};
