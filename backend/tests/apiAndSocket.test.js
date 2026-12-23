import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import request from 'supertest';
import { io as createSocketClient } from 'socket.io-client';
import mongoose from 'mongoose';

// Configure isolated test environment before importing app modules
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/pulsechat_test_suite';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_for_integration_suite_12345';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_for_integration_suite_67890';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_EXPIRES_IN = '7d';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.AUTH_RATE_LIMIT_MAX = '500';
process.env.API_RATE_LIMIT_MAX = '1000';

import createApp from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { clearPresenceRegistry, initSocketServer } from '../src/sockets/socket.js';

let app;
let httpServer;
let ioServer;
let serverUrl;

const extractCookieHeader = (res) => {
  const setCookies = res.headers['set-cookie'];
  if (!setCookies || setCookies.length === 0) return '';
  return setCookies.map((c) => c.split(';')[0]).join('; ');
};

describe('PulseChat Backend Integration & Real-Time Socket Suite', () => {
  before(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    app = createApp();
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

  after(async () => {
    clearPresenceRegistry();
    if (ioServer) {
      await new Promise((resolve) => ioServer.close(() => resolve()));
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  let userAToken = '';
  let userACookie = '';
  let userA = null;
  let userBToken = '';
  let userBCookie = '';
  let userB = null;
  let userCToken = '';
  let userC = null;

  it('registers users, enforces uniqueness, hashes passwords, and issues HttpOnly refresh cookies', async () => {
    const resA = await request(httpServer).post('/api/auth/register').send({
      name: 'Alice Wonder',
      username: 'alice_w',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    assert.equal(resA.status, 201);
    assert.equal(resA.body.success, true);
    assert.ok(resA.body.data.accessToken);
    assert.equal(resA.body.data.user.password, undefined);
    userAToken = resA.body.data.accessToken;
    userA = resA.body.data.user;
    userACookie = extractCookieHeader(resA);
    assert.ok(userACookie.includes('pulsechat_refresh_token='));

    // Reject duplicate username
    const dupUsername = await request(httpServer).post('/api/auth/register').send({
      name: 'Alice Clone',
      username: 'alice_w',
      email: 'alice2@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    assert.equal(dupUsername.status, 409);

    // Reject duplicate email
    const dupEmail = await request(httpServer).post('/api/auth/register').send({
      name: 'Alice Clone',
      username: 'alice_clone',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    assert.equal(dupEmail.status, 409);

    // Register User B and User C
    const resB = await request(httpServer).post('/api/auth/register').send({
      name: 'Bob Builder',
      username: 'bob_b',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    assert.equal(resB.status, 201);
    userBToken = resB.body.data.accessToken;
    userB = resB.body.data.user;
    userBCookie = extractCookieHeader(resB);

    const resC = await request(httpServer).post('/api/auth/register').send({
      name: 'Charlie Fox',
      username: 'charlie_f',
      email: 'charlie@example.com',
      password: 'Password123!',
    });
    assert.equal(resC.status, 201);
    userCToken = resC.body.data.accessToken;
    userC = resC.body.data.user;
  });

  it('rejects invalid credentials and supports login via email or username', async () => {
    const bad = await request(httpServer).post('/api/auth/login').send({
      identifier: 'alice@example.com',
      password: 'WrongPassword!',
    });
    assert.equal(bad.status, 401);

    const good = await request(httpServer).post('/api/auth/login').send({
      identifier: 'alice_w',
      password: 'Password123!',
    });
    assert.equal(good.status, 200);
    assert.ok(good.body.data.accessToken);
    userAToken = good.body.data.accessToken;
    userACookie = extractCookieHeader(good);
  });

  it('reports session presence via /api/auth/session and rotates refresh tokens with reuse detection', async () => {
    const noSessionRes = await request(httpServer).get('/api/auth/session');
    assert.equal(noSessionRes.status, 200);
    assert.equal(noSessionRes.body.data.hasSession, false);

    const activeSessionRes = await request(httpServer)
      .get('/api/auth/session')
      .set('Cookie', userACookie);
    assert.equal(activeSessionRes.status, 200);
    assert.equal(activeSessionRes.body.data.hasSession, true);

    const firstRefresh = await request(httpServer)
      .post('/api/auth/refresh')
      .set('Cookie', userACookie);

    assert.equal(firstRefresh.status, 200);
    assert.ok(firstRefresh.body.data.accessToken);
    const rotatedCookie = extractCookieHeader(firstRefresh);
    assert.notEqual(rotatedCookie, userACookie);

    // Replaying the old/revoked cookie must fail and revoke the token family
    const replayAttempt = await request(httpServer)
      .post('/api/auth/refresh')
      .set('Cookie', userACookie);
    assert.equal(replayAttempt.status, 401);

    // Even the newer rotated cookie in that compromised family must now be revoked
    const afterCompromise = await request(httpServer)
      .post('/api/auth/refresh')
      .set('Cookie', rotatedCookie);
    assert.equal(afterCompromise.status, 401);

    // Re-login cleanly to restore session
    const relogin = await request(httpServer).post('/api/auth/login').send({
      identifier: 'alice@example.com',
      password: 'Password123!',
    });
    assert.equal(relogin.status, 200);
    userAToken = relogin.body.data.accessToken;
    userACookie = extractCookieHeader(relogin);
  });

  it('protects routes against unauthorized access', async () => {
    const noToken = await request(httpServer).get('/api/auth/me');
    assert.equal(noToken.status, 401);

    const withToken = await request(httpServer)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(withToken.status, 200);
    assert.equal(withToken.body.data.user.username, 'alice_w');
  });

  let directConvId = '';
  let privateRoomId = '';
  let privateRoomCode = '';

  it('deduplicates direct conversations, enforces membership, and supports rooms', async () => {
    const conv1 = await request(httpServer)
      .post('/api/conversations/direct')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ recipientId: userB._id });
    assert.equal(conv1.status, 200);
    directConvId = conv1.body.data.conversation._id;

    // Reverse creation returns the exact same conversation ID
    const conv2 = await request(httpServer)
      .post('/api/conversations/direct')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ recipientId: userA._id });
    assert.equal(conv2.status, 200);
    assert.equal(conv2.body.data.conversation._id, directConvId);

    // User C cannot access User A & B's private conversation
    const forbidden = await request(httpServer)
      .get(`/api/conversations/${directConvId}/messages`)
      .set('Authorization', `Bearer ${userCToken}`);
    assert.equal(forbidden.status, 403);

    // Create a private room as User A
    const roomRes = await request(httpServer)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Security Guild',
        description: 'Private engineering discussions',
        isPrivate: true,
      });
    assert.equal(roomRes.status, 201);
    privateRoomId = roomRes.body.data.room._id;
    privateRoomCode = roomRes.body.data.room.roomCode;
    assert.ok(privateRoomCode.startsWith('RM-'));

    // User B cannot join private room without code
    const joinNoCode = await request(httpServer)
      .post(`/api/rooms/${privateRoomId}/join`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({});
    assert.equal(joinNoCode.status, 403);

    // User B joins with valid roomCode
    const joinWithCode = await request(httpServer)
      .post('/api/rooms/join-by-code')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ roomCode: privateRoomCode });
    assert.equal(joinWithCode.status, 200);
    assert.equal(joinWithCode.body.data.room.isMember, true);
  });

  it('delivers real-time Socket.IO messages, prevents duplicates via clientMessageId, and tracks multi-tab presence', async () => {
    const clientA1 = createSocketClient(serverUrl, {
      auth: { token: userAToken },
      transports: ['websocket'],
    });
    const clientA2 = createSocketClient(serverUrl, {
      auth: { token: userAToken },
      transports: ['websocket'],
    });
    const clientB = createSocketClient(serverUrl, {
      auth: { token: userBToken },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise((resolve) => clientA1.on('connect', resolve)),
      new Promise((resolve) => clientA2.on('connect', resolve)),
      new Promise((resolve) => clientB.on('connect', resolve)),
    ]);

    // Join conversation on both A1 and B
    const joinA = await new Promise((resolve) =>
      clientA1.emit('joinConversation', { conversationId: directConvId }, resolve)
    );
    const joinB = await new Promise((resolve) =>
      clientB.emit('joinConversation', { conversationId: directConvId }, resolve)
    );
    assert.equal(joinA.ok, true);
    assert.equal(joinB.ok, true);

    // Verify B receives message in real time
    const receivedPromise = new Promise((resolve) => {
      clientB.once('receiveMessage', (payload) => resolve(payload));
    });

    const idempotencyKey = 'msg-test-unique-001';
    const sendAck1 = await new Promise((resolve) =>
      clientA1.emit(
        'chatMessage',
        {
          conversationId: directConvId,
          content: 'Hello Bob in real-time!',
          clientMessageId: idempotencyKey,
        },
        resolve
      )
    );
    assert.equal(sendAck1.ok, true);
    assert.equal(sendAck1.isDuplicate, false);

    const receivedPayload = await receivedPromise;
    assert.equal(receivedPayload.message.content, 'Hello Bob in real-time!');
    assert.equal(receivedPayload.conversationId, directConvId);

    // Retry with same clientMessageId -> must NOT duplicate
    const sendAckRetry = await new Promise((resolve) =>
      clientA1.emit(
        'chatMessage',
        {
          conversationId: directConvId,
          content: 'Hello Bob in real-time!',
          clientMessageId: idempotencyKey,
        },
        resolve
      )
    );
    assert.equal(sendAckRetry.ok, true);
    assert.equal(sendAckRetry.isDuplicate, true);
    assert.equal(sendAckRetry.message._id, sendAck1.message._id);

    // Multi-tab presence check: disconnect A1 while A2 stays online -> Alice must remain online
    clientA1.disconnect();
    await new Promise((r) => setTimeout(r, 100));

    const onlineCheck1 = await request(httpServer)
      .get('/api/users/online')
      .set('Authorization', `Bearer ${userBToken}`);
    const onlineUsernames1 = onlineCheck1.body.data.users.map((u) => u.username);
    assert.ok(onlineUsernames1.includes('alice_w'));

    // Disconnect A2 -> Alice now becomes offline
    const offlinePromise = new Promise((resolve) => {
      clientB.once('userOffline', (data) => {
        if (data.userId === userA._id) resolve(data);
      });
    });
    clientA2.disconnect();
    await offlinePromise;

    clientB.disconnect();
  });

  it('supports cursor-based message pagination and unread/read state', async () => {
    // Reconnect/send 5 messages in direct conversation
    for (let i = 1; i <= 5; i += 1) {
      const res = await request(httpServer)
        .post('/api/messages')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          conversationId: directConvId,
          content: `Paginated message ${i}`,
        });
      assert.equal(res.status, 201);
    }

    // Fetch latest 3 messages
    const page1 = await request(httpServer)
      .get(`/api/conversations/${directConvId}/messages?limit=3`)
      .set('Authorization', `Bearer ${userBToken}`);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.messages.length, 3);
    assert.equal(page1.body.data.hasMore, true);
    assert.equal(page1.body.data.messages[2].content, 'Paginated message 5');

    // Fetch older messages using cursor
    const page2 = await request(httpServer)
      .get(
        `/api/conversations/${directConvId}/messages?limit=3&cursor=${page1.body.data.nextCursor}`
      )
      .set('Authorization', `Bearer ${userBToken}`);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.messages.length, 3);
    assert.equal(page2.body.data.messages[0].content, 'Hello Bob in real-time!');
    assert.equal(page2.body.data.hasMore, false);

    // Check unread stats for User B before and after marking read
    const statsBefore = await request(httpServer)
      .get('/api/users/stats')
      .set('Authorization', `Bearer ${userBToken}`);
    assert.ok(statsBefore.body.data.unreadMessages >= 5);

    const markRead = await request(httpServer)
      .patch(`/api/conversations/${directConvId}/read`)
      .set('Authorization', `Bearer ${userBToken}`);
    assert.equal(markRead.status, 200);

    const statsAfter = await request(httpServer)
      .get('/api/users/stats')
      .set('Authorization', `Bearer ${userBToken}`);
    assert.equal(statsAfter.body.data.unreadMessages, 0);
  });

  it('uploads images and files, rejects disallowed MIME types, and enforces attachment authorization', async () => {
    const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    const txtBytes = Buffer.from('Meeting notes for PulseChat launch');

    // Reject disallowed HTML file type
    const badUpload = await request(httpServer)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .field('conversationId', directConvId)
      .attach('files', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.html',
        contentType: 'text/html',
      });
    assert.equal(badUpload.status, 400);

    // Upload valid PNG image and TXT file
    const uploadRes = await request(httpServer)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .field('conversationId', directConvId)
      .attach('files', pngBytes, { filename: 'screenshot.png', contentType: 'image/png' })
      .attach('files', txtBytes, { filename: 'notes.txt', contentType: 'text/plain' });

    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.data.attachments.length, 2);
    const [imgAtt, txtAtt] = uploadRes.body.data.attachments;
    assert.equal(imgAtt.kind, 'image');
    assert.equal(txtAtt.kind, 'file');

    // Send message with attachments only (empty text content)
    const msgRes = await request(httpServer)
      .post('/api/messages')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        conversationId: directConvId,
        content: '',
        attachments: [{ fileId: imgAtt.fileId }, { fileId: txtAtt.fileId }],
      });
    assert.equal(msgRes.status, 201);
    assert.equal(msgRes.body.data.message.attachments.length, 2);
    assert.equal(msgRes.body.data.message.messageType, 'file');

    // Authorized participant (User B) can retrieve the file
    const fetchOk = await request(httpServer)
      .get(`/api/files/${imgAtt.fileId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    assert.equal(fetchOk.status, 200);
    assert.equal(fetchOk.headers['x-content-type-options'], 'nosniff');

    // Unauthorized User C is blocked from accessing the attachment
    const fetchForbidden = await request(httpServer)
      .get(`/api/files/${imgAtt.fileId}`)
      .set('Authorization', `Bearer ${userCToken}`);
    assert.equal(fetchForbidden.status, 403);
  });

  it('logs out cleanly and revokes refresh session', async () => {
    const logoutRes = await request(httpServer)
      .post('/api/auth/logout')
      .set('Cookie', userBCookie);
    assert.equal(logoutRes.status, 200);

    const refreshAfterLogout = await request(httpServer)
      .post('/api/auth/refresh')
      .set('Cookie', userBCookie);
    assert.equal(refreshAfterLogout.status, 401);
  });
});
