import { WEBSITE_ROUTES } from "./websiteRoutes";

/**
 * Classification of the page-level CMS documents shown in the Pages module.
 *
 * A `Page` record is only ever one of three things, and the distinction is
 * what keeps an administrator from mistaking site configuration for a public
 * page — or from creating a second document that shadows a real route.
 */

export type PageKind = "website" | "custom" | "global";

/**
 * Documents that configure the site itself rather than publish a URL.
 * They have no route of their own and are edited through their own screens
 * (site chrome, footer) — they are listed here so they are visible without
 * being mistaken for public pages.
 */
export const GLOBAL_CONTENT_SLUGS = ["site", "footer"] as const;

export const GLOBAL_CONTENT_DESCRIPTIONS: Record<string, string> = {
  site: "Site settings — header avatar, call-to-action and other site-wide chrome.",
  footer: "Site footer — the block rendered at the bottom of every public page.",
};

/**
 * @param slug CMS document slug.
 * @returns `global` for site-wide records, `website` for documents feeding a
 * hardcoded public route, `custom` for everything independently created.
 */
export const classifyPage = (slug: string): PageKind => {
  const value = slug.trim().toLowerCase();
  if ((GLOBAL_CONTENT_SLUGS as readonly string[]).includes(value)) return "global";
  if (WEBSITE_ROUTES.some((route) => route.slug === value)) return "website";
  return "custom";
};

export const isGlobalContent = (slug: string): boolean => classifyPage(slug) === "global";
