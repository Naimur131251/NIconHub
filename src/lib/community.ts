import type { Design } from "@/components/creator/model";

/**
 * Shared types/constants for the community gallery (Phase 5):
 * icons users created in the Icon Creator and published for everyone.
 */

export const COMMUNITY_CATEGORIES = [
  "UI",
  "Social",
  "Business",
  "Technology",
  "Nature",
  "Animals",
  "Food",
  "Travel",
  "Sports",
  "Weather",
  "Emoji",
  "Logo & Brand",
  "Abstract",
  "Other",
] as const;

export type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number];

export type CommunityLicense = "cc0" | "cc-by";

export const LICENSE_INFO: Record<
  CommunityLicense,
  { label: string; badge: string; meaning: string; url: string }
> = {
  cc0: {
    label: "Free · CC0",
    badge: "Free · CC0",
    meaning:
      "Anyone can use this icon for anything, including commercial projects, with no credit required.",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  "cc-by": {
    label: "Attribution required · CC BY 4.0",
    badge: "Attribution · CC BY",
    meaning:
      "Anyone can use this icon, including commercially, as long as they credit the author.",
    url: "https://creativecommons.org/licenses/by/4.0/",
  },
};

export type CommunitySort = "newest" | "likes" | "downloads";

export const SORT_OPTIONS: { value: CommunitySort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "likes", label: "Most liked" },
  { value: "downloads", label: "Most downloaded" },
];

/** Public shape of a published icon (list + detail responses). */
export interface PublishedIcon {
  id: string;
  title: string;
  authorName: string;
  category: string;
  tags: string[];
  license: CommunityLicense;
  description: string;
  /** Server-generated SVG markup (never client-supplied). */
  svg: string;
  downloads: number;
  likes: number;
  likedByMe: boolean;
  isOwner: boolean;
  status: "published" | "hidden";
  createdAt: string;
  /** Only present on detail / own-icon responses. */
  design?: Design;
  reports?: number;
}

export const PUBLISHED_CHANGED_EVENT = "niconhub-published-changed";

export function notifyPublishedChanged() {
  window.dispatchEvent(new CustomEvent(PUBLISHED_CHANGED_EVENT));
}
