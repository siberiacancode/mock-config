export const applyCorsHeaders = (response: Response, headers: Headers) => {
  const missing = [...headers].filter(([name]) => !response.headers.has(name));
  if (!missing.length) return response;

  // ✅ important: fetch and Response.redirect can return responses with immutable headers.
  const next = new Response(response.body, response);
  for (const [name, value] of missing) {
    next.headers.set(name, value);
  }

  return next;
};
