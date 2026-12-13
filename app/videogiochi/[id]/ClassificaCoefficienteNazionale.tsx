
import { prisma } from "@/lib/prisma";

type SquadraClassifica = {
  id: number;
  nome: string;
  punti: number;
  tornei: {
    id: number;
    nome: string;
    anno: number;
    punti: number;
    eventi: {
      descrizione: string;
      punti: number;
    }[];
  }[];
};

type NazioneClassifica = {
  nome: string;
  squadre: Map<number, SquadraClassifica>;
};

type RigaClassificaAnnuale = {
  nome: string;
  squadre: SquadraClassifica[];
  puntiTotali: number;
  numeroSquadre: number;
  coefficiente: number;
};

type NazioneStorica = {
  nome: string;
  coefficientiAnnuali: Map<number, number>;
  coefficienteStorico: number;
};

export default async function ClassificaCoefficienteNazionale({
  videogiocoId,
}: {
  videogiocoId: number;
}) {
  const partecipazioni =
    await prisma.partecipazioneCoefficienteNazione.findMany({
      where: {
        videogiocoId,
      },
      include: {
        squadra: {
          select: {
            id: true,
            nome: true,
          },
        },
        torneo: {
          select: {
            id: true,
            nome: true,
            anno: true,
          },
        },
        voci: {
          select: {
            tipo: true,
            punti: true,
            descrizione: true,
          },
        },
      },
      orderBy: [{ anno: "desc" }, { id: "asc" }],
    });

  if (partecipazioni.length === 0) {
    return (
      <section className="mb-14 overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#14263e] to-[#0b1527] p-6 shadow-2xl sm:p-8">
        <div className="border-l-2 border-amber-200/70 pl-5">
          <p className="text-xs font-black uppercase tracking-[.25em] text-amber-200/70">
            Ranking internazionale
          </p>
          <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
            Coefficiente nazioni
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Non sono ancora presenti coefficienti per questo
            videogioco. L'amministratore può avviare il
            ricalcolo per elaborare le competizioni storiche.
          </p>
        </div>
      </section>
    );
  }

  // Raggruppamento dei dati per anno e nazione.
  const anni = new Map<number, Map<string, NazioneClassifica>>();

  for (const partecipazione of partecipazioni) {
    const nazioneOriginale =
      partecipazione.nazione?.trim() || null;

    // Le squadre senza nazione vengono escluse dalla classifica.
    if (!nazioneOriginale) continue;

    const chiaveNazione = nazioneOriginale.toLocaleLowerCase("it");
    const anno = partecipazione.anno;

    if (!anni.has(anno)) {
      anni.set(anno, new Map());
    }

    const nazioni = anni.get(anno)!;

    if (!nazioni.has(chiaveNazione)) {
      nazioni.set(chiaveNazione, {
        nome: nazioneOriginale,
        squadre: new Map(),
      });
    }

    const nazione = nazioni.get(chiaveNazione)!;
    const squadraId = partecipazione.squadraId;

    if (!nazione.squadre.has(squadraId)) {
      nazione.squadre.set(squadraId, {
        id: squadraId,
        nome: partecipazione.squadra.nome,
        punti: 0,
        tornei: [],
      });
    }

    const squadra = nazione.squadre.get(squadraId)!;

    const puntiTorneo = partecipazione.voci.reduce(
      (totale, voce) => totale + voce.punti,
      0
    );

    squadra.punti += puntiTorneo;

    squadra.tornei.push({
      id: partecipazione.torneo.id,
      nome: partecipazione.torneo.nome,
      anno: partecipazione.torneo.anno,
      punti: puntiTorneo,
      eventi: partecipazione.voci.map((voce) => ({
        descrizione: voce.descrizione,
        punti: voce.punti,
      })),
    });
  }

  const anniOrdinati = Array.from(anni.entries()).sort(
    (a, b) => b[0] - a[0]
  );

  const anniConNazioni = anniOrdinati.filter(
    ([, nazioni]) => nazioni.size > 0
  );

  if (anniConNazioni.length === 0) {
    return (
      <section className="mb-14 rounded-[2rem] border border-white/10 bg-[#101c30] p-6">
        <h2 className="text-2xl font-black text-white">
          Coefficiente nazioni
        </h2>
        <p className="mt-3 text-sm text-slate-400">
          I dati sono stati elaborati, ma non ci sono squadre
          con una nazione assegnata.
        </p>
      </section>
    );
  }

  // Calcolo delle classifiche annuali.
  const classificheAnnuali: {
    anno: number;
    classifica: RigaClassificaAnnuale[];
  }[] = anniConNazioni.map(([anno, nazioni]) => {
    const classifica = Array.from(nazioni.values())
      .map((nazione) => {
        const squadre = Array.from(nazione.squadre.values());

        const puntiTotali = squadre.reduce(
          (totale, squadra) => totale + squadra.punti,
          0
        );

        const numeroSquadre = squadre.length;

        const coefficiente =
          numeroSquadre > 0 ? puntiTotali / numeroSquadre : 0;

        return {
          nome: nazione.nome,
          squadre,
          puntiTotali,
          numeroSquadre,
          coefficiente,
        };
      })
      .sort(
        (a, b) =>
          b.coefficiente - a.coefficiente ||
          b.puntiTotali - a.puntiTotali ||
          a.nome.localeCompare(b.nome, "it")
      );

    return { anno, classifica };
  });

  // Calcolo della classifica storica:
  // somma dei coefficienti annuali di ogni nazione.
  const nazioniStoriche = new Map<string, NazioneStorica>();

  for (const { anno, classifica } of classificheAnnuali) {
    for (const nazione of classifica) {
      const chiave = nazione.nome.toLocaleLowerCase("it");

      if (!nazioniStoriche.has(chiave)) {
        nazioniStoriche.set(chiave, {
          nome: nazione.nome,
          coefficientiAnnuali: new Map(),
          coefficienteStorico: 0,
        });
      }

      const storica = nazioniStoriche.get(chiave)!;

      storica.coefficientiAnnuali.set(
        anno,
        nazione.coefficiente
      );

      storica.coefficienteStorico += nazione.coefficiente;
    }
  }

  const classificaStorica = Array.from(
    nazioniStoriche.values()
  ).sort(
    (a, b) =>
      b.coefficienteStorico - a.coefficienteStorico ||
      a.nome.localeCompare(b.nome, "it")
  );

  // Gli anni vengono mostrati in ordine cronologico nella tabella storica.
  const anniStorici = classificheAnnuali
    .map((elemento) => elemento.anno)
    .sort((a, b) => a - b);

  return (
    <section className="mb-16">
      <div className="mb-7 border-l-2 border-amber-200/70 pl-5">
        <p className="text-xs font-black uppercase tracking-[.25em] text-amber-200/70">
          Ranking internazionale
        </p>

        <h2 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
          Coefficiente nazioni
        </h2>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
          Classifica delle nazioni basata sui risultati
          ottenuti dai rispettivi club nelle competizioni
          internazionali di questo videogioco.
        </p>
      </div>

      {/* CLASSIFICA STORICA */}
      <div className="mb-8 overflow-hidden rounded-[1.7rem] border border-amber-200/20 bg-gradient-to-br from-[#182c46] to-[#0b1527] shadow-2xl">
        <div className="border-b border-white/10 p-5 sm:p-6">
          <p className="text-xs font-black uppercase tracking-[.2em] text-amber-200/70">
            Ranking generale
          </p>

          <h3 className="mt-1 text-2xl font-black text-white sm:text-3xl">
            Classifica storica
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Somma dei coefficienti annuali di tutti gli anni
            disponibili. La posizione dipende dal coefficiente
            storico complessivo.
          </p>
        </div>

        <div className="overflow-x-auto p-4 sm:p-6">
          <table className="w-full min-w-max border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-black uppercase tracking-[.13em] text-slate-500">
                <th className="px-3 py-4 text-left">Pos.</th>
                <th className="px-3 py-4 text-left">Nazione</th>

                {anniStorici.map((anno) => (
                  <th
                    key={anno}
                    className="px-3 py-4 text-right"
                  >
                    {anno}
                  </th>
                ))}

                <th className="px-4 py-4 text-right text-amber-200">
                  Storico
                </th>
              </tr>
            </thead>

            <tbody>
              {classificaStorica.map((nazione, indice) => (
                <tr
                  key={nazione.nome}
                  className="border-b border-white/[0.06] transition hover:bg-white/[0.04]"
                >
                  <td className="px-3 py-4">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-black ${
                        indice === 0
                          ? "bg-amber-200 text-[#17263b]"
                          : indice === 1
                            ? "bg-slate-300 text-[#17263b]"
                            : indice === 2
                              ? "bg-amber-700/80 text-white"
                              : "bg-white/5 text-slate-300"
                      }`}
                    >
                      {indice + 1}
                    </span>
                  </td>

                  <td className="px-3 py-4 font-bold text-white">
                    {nazione.nome}
                  </td>

                  {anniStorici.map((anno) => {
                    const coefficiente =
                      nazione.coefficientiAnnuali.get(anno);

                    return (
                      <td
                        key={anno}
                        className="px-3 py-4 text-right tabular-nums text-slate-300"
                      >
                        {coefficiente !== undefined
                          ? coefficiente.toFixed(2)
                          : "—"}
                      </td>
                    );
                  })}

                  <td className="px-4 py-4 text-right">
                    <span className="text-lg font-black tabular-nums text-amber-200">
                      {nazione.coefficienteStorico.toFixed(2)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-white/10 px-5 py-4 sm:px-6">
          <p className="text-xs leading-5 text-slate-500">
            Coefficiente storico = somma dei coefficienti
            annuali. Il trattino indica che la nazione non ha
            partecipato in quell'anno.
          </p>
        </div>
      </div>

      {/* CLASSIFICHE ANNUALI */}
      <div className="mb-5">
        <h3 className="text-xl font-black text-white">
          Classifiche annuali
        </h3>
        <p className="mt-1 text-sm text-slate-400">
          Consulta i risultati e il dettaglio dei punti di
          ogni singola stagione.
        </p>
      </div>

      <div className="space-y-6">
        {classificheAnnuali.map(
          ({ anno, classifica }, indiceAnno) => (
            <details
              key={anno}
              open={indiceAnno === 0}
              className="group overflow-hidden rounded-[1.7rem] border border-white/10 bg-gradient-to-br from-[#14263e] to-[#0b1527] shadow-xl"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 p-5 transition hover:bg-white/[0.03] sm:p-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.2em] text-amber-200/60">
                    Classifica annuale
                  </p>
                  <h3 className="mt-1 text-3xl font-black text-white">
                    {anno}
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-slate-300">
                    {classifica.length} nazioni
                  </span>
                  <span className="text-xl text-amber-200 transition-transform group-open:rotate-180">
                    ⌄
                  </span>
                </div>
              </summary>

              <div className="border-t border-white/10 p-4 sm:p-6">
                <div className="mb-5 hidden grid-cols-[55px_minmax(0,1fr)_100px_100px_120px] gap-3 px-4 text-[10px] font-black uppercase tracking-[.15em] text-slate-500 md:grid">
                  <span>Pos.</span>
                  <span>Nazione</span>
                  <span className="text-right">Punti</span>
                  <span className="text-right">Squadre</span>
                  <span className="text-right">Coefficiente</span>
                </div>

                <div className="space-y-3">
                  {classifica.map((nazione, indice) => (
                    <details
                      key={nazione.nome}
                      className="overflow-hidden rounded-2xl border border-white/10 bg-black/20"
                    >
                      <summary className="grid cursor-pointer list-none grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-3 p-4 transition hover:bg-white/[0.04] md:grid-cols-[55px_minmax(0,1fr)_100px_100px_120px]">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-sm font-black text-amber-200">
                          {indice + 1}
                        </span>

                        <span className="min-w-0">
                          <span className="block truncate font-bold text-white">
                            {nazione.nome}
                          </span>
                          <span className="mt-1 block text-xs text-slate-500 md:hidden">
                            {nazione.numeroSquadre} squadre ·{" "}
                            {nazione.puntiTotali} punti
                          </span>
                        </span>

                        <span className="text-right md:hidden">
                          <span className="block text-lg font-black text-amber-200">
                            {nazione.coefficiente.toFixed(2)}
                          </span>
                          <span className="text-[9px] uppercase tracking-wider text-slate-500">
                            Coeff.
                          </span>
                        </span>

                        <span className="hidden text-right font-bold text-slate-200 md:block">
                          {nazione.puntiTotali}
                        </span>

                        <span className="hidden text-right text-slate-300 md:block">
                          {nazione.numeroSquadre}
                        </span>

                        <span className="hidden text-right text-xl font-black text-amber-200 md:block">
                          {nazione.coefficiente.toFixed(2)}
                        </span>
                      </summary>

                      <div className="border-t border-white/10 bg-[#091323]/70 p-4 sm:p-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-black text-amber-100">
                            Squadre e competizioni
                          </h4>
                          <span className="text-xs text-slate-500">
                            {nazione.puntiTotali} punti complessivi
                          </span>
                        </div>

                        <div className="space-y-4">
                          {nazione.squadre
                            .sort(
                              (a, b) =>
                                b.punti - a.punti ||
                                a.nome.localeCompare(b.nome, "it")
                            )
                            .map((squadra) => (
                              <div
                                key={squadra.id}
                                className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-bold text-white">
                                    {squadra.nome}
                                  </span>
                                  <span className="font-black text-amber-200">
                                    {squadra.punti} pt
                                  </span>
                                </div>

                                <div className="mt-3 space-y-3">
                                  {squadra.tornei
                                    .sort(
                                      (a, b) =>
                                        a.nome.localeCompare(b.nome, "it")
                                    )
                                    .map((torneo, indiceTorneo) => (
                                      <div
                                        key={`${torneo.id}-${indiceTorneo}`}
                                        className="border-l border-amber-200/30 pl-3"
                                      >
                                        <div className="flex flex-wrap justify-between gap-2 text-sm">
                                          <span className="text-slate-300">
                                            {torneo.nome}
                                          </span>
                                          <span className="font-bold text-slate-200">
                                            {torneo.punti} pt
                                          </span>
                                        </div>

                                        {torneo.eventi.length > 0 ? (
                                          <ul className="mt-2 space-y-1">
                                            {torneo.eventi.map(
                                              (evento, indiceEvento) => (
                                                <li
                                                  key={`${torneo.id}-${indiceEvento}`}
                                                  className="flex justify-between gap-3 text-xs text-slate-500"
                                                >
                                                  <span>
                                                    {evento.descrizione}
                                                  </span>
                                                  <span className="shrink-0 text-slate-400">
                                                    +{evento.punti}
                                                  </span>
                                                </li>
                                              )
                                            )}
                                          </ul>
                                        ) : (
                                          <p className="mt-2 text-xs text-slate-500">
                                            Nessun punto ottenuto.
                                          </p>
                                        )}
                                      </div>
                                    ))}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    </details>
                  ))}
                </div>

                <p className="mt-5 text-xs leading-5 text-slate-500">
                  Coefficiente = punti complessivi della nazione
                  divisi per il numero di squadre distinte
                  partecipanti nell'anno.
                </p>
              </div>
            </details>
          )
        )}
      </div>
    </section>
  );
}
