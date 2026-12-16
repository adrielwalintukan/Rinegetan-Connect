import React from "react";
import { ChevronDown, Clock, MapPin, Users } from "lucide-react";
import { formatServiceDate, formatTimeRange, leadRoles, otherRoles, serviceTitle, type WorshipService } from "@/lib/worship/services";
import { FlyerImage } from "@/components/sections/FlyerImage";

/** Who serves at upcoming services. Long rosters stay folded behind a native <details> so the page stays short. */
export function WorshipScheduleSection({ services }: { services: WorshipService[] }) {
  if (services.length === 0) return null;
  return (
    <section aria-labelledby="jadwal-pelayanan" data-testid="worship-schedule" className="scroll-mt-24 pt-14">
      <p className="eyebrow-c14">Jadwal Pelayanan Ibadah</p>
      <h2 id="jadwal-pelayanan" className="title-c14 mt-3 scroll-mt-24 text-[clamp(2rem,7vw,3rem)] text-navy">Jadwal <em>pelayanan.</em></h2>
      <p className="mt-3 max-w-2xl leading-relaxed text-[#405569]">Petugas ibadah dua minggu ke depan dan jadwal lain yang diumumkan.</p>
      <ul className="mt-6 grid border-t-2 border-navy min-[830px]:grid-cols-2 min-[830px]:gap-x-11">
        {services.map((service) => {
          const lead = leadRoles(service);
          // The full list leaves out the lead people shown above, so nobody appears twice.
          const people = otherRoles(service);
          return (
            <li key={service.id} id={`ibadah-${service.id}`}
              className="flex scroll-mt-28 flex-col border-b border-navy/15 py-6 target:bg-[#f5ebd4]/60">
              {service.flyer_url && (
                <div className="mb-4 max-w-[220px] overflow-hidden rounded-md"><FlyerImage src={service.flyer_url} alt={`Flyer ${serviceTitle(service)}`} zoomable /></div>
              )}
              <h3 className="text-[1.1875rem] font-bold tracking-[-0.03em] text-navy">{serviceTitle(service)}</h3>
              <p className="eyebrow-c14 mt-2">{formatServiceDate(service.service_date)}</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-700"><Clock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />{formatTimeRange(service)}</p>
              <p className="mt-1 flex items-start gap-2 text-sm text-slate-700">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="break-words">{service.location}</span>
              </p>
              {service.host_family && <p className="mt-1 pl-6 text-sm text-slate-600">Atas nama {service.host_family}</p>}
              {lead.length > 0 && (
                <dl className="mt-4 space-y-1.5 border-t border-navy/[0.06] pt-4">
                  {lead.map((role) => (
                    <div key={`${role.section ?? ""}-${role.role}`} className="text-sm">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{role.role}</dt>
                      <dd className="break-words font-semibold text-navy">{role.names.join(", ")}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {service.notes && <p className="mt-3 whitespace-pre-line break-words text-sm text-slate-600">{service.notes}</p>}
              {people.length > 0 && (
                <details className="group mt-4 border-t border-navy/[0.06] pt-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-navy [&::-webkit-details-marker]:hidden">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    {lead.length > 0 ? "Petugas lainnya" : "Lihat semua petugas"} ({people.length})
                    <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                  </summary>
                  <dl className="mt-2 space-y-2 text-sm">
                    {people.map((role, index) => {
                      const header = role.section && role.section !== people[index - 1]?.section ? role.section : null;
                      return (
                        <div key={`${role.section ?? ""}-${role.role}`}>
                          {header && <p className="mt-3 text-xs font-bold uppercase tracking-wider text-sabbath-700">{header}</p>}
                          <dt className="text-slate-500">{role.role}</dt>
                          <dd className="break-words font-medium text-navy">
                            {role.names.length > 1 ? (
                              <ol className="list-decimal pl-5">{role.names.map((name, index) => <li key={index}>{name}</li>)}</ol>
                            ) : role.names[0]}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
