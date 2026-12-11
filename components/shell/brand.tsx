import Link from "next/link";
import { Meridian } from "@/components/console/meridian";

/** The Meridian mark + wordmark on the ceramic body. Links home; not a heading (each page owns its `<h1>`). */
export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 rounded-dna-control px-2 py-1" aria-label="Evolution Engine — go to Overview">
      <Meridian size={32} ringTone="graphite" node="graphite" tickTone="steel" />
      <span aria-hidden="true" className="flex flex-col leading-tight">
        <span className="text-dna-md font-semibold tracking-tight text-dna-on-ceramic">Evolution</span>
        <span className="text-[0.64rem] font-semibold tracking-[0.3em] text-dna-titanium-on-ceramic">ENGINE</span>
      </span>
    </Link>
  );
}
