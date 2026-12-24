import axios from 'axios';
import { authClient } from '@/lib/auth-client';
import {
  APIARY_SELECTION,
  VIEW_ALL_APIARIES,
} from '@/context/auth-context/auth-provider';

// Reserved x-apiary-id value that puts the backend into the cross-apiary read
// mode (see ApiaryContextGuard). Only valid for GET requests.
const ALL_APIARIES_HEADER = 'all';

// Route families whose backend handlers are @ApiaryOptional(): every route
// under these prefixes accepts a missing or "all" x-apiary-id (reads scope to
// the user's apiaries, writes authorize against the resource's own apiary).
// Only these receive x-apiary-id: all; every other request falls back to the
// concrete selected apiary so legacy handlers keep working while more
// endpoints are migrated. Keep in sync with the backend decorators.
const VIEW_ALL_ENDPOINTS = [
  '/api/hives',
  '/api/inspections',
  '/api/todos',
  '/api/queens',
  '/api/actions',
  '/api/alerts',
  '/api/photos',
  '/api/documents',
  '/api/quick-checks',
  '/api/batch-inspections',
  '/api/audio',
  '/api/calendar',
];

const supportsViewAll = (url: string | undefined) =>
  !!url && VIEW_ALL_ENDPOINTS.some(endpoint => url.startsWith(endpoint));

export const apiClient = axios.create({
  baseURL: '/',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(config => {
  // If the caller already set an explicit x-apiary-id, respect it. This is how
  // cross-apiary writes work in "view all" mode: the mutation supplies the
  // concrete target apiary (from the resource or form) as an override.
  const hasExplicitApiary = config.headers['x-apiary-id'] != null;

  if (!hasExplicitApiary) {
    const method = (config.method ?? 'get').toUpperCase();
    const viewAll = localStorage.getItem(VIEW_ALL_APIARIES) === 'true';
    const apiaryId = localStorage.getItem(APIARY_SELECTION);

    if (method === 'GET' && viewAll && supportsViewAll(config.url)) {
      // Cross-apiary read: return data for every apiary the user has access to.
      config.headers['x-apiary-id'] = ALL_APIARIES_HEADER;
    } else if (apiaryId) {
      // Single-apiary read, or any write (writes always target one concrete
      // apiary — the currently selected one by default).
      config.headers['x-apiary-id'] = apiaryId;
    }
  }

  // For FormData, delete Content-Type so browser sets it with boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

// Requests fail in parallel when a session expires; one check covers them all.
const SESSION_RECHECK_INTERVAL_MS = 5_000;
let lastSessionRecheck = 0;

/**
 * Asks better-auth to check the session again. If it is gone, AuthProvider
 * updates and the route guards send the user to /login, remembering the page
 * they were on. Public pages have no guard and stay put.
 */
function recheckSession() {
  const now = Date.now();
  if (now - lastSessionRecheck < SESSION_RECHECK_INTERVAL_MS) return;
  lastSessionRecheck = now;
  authClient.$store.notify('$sessionSignal');
}

apiClient.interceptors.response.use(
  response => response,
  error => {
    // Reads only: a failed save must leave the form, and what the user typed
    // into it, on screen.
    if (
      error.response?.status === 401 &&
      error.config?.method?.toLowerCase() === 'get'
    ) {
      recheckSession();
    }
    return Promise.reject(error);
  },
);
