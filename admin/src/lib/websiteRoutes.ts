/**
 * The public website's hardcoded routes and the CMS document each one reads.
 *
 * Source of truth: `frontend/src/App.tsx` (the route table) plus the
 * `PAGE_SLUG` constant every page component declares. Recorded here as *paths
 * and slugs* — never as a list of display names — so address validation is
 * derived from the actual routing configuration instead of from labels that
 * can silently drift.
 *
 * Keep this table in sync with `frontend/src/App.tsx`.
 */

export interface WebsiteRoute {
  /** Path declared in `frontend/src/App.tsx`. */
  path: string;
  /** CMS document slug whose content that route renders. */
  slug: string;
}

export const WEBSITE_ROUTES: WebsiteRoute[] = [
  { path: "/", slug: "home" },
  { path: "/about", slug: "about" },
  { path: "/contact", slug: "contact" },
  { path: "/publications", slug: "publications" },
  { path: "/glimpses", slug: "glimpses" },
  { path: "/mentorship", slug: "mentorship" },
  { path: "/teaching/courses", slug: "courses-taught" },
  { path: "/research/interests", slug: "research-interests" },
  { path: "/research/patents", slug: "patents" },
  { path: "/page/editorial-board-memberships", slug: "editorial-board-memberships" },
];

/**
 * First segment of the generic `/page/:slug` route. Any address under it is
 * claimed by that route, so a CMS page can never own it.
 */
const PAGE_ROUTE_SEGMENT = "page";

/** Shown whenever an address collides with the routing configuration. */
export const RESERVED_ROUTE_MESSAGE =
  "This URL is already assigned to an existing website page. Please choose another URL.";

/**
 * Is this address owned by the routing configuration?
 *
 * Matches on both axes the collision can happen on: the *path* the slug would
 * produce (`about` → `/about`, `teaching/courses` → `/teaching/courses`) and
 * the *slug* a hardcoded component reads its content from (`courses-taught`),
 * which would otherwise be silently re-pointed at a brand-new document.
 *
 * Comparison only — the caller's value is never rewritten.
 */
export const isReservedRoute = (rawSlug: string): boolean => {
  const slug = rawSlug.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
  if (!slug) return false;

  // `/page/:slug` claims everything beneath `/page`.
  if (slug === PAGE_ROUTE_SEGMENT || slug.startsWith(`${PAGE_ROUTE_SEGMENT}/`)) {
    return true;
  }

  const path = slug === "home" ? "/" : `/${slug}`;
  return WEBSITE_ROUTES.some((route) => route.path === path || route.slug === slug);
};

/** The website page (if any) that owns this slug. */
export const websiteRouteForSlug = (slug: string): WebsiteRoute | undefined =>
  WEBSITE_ROUTES.find((route) => route.slug === slug.trim().toLowerCase());
