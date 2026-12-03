import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { storage } from '../utils/storage';

// Compute the API Base URL:
// 1. If explicit production HTTPS URL is configured (e.g. EAS APK/AAB build), use it.
// 2. On Web, default to localhost:5000/api.
// 3. In Expo Go on mobile, auto-detect host IP dynamically from Metro bundler (172.x / 192.x).
// 4. Fallback to local development IP.
const getBaseUrl = (): string => {
  // Production cloud URL check (e.g. Render)
  if (
    process.env.EXPO_PUBLIC_API_URL &&
    process.env.EXPO_PUBLIC_API_URL.startsWith('https://') &&
    !process.env.EXPO_PUBLIC_USE_LOCAL_API
  ) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  if (Platform.OS === 'web') {
    return 'http://localhost:5000/api';
  }

  // Auto-detect host IP dynamically from Expo bundler connection (seamless on Wi-Fi / Hotspot)
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:5000/api`;
    }
  }

  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  return 'http://172.24.134.200:5000/api';
};

export const API_BASE_URL = getBaseUrl();

interface RequestOptions extends RequestInit {
  params?: Record<string, string>;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15000;

let inMemoryToken: string | null | undefined = undefined;

export function setApiAuthToken(token: string | null): void {
  inMemoryToken = token;
}

async function getAuthToken(): Promise<string | null> {
  if (inMemoryToken !== undefined) {
    return inMemoryToken;
  }
  const stored = await storage.getToken();
  inMemoryToken = stored ?? null;
  return inMemoryToken;
}

function createTimeoutSignal(
  externalSignal?: AbortSignal,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): {
  signal: AbortSignal;
  didTimeout: () => boolean;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

class ApiClient {
  private baseUrl: string;
  private inFlightGets = new Map<string, Promise<any>>();

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async executeRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
    const token = await getAuthToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const { timeoutMs, params: _params, ...fetchOptions } = options;
    const { signal, didTimeout, cleanup } = createTimeoutSignal(
      fetchOptions.signal ?? undefined,
      timeoutMs ?? DEFAULT_TIMEOUT_MS
    );

    const config: RequestInit = {
      ...fetchOptions,
      headers,
      signal,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMsg = data?.message || `Request failed with status ${response.status}`;
        const error = new Error(errorMsg) as any;
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data as T;
    } catch (error: any) {
      if (error.name === 'AbortError') {
        if (didTimeout()) {
          throw new Error('Request timed out. Please check your connection and try again.');
        }
        throw error;
      }
      if (error.name === 'TypeError' && error.message.includes('Network request failed')) {
        console.error(`[API NETWORK ERROR] Cannot connect to server at ${url}. Ensure Cineverse server is running!`);
        throw new Error(`Cannot reach server at ${this.baseUrl}. Please ensure your computer and phone are on the same Wi-Fi.`);
      }
      throw error;
    } finally {
      cleanup();
    }
  }

  private request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    let url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    if (options.params) {
      const searchParams = new URLSearchParams(options.params);
      const qs = searchParams.toString();
      if (qs) {
        url += `?${qs}`;
      }
    }

    const method = (options.method || 'GET').toUpperCase();
    if (method === 'GET' && !options.signal) {
      const existing = this.inFlightGets.get(url);
      if (existing) {
        return existing as Promise<T>;
      }
      const promise = this.executeRequest<T>(url, options).finally(() => {
        this.inFlightGets.delete(url);
      });
      this.inFlightGets.set(url, promise);
      return promise;
    }

    return this.executeRequest<T>(url, options);
  }

  get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async getConditional<T>(
    endpoint: string,
    options?: {
      params?: Record<string, string>;
      etag?: string | null;
      signal?: AbortSignal;
      timeoutMs?: number;
    }
  ): Promise<{ notModified: true; etag?: string } | { notModified: false; data: T; etag?: string }> {
    let url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const searchParams = new URLSearchParams(options?.params || {});
    if (options?.etag && !searchParams.has('v')) {
      searchParams.set('v', options.etag.replace(/"/g, ''));
    }
    const qs = searchParams.toString();
    if (qs) {
      url += `?${qs}`;
    }

    const dedupeKey = `cond:${url}:${options?.etag || ''}`;
    if (!options?.signal) {
      const existing = this.inFlightGets.get(dedupeKey);
      if (existing) {
        return existing;
      }
    }

    const run = async (): Promise<{ notModified: true; etag?: string } | { notModified: false; data: T; etag?: string }> => {
      const token = await getAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      if (options?.etag) {
        headers['If-None-Match'] = `"${options.etag.replace(/"/g, '')}"`;
      }

      const { signal, didTimeout, cleanup } = createTimeoutSignal(
        options?.signal,
        options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
      );

      try {
        const response = await fetch(url, {
          method: 'GET',
          headers,
          signal,
        });

        const respEtag = response.headers.get('etag')?.replace(/^W\//i, '').replace(/"/g, '') || undefined;

        if (response.status === 304) {
          return { notModified: true, etag: respEtag || options?.etag || undefined };
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const errorMsg = data?.message || `Request failed with status ${response.status}`;
          const error = new Error(errorMsg) as any;
          error.status = response.status;
          error.data = data;
          throw error;
        }

        return { notModified: false, data: data as T, etag: respEtag };
      } catch (error: any) {
        if (error.name === 'AbortError') {
          if (didTimeout()) {
            throw new Error('Request timed out. Please check your connection and try again.');
          }
          throw error;
        }
        if (error.name === 'TypeError' && error.message.includes('Network request failed')) {
          throw new Error(`Cannot reach server at ${this.baseUrl}. Please ensure your computer and phone are on the same Wi-Fi.`);
        }
        throw error;
      } finally {
        cleanup();
      }
    };

    if (!options?.signal) {
      const promise = run().finally(() => {
        this.inFlightGets.delete(dedupeKey);
      });
      this.inFlightGets.set(dedupeKey, promise);
      return promise;
    }

    return run();
  }

  post<T>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient(API_BASE_URL);
export const apiClient = api;
