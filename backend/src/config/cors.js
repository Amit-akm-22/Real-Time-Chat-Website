const LOCAL_DEV_ORIGIN = 'http://localhost:5173';

/**
 * Normalizes an HTTP/HTTPS origin before comparison:
 * - trims outer whitespace and removes trailing slashes
 * - lowercases scheme and hostname (via URL parsing)
 * - preserves non-root paths without stripping or broadening them
 * - rejects empty strings, wildcards, non-HTTP(S) schemes, userinfo, queries, fragments, and inner whitespace
 */
export const normalizeOrigin = (origin) => {
  if (typeof origin !== 'string') {
    return null;
  }

  const withoutTrailingSlashes = origin.trim().replace(/\/+$/, '');
  if (
    !withoutTrailingSlashes ||
    withoutTrailingSlashes === '*' ||
    /[\s?#]/.test(withoutTrailingSlashes)
  ) {
    return null;
  }

  try {
    const parsed = new URL(withoutTrailingSlashes);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (
      !parsed.hostname ||
      parsed.hostname.includes('*') ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }

    const pathSuffix = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.protocol}//${parsed.host}${pathSuffix}`;
  } catch {
    return null;
  }
};

export const getAllowedOrigins = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const configuredClientUrl =
    typeof process.env.CLIENT_URL === 'string' ? process.env.CLIENT_URL.trim() : '';
  const raw = configuredClientUrl || (isProduction ? '' : LOCAL_DEV_ORIGIN);

  const origins = [];
  for (const entry of raw.split(',')) {
    const normalized = normalizeOrigin(entry);
    if (normalized && !origins.includes(normalized)) {
      origins.push(normalized);
    }
  }

  // On Render, allow the backend's own HTTPS origin for native mobile WebSocket Origin headers.
  const rawRenderUrl = process.env.RENDER_EXTERNAL_URL;
  if (typeof rawRenderUrl === 'string' && rawRenderUrl.trim()) {
    const normalizedRenderOrigin = normalizeOrigin(rawRenderUrl);
    if (normalizedRenderOrigin) {
      try {
        const parsedRender = new URL(normalizedRenderOrigin);
        if (parsedRender.pathname === '/' && !origins.includes(normalizedRenderOrigin)) {
          origins.push(normalizedRenderOrigin);
        }
      } catch {
        // Ignore invalid RENDER_EXTERNAL_URL
      }
    }
  }

  return origins;
};

export const isOriginAllowed = (origin) => {
  if (!origin) {
    return true;
  }

  const normalizedOrigin = normalizeOrigin(origin);
  if (!normalizedOrigin) {
    return false;
  }

  const allowedOrigins = getAllowedOrigins();
  return allowedOrigins.includes(normalizedOrigin);
};

export const createCorsOriginValidator = (
  formatError = (origin) => `Origin ${origin} is not allowed by CORS policy.`
) => {
  return (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }

    return callback(new Error(formatError(origin)));
  };
};

export const corsOptions = {
  origin: createCorsOriginValidator(
    (origin) => `Origin ${origin} is not allowed by CORS policy.`
  ),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

export default corsOptions;
