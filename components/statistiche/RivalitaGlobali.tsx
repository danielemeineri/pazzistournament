import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { calcolaRivalita } from "@/lib/statistiche/rivalita-allenatori";
import { normalizzaNomeVideogioco } from "@/lib/statistiche/confronti-allenatori";

export default async function RivalitaGlobali() {
  const [allenatori, tornei, giochi] = await Promise.all([
    prisma.partecipante.findMany({ select: { id: true, nome: true } }),
    prisma.torneo.findMany({
      orderBy: [{ anno: "desc" }, { id: "desc" }],
      select: {
        id: true, nome: true, anno: true, andataRitorno: true, videogioco: true,
        gioco: { select: { id: true, nome: true } },
        partecipazioni: { select: { squadraId: true, partecipanteId: true } },
        trofei: { where: { tipo: "VINCITORE_TORNEO" }, select: { squadraVincitriceId: true } },
        partite: {
          select: {
            id: true, NumeroGara: true, dataPartita: true, Completata: true, Fase: true,
            SquadraCasaId: true, SquadraOspiteId: true, GolCasa: true, GolOspite: true,
            AiRigori: true, RigoriCasa: true, RigoriOspite: true, gironeId: true,
            sostitutoCasaId: true, sostitutoOspiteId: true,
          },
        },
      },
    }),
    prisma.videogioco.findMany({ select: { id: true, nome: true } }),
  ]);
  const duelli = calcolaRivalita(allenatori, tornei, new Map(giochi.map((gioco) => [normalizzaNomeVideogioco(gioco.nome), gioco])));

  return (
    <section id="rivalita-allenatori" className="mb-20 scroll-mt-24">
      <h2 className="text-3xl font-black tracking-tight sm:text-4xl">Rivalità tra allenatori</h2>
      <p className="mb-6 mt-2 max-w-2xl text-sm text-slate-400">Il bilancio segue il risultato nei tempi di gioco. I rigori contano per il verdetto del turno. Nei doppi confronti il verdetto è attribuito agli allenatori del ritorno.</p>
      {duelli.length === 0 && <p className="text-slate-300">Servono almeno due allenatori per confrontare una rivalità.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {duelli.map(({ chiave, a, b, totale, perGioco, finali, eliminazioni }) => (
          <details key={chiave} className="self-start rounded-3xl border border-white/10 bg-[#0d1320] p-5">
            <summary className="cursor-pointer">
              <span className="ml-2 font-black text-amber-200">{a.nome} – {b.nome}</span>
              <span className="mt-2 block text-sm text-slate-300">
                {totale.partite} partite · {totale.vittorie} vinte da {a.nome} · {totale.pareggi} pareggi · {totale.sconfitte} vinte da {b.nome}
              </span>
            </summary>
            {totale.partite > 0 && (
              <>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm tabular-nums">
                    <caption className="mb-2 text-left font-bold text-white">Bilancio per videogioco</caption>
                    <thead className="text-slate-400">
                      <tr>{["Videogioco", `Vinte da ${a.nome}`, "Pareggi", `Vinte da ${b.nome}`].map((testo) => <th key={testo} scope="col" className="px-2 py-2">{testo}</th>)}</tr>
                    </thead>
                    <tbody>
                      {[...perGioco].sort(([, x], [, y]) => y.bilancio.partite - x.bilancio.partite || x.nome.localeCompare(y.nome, "it")).map(([giocoId, { nome, bilancio }]) => (
                        <tr key={giocoId} className="border-t border-white/10">
                          <th scope="row" className="px-2 py-2">{nome}</th>
                          <td className="px-2">{bilancio.vittorie}</td>
                          <td className="px-2">{bilancio.pareggi}</td>
                          <td className="px-2">{bilancio.sconfitte}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-4 text-sm font-bold text-amber-200">
                  {finali.length} {finali.length === 1 ? "finale" : "finali"} · Eliminazioni inflitte da {a.nome} {eliminazioni.filter((gara) => gara.vincitoreId === a.id).length} · da {b.nome} {eliminazioni.filter((gara) => gara.vincitoreId === b.id).length}
                </p>
                <ul className="mt-2 space-y-2 text-sm text-slate-300">
                  {[...eliminazioni, ...finali.filter((gara) => gara.vincitoreId === null)].map((gara) => (
                    <li key={gara.partitaId}>
                      <Link href={`/tornei/${gara.torneoId}/partite/${gara.partitaId}`} className="hover:text-amber-200 hover:underline">
                        {gara.torneo} · {gara.fase}
                        {gara.vincitoreId !== null && ` · ${gara.vincitoreId === a.id ? a.nome : b.nome} ${gara.fase === "Finale" ? "campione" : "qualificato"}`}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </details>
        ))}
      </div>
    </section>
  );
}
