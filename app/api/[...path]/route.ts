// Same-origin proxy to the backend, so the session cookie stays on this site.
// On Cloudflare the backend is reached through a service binding: a public fetch to *.workers.dev
// from this Worker is refused (error 1003). Locally, next.config.ts rewrites /api to the backend instead.
type Backend = { fetch: (req: Request) => Promise<Response> };

async function backend(): Promise<Backend | undefined> {
  // A variable specifier keeps bundlers from resolving the Workers-only module during `next dev`.
  const workers = "cloudflare:workers";
  try {
    const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ workers)) as {
      env: { BACKEND?: Backend };
    };
    return mod.env.BACKEND;
  } catch {
    return undefined;
  }
}

async function proxy(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = `/api/${path.join("/")}${new URL(req.url).search}`;
  const service = await backend();
  if (service) return service.fetch(new Request(`https://backend${url}`, req));

  const api = process.env.NEXT_PUBLIC_API_URL;
  if (!api) return Response.json({ code: "not_configured", message: "The server address is not set." }, { status: 503 });
  return fetch(`${api}${url}`, req);
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
