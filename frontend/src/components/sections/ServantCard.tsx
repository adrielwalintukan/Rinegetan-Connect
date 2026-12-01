import { displayName, initialsOf, type PublicServant } from "@/lib/church/servants-public";

const LEADER_ROLES = new Set(["Pemimpin", "Ketua", "Ex Officio", "Sekretaris", "Bendahara"]);

/** Portrait card: the photo when its consent allows, otherwise a navy circle with initials. */
export function ServantCard({ entry }: { entry: PublicServant }) {
  const name = displayName(entry);
  return (
    <li data-testid="servant-card" className="w-[calc(50%-0.75rem)] min-w-0 text-center sm:w-56 lg:w-64">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-navy/[0.08] bg-navy-50 shadow-[0_14px_32px_-14px_rgba(7,27,48,0.4)]">
        {entry.photoUrl ? (
          // The media bucket is private and served through /api/media/file, so next/image's optimiser is not used.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.photoUrl} alt={`Foto ${name}`} loading="lazy" decoding="async" className="h-full w-full object-cover object-[50%_20%]" />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-navy to-navy-900">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-sabbath-500/15 font-serif text-3xl font-medium text-sabbath-400 ring-1 ring-sabbath-500/40 sm:h-24 sm:w-24 sm:text-4xl">
              {initialsOf(entry.name)}
            </span>
          </span>
        )}
      </div>
      <p className="mt-4 break-words text-sm font-bold leading-snug text-navy sm:text-base">{name}</p>
      <p className={`mt-0.5 text-xs sm:text-sm ${LEADER_ROLES.has(entry.role) ? "font-semibold text-sabbath-700" : "text-slate-600"}`}>{entry.role}</p>
    </li>
  );
}
