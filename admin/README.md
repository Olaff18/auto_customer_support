# Admin UI

React 19 + Vite. Talks to the API in `../server`.

```
cp .env.example .env     # set VITE_API_URL if the API is not on http://localhost:4000
npm install
npm run dev              # http://localhost:3100 (must match ADMIN_ORIGIN on the server)
npm run build            # static output in dist/
```

`VITE_API_URL` is read at build time. Requires Node 20+.
