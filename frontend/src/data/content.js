export const CHURCH = {
    name: "GMAHK Rinegetan",
    fullName: "Gereja Masehi Advent Hari Ketujuh",
    entity: "Jemaat Rinegetan",
    region: "Minahasa · Sulawesi Utara",
    tagline: "Tempat Bertumbuh dalam Iman, Melayani, dan Bersama",
    // Street number and postal code are not verified yet; only the area of the Maps pin is shown.
    address: "Rinegetan, Tondano, Kabupaten Minahasa, Sulawesi Utara",
    // Contact details are hidden until the church confirms them (placeholders were never real).
    phone: null,
    whatsapp: null,
    email: null,
    // Exact pin of "GMAHK Jemaat Rinegetan" (https://maps.app.goo.gl/dUfu9roHcnH5pfdn8); a name search lands on the kelurahan boundary.
    mapsQuery: "1.2980427,124.9081001",
    socials: [
        {
            label: "Facebook",
            href: "https://www.facebook.com/RinegetanSDAC/",
            icon: "facebook",
        },
        // Links as shared by the church, minus the share-tracking parameters (?lqvp=..., ?si=...).
        {
            label: "Instagram",
            href: "https://www.instagram.com/rinegetanadventistyouth",
            icon: "instagram",
        },
        {
            label: "YouTube",
            href: "https://www.youtube.com/@gmahkrinegetan1121",
            icon: "youtube",
        },
    ],
};

/** Google Maps directions to the church pin. */
export const ROUTE_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CHURCH.mapsQuery)}`;

export const NAV_LINKS = [
    { label: "Beranda", href: "/", testId: "nav-link-beranda" },
    { label: "Tentang Kami", href: "/tentang-kami", testId: "nav-link-tentang-kami" },
    { label: "Pengumuman", href: "/pengumuman", testId: "nav-link-pengumuman" },
    { label: "Kegiatan", href: "/kegiatan", testId: "nav-link-kegiatan" },
    { label: "Media", href: "/media", testId: "nav-link-media" },
    { label: "Pelayanan", href: "/pelayanan", testId: "nav-link-pelayanan" },
    { label: "Sekolah Sabat", href: "/sekolah-sabat", testId: "nav-link-sekolah-sabat" },
    { label: "Kontak", href: "/kontak", testId: "nav-link-kontak" },
];

const navLink = (href) => NAV_LINKS.find((link) => link.href === href);

// Pelayan Jemaat: an index page and one page per group, all under the Tentang menu.
export const SERVANTS_BASE = "/tentang-kami/pelayan-jemaat";
export const SERVANT_PAGES = [
    { slug: "pendeta", category: "pendeta", label: "Pendeta", description: "Pendeta yang melayani jemaat Rinegetan." },
    { slug: "pimpinan-jemaat", category: "pimpinan", label: "Pimpinan Jemaat", description: "Ketua, sekretaris, dan bendahara jemaat." },
    { slug: "majelis-jemaat", category: "majelis", label: "Majelis Jemaat", description: "Pendeta dan anggota majelis yang memimpin jemaat." },
    { slug: "departemen", category: "departemen", label: "Departemen", description: "Pemimpin dan wakil tiap departemen pelayanan." },
    { slug: "diakon", category: "diakon", label: "Diakon", description: "Para diakon yang melayani ibadah dan jemaat." },
    { slug: "diakones", category: "diakones", label: "Diakones", description: "Para diakones yang melayani ibadah dan jemaat." },
].map((page) => ({ ...page, href: `${SERVANTS_BASE}/${page.slug}` }));

// Desktop dropdown grouping; the mobile menu keeps the flat NAV_LINKS list.
export const NAV_GROUPS = [
    {
        id: "tentang",
        label: "Tentang",
        links: [
            navLink("/tentang-kami"),
            {
                label: "Pelayan Jemaat",
                href: SERVANTS_BASE,
                testId: "nav-link-pelayan-jemaat",
                children: SERVANT_PAGES.map((page) => ({ label: page.label, href: page.href, testId: `nav-link-${page.slug}` })),
            },
            navLink("/pelayanan"),
            navLink("/kontak"),
        ],
    },
    {
        id: "ibadah-belajar",
        label: "Ibadah & Belajar",
        links: [navLink("/sekolah-sabat"), { label: "Pelajari Alkitab", href: "/pelajari-alkitab", testId: "nav-link-pelajari-alkitab" }],
    },
    { id: "kegiatan-media", label: "Kegiatan & Media", links: ["/kegiatan", "/pengumuman", "/media"].map(navLink) },
];

export const SABBATH = {
    title: "SABAT",
    verse: "Ingatlah dan kuduskanlah hari Sabat",
    verseRef: "Keluaran 20:8",
    items: [
        {
            name: "Sekolah Sabat",
            time: "08.45 WITA",
            note: "Setiap Sabtu pagi — kelas anak, remaja, pemuda, dan dewasa",
        },
        {
            name: "Ibadah Sabat",
            time: "Setelah Sekolah Sabat",
            note: "Khotbah dan pujian bersama seluruh jemaat",
        },
    ],
    weekly: [
        { day: "Sabat (Sabtu)", name: "Sekolah Sabat", time: "08.45 WITA" },
        { day: "Sabat (Sabtu)", name: "Ibadah Sabat & Khotbah", time: "10.15 WITA" },
        { day: "Rabu", name: "Kebaktian Permintaan Doa", time: "19.00 WITA" },
        { day: "Jumat", name: "Vesper Pemuda — Menyambut Sabat", time: "18.30 WITA" },
    ],
};

export const IMAGES = {
    hero: {
        src: "/images/gereja.jpeg",
        alt: "Gedung gereja GMAHK Jemaat Rinegetan",
        caption: "Gedung Gereja — Jemaat Rinegetan",
    },
    sabbath: {
        src: "https://images.unsplash.com/photo-1662151900393-97f6bc1567ef?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80",
        alt: "Suasana kebaktian Sabat dengan pujian",
    },
    bibleStudy: {
        src: "https://images.unsplash.com/photo-1621750067939-c796fe19d0f1?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80",
        alt: "Kelompok kecil mempelajari Alkitab bersama",
    },
    fellowship: {
        src: "https://images.unsplash.com/photo-1659439267688-71cc201d09db?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80",
        alt: "Persekutuan jemaat dalam kebersamaan",
    },
    community: {
        src: "https://images.unsplash.com/photo-1563902341721-029085ad9347?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80",
        alt: "Pelayanan masyarakat oleh anggota jemaat",
    },
    nature: {
        src: "https://images.unsplash.com/photo-1781094671365-5c8c45f98dde?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80",
        alt: "Alam ciptaan di sekitar Minahasa",
    },
};

export const EVENT_CATEGORIES = [
    "Ibadah",
    "Pemuda",
    "Sekolah Sabat",
    "Pelayanan",
    "Penginjilan",
    "Sosial",
];

// Photos are placeholders from IMAGES until the church supplies its own.
export const MINISTRY_CARDS = [
    {
        id: "pertama-kali-berkunjung",
        title: "Kunjungi Gereja",
        description:
            "Panduan ramah untuk kunjungan pertama: apa yang diharapkan, apa yang dikenakan, dan siapa yang akan menyambut Anda.",
        image: IMAGES.fellowship,
        slot: "home_card_visit",
        href: "/kontak#berkunjung",
        cta: "Rencanakan kunjungan",
    },
    {
        id: "permohonan-doa",
        title: "Permohonan Doa",
        description:
            "Kirimkan pokok doa Anda secara pribadi. Permohonan hanya dibaca Admin gereja dan tidak dipublikasikan.",
        image: IMAGES.sabbath,
        slot: "home_card_prayer",
        href: "/kontak#permohonan-doa",
        cta: "Kirim permohonan",
    },
    {
        id: "pelajari-alkitab",
        title: "Pelajari Alkitab",
        description:
            "Belajar Alkitab secara pribadi atau kelompok kecil, daring maupun tatap muka — gratis dan terbuka untuk semua.",
        image: IMAGES.bibleStudy,
        slot: "home_card_study",
        href: "/pelajari-alkitab",
        cta: "Buka pelajaran",
    },
];

export const MARQUEE_ITEMS = [
    "Ingatlah dan kuduskanlah hari Sabat — Keluaran 20:8",
    "Sekolah Sabat · 08.45 WITA",
    "Ibadah Sabat · Setelah Sekolah Sabat",
    "GMAHK Rinegetan · Minahasa, Sulawesi Utara",
    "Datanglah kepada-Ku, semua yang letih lesu dan berbeban berat — Matius 11:28",
];
