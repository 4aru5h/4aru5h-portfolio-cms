# 4aru5h.in

The source of my personal site, [4aru5h.in](https://4aru5h.in).

The whole page is drawn over one field of dots. A single WebGL2 canvas sits behind the text, and as you scroll the same dots leave one shape and build the next. Tap or click and they scatter, then come back.

There is also a small terminal. Type `help` to see what it knows, or `audit` for a sample Caliper scan of a made-up shop.

## How it's built

- **Client:** React 19, TypeScript and Vite, with no 3D library. Shapes are computed in a Web Worker, and positions are pure functions of attributes and uniforms, so nothing is read back from the GPU. Pages are prerendered to HTML at build time.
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
