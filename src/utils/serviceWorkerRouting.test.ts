import { describe, expect, it } from "vitest";
import {
  cacheStrategyFor,
  isPrecacheAsset,
  pageCacheKeys,
  pageTitleFromDocumentTitle,
  type RoutableRequest,
} from "./serviceWorkerRouting";

const ORIGIN = "https://example.com";

function req(overrides: Partial<RoutableRequest> = {}): RoutableRequest {
  return {
    url: `${ORIGIN}/`,
    method: "GET",
    mode: "no-cors",
    cache: "default",
    destination: "",
    accept: "*/*",
    ...overrides,
  };
}

describe("cacheStrategyFor", () => {
  it("treats navigations as pages", () => {
    expect(
      cacheStrategyFor(
        req({ url: `${ORIGIN}/posts/hello`, mode: "navigate", destination: "document" }),
        ORIGIN,
      ),
    ).toBe("page");
  });

  it("treats requests that accept HTML as pages", () => {
    expect(cacheStrategyFor(req({ accept: "text/html,application/xhtml+xml" }), ORIGIN)).toBe(
      "page",
    );
  });

  it("caches hashed build output first", () => {
    expect(
      cacheStrategyFor(
        req({ url: `${ORIGIN}/_astro/Base.Dpipf3hx.css`, destination: "style" }),
        ORIGIN,
      ),
    ).toBe("immutable");
    expect(
      cacheStrategyFor(
        req({ url: `${ORIGIN}/_astro/figtree.D_ZTVpCC.woff2`, destination: "font" }),
        ORIGIN,
      ),
    ).toBe("immutable");
  });

  it("goes network first for unhashed files such as icons and the manifest", () => {
    expect(
      cacheStrategyFor(
        req({
          url: `${ORIGIN}/favicon.svg`,
          destination: "image",
          accept: "image/svg+xml,image/*",
        }),
        ORIGIN,
      ),
    ).toBe("network-first");
    expect(
      cacheStrategyFor(req({ url: `${ORIGIN}/site.webmanifest`, destination: "manifest" }), ORIGIN),
    ).toBe("network-first");
  });

  it("ignores non-GET requests", () => {
    expect(cacheStrategyFor(req({ method: "POST", mode: "navigate" }), ORIGIN)).toBeUndefined();
    expect(cacheStrategyFor(req({ method: "HEAD" }), ORIGIN)).toBeUndefined();
  });

  it("ignores cross-origin requests", () => {
    expect(
      cacheStrategyFor(req({ url: "https://other.example/", mode: "navigate" }), ORIGIN),
    ).toBeUndefined();
  });

  it("ignores only-if-cached requests outside same-origin mode", () => {
    expect(
      cacheStrategyFor(req({ cache: "only-if-cached", mode: "no-cors" }), ORIGIN),
    ).toBeUndefined();
    expect(
      cacheStrategyFor(
        req({ cache: "only-if-cached", mode: "same-origin", url: `${ORIGIN}/favicon.svg` }),
        ORIGIN,
      ),
    ).toBe("network-first");
  });

  it("never handles the worker script or API routes", () => {
    expect(
      cacheStrategyFor(req({ url: `${ORIGIN}/sw.js`, destination: "script" }), ORIGIN),
    ).toBeUndefined();
    expect(
      cacheStrategyFor(req({ url: `${ORIGIN}/api/submit-form`, accept: "text/html" }), ORIGIN),
    ).toBeUndefined();
  });

  it("never handles account pages", () => {
    for (const path of ["/account", "/account/", "/account/sign-in/"]) {
      expect(
        cacheStrategyFor(req({ url: `${ORIGIN}${path}`, mode: "navigate" }), ORIGIN),
      ).toBeUndefined();
    }
    expect(
      cacheStrategyFor(req({ url: `${ORIGIN}/accounts-of-the-war/`, mode: "navigate" }), ORIGIN),
    ).toBe("page");
  });
});

describe("pageCacheKeys", () => {
  it("adds the trailing-slash form for extensionless paths", () => {
    expect(pageCacheKeys(`${ORIGIN}/posts/hello`)).toEqual([
      `${ORIGIN}/posts/hello`,
      `${ORIGIN}/posts/hello/`,
    ]);
  });

  it("leaves paths that already end in a slash alone", () => {
    expect(pageCacheKeys(`${ORIGIN}/`)).toEqual([`${ORIGIN}/`]);
  });

  it("does not add a slash to file paths", () => {
    expect(pageCacheKeys(`${ORIGIN}/404.html`)).toEqual([`${ORIGIN}/404.html`]);
  });

  it("drops the query string and hash", () => {
    expect(pageCacheKeys(`${ORIGIN}/posts/hello?utm_source=x#part`)).toEqual([
      `${ORIGIN}/posts/hello`,
      `${ORIGIN}/posts/hello/`,
    ]);
  });
});

describe("pageTitleFromDocumentTitle", () => {
  it("strips the site name Base.astro adds", () => {
    expect(pageTitleFromDocumentTitle("About | My Site", "My Site")).toBe("About");
  });

  it("keeps the home page's title, which is the site name", () => {
    expect(pageTitleFromDocumentTitle("My Site", "My Site")).toBe("My Site");
  });

  it("keeps titles without the suffix", () => {
    expect(pageTitleFromDocumentTitle("  Something else ", "My Site")).toBe("Something else");
  });
});

describe("isPrecacheAsset", () => {
  it("precaches stylesheets, scripts and fonts", () => {
    expect(isPrecacheAsset("Base.Dpipf3hx.css")).toBe(true);
    expect(isPrecacheAsset("index.B6eO6FpO.js")).toBe(true);
    expect(isPrecacheAsset("figtree.D_ZTVpCC.woff2")).toBe(true);
  });

  it("leaves images to be cached when viewed", () => {
    expect(isPrecacheAsset("hero.BxY12.webp")).toBe(false);
    expect(isPrecacheAsset("photo.abc.png")).toBe(false);
  });
});
