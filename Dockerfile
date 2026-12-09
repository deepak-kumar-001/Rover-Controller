FROM node:22-bookworm-slim

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.12.4 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json vite.config.ts tailwind.config.js vitest.config.ts ./
COPY src ./src
COPY api ./api
COPY public ./public
COPY index.html README.md app.config.ts vercel.json server.mjs ./

RUN pnpm install --frozen-lockfile
RUN pnpm build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.mjs"]
