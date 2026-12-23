import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { io as createSocketClient } from 'socket.io-client';

process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'cors_socket_test_access_secret_key_64_chars_minimum_123456';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'cors_socket_test_refresh_secret_key_64_chars_minimum_123456';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';

import createApp from '../src/app.js';
import User from '../src/models/User.js';
import { generateAccessToken } from '../src/utils/generateTokens.js';
import {
  getAllowedOrigins,
  isOriginAllowed,
  normalizeOrigin,
} from '../src/config/cors.js';
import { clearPresenceRegistry, initSocketServer } from '../src/sockets/socket.js';

const FAKE_USER_ID = '507f1f77bcf86cd799439011';
const fakeUserDoc = {
  _id: FAKE_USER_ID,
  username: 'cors_tester',
  toPublicProfile: () => ({
    _id: FAKE_USER_ID,
    username: 'cors_tester',
    name: 'CORS Tester',
    isOnline: true,
  }),
};

const connectSocket = (serverUrl, { token, origin } = {}) =>
  new Promise((resolve, reject) => {
    const client = createSocketClient(serverUrl, {
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000,
      ...(token ? { auth: { token } } : {}),
      ...(origin !== undefined ? { extraHeaders: { Origin: origin } } : {}),
    });

    const cleanupListeners = () => {
      client.off('connect', onConnect);
      client.off('connect_error', onError);
    };

    const onConnect = () => {
      cleanupListeners();
      resolve(client);
    };

    const onError = (err) => {
      cleanupListeners();
      client.disconnect();
      reject(err);
    };

    client.once('connect', onConnect);
    client.once('connect_error', onError);
  });

describe('CORS & Socket.IO Production Origin Hardening', () => {
  let httpServer;
  let ioServer;
  let serverUrl;
  let originalEnv;
  let findByIdMock;

  before(async () => {
    originalEnv = {
      NODE_ENV: process.env.NODE_ENV,
      CLIENT_URL: process.env.CLIENT_URL,
      RENDER_EXTERNAL_URL: process.env.RENDER_EXTERNAL_URL,
    };

    findByIdMock = mock.method(User, 'findById', async (id) =>
      String(id) === FAKE_USER_ID ? fakeUserDoc : null
    );

    const app = createApp();
    httpServer = http.createServer(app);
    ioServer = initSocketServer(httpServer);
    app.set('io', ioServer);

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const { port } = httpServer.address();
        serverUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    delete process.env.CLIENT_URL;
    delete process.env.RENDER_EXTERNAL_URL;
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    clearPresenceRegistry();
  });

  after(async () => {
    findByIdMock?.mock.restore();
    if (originalEnv.NODE_ENV === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalEnv.NODE_ENV;
    }
    if (originalEnv.CLIENT_URL === undefined) {
      delete process.env.CLIENT_URL;
    } else {
      process.env.CLIENT_URL = originalEnv.CLIENT_URL;
    }
    if (originalEnv.RENDER_EXTERNAL_URL === undefined) {
      delete process.env.RENDER_EXTERNAL_URL;
    } else {
      process.env.RENDER_EXTERNAL_URL = originalEnv.RENDER_EXTERNAL_URL;
    }

    if (ioServer) {
      await new Promise((resolve) => ioServer.close(() => resolve()));
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
  });

  it('normalizes scheme and hostname case, trims whitespace, strips trailing slashes, and preserves paths without broadening', () => {
    assert.equal(
      normalizeOrigin('  HTTPS://PulseChat.Vercel.APP///  '),
      'https://pulsechat.vercel.app'
    );
    assert.equal(
      normalizeOrigin('  HTTP://LocalHost:5173/  '),
      'http://localhost:5173'
    );
    assert.equal(
      normalizeOrigin('HTTPS://Example.COM:443/'),
      'https://example.com'
    );
    // Preserves path case & presence without stripping path down to bare origin
    assert.equal(
      normalizeOrigin('HTTPS://Example.COM/SubPath/'),
      'https://example.com/SubPath'
    );
    // Rejects wildcards, non-HTTP(S), null origin, userinfo, queries, fragments, and whitespace
    assert.equal(normalizeOrigin('*'), null);
    assert.equal(normalizeOrigin('https://*.vercel.app'), null);
    assert.equal(normalizeOrigin('null'), null);
    assert.equal(normalizeOrigin('ws://localhost:5173'), null);
    assert.equal(normalizeOrigin('javascript:alert(1)'), null);
    assert.equal(normalizeOrigin('https://user:pass@pulsechat.vercel.app'), null);
    assert.equal(normalizeOrigin('https://evil.example.com?https://vercel.app'), null);
    assert.equal(normalizeOrigin('https://evil.example.com#vercel'), null);
  });

  it('accepts default localhost origin in development mode on Express CORS and Socket.IO', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.CLIENT_URL;

    assert.deepEqual(getAllowedOrigins(), ['http://localhost:5173']);

    const res = await request(httpServer)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');

    const token = generateAccessToken(fakeUserDoc);
    const socket = await connectSocket(serverUrl, {
      token,
      origin: 'http://localhost:5173',
    });
    assert.equal(socket.connected, true);
    socket.disconnect();
  });

  it('accepts production Render origin and configured Vercel origin, and ignores malformed RENDER_EXTERNAL_URL', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'https://pulsechat-web.vercel.app/';
    process.env.RENDER_EXTERNAL_URL = 'https://pulsechat-api.onrender.com/';

    assert.deepEqual(getAllowedOrigins(), [
      'https://pulsechat-web.vercel.app',
      'https://pulsechat-api.onrender.com',
    ]);

    const token = generateAccessToken(fakeUserDoc);

    // 1. Production Render origin (default Android WebSocketModule Origin)
    const renderRes = await request(httpServer)
      .get('/api/health')
      .set('Origin', 'https://pulsechat-api.onrender.com');
    assert.equal(renderRes.status, 200);
    assert.equal(
      renderRes.headers['access-control-allow-origin'],
      'https://pulsechat-api.onrender.com'
    );

    const renderSocket = await connectSocket(serverUrl, {
      token,
      origin: 'https://pulsechat-api.onrender.com',
    });
    assert.equal(renderSocket.connected, true);
    renderSocket.disconnect();

    // 2. Configured Vercel frontend origin
    const vercelRes = await request(httpServer)
      .options('/api/auth/login')
      .set('Origin', 'https://pulsechat-web.vercel.app')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(vercelRes.status, 204);
    assert.equal(
      vercelRes.headers['access-control-allow-origin'],
      'https://pulsechat-web.vercel.app'
    );

    const vercelSocket = await connectSocket(serverUrl, {
      token,
      origin: 'https://pulsechat-web.vercel.app',
    });
    assert.equal(vercelSocket.connected, true);
    vercelSocket.disconnect();

    // Malformed / path-bearing / wildcard RENDER_EXTERNAL_URL must be ignored
    process.env.RENDER_EXTERNAL_URL = 'https://pulsechat-api.onrender.com/api';
    assert.deepEqual(getAllowedOrigins(), ['https://pulsechat-web.vercel.app']);
    process.env.RENDER_EXTERNAL_URL = 'https://*.onrender.com';
    assert.deepEqual(getAllowedOrigins(), ['https://pulsechat-web.vercel.app']);
  });

  it('rejects localhost in production unless explicitly configured in CLIENT_URL', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.CLIENT_URL;
    process.env.RENDER_EXTERNAL_URL = 'https://pulsechat-api.onrender.com';

    assert.deepEqual(getAllowedOrigins(), ['https://pulsechat-api.onrender.com']);

    const token = generateAccessToken(fakeUserDoc);

    // Express rejects http://localhost:5173 in production when CLIENT_URL is missing
    const httpRejected = await request(httpServer)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assert.equal(httpRejected.status, 403);
    assert.equal(httpRejected.headers['access-control-allow-origin'], undefined);

    // Socket.IO rejects http://localhost:5173 in production when CLIENT_URL is missing
    await assert.rejects(
      () =>
        connectSocket(serverUrl, {
          token,
          origin: 'http://localhost:5173',
        }),
      (err) => Boolean(err)
    );

    // Whitespace-only CLIENT_URL in production must also not allow localhost
    process.env.CLIENT_URL = '   ';
    delete process.env.RENDER_EXTERNAL_URL;
    assert.deepEqual(getAllowedOrigins(), []);
    assert.equal(isOriginAllowed('http://localhost:5173'), false);

    // Explicitly configuring localhost in CLIENT_URL permits it
    process.env.CLIENT_URL = 'http://localhost:5173';
    const explicitHttp = await request(httpServer)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assert.equal(explicitHttp.status, 200);

    const explicitSocket = await connectSocket(serverUrl, {
      token,
      origin: 'http://localhost:5173',
    });
    assert.equal(explicitSocket.connected, true);
    explicitSocket.disconnect();
  });

  it('rejects untrusted external origins and path/wildcard spoofing attempts consistently', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'https://pulsechat-web.vercel.app, *, https://*.evil.com';
    process.env.RENDER_EXTERNAL_URL = 'https://pulsechat-api.onrender.com';

    const token = generateAccessToken(fakeUserDoc);

    const badOrigins = [
      'https://evil.example.com',
      'https://pulsechat-web.vercel.app/unexpectedPath',
      'https://pulsechat-web.vercel.app.evil.com',
      'null',
      '*',
    ];

    for (const badOrigin of badOrigins) {
      assert.equal(isOriginAllowed(badOrigin), false, `Expected reject for ${badOrigin}`);

      const res = await request(httpServer)
        .get('/api/health')
        .set('Origin', badOrigin);
      assert.equal(res.status, 403, `Expected HTTP 403 for ${badOrigin}`);
      assert.equal(res.headers['access-control-allow-origin'], undefined);

      await assert.rejects(
        () => connectSocket(serverUrl, { token, origin: badOrigin }),
        (err) => Boolean(err),
        `Expected Socket.IO reject for ${badOrigin}`
      );
    }
  });

  it('compares origins with uppercase scheme and hostname accurately without changing paths', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'HTTPS://PulseChat-Web.Vercel.APP/';
    process.env.RENDER_EXTERNAL_URL = 'HTTPS://PulseChat-Api.OnRender.COM/';

    assert.deepEqual(getAllowedOrigins(), [
      'https://pulsechat-web.vercel.app',
      'https://pulsechat-api.onrender.com',
    ]);

    const token = generateAccessToken(fakeUserDoc);

    const mixedHttp = await request(httpServer)
      .get('/api/health')
      .set('Origin', 'HTTPs://PULSECHAT-WEB.VERCEL.APP///');
    assert.equal(mixedHttp.status, 200);
    assert.equal(
      mixedHttp.headers['access-control-allow-origin'],
      'HTTPs://PULSECHAT-WEB.VERCEL.APP///'
    );

    const mixedSocket = await connectSocket(serverUrl, {
      token,
      origin: 'HTTPS://PulseChat-Api.OnRender.COM',
    });
    assert.equal(mixedSocket.connected, true);
    mixedSocket.disconnect();

    // Path-appended mixed-case origin must NOT match bare origin
    assert.equal(
      isOriginAllowed('HTTPS://PulseChat-Web.Vercel.APP/Chat'),
      false
    );
  });

  it('continues permitting requests without an Origin header (native REST / non-browser clients)', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'https://pulsechat-web.vercel.app';
    process.env.RENDER_EXTERNAL_URL = 'https://pulsechat-api.onrender.com';

    const noOriginRes = await request(httpServer).get('/api/health');
    assert.equal(noOriginRes.status, 200);

    const token = generateAccessToken(fakeUserDoc);
    const noOriginSocket = await connectSocket(serverUrl, { token });
    assert.equal(noOriginSocket.connected, true);
    noOriginSocket.disconnect();
  });

  it('enforces JWT authentication on Socket.IO even for allowed origins', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'https://pulsechat-web.vercel.app';
    const allowedOrigin = 'https://pulsechat-web.vercel.app';

    // Missing token
    await assert.rejects(
      () => connectSocket(serverUrl, { origin: allowedOrigin }),
      (err) => /authentication token required/i.test(err.message)
    );

    // Invalid token
    await assert.rejects(
      () =>
        connectSocket(serverUrl, {
          token: 'invalid.jwt.token',
          origin: allowedOrigin,
        }),
      (err) => /invalid socket authentication token/i.test(err.message)
    );

    // Expired token
    const expiredToken = jwt.sign(
      { sub: FAKE_USER_ID, username: 'cors_tester', type: 'access' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: '-1s' }
    );
    await assert.rejects(
      () =>
        connectSocket(serverUrl, {
          token: expiredToken,
          origin: allowedOrigin,
        }),
      (err) => /access token expired/i.test(err.message)
    );

    // Valid token -> succeeds and emits onlineUsers
    const validToken = generateAccessToken(fakeUserDoc);
    const client = await connectSocket(serverUrl, {
      token: validToken,
      origin: allowedOrigin,
    });
    assert.equal(client.connected, true);
    client.disconnect();
  });
});
