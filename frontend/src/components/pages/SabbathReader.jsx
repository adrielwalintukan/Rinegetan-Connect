import { PageHero } from "@/components/sections/PageHero";
import { ReaderTypeTools } from "@/components/ui/ReaderTypeTools";
import SabbathArticle from "@/components/pages/SabbathArticle";
import SabbathNotes from "@/components/pages/SabbathNotes";
import { formatSabbathDate } from "@/lib/sabbath/format.mjs";

const articleStyle = "mt-6 overflow-x-auto leading-[1.8] text-navy [overflow-wrap:anywhere] [&_p]:my-5 [&_h2]:mb-4 [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:my-5 [&_h3]:text-xl [&_h3]:font-semibold [&_h4]:my-4 [&_h4]:font-semibold [&_ul]:my-5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-2 [&_blockquote]:border-sabbath-400 [&_blockquote]:pl-5 [&_code]:whitespace-pre-wrap [&_table]:my-6 [&_table]:w-full [&_table]:border-collapse [&_table]:text-base [&_th]:border [&_th]:border-navy/20 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_td]:border [&_td]:border-navy/20 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_a]:underline [&_a]:underline-offset-4 [&_a]:text-navy [&_a]:py-3 [&_a:focus-visible]:outline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_button]:cursor-pointer [&_button]:font-medium [&_button]:text-navy [&_button]:underline [&_button]:decoration-sabbath-600 [&_button]:decoration-dotted [&_button]:underline-offset-4 [&_button]:py-3 [&_button]:-my-3 [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4";

const linkStyle = "inline-flex min-h-11 items-center rounded-md py-2 font-semibold text-navy underline decoration-sabbath-400 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy";

/** @param {{ snapshot: any, quarterId: string, lessonId?: string, quarterly?: any }} props */
export default function SabbathReader({ snapshot, quarterId, lessonId, quarterly = null }) {
  const base = `/sekolah-sabat/${quarterId}`;
  const available = snapshot.status === "available";
  const data = snapshot.data;
  const daily = available && typeof data?.html === "string";
  const days = daily ? snapshot.lesson.days : data?.days;
  const position = daily ? days.findIndex(day => day.id === data.id) : -1;
  const source = quarterly ? `https://sabbath-school.adventech.io/in/${quarterId}` :
    available ? snapshot.sourceUrl : "https://sabbath-school.adventech.io/in";
  const back = lessonId
    ? { href: `${base}${daily ? `/${lessonId}` : ""}`, label: daily ? "Kembali ke daftar hari" : "Kembali ke daftar pelajaran" }
    : { href: "/sekolah-sabat", label: "Kembali ke Sekolah Sabat" };
  return (
    <section className="pb-20 sm:pb-28" aria-labelledby="reader-title">
      <PageHero
        back={back}
        titleId="reader-title"
        eyebrow={daily ? `${formatSabbathDate(data.date)} · Sekolah Sabat` : "Sekolah Sabat · Dewasa · Bahasa Indonesia"}
        title={available ? quarterly?.title || data.title : "Materi belum tersedia"}
        description={daily ? snapshot.lesson.title : undefined}
      />
      <div className="wrap">
      <div className="mx-auto min-w-0 max-w-3xl break-words pt-6">
        {!available ? <p className="mt-5 leading-relaxed text-navy">Materi belum dapat dimuat dari sumber. Coba lagi nanti atau buka sumber resmi. Tidak ada materi pengganti yang dibuat.</p> : <>
          {daily && <nav aria-label="Hari dalam pelajaran ini" className="border-b border-navy/15 pb-4">
            <ol className="flex gap-1 overflow-x-auto [scrollbar-width:none]">{days.map((day, i) => <li key={day.id} className="shrink-0">
              <a href={`${base}/${lessonId}/${day.id}`} aria-current={i === position ? "page" : undefined} className="flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-bold text-navy hover:bg-[#efece4] aria-[current=page]:bg-navy aria-[current=page]:text-white">{i + 1}</a>
            </li>)}</ol>
          </nav>}
          {daily && <div className="mt-4"><ReaderTypeTools target="sabbath-article" /></div>}
          {quarterly ? <ol className="mt-4 border-t-2 border-navy">{quarterly.lessons.map((lesson, index) => <li key={lesson.id} className="group relative flex items-center gap-4 border-b border-navy/15 py-5"><div className="min-w-0 flex-1"><p className="eyebrow-c14">Pelajaran {lesson.position ?? index + 1}</p><a className="mt-1 block text-[1.1875rem] font-bold tracking-[-0.03em] text-navy after:absolute after:inset-0 hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-navy" href={`${base}/${lesson.id}`}>{lesson.title}</a></div><span className="shrink-0 text-navy transition-transform duration-300 group-hover:translate-x-[3px]" aria-hidden="true">→</span></li>)}</ol> :
            daily ? <div id="sabbath-article" className="text-[length:var(--reader-size,1.0625rem)]"><SabbathArticle html={data.html} verses={data.verses} className={articleStyle} /></div> :
              <ol className="mt-4 border-t-2 border-navy">{days.map(day => <li key={day.id} className="border-b border-navy/15 py-4"><p className="text-sm text-[#405569]">{formatSabbathDate(day.date)}</p><a className={linkStyle} href={`${base}/${lessonId}/${day.id}`}>{day.title}</a></li>)}</ol>}
          {daily && <SabbathNotes quarterId={quarterId} lessonId={lessonId} dayId={data.id} dayTitle={data.title} />}
          {daily && <nav aria-label="Navigasi bacaan harian" className="mt-10 flex flex-wrap justify-between gap-4 border-t-2 border-navy pt-5">
            {position > 0 && <a className={linkStyle} href={`${base}/${lessonId}/${days[position - 1].id}`}>Hari sebelumnya</a>}
            {position < days.length - 1 && <a className={`${linkStyle} ml-auto`} href={`${base}/${lessonId}/${days[position + 1].id}`}>Hari berikutnya</a>}
          </nav>}
        </>}
        <footer className="mt-10 border-t border-navy/15 pt-5 text-sm text-[#405569]">
          <p>Sumber: Adventech · Bahasa Indonesia</p>
          {quarterly?.credits.map((credit, index) => <p key={index}>{credit.name}: {credit.value}</p>)}
          {available && snapshot.fetchedAt && <p className="mt-2">Diperbarui <time dateTime={snapshot.fetchedAt}>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" }).format(new Date(snapshot.fetchedAt))} WITA</time></p>}
          <a className={`${linkStyle} mt-2`} href={source} rel="noopener noreferrer">Buka materi di Adventech</a>
        </footer>
      </div>
      </div>
    </section>
  );
}
