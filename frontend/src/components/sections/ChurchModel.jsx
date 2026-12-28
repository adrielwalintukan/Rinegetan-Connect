/* eslint-disable @next/next/no-img-element -- the fallback photo comes from Banner & Halaman. */
"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const TOOLS = [
    { op: "left", label: "Putar kiri", icon: <ChevronLeft className="h-5 w-5" aria-hidden="true" /> },
    { op: "out", label: "Perkecil", icon: "−" },
    { op: "reset", label: null, icon: "Depan" },
    { op: "in", label: "Perbesar", icon: "+" },
    { op: "right", label: "Putar kanan", icon: <ChevronRight className="h-5 w-5" aria-hidden="true" /> },
];

/**
 * Photo-referenced church exterior in 3D. three.js loads only when the stage comes within 480px of the viewport;
 * without WebGL (or if loading fails) the stage shows the visit photo instead.
 * @param {{ photo: { src: string, alt: string, fit: string } }} props
 */
export function ChurchModel({ photo }) {
    const stage = useRef(null);
    const canvas = useRef(null);
    const operate = useRef(null);
    const [state, setState] = useState("idle"); // idle | ready | failed

    useEffect(() => {
        let model = null;
        let cancelled = false;
        const watcher = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return;
                watcher.disconnect();
                Promise.all([import("three"), import("@/lib/church-model")])
                    .then(async ([three, { startModel }]) => {
                        if (cancelled) return;
                        model = await startModel(three, canvas.current);
                        if (cancelled) { model.dispose(); return; }
                        operate.current = model.operate;
                        setState("ready");
                    })
                    .catch(() => !cancelled && setState("failed"));
            },
            { rootMargin: "480px 0px" },
        );
        watcher.observe(stage.current);
        return () => {
            cancelled = true;
            watcher.disconnect();
            operate.current = null;
            model?.dispose();
        };
    }, []);

    if (state === "failed") {
        return (
            <div className="min-w-0 self-center">
                <img src={photo.src} alt={photo.alt} loading="lazy" className={`aspect-[1.14] w-full rounded-[14px] ${photo.fit}`} />
                <p className="mt-3 text-sm text-[#405569]">Perangkat ini tidak mendukung tampilan 3D. Gunakan Buka rute untuk melihat lokasi gereja.</p>
            </div>
        );
    }

    return (
        <div className="min-w-0 self-center" data-testid="church-model">
            <div ref={stage} className="overflow-hidden rounded-[14px] bg-[#efece6]">
                <canvas
                    ref={canvas}
                    tabIndex={0}
                    aria-label="Model 3D eksterior gereja, gunakan tombol panah untuk memutar"
                    className="block aspect-[1.14] w-full cursor-grab touch-pan-y bg-[#a1c2df] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
                />
                <div className="flex justify-center gap-[clamp(3px,2vw,12px)] py-1">
                    {TOOLS.map((tool) => (
                        <button
                            key={tool.op}
                            type="button"
                            aria-label={tool.label ?? undefined}
                            disabled={state !== "ready"}
                            onClick={() => operate.current?.(tool.op)}
                            className={`flex h-[46px] min-w-[45px] items-center justify-center rounded-full px-2 text-navy hover:bg-navy/5 disabled:opacity-40 ${tool.op === "reset" ? "text-sm font-bold" : "text-lg"}`}
                        >
                            {tool.icon}
                        </button>
                    ))}
                </div>
            </div>
            <p className="mt-3 text-sm text-[#405569]" aria-live="polite">
                {state === "ready"
                    ? "Geser untuk melihat depan dan sisi gereja. Rekonstruksi visual berdasarkan beberapa foto; ukuran merupakan perkiraan."
                    : "Memuat rekonstruksi eksterior gereja berdasarkan foto referensi."}
            </p>
        </div>
    );
}
