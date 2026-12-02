"use client";

import Link from "next/link";
import { useState } from "react";
import { puntiPerPartita, type ConfrontoPerGioco } from "@/lib/statistiche/confronti-allenatori";

const media = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const differenzaReti = new Intl.NumberFormat("it-IT", { signDisplay: "exceptZero" });

export default function ConfrontoAllenatoriSquadra({ giochi }: { giochi: ConfrontoPerGioco[] }) {
  const [selezionato, setSelezionato] = useState(giochi[0]?.chiave ?? "");
  const gioco = giochi.find((item) => item.chiave === selezionato) ?? giochi[0];

  return (
    <section id="confronto-allenatori" className="mt-16 scroll-mt-20 rounded-3xl border border-white/10 bg-[#0d1320] p-5 sm:p-8">
      <h2 className="text-2xl font-black text-white sm:text-3xl">Stessa squadra, allenatore diverso</h2>
      {gioco ? (
        <>
          <label htmlFor="videogioco-confronto" className="mt-5 block text-sm font-bold text-slate-300">Videogioco</label>
          <select
            id="videogioco-confronto"
            value={gioco.chiave}
            onChange={(event) => setSelezionato(event.target.value)}
            className="mt-2 max-w-full rounded-xl border border-white/20 bg-slate-900 px-3 py-2 text-white"
          >
            {giochi.map((item) => <option key={item.chiave} value={item.chiave}>{item.nome}</option>)}
          </select>
          {gioco.allenatori.length === 1 && <p className="mt-3 text-sm text-slate-400">Una sola persona ha partite registrate con questa squadra nel videogioco selezionato.</p>}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="text-slate-400">
                <tr>{["Allenatore", "Partite", "Punti / partita", "Differenza reti"].map((titolo) => <th key={titolo} scope="col" className="px-2 py-2">{titolo}</th>)}</tr>
              </thead>
              <tbody>
                {gioco.allenatori.map((riga) => (
                  <tr key={riga.allenatore.id} className="border-t border-white/10">
                    <th scope="row" className="px-2 py-3"><Link href={`/partecipanti/${riga.allenatore.id}`} className="text-amber-200 hover:underline">{riga.allenatore.nome}</Link></th>
                    <td className="px-2 py-3">{riga.partite}</td>
                    <td className="px-2 py-3">{media.format(puntiPerPartita(riga))}</td>
                    <td className="px-2 py-3">{differenzaReti.format(riga.differenzaReti)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-400">Ordine per punti a partita e differenza reti. I punti si basano sul risultato nei tempi di gioco.</p>
        </>
      ) : <p className="mt-4 text-slate-300">Non ci sono partite concluse con uno storico allenatori per questa squadra.</p>}
    </section>
  );
}
