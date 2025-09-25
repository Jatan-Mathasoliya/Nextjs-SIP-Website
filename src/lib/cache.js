// src/lib/cache.js

// Simple in-memory cache (works only while server is running)
const store = {};

// Save a value with a TTL (time-to-live)
function setCached(key, value, ttlMs = 12 * 60 * 60 * 1000) {
  store[key] = {
    value,
    expires: Date.now() + ttlMs,
  };
}

// Get a cached value if still valid
function getCached(key) {
  const cached = store[key];
  if (!cached) return null;
  if (Date.now() > cached.expires) {
    delete store[key];
    return null;
  }
  return cached.value;
}

export { setCached, getCached };
