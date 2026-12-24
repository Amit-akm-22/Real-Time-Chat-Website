<div align="center">

<img src="./frontend/src/assets/logo.png" alt="PulseChat 3D Logo" width="84" />

# PulseChat

**Real-Time Messaging & Community Chat Platform**

[![Live App](https://img.shields.io/badge/Live_App-Vercel-0878f9?style=for-the-badge&logo=vercel&logoColor=white)](https://real-time-chat-website-three.vercel.app)
[![API Health](https://img.shields.io/badge/Backend_API-Render-10b981?style=for-the-badge&logo=render&logoColor=white)](https://pulsechat-backend-ympl.onrender.com/api/health)
[![React](https://img.shields.io/badge/React_18-Vite_6-38bdf8?style=for-the-badge&logo=react&logoColor=white)](#tech-stack)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-MongoDB-6366f1?style=for-the-badge&logo=socketdotio&logoColor=white)](#architecture)

<br />

<img src="./docs/hero-banner.svg" alt="PulseChat Animated Real-Time Preview" width="100%" />

</div>

<p align="center">
  <img src="./docs/wave-divider.svg" alt="" width="100%" />
</p>

## Highlights

<table>
  <tr>
    <td width="50%" valign="top">
      <table>
        <tr>
          <td width="72" align="center" valign="middle">
            <img src="./docs/icon-chat.svg" alt="3D Chat Icon" width="58" />
          </td>
          <td>
            <strong>1-to-1 &amp; Group Rooms</strong><br />
            <sub>Deterministic direct threads, public/private rooms with <code>RM-XXXXXX</code> invite codes, search, and filters.</sub>
          </td>
        </tr>
      </table>
    </td>
    <td width="50%" valign="top">
      <table>
        <tr>
          <td width="72" align="center" valign="middle">
            <img src="./docs/icon-security.svg" alt="3D Security Icon" width="58" />
          </td>
          <td>
            <strong>Hardened JWT Auth</strong><br />
            <sub>In-memory access tokens, rotating <code>HttpOnly</code> refresh cookies, reuse detection, and single-flight Axios retry.</sub>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <table>
        <tr>
          <td width="72" align="center" valign="middle">
            <img src="./docs/icon-media.svg" alt="3D Media Icon" width="58" />
          </td>
          <td>
            <strong>Media &amp; File Sharing</strong><br />
            <sub>Upload up to 4 images or files (5 MB each) persisted in MongoDB with membership-gated streaming.</sub>
          </td>
        </tr>
      </table>
    </td>
    <td width="50%" valign="top">
      <table>
        <tr>
          <td width="72" align="center" valign="middle">
            <img src="./docs/icon-presence.svg" alt="3D Presence Icon" width="58" />
          </td>
          <td>
            <strong>Live Presence &amp; Receipts</strong><br />
            <sub>Multi-tab WebSocket presence, typing indicators, unread counters, and cursor-paginated history.</sub>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./docs/wave-divider.svg" alt="" width="100%" />
</p>

## Architecture

<div align="center">
  <img src="./docs/realtime-flow.svg" alt="PulseChat Real-Time Data Flow" width="100%" />
</div>

### Tech Stack

<div align="center">
  <img src="./docs/tech-stack.svg" alt="React 18, Vite 6, Node.js, Express, Socket.IO, MongoDB, JWT + Zod, Multer" width="100%" />
</div>

<p align="center">
  <img src="./docs/wave-divider.svg" alt="" width="100%" />
</p>

## Quick Start

```bash
git clone https://github.com/Amit-akm-22/Real-Time-Chat-Website.git
cd "Real-Time Chat Website"

# 1. Install dependencies
npm --prefix backend install && npm --prefix frontend install

# 2. Create env files (then set MONGODB_URI & secrets in backend/.env)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Optional: seed 10 demo users & 4 public rooms
npm --prefix backend run seed

# 4. Start backend (:5000) & frontend (:5173)
npm --prefix backend run dev
npm --prefix frontend run dev
```

<details>
<summary><b>Project Structure</b></summary>

```text
Real-Time Chat Website/
├── backend/
│   ├── src/
│   │   ├── config/          # db.js, cors.js
│   │   ├── controllers/     # auth, user, conversation, room, message, file
│   │   ├── middleware/      # auth, error, rateLimit, upload (multer), validate
│   │   ├── models/          # User, Room, Conversation, Message, Attachment, RefreshSession
│   │   ├── routes/          # Express route definitions + Zod schemas
│   │   ├── seed/            # Development demo users & rooms seeder
│   │   ├── services/        # auth, message, room business logic
│   │   ├── sockets/         # socket.js, socketAuth.js, socketHandlers.js
│   │   └── server.js        # HTTP server + Socket.IO + graceful shutdown
│   └── tests/               # API, Socket.IO & CORS integration suites
├── frontend/
│   ├── src/
│   │   ├── components/      # chat/, common/, layout/, rooms/, users/
│   │   ├── context/         # AuthContext, SocketContext, ThemeContext, ToastContext
│   │   ├── hooks/           # useAuth, useSocket, useChat
│   │   ├── pages/           # Login, Register, Dashboard, Chats, ChatRoom, Users, Rooms, Notifications, Profile
│   │   └── services/        # api.js (refresh queue), auth, chat, user, room
│   └── vercel.json          # SPA rewrite fallback
├── docs/                    # Animated SVG banner, architecture diagram & 3D icons
└── render.yaml              # Render deployment blueprint
```

</details>

<details>
<summary><b>Environment Variables &amp; Demo Accounts</b></summary>

**`backend/.env`**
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

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:5000/api
```

**Seeded Demo Users** *(created via `npm --prefix backend run seed`, password: `DemoUser@123`)*:
`alex.demo@pulsechat.dev`, `maya.demo@pulsechat.dev`, `daniel.demo@pulsechat.dev`, `sofia.demo@pulsechat.dev`, and 6 additional community accounts.

</details>

<details>
<summary><b>REST API &amp; Socket.IO Events</b></summary>

| Area | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `login`, `refresh`, `logout`, `logout-all`, `GET/PATCH /api/auth/me` |
| **Users** | `GET /api/users`, `/search`, `/online`, `/stats`, `/:id` |
| **Chats** | `GET /api/conversations`, `POST /direct`, `GET /:id/messages`, `PATCH /:id/favourite`, `/accept`, `/read` |
| **Rooms** | `GET/POST /api/rooms`, `POST /join-by-code`, `POST /:id/join`, `/leave`, `GET /:id/members`, `/messages`, `PATCH /:id/read` |
| **Messages &amp; Files** | `GET /api/messages/:conversationId`, `POST /api/messages`, `POST /api/files/upload`, `GET /api/files/:id` |

**Socket.IO Events:**
- **Client → Server:** `joinRoom`, `leaveRoom`, `joinConversation`, `leaveConversation`, `chatMessage`, `typing`, `stopTyping`
- **Server → Client:** `receiveMessage`, `onlineUsers`, `userOnline`, `userOffline`, `typing`, `stopTyping`, `roomUsers`, `messageError`, `messageStatus`

</details>

<details>
<summary><b>Deployment (Vercel + Render + Atlas) &amp; Testing</b></summary>

- **Render (Backend):** Root directory `backend`, build `npm install`, start `npm start`, health check `/api/health`. Set `NODE_ENV=production`, `MONGODB_URI`, JWT secrets, and `CLIENT_URL=https://real-time-chat-website-three.vercel.app`.
- **Vercel (Frontend):** Root directory `frontend`, framework `Vite`, output `dist`, set `VITE_API_URL=https://pulsechat-backend-ympl.onrender.com/api` and redeploy.
- **Tests &amp; Build:**
  ```bash
  npm --prefix backend test       # Requires local MongoDB on 127.0.0.1:27017
  npm --prefix frontend run build # Production Vite bundle check
  ```

</details>

<div align="center">
  <sub>Built with React, Express, Socket.IO &amp; MongoDB</sub>
</div>
