This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Cloudflare

Production runs on Cloudflare Workers through [vinext](https://github.com/cloudflare/vinext). `npm run dev` stays the everyday command; before a deploy, check the site in the Workers runtime:

```bash
npm run build:vinext
npm run start:vinext
```

Run `build` and `build:vinext` one after the other: both write `.next/types`, so running them together fails the type check.

To deploy, put the site's own address in `NEXT_PUBLIC_API_URL` and run `npm run deploy`. The value is read at build time, and an empty one publishes the sample data. The domain's `/api/*` route must point to the backend Worker (see the backend README).
