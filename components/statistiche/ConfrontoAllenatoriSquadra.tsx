"use client";

import Link from "next/link";
import { useState } from "react";
import { puntiPerPartita, type ConfrontoPerGioco } from "@/lib/statistiche/confronti-allenatori";

const media = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const differenzaReti = new Intl.NumberFormat("it-IT", { signDisplay: "exceptZero" });

type Voce = { nome: string; valore: number };
const percentuale = new Intl.NumberFormat("it-IT", { style: "percent", maximumFractionDigits: 1 });

function Torta({ titolo, voci, colori, unita }: { titolo: string; voci: Voce[]; colori: string[]; unita: string }) {
  const totale = voci.reduce((somma, voce) => somma + voce.valore, 0);
  let fine = 0;
  const settori = voci.map(({ valore }, i) => {
    const inizio = fine;
    fine += totale ? valore / totale * 100 : 0;
    return `${colori[i]} ${inizio}% ${fine}%`;
  });

  return (
    <figure className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <figcaption className="font-bold text-white">{titolo}</figcaption>
      {totale > 0 ? <>
        <div aria-hidden="true" className="mx-auto my-6 h-28 w-32 rounded-[50%] shadow-[0_6px_0_#263346,0_12px_18px_#0006]"
          style={{ background: `linear-gradient(155deg,#ffffff22,transparent 55%,#0002), conic-gradient(${settori.join(", ")})` }} />
        <p className="mb-2 text-sm text-slate-400">{totale} {unita}</p>
        <ul className="space-y-1 text-sm">
          {voci.map(({ nome, valore }, i) => <li key={i} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: colori[i] }} />
            <span>{nome}</span><span className="ml-auto whitespace-nowrap tabular-nums">{valore} · {percentuale.format(valore / totale)}</span>
          </li>)}
        </ul>
      </> : <p className="mt-3 text-sm text-slate-400">Nessun gol segnato nelle partite concluse.</p>}
    </figure>
  );
}

export default function ConfrontoAllenatoriSquadra({ giochi, gol }: { giochi: ConfrontoPerGioco[]; gol: Voce[] }) {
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
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {gioco.allenatori.map((riga) => (
              <Torta key={riga.allenatore.id} titolo={riga.allenatore.nome} unita="partite"
                colori={["#34d399", "#fbbf24", "#fb7185"]}
                voci={[{ nome: "Vittorie", valore: riga.vittorie }, { nome: "Pareggi", valore: riga.pareggi }, { nome: "Sconfitte", valore: riga.sconfitte }]} />
            ))}
          </div>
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
      <div className="mt-6 max-w-xl">
        <Torta titolo="Gol segnati per videogioco" voci={gol} unita="gol complessivi"
          colori={gol.map((_, i) => `hsl(${(195 + i * 137.5) % 360} 75% 62%)`)} />
      </div>
    </section>
  );
}
