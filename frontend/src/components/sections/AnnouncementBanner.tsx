import React from "react";
import { Bell, Calendar } from "lucide-react";

export interface BannerItem {
  id: string;
  title: string;
  body?: string | null;
  created_at?: string;
  /** Already formatted date (a worship service); otherwise created_at is shown. */
  date_label?: string;
  image_url?: string | null;
  image_alt?: string;
  image_width?: number | null;
  image_height?: number | null;
}

export interface AnnouncementBannerProps {
  announcements: BannerItem[];
}

/**
 * Joins the Sabbath marquee as one navy announcement zone: a ticked worship service and the latest announcement.
 */
export const AnnouncementBanner: React.FC<AnnouncementBannerProps> = ({ announcements }) => {
  if (!announcements || announcements.length === 0) {
    return null;
  }

  return (
    <aside data-testid="announcement-banner" aria-label="Pengumuman jemaat terbaru" className="bg-navy text-white">
      {announcements.map((item, index) => (
        <React.Fragment key={item.id}>
        <div
          className={`container-site flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 ${index > 0 ? "border-t border-white/10" : ""}`}
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sabbath-400/40 text-sabbath-400">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.28em] text-sabbath-400">
                Pengumuman Jemaat
              </p>
              <h2 className="mt-1 break-words font-serif text-lg italic leading-snug text-white sm:text-xl">
                {item.title}
              </h2>
              {item.body && (
                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-300">
                  {item.body}
                </p>
              )}
            </div>
          </div>
          <p className="flex shrink-0 items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-sabbath-400" aria-hidden="true" />
            {item.date_label ?? (item.created_at && (
              <time dateTime={item.created_at}>
                {new Date(item.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
              </time>
            ))}
          </p>
        </div>
        {item.image_url && (
          <div className="container-site pb-4">
            {/* Fixed aspect box when dimensions are unknown, so the flyer never shifts layout. */}
            <img
              src={item.image_url}
              alt={item.image_alt || `Flyer ${item.title}`}
              width={item.image_width ?? undefined}
              height={item.image_height ?? undefined}
              loading="lazy"
              className={`mx-auto max-h-[28rem] w-full max-w-md rounded-lg border border-white/10 object-contain ${
                item.image_width && item.image_height ? "h-auto" : "aspect-[4/5]"
              }`}
            />
          </div>
        )}
        </React.Fragment>
      ))}
    </aside>
  );
};
