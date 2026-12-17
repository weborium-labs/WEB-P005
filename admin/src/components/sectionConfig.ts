import type { SectionType } from "../types/page";

/** Which optional field groups a section type actually renders. */
export interface SectionConfig {
  label: string;
  /** One-line, plain-language explanation of what this section controls. */
  summary?: string;
  /**
   * Where the section shows up on the public site — only filled in where the
   * implementation genuinely shares content across pages.
   */
  context?: string;
  headline?: boolean;
  heading?: boolean;
  subtitle?: boolean;
  subtitleLabel?: string;
  description?: boolean;
  descriptionLabel?: string;
  body?: boolean;
  bodyLabel?: string;
  image?: boolean;
  buttons?: Array<"primaryButton" | "secondaryButton">;
  cta?: boolean;
  stats?: boolean;
  statsLabel?: string;
  items?: {
    addLabel: string;
    label?: string;
    title?: string;
    description?: string;
    subtitle?: string;
    href?: boolean;
    external?: boolean;
    icon?: boolean;
    children?: boolean;
  };
}

export const BUTTON_LABELS = {
  primaryButton: { group: "Primary button", label: "Label", href: "Link" },
  secondaryButton: { group: "Secondary button", label: "Label", href: "Link" },
} as const;

export const SECTION_CONFIG: Record<SectionType, SectionConfig> = {
  hero: {
    label: "Hero",
    summary: "Banner at the top of the page: headline, description, image and buttons.",
    context: "Top of this page",
    headline: true,
    description: true,
    descriptionLabel: "Description",
    image: true,
    buttons: ["primaryButton", "secondaryButton"],
    items: { addLabel: "Add social link", label: "Label", href: true, icon: true },
  },
  about: {
    label: "About",
    summary: "Introduction block: heading, biography, statistics and call-to-action button.",
    context: "This page",
    heading: true,
    description: true,
    cta: true,
    stats: true,
    statsLabel: "Statistics",
  },
  interests: {
    label: "Research interests",
    summary: "Grid of research interest cards shown on the page.",
    context: "This page",
    heading: true,
    items: { addLabel: "Add interest", title: "Title", description: "Description", icon: true },
  },
  list: {
    label: "Card list",
    summary: "Heading with a list of cards — used for Selected Research, Selected Patents and similar blocks.",
    context: "This page",
    heading: true,
    items: {
      addLabel: "Add item",
      label: "Eyebrow",
      title: "Title",
      subtitle: "Subtitle",
      href: true,
      external: true,
    },
  },
  milestones: {
    label: "Timeline",
    summary: "Professional Journey milestones: year, role and institution.",
    context: "Shared — Home and About pages",
    heading: true,
    items: { addLabel: "Add milestone", label: "Year", title: "Role", subtitle: "Institution" },
  },
  cta: {
    label: "Call to action",
    summary: "Centred call-to-action block with a heading, message and button.",
    context: "This page",
    heading: true,
    description: true,
    cta: true,
  },
  text: {
    label: "Text block",
    summary: "Heading and long paragraph for standalone text content.",
    context: "This page",
    heading: true,
    description: true,
    body: true,
    bodyLabel: "Long text",
    stats: true,
    statsLabel: "Statistics (optional)",
  },
  cards: {
    label: "Card grid",
    summary: "Grid of cards, each with a title, description and optional link.",
    context: "This page",
    heading: true,
    items: { addLabel: "Add card", title: "Title", description: "Description", href: true },
  },
  footer: {
    label: "Footer",
    summary: "Site footer: identity, link columns and bottom bar.",
    context: "Site-wide — every page",
    heading: true,
    subtitle: true,
    subtitleLabel: "Copyright line",
    description: true,
    descriptionLabel: "Role / address line",
    body: true,
    bodyLabel: "Bottom-left note",
    items: { addLabel: "Add column", label: "Column title", children: true },
  },
  chrome: {
    label: "Header chrome",
    summary: "Site header branding: avatar image and the button shown on every page.",
    context: "Site header — every page",
    description: true,
    descriptionLabel: "Image alt text",
    image: true,
    buttons: ["primaryButton"],
  },
};
