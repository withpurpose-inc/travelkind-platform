// A request as Next.js hands it to server code: its headers and its cookies, and
// the cookies set while answering it.
function madeUpRequest() {
  const headers = new Headers();
  const jar = new Map<string, string>();
  // Every cookie set, as it was set.
  const set: { name: string; value: string; maxAge?: number; secure?: boolean }[] = [];
  const cookies = {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    get: (name: string) => {
      const value = jar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set(name: string, value: string, options: { maxAge?: number; secure?: boolean }) {
      set.push({ name, value, ...options });
      if (options.maxAge === 0) jar.delete(name);
      else jar.set(name, value);
    },
  };
  return { headers, jar, set, cookies };
}

// The request being answered. A test starts each of its cases with a new one.
export let request = madeUpRequest();
export const newRequest = () => (request = madeUpRequest());

// Stands in for "next/headers".
export const nextHeaders = {
  headers: async () => request.headers,
  cookies: async () => request.cookies,
};
