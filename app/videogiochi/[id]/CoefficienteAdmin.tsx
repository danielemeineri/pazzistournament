
"use client";

import { useState, useTransition } from "react";
import { ricalcolaCoefficientiVideogioco } from "./coefficiente-actions";

type RisultatoRicalcolo = {
  totaleTornei: number;
  aggiornati: number;
  saltati: number;
  squadreElaborate: number;
  eventiRegistrati: number;
  squadreSenzaNazione: string[];
  errori: {
    torneoId: number;
    torneoNome: string;
    messaggio: string;
  }[];
};

export default function CoefficienteAdmin({
  videogiocoId,
  videogiocoNome,
}: {
  videogiocoId: number;
  videogiocoNome: string;
}) {
  const [inCorso, startTransition] = useTransition();
  const [risultato, setRisultato] =
    useState<RisultatoRicalcolo | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  function avviaRicalcolo() {
    const conferma = window.confirm(
      `Vuoi ricalcolare tutti i coefficienti nazionali dei tornei di ${videogiocoNome}?\n\nI risultati precedenti di questo videogioco verranno ricostruiti dai dati attuali dei tornei.`
    );

    if (!conferma) return;

    setRisultato(null);
    setErrore(null);

    startTransition(async () => {
      try {
        const dati = await ricalcolaCoefficientiVideogioco(
          videogiocoId
        );

        setRisultato(dati);
      } catch (errore) {
        setErrore(
          errore instanceof Error
            ? errore.message
            : "Errore durante il ricalcolo."
        );
      }
    });
  }

  return (
    <section className="mb-12 rounded-[2rem] border border-amber-200/20 bg-gradient-to-br from-[#172940] to-[#0b1527] p-5 shadow-2xl sm:p-8">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[.25em] text-amber-200/70">
            Gestione amministratore
          </p>

          <h2 className="mt-2 text-2xl font-black text-white">
            Coefficienti nazionali
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Ricostruisci i punteggi di tutte le competizioni
            associate a questo videogioco, utilizzando i risultati
            e i vincitori attualmente registrati.
          </p>
        </div>

        <button
          type="button"
          onClick={avviaRicalcolo}
          disabled={inCorso}
          className="shrink-0 rounded-xl bg-gradient-to-r from-[#f2d6a2] to-[#d7a85b] px-6 py-4 font-black text-[#152034] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {inCorso
            ? "⏳ Ricalcolo in corso..."
            : "🔄 Ricalcola coefficienti"}
        </button>
      </div>

      {errore && (
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {errore}
        </div>
      )}

      {risultato && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-5">
          <h3 className="text-lg font-black text-amber-100">
            Ricalcolo completato
          </h3>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-white/5 p-4">
              <p className="text-xs text-slate-400">Tornei aggiornati</p>
              <p className="mt-1 text-2xl font-black text-white">
                {risultato.aggiornati}
              </p>
            </div>

            <div className="rounded-xl bg-white/5 p-4">
              <p className="text-xs text-slate-400">Tornei totali</p>
              <p className="mt-1 text-2xl font-black text-white">
                {risultato.totaleTornei}
              </p>
            </div>

            <div className="rounded-xl bg-white/5 p-4">
              <p className="text-xs text-slate-400">Squadre elaborate</p>
              <p className="mt-1 text-2xl font-black text-white">
                {risultato.squadreElaborate}
              </p>
            </div>

            <div className="rounded-xl bg-white/5 p-4">
              <p className="text-xs text-slate-400">Eventi registrati</p>
              <p className="mt-1 text-2xl font-black text-white">
                {risultato.eventiRegistrati}
              </p>
            </div>
          </div>

          {risultato.saltati > 0 && (
            <p className="mt-4 text-sm text-amber-200">
              Tornei saltati: {risultato.saltati}
            </p>
          )}

          {risultato.squadreSenzaNazione.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4">
              <p className="font-bold text-amber-200">
                Squadre senza nazione
              </p>
              <p className="mt-2 text-sm text-slate-300">
                {risultato.squadreSenzaNazione.join(", ")}
              </p>
            </div>
          )}

          {risultato.errori.length > 0 && (
            <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
              <p className="font-bold text-red-300">
                Errori durante il ricalcolo
              </p>

              <ul className="mt-3 space-y-2 text-sm text-red-200">
                {risultato.errori.map((errore) => (
                  <li key={errore.torneoId}>
                    <strong>{errore.torneoNome}:</strong>{" "}
                    {errore.messaggio}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
