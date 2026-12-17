/**
 * Public-site URL helpers.
 *
 * The admin runs on its own origin, so the address a visitor actually uses is
 * built from the public site's origin (`VITE_PUBLIC_SITE_URL`, e.g.
 * `https://example.com`) plus the page path derived from its slug:
 *
 *  - `home` is served by the landing route -> `/`
 *  - everything else resolves through the catch-all CMS route -> `/<slug>`
 *
 * When the origin is not configured the helper still returns the path, so the
 * UI never shows a wrong address — it just omits the domain.
 */

/** Public origin without a trailing slash, or `null` when not configured. */
const SITE_ORIGIN: string | null = (() => {
  const raw = import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined;
  const trimmed = raw?.trim().replace(/\/+$/, "");
  return trimmed ? trimmed : null;
})();

/** The path a page slug is served at on the public site. */
export const publicPathForSlug = (slug: string): string =>
  slug.trim() === "home" ? "/" : `/${slug.trim().replace(/^\/+/, "")}`;

/** Full public URL for a slug, or the path alone when no origin is configured. */
export const publicUrlForSlug = (slug: string): string =>
  SITE_ORIGIN ? `${SITE_ORIGIN}${publicPathForSlug(slug)}` : publicPathForSlug(slug);
