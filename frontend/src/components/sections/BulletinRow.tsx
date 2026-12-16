import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";

type Props = { href?: string; image?: string | null; imageAlt?: string; Icon: LucideIcon; label: string; title: string; date?: string; action: string; testId?: string };

/** C14 bulletin row: a 4:5 flyer (or a navy tile with an icon), the kind, title, date and an action link. */
export function BulletinRow({ href, image, imageAlt = "", Icon, label, title, date, action, testId }: Props) {
  const body = (
    <>
      <span className="w-[31%] max-w-[150px] shrink-0">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- flyers come from the media proxy.
          <img src={image} alt={imageAlt} loading="lazy" className="aspect-[4/5] w-full rounded-md bg-[#efece4] object-contain" />
        ) : (
          <span aria-hidden="true" className="flex aspect-[4/5] w-full items-center justify-center rounded-md bg-[#0b2640] text-[#f5c464]">
            <Icon className="h-9 w-9" strokeWidth={1.6} />
          </span>
        )}
      </span>
      <span className="min-w-0 pt-1">
        <span className="eyebrow-c14 block">{label}</span>
        <span className="mt-2 block text-[1.1875rem] font-bold leading-snug tracking-[-0.03em] text-navy group-hover:underline group-hover:underline-offset-4">{title}</span>
        {date && <span className="mt-3 block text-[0.9375rem] text-[#405569]">{date}</span>}
        {href && (
          <span className="link-arrow mt-1">
            {action}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </span>
    </>
  );
  const row = "group flex gap-4 py-7 [overflow-wrap:anywhere]";
  return href ? (
    <Link href={href} data-testid={testId} className={row}>{body}</Link>
  ) : (
    <div data-testid={testId} className={row}>{body}</div>
  );
}
