# PulseChat Frontend

React 18 + Vite web client for PulseChat.

## Commands

```bash
npm install
npm run dev      # Start Vite dev server on http://localhost:5173
npm run build    # Build production bundle into dist/
npm run preview  # Preview production bundle locally
```

## Environment Variable

Configure `VITE_API_URL` in `.env` (local) or Vercel Project Settings (production):

```env
VITE_API_URL=http://localhost:5000/api
```

SPA routing rewrites are configured in `vercel.json`.
