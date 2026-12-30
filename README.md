# 4aru5h.in

The source of my personal site, [4aru5h.in](https://4aru5h.in).

The page breaks where you touch it, and behind it is a shaft you fall down as you scroll. On the way: Carapace's shell, 65,535 numbered doors, a storm run by my bolt-lang interpreter, and six strings you can play. At the bottom you can put the page back together.

There is also a small terminal. Type `help` to see what it knows, or `audit` for a sample Caliper scan of a made-up shop.

## How it's built

- **Client:** Preact, TypeScript and Vite, with raw WebGL2 and no 3D library. The shaft's light is path-traced in Blender ahead of time (`client/scripts/shaft`) and shipped as small light maps. The page is prerendered to HTML at build time, and visitors who prefer reduced motion or have no WebGL2 get still pictures instead.
- **Server:** a small Express app that serves the build with Helmet security headers, a CORS allowlist and rate limiting.
- **CI:** GitHub Actions runs the server tests, type-checks the client and builds it on every push.

All the words on the site live in one file, `client/src/data/portfolio.ts`.

## Run it

```bash
npm run install:all
cp .env.example .env
npm run dev
```

`npm test` runs the server tests, and `npm run build` type-checks and builds the client.

The repo's name comes from an earlier version that had its own CMS. That was removed in December 2026.

## License

[MIT](LICENSE)
