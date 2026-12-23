# PulseChat Backend

Express + Socket.IO + Mongoose API server for PulseChat.

## Commands

```bash
npm install
npm run dev      # Development with nodemon
npm start        # Production server (binds 0.0.0.0:$PORT)
npm run seed     # Seed demo users and rooms for local testing
npm test         # Run API + Socket.IO integration tests
```

## Required Environment Variables

See `.env.example` for all required variables (`PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`, `CLIENT_URL`).
