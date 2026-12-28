import { HttpBackend, HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@environments/environment';
import { firstValueFrom, timeout } from 'rxjs';

/**
 * Where the runtime configuration is read from, relative to the page. The app
 * ships it as `{}`; the Docker image serves one written from `API_URL` at
 * container start instead.
 */
export const RUNTIME_CONFIG_PATH = 'assets/config.json';

/** How long start-up waits for the runtime configuration before going on without it. */
export const RUNTIME_CONFIG_TIMEOUT_MS = 5_000;

/**
 * Returns an API URL from the runtime configuration ready to have paths
 * appended, or null when it can't be used: it must be a non-empty string
 * that parses as an `http:` or `https:` URL without credentials, query or
 * fragment. Trailing slashes are removed, and a path prefix such as
 * `http://host/api` is kept as written. Nothing here throws.
 */
export function normalizeApiUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }

  const trimmed = value.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }
  if (url.username || url.password || url.search || url.hash) {
    return null;
  }

  return trimmed.replace(/\/+$/, '');
}

/**
 * Settings that can change after the app is built. Today that's the API URL:
 * it starts as `environment.apiUrl` and is replaced by a valid `apiUrl` from
 * the runtime configuration, when there is one.
 */
@Injectable({
  providedIn: 'root',
})
export class RuntimeConfigService {
  private currentApiUrl = environment.apiUrl;

  /** The API base URL, without a trailing slash. */
  get apiUrl(): string {
    return this.currentApiUrl;
  }

  /**
   * Applies a runtime configuration. An object without `apiUrl` (such as the
   * shipped `{}`) or anything that isn't an object changes nothing. An
   * `apiUrl` that isn't usable is ignored with a warning that leaves the
   * value itself out.
   */
  apply(config: unknown): void {
    if (typeof config !== 'object' || config === null || !('apiUrl' in config)) {
      return;
    }

    const apiUrl = normalizeApiUrl((config as { apiUrl: unknown }).apiUrl);
    if (apiUrl === null) {
      console.warn('Ignoring the runtime config: apiUrl must be an http(s) URL.');
      return;
    }

    this.currentApiUrl = apiUrl;
  }
}

/**
 * Fetches the runtime configuration and applies it. Meant for an app
 * initializer, so it runs in an injection context before the first
 * navigation. The request goes straight to the backend, past the
 * interceptors: no bearer token is attached and no loading spinner shows.
 * It never rejects; a missing, unreadable or slow file leaves the defaults.
 */
export function loadRuntimeConfig(): Promise<void> {
  const http = new HttpClient(inject(HttpBackend));
  const config = inject(RuntimeConfigService);

  return firstValueFrom(
    http.get<unknown>(RUNTIME_CONFIG_PATH).pipe(timeout(RUNTIME_CONFIG_TIMEOUT_MS)),
  ).then(
    (value) => config.apply(value),
    () => undefined,
  );
}
