import User from '../models/User.js';
import { verifyAccessToken } from '../utils/generateTokens.js';

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const authToken = socket.handshake.auth?.token;
    const headerAuth = socket.handshake.headers?.authorization;
    let rawToken = authToken;

    if (!rawToken && typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
      rawToken = headerAuth.slice(7).trim();
    }

    if (!rawToken) {
      return next(new Error('Authentication token required for socket connection.'));
    }

    const decoded = verifyAccessToken(rawToken);
    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new Error('User associated with socket token no longer exists.'));
    }

    socket.userId = String(user._id);
    socket.user = user.toPublicProfile();
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new Error('Access token expired.'));
    }
    return next(new Error('Invalid socket authentication token.'));
  }
};

export default socketAuthMiddleware;
