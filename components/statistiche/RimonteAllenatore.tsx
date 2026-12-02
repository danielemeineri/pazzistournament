import Link from "next/link";
import { minutoGol } from "@/lib/statistiche/andamento-partita";
import type { DettaglioRimonte } from "@/lib/statistiche/rimonte-partecipante";

export default function RimonteAllenatore({ dati }: { dati: DettaglioRimonte }) {
  return (
    <section id="rimonte" className="mb-8 scroll-mt-28 rounded-3xl border border-white/10 bg-[#0d1320] p-5 sm:p-8">
      <h2 className="text-2xl font-black text-white">Rimonte e vantaggi persi</h2>
      <p className="mt-2 text-sm text-slate-400">Partite con una cronologia dei gol coerente con il risultato nei tempi di gioco.</p>
      {dati.primoGolSubito + dati.primoGolSegnato === 0 ? (
        <p className="mt-5 text-slate-300">Nessuna partita con un primo gol verificabile.</p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-white/5 p-4">
            <h3 className="font-bold text-amber-200">Dopo aver subito il primo gol</h3>
            <p className="mt-2 text-sm text-slate-300">{dati.primoGolSubito} partite · {dati.pareggiRecuperati} pareggiate · {dati.vittorieRecuperate} vinte</p>
          </div>
          <div className="rounded-2xl bg-white/5 p-4">
            <h3 className="font-bold text-amber-200">Dopo aver segnato il primo gol</h3>
            <p className="mt-2 text-sm text-slate-300">{dati.primoGolSegnato} partite · {dati.pareggiDopoVantaggio} pareggiate · {dati.sconfitteDopoVantaggio} perse</p>
          </div>
          {[
            { titolo: "Rimonta vinta più grande", gara: dati.maggiore },
            { titolo: "Rimonta vinta più tardiva", gara: dati.tardiva },
          ].map(({ titolo, gara }) => gara && (
            <Link key={titolo} href={`/tornei/${gara.torneoId}/partite/${gara.id}`} className="rounded-2xl border border-amber-300/20 p-4 transition hover:bg-amber-300/10">
              <h3 className="font-bold text-amber-200">{titolo}</h3>
              <p className="mt-2 text-sm text-slate-300">{gara.punteggioPrima} → {gara.risultato} · Gol decisivo al {minutoGol(gara.golDecisivo)}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
