import React from "react";
import { ChevronDown, Clock, MapPin, Users } from "lucide-react";
import { formatServiceDate, formatTimeRange, leadRoles, otherRoles, serviceTitle, type WorshipService } from "@/lib/worship/services";
import { FlyerImage } from "@/components/sections/FlyerImage";

/** Who serves at upcoming services. Long rosters stay folded behind a native <details> so the page stays short. */
export function WorshipScheduleSection({ services }: { services: WorshipService[] }) {
  if (services.length === 0) return null;
  return (
    <section aria-labelledby="jadwal-pelayanan" data-testid="worship-schedule" className="border-b border-navy/10 pb-10">
      <h2 id="jadwal-pelayanan" className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Jadwal Pelayanan Ibadah</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">Petugas ibadah dua minggu ke depan dan jadwal lain yang diumumkan.</p>
      <ul className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => {
          const lead = leadRoles(service);
          // The full list leaves out the lead people shown above, so nobody appears twice.
          const people = otherRoles(service);
          return (
            <li key={service.id} id={`ibadah-${service.id}`}
              className="card-surface flex scroll-mt-40 flex-col overflow-hidden rounded-2xl p-5 target:ring-2 target:ring-sabbath-400 sm:p-6">
              {service.flyer_url && (
                <div className="-mx-5 -mt-5 mb-4 sm:-mx-6 sm:-mt-6"><FlyerImage src={service.flyer_url} alt={`Flyer ${serviceTitle(service)}`} zoomable /></div>
              )}
              <span className="chip self-start !bg-navy-50 text-navy">{serviceTitle(service)}</span>
              <p className="mt-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-sabbath-700">{formatServiceDate(service.service_date)}</p>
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
