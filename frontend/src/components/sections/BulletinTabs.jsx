import Link from "next/link";

const TABS = [
    { href: "/pengumuman", label: "Pengumuman" },
    { href: "/kegiatan", label: "Kegiatan" },
    { href: "/kegiatan#jadwal-pelayanan", label: "Jadwal ibadah" },
];

/** C14 bulletin tabs shared by Pengumuman and Kegiatan; the current page has the gold underline. */
export const BulletinTabs = ({ current }) => (
    <nav aria-label="Warta jemaat" className="border-b border-navy/15">
        <ul className="flex gap-5">
            {TABS.map((tab) => (
                <li key={tab.href}>
                    <Link
                        href={tab.href}
                        prefetch={false}
                        aria-current={tab.href === current ? "page" : undefined}
                        className="-mb-px inline-flex min-h-11 items-center border-b-[3px] border-transparent text-sm font-semibold text-[#405569] hover:text-navy aria-[current=page]:border-[#d99a2b] aria-[current=page]:text-navy"
                    >
                        {tab.label}
                    </Link>
                </li>
            ))}
        </ul>
    </nav>
);
