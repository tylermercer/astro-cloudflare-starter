/**
 * The service worker's routing decisions (src/service-worker.ts), kept here so they can be unit
 * tested without a worker environment.
 */

/**
 * Cache Storage names. Bump the version suffix to throw away every cache on the next worker
 * activation (the worker deletes any cache not named here). The offline page reads PAGES.
 */
export const CACHE_NAMES = {
  /** The offline page, the home page, and the stylesheets, scripts and fonts, fetched at install. */
  PRECACHE: "precache-v1",
  /** Every page the reader opens, for reading offline. */
  PAGES: "pages-v1",
  ASSETS: "assets-v1",
} as const;

/** The page the worker shows in place of a page that isn't cached while the network is down. */
export const OFFLINE_PATH = "/offline/";

export type CacheStrategy =
  /** HTML pages: network first, falling back to the cached copy, then the offline page. */
  | "page"
  /** Content-hashed build output under /_astro/: cache first, since a URL's bytes never change. */
  | "immutable"
  /** Everything else on the site (icons, images, the manifest): network first, cache as fallback. */
  | "network-first";

/** The parts of a Request that routing looks at. */
export interface RoutableRequest {
  url: string;
  method: string;
  mode: RequestMode;
  cache: RequestCache;
  destination: RequestDestination;
  accept: string;
}

/**
 * Which strategy the worker should use for a request, or undefined to let the browser handle it
 * untouched (non-GET, cross-origin, and the DevTools only-if-cached quirk).
 */
export function cacheStrategyFor(
  request: RoutableRequest,
  origin: string,
): CacheStrategy | undefined {
  if (request.method !== "GET") return undefined;
  // Chrome DevTools can issue these; fetching them from a worker throws.
  if (request.cache === "only-if-cached" && request.mode !== "same-origin") return undefined;

  const url = new URL(request.url);
  if (url.origin !== origin) return undefined;
  // The browser fetches the worker script itself outside fetch events, but guard anyway so a
  // stale copy can't pin an old worker.
  if (url.pathname === "/sw.js") return undefined;
  // Server-rendered endpoints and account pages answer with live, per-visitor data, which
  // shouldn't be served stale or kept on the device after signing out.
  if (/^\/(api|account)(\/|$)/.test(url.pathname)) return undefined;

  if (
    request.mode === "navigate" ||
    request.destination === "document" ||
    request.accept.includes("text/html")
  ) {
    return "page";
  }
  if (url.pathname.startsWith("/_astro/")) return "immutable";
  return "network-first";
}

/**
 * Cache keys to try, in order, for a page request when the network is down. A link to `/slug`
 * is redirected to `/slug/`, so only `/slug/` is ever cached. The query string and hash are
 * dropped, since no page varies by them.
 */
export function pageCacheKeys(requestUrl: string): string[] {
  const url = new URL(requestUrl);
  url.search = "";
  url.hash = "";
  const keys = [url.href];
  if (!url.pathname.endsWith("/") && !/\.[a-z0-9]+$/i.test(url.pathname)) {
    url.pathname += "/";
    keys.push(url.href);
  }
  return keys;
}

/**
 * A cached page's name for the offline page's list: its `<title>` without the " | Site name" that
 * Base.astro adds (see formatPageTitle). The home page's title is just the site name, so it keeps it.
 */
export function pageTitleFromDocumentTitle(documentTitle: string, siteName: string): string {
  const title = documentTitle.trim();
  const suffix = ` | ${siteName}`;
  return title.endsWith(suffix) ? title.slice(0, -suffix.length).trim() : title;
}

/** Which build output files the worker fetches at install: what a cached page needs to render. */
export function isPrecacheAsset(fileName: string): boolean {
  // Images are left out: they're cached when viewed, so a first visit doesn't download them all.
  return /\.(css|js|woff2)$/.test(fileName);
}
