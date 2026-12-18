export type ContentStatus = "draft" | "published" | "archived";

export interface Announcement {
  visible_until?: string | null;
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  cover_asset_id?: string | null;
  image_url?: string | null;
  image_alt?: string;
  image_width?: number | null;
  image_height?: number | null;
  status: ContentStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface EventItem {
  announce?: boolean;
  auto_reminder?: boolean;
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  timezone: string;
  venue: string;
  cover_asset_id: string | null;
  status: ContentStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}
