# PulseChat — Real-Time Messaging Web Application

A full-stack, production-ready real-time chat web application built with **React (Vite)**, **Node.js / Express**, **Socket.IO**, and **MongoDB (Mongoose)**. Designed for responsive desktop, tablet, and mobile browsers with secure JWT access + rotating HttpOnly refresh token authentication, private one-to-one messaging, public/private group chat rooms, live online presence, typing indicators, and cursor-paginated chat history.

---

## 1. Project Overview

PulseChat provides a clean, modern messaging dashboard where users can register securely, discover other registered members, start private 1-to-1 conversations, create or join group chat rooms (with invite codes for private rooms), and exchange messages instantaneously via WebSockets while persisting every message reliably in MongoDB.

---

## 2. Features

- **Secure Authentication & Session Management**
  - Registration & login with email or username, bcryptjs password hashing (12 rounds), and Zod schema validation.
  - Short-lived JWT access tokens stored **only in React application memory** (never `localStorage`).
  - Long-lived JWT refresh tokens stored in **HttpOnly cookies** with MongoDB `RefreshSession` tracking, **token rotation**, **reuse/replay detection** (automatic family revocation), and single-device or all-device logout.
  - Single-flight Axios response interceptor that queues concurrent `401` responses behind one refresh call and retries automatically.
- **Community Discovery & Live Statistics**
  - Debounced real-time backend user search (`GET /api/users/search?q=`).
  - Real backend statistics: Total Registered Users, Users Online, Conversations, and Unread Messages.
  - Quick-action cards (`Unread Messages`, `Your Chats`, `Available Users`, `Create / Join Room`).
- **One-to-One Conversations & Filtering**
  - Deterministic `participantPairKey` index prevents duplicate direct threads between the same two users.
  - Working filters (`All`, `Accepted`, `Unread`, `Favourites`), search, and sorting (`Newest`, `Oldest`, `Unread First`, `Name A–Z`).
  - Unread badges, favourite toggling, accept controls, and read/delivery status checkmarks.
- **Public & Private Group Rooms**
  - Create public or private rooms with auto-generated `RM-XXXXXX` invite codes.
  - Join public rooms directly or private rooms via invite code (`POST /api/rooms/join-by-code`).
  - Live online room member count and expandable members drawer.
- **Real-Time Socket.IO Messaging**
  - Authenticated Socket.IO handshake (`socketAuthMiddleware`), room/conversation membership verification before joining or sending, and `clientMessageId` idempotency to prevent duplicates on reconnect.
  - Messages are persisted in MongoDB **before** broadcasting (`receiveMessage`).
  - Multi-tab/multi-device presence tracking (a user stays online until their final socket disconnects).
  - Throttled/debounced `typing` and `stopTyping` indicators.
  - Automatic reconnection banner and channel rejoin.
- **Cursor-Based Chat History & Responsive UI**
  - Chronological message history with cursor-based upward infinite scroll (`_id < cursor`).
  - Light & dark themes, loading skeletons, toast notifications, confirmation dialogs, empty/error states, emoji picker, and mobile fixed bottom navigation (`Home`, `Users`, `Rooms`, `Notifications`, `Chats`).

---

## 3. Tech Stack

- **Frontend:** React 18, Vite, JavaScript (ES6+), React Router DOM, Axios, Socket.IO Client, Lucide React, React Context API, Plain CSS (`variables.css`, `global.css`, `responsive.css`).
- **Backend:** Node.js, Express.js, Socket.IO, MongoDB, Mongoose, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `helmet`, `express-rate-limit`, `cors`, `zod`.
- **Database:** MongoDB (local for development, MongoDB Atlas for production).
- **Deployment Targets:** Vercel (Frontend), Render (Backend), MongoDB Atlas (Database), GitHub (Source).

---

## 4. Folder Structure

```text
Real-Time Chat Website/
├── backend/
│   ├── src/
│   │   ├── config/          # db.js, cors.js
│   │   ├── controllers/     # auth, user, conversation, room, message controllers
│   │   ├── middleware/      # auth, error, rateLimit, validate + sanitize
│   │   ├── models/          # User, Room, Conversation, Message, RefreshSession
│   │   ├── routes/          # Express route definitions with Zod validation
│   │   ├── seed/            # Optional development demo seed script
│   │   ├── services/        # auth, message, room business logic
│   │   ├── sockets/         # socket.js, socketAuth.js, socketHandlers.js
│   │   ├── utils/           # ApiError.js, asyncHandler.js, generateTokens.js
│   │   ├── app.js           # Express app setup & security middlewares
│   │   └── server.js        # HTTP server, Socket.IO init, graceful shutdown
│   ├── tests/               # Integration & Socket.IO automated test suite
│   ├── .env.example
│   ├── package.json
│   └── README.md
├── frontend/
│   ├── src/
│   │   ├── components/      # common/, layout/, chat/, users/, rooms/
│   │   ├── context/         # AuthContext, SocketContext, ThemeContext, ToastContext
│   │   ├── hooks/           # useAuth, useSocket, useChat
│   │   ├── pages/           # Login, Register, Dashboard, Chats, ChatRoom, Users, Rooms, Notifications, Profile, NotFound
│   │   ├── services/        # api.js (Axios + refresh queue), auth, chat, user, room services
│   │   ├── styles/          # variables.css, global.css, responsive.css
│   │   ├── utils/           # formatDate.js, validators.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json          # SPA rewrite fallback for React Router
│   ├── vite.config.js
│   └── README.md
├── render.yaml
├── .gitignore
└── README.md
```

---

## 5. Prerequisites

- **Node.js** `>= 18.0.0` (tested on Node v24.x)
- **npm** `>= 9.0.0`
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** cluster URI

---

## 6. Local Installation

Clone the repository and install dependencies in both `backend` and `frontend`:

```bash
git clone <your-github-repo-url>
cd "Real-Time Chat Website"

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

---

## 7. Environment Variable Configuration

Create `.env` files from the provided `.env.example` templates (never commit real `.env` files).

### Backend (`backend/.env`)

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/pulsechat
JWT_ACCESS_SECRET=replace_with_strong_random_access_secret_min_32_chars
JWT_REFRESH_SECRET=replace_with_strong_random_refresh_secret_min_32_chars
ACCESS_TOKEN_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000/api
```

> **Important:** The frontend derives the Socket.IO connection origin (`new URL(VITE_API_URL).origin`) automatically so WebSockets connect to `https://your-backend.onrender.com` instead of `/api`.

---

## 8. MongoDB Atlas Setup

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free M0 cluster.
2. Create a database user under **Database Access** with read/write permissions.
3. Under **Network Access**, allow your Render outbound IPs (or `0.0.0.0/0` if dynamic Render IPs are used, paired with strong database credentials and TLS).
4. Copy the SRV connection string (`mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/pulsechat?retryWrites=true&w=majority`) and set it as `MONGODB_URI` in Render.

---

## 9. Backend Startup

```bash
cd backend

# Optional: populate development demo accounts & sample rooms
npm run seed

# Start development server with nodemon
npm run dev

# Or run in production mode
npm start
```

Verify health endpoint: `GET http://localhost:5000/api/health` -> `{"success":true,"message":"Server is running",...}`.

---

## 10. Frontend Startup

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 11. Socket.IO Architecture

- **Authentication:** `socketAuthMiddleware` validates the JWT access token from `socket.handshake.auth.token` before accepting any socket connection.
- **Presence Tracking:** `backend/src/sockets/socket.js` maintains a `userId -> Set<socketId>` registry so users with multiple open tabs remain online until their last socket disconnects. *(Note: In-memory presence is single-instance; for horizontally scaled multi-instance deployments, back Socket.IO with `@socket.io/redis-adapter` and Redis presence storage.)*
- **Client → Server Events:** `joinRoom`, `leaveRoom`, `joinConversation`, `leaveConversation`, `chatMessage`, `typing`, `stopTyping`.
- **Server → Client Events:** `receiveMessage`, `onlineUsers`, `userOnline`, `userOffline`, `typing`, `stopTyping`, `roomUsers`, `messageError`, `messageStatus`.
- **Idempotency & Ordering:** Every client message sends a UUID `clientMessageId`. MongoDB enforces uniqueness on `(sender, clientMessageId)`, and messages are persisted before broadcasting.

---

## 12. Authentication Flow

1. **Login / Register:** Server validates input, verifies/hashes password with bcryptjs, issues a short-lived JWT access token (`15m`) in JSON response and a long-lived refresh token (`7d`) in an `HttpOnly` cookie (`pulsechat_refresh_token`, scoped to `/api/auth`), and saves a SHA-256 hash in `RefreshSession` with a `tokenFamily` ID and MongoDB TTL expiry.
2. **In-Memory Access Token:** Frontend stores the access token strictly in JS memory (`services/api.js` + `AuthContext`). On page reload, `AuthContext` silently calls `POST /api/auth/refresh` using the HttpOnly cookie to restore the session.
3. **Single-Flight Refresh Queue:** On `401`, Axios queues concurrent failing requests behind a single shared `refreshAccessToken()` promise and retries them once with the rotated token.
4. **Refresh Rotation & Reuse Detection:** Every `/api/auth/refresh` call revokes the old session record and creates a new rotated token in the same `tokenFamily`. If a previously revoked token is presented again, all sessions in that `tokenFamily` are immediately revoked.
5. **Cross-Domain Cookie Guidance (Vercel + Render):** When frontend (`*.vercel.app`) and backend (`*.onrender.com`) run on different domains, production cookies use `Secure=true` and `SameSite=None` over HTTPS (`trust proxy` enabled in Express). Some privacy-focused browsers (e.g., Safari ITP / strict third-party cookie blocking) restrict cross-site cookies; for maximum reliability in production, map both frontend and backend under custom subdomains of the same parent domain (e.g., `app.yourdomain.com` and `api.yourdomain.com`).

---

## 13. API Documentation

Base URL: `/api` (all protected routes require `Authorization: Bearer <accessToken>`).

### Health
- `GET /api/health` — Public server health check.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register account (`name`, `username`, `email`, `password`, `confirmPassword`).
- `POST /api/auth/login` — Login (`identifier` or `email`/`username`, `password`, `rememberMe`).
- `POST /api/auth/refresh` — Rotate refresh token cookie and issue new access token.
- `POST /api/auth/logout` — Revoke current refresh token family and clear cookie.
- `POST /api/auth/logout-all` *(Protected)* — Revoke all active sessions for current user.
- `GET /api/auth/me` *(Protected)* — Get authenticated user profile.
- `PATCH /api/auth/me` *(Protected)* — Update `name`, `bio`, `avatar`.

### Users (`/api/users`, Protected)
- `GET /api/users` — Paginated user directory (`?q=&page=&limit=`).
- `GET /api/users/search?q=` — Debounced user search.
- `GET /api/users/online` — List currently online users.
- `GET /api/users/stats` — Real backend statistics (`totalUsers`, `onlineUsers`, `conversationsCount`, `unreadMessages`).
- `GET /api/users/:id` — Public user profile.

### Conversations (`/api/conversations`, Protected)
- `GET /api/conversations` — List direct conversations (`?filter=all|accepted|unread|favourites&q=&sort=newest|oldest|unread|name`).
- `POST /api/conversations/direct` — Create or retrieve existing 1-to-1 conversation (`{ recipientId }`).
- `GET /api/conversations/:id` — Get single conversation (participants only).
- `GET /api/conversations/:id/messages` — Cursor-paginated message history (`?cursor=&limit=30`).
- `PATCH /api/conversations/:id/favourite` — Toggle favourite status.
- `PATCH /api/conversations/:id/accept` — Mark incoming conversation as accepted.
- `PATCH /api/conversations/:id/read` — Mark conversation messages as read and emit `messageStatus`.

### Rooms (`/api/rooms`, Protected)
- `POST /api/rooms` — Create room (`name`, `description`, `isPrivate`).
- `GET /api/rooms` — List public rooms & joined private rooms (`?q=&filter=all|joined|public`).
- `POST /api/rooms/join-by-code` — Join a room using `{ roomCode }`.
- `GET /api/rooms/:id` — Get room details (requires membership if private).
- `POST /api/rooms/:id/join` — Join room (requires `roomCode` if private).
- `POST /api/rooms/:id/leave` — Leave room.
- `GET /api/rooms/:id/members` — Get room members with online status.
- `GET /api/rooms/:id/messages` — Cursor-paginated room history (`?cursor=&limit=30`).
- `PATCH /api/rooms/:id/read` — Mark room messages read.

### Messages (`/api/messages`, Protected)
- `GET /api/messages/:conversationId` — Cursor-paginated messages (`?type=conversation|room&cursor=&limit=30`).
- `POST /api/messages` — Persist and broadcast message (`{ conversationId | roomId, content, attachments, clientMessageId }`).

### Files & Image Attachments (`/api/files`, Protected)
- `POST /api/files/upload` — Upload up to 4 images or files (`multipart/form-data`, max 5 MB each) scoped to an authorized conversation or room.
- `GET /api/files/:id` — Retrieve or download an image/file attachment after verifying membership in its conversation or room.

---

## 14. Deployment on Render (Backend)

1. Push the repository to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) pointing to your GitHub repo (`Root Directory: backend` — or use the included `render.yaml` Blueprint).
3. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Add environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI>`
   - `JWT_ACCESS_SECRET=<64-char random secret>`
   - `JWT_REFRESH_SECRET=<64-char random secret>`
   - `ACCESS_TOKEN_EXPIRES_IN=15m`
   - `REFRESH_TOKEN_EXPIRES_IN=7d`
   - `CLIENT_URL=https://your-app.vercel.app`

---

## 15. Deployment on Vercel (Frontend)

1. Import your GitHub repository into [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend`.
3. Configure build settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. `frontend/vercel.json` is already configured to rewrite all routes to `/index.html` for React Router SPA refresh support.
5. Add environment variable in Vercel:
   - `VITE_API_URL=https://your-backend.onrender.com/api`
6. After Vercel assigns your public URL, ensure `CLIENT_URL` on Render matches it exactly (no trailing slash).

---

## 16. Testing Instructions

### Automated Backend & Socket.IO Test Suite

Requires local MongoDB running on `127.0.0.1:27017` (uses an isolated `pulsechat_test_suite` database and drops it after running):

```bash
cd backend
npm test
```

### Frontend Production Build Verification

```bash
cd frontend
npm run build
```

### Manual Multi-Session Real-Time Verification

1. Start MongoDB, backend (`cd backend && npm run dev`), and frontend (`cd frontend && npm run dev`).
2. Open two separate browser windows (standard + incognito) at `http://localhost:5173`.
3. Register two distinct accounts, search for the other user on the Dashboard, open a direct chat, and verify instant message delivery, typing indicators, unread counts, online/offline presence, room creation/joining, and browser refresh persistence.
