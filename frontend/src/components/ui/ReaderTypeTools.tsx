"use client";

import { useEffect, useState } from "react";

const SIZES = [1, 1.125, 1.25, 1.375];
const KEY = "rinegetan-reader-size";

/**
 * C14 reader type tools: smaller / larger text for the reading column, remembered on this device.
 * Sets --reader-size on the element with the given id; the article reads it as its font size.
 */
export function ReaderTypeTools({ target }: { target: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    let saved = 0;
    try {
      saved = Number(window.localStorage.getItem(KEY));
    } catch {
      // Storage refused (privacy settings, a throwing getter): keep the default size.
    }
    // Reading a stored preference after mount keeps server and client markup identical.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved > 0 && saved < SIZES.length) setStep(saved);
  }, []);

  useEffect(() => {
    document.getElementById(target)?.style.setProperty("--reader-size", `${SIZES[step]}rem`);
    try {
      window.localStorage.setItem(KEY, String(step));
    } catch {
      // Private mode or full storage: the size still applies for this visit.
    }
  }, [step, target]);

  const button = "flex h-11 min-w-11 items-center justify-center rounded-full border border-navy/20 px-3 font-bold text-navy hover:bg-[#efece4] disabled:opacity-40";
  return (
    <div role="group" aria-label="Ukuran teks" className="flex items-center gap-2">
      <button type="button" className={`${button} text-sm`} onClick={() => setStep(step - 1)} disabled={step === 0} aria-label="Perkecil teks">A−</button>
      <button type="button" className={`${button} text-lg`} onClick={() => setStep(step + 1)} disabled={step === SIZES.length - 1} aria-label="Perbesar teks">A+</button>
    </div>
  );
}
