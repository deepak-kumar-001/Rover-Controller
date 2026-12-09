
## Managed container publication

The repository also includes `Dockerfile` and `server.mjs` for the managed Webdev container. The container builds the Vite output, serves the SPA with fallback routing, exposes `/_app/health`, and keeps the same server-only token behavior as the Vercel functions. Configure the five environment variables in the project’s production secret settings; do not put real credentials in the repository.
