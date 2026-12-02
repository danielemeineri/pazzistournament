import { prisma } from "@/lib/prisma";
import {
  aggiungiRisultato, fasciaSvantaggio, normalizzaNomeVideogioco,
  nuovoBilancio, puntiPerPartita, videogiocoTorneo,
} from "@/lib/statistiche/confronti-allenatori";

export default async function RendimentoDaSfavorito({ partecipanteId }: { partecipanteId: number }) {
  const [partite, giochi] = await Promise.all([
    prisma.partita.findMany({
      where: {
        Completata: true,
        GolCasa: { not: null },
        GolOspite: { not: null },
        SquadraCasaId: { not: null },
        SquadraOspiteId: { not: null },
        OR: [
          { sostitutoCasaId: partecipanteId },
          { sostitutoOspiteId: partecipanteId },
          { torneo: { partecipazioni: { some: { partecipanteId } } } },
        ],
      },
      select: {
        SquadraCasaId: true, SquadraOspiteId: true, GolCasa: true, GolOspite: true,
        sostitutoCasaId: true, sostitutoOspiteId: true,
        torneo: {
          select: {
            videogioco: true,
            gioco: { select: { id: true, nome: true } },
            partecipazioni: { where: { partecipanteId }, select: { squadraId: true } },
          },
        },
      },
    }),
    prisma.videogioco.findMany({
      select: {
        id: true, nome: true,
        valutazioniSquadre: { select: { squadraId: true, valutazione: true } },
      },
    }),
  ]);
  const giochiPerNome = new Map(giochi.map((gioco) => [normalizzaNomeVideogioco(gioco.nome), gioco]));
  const rating = new Map(giochi.flatMap((gioco) =>
    gioco.valutazioniSquadre.map((riga) => [`${gioco.id}:${riga.squadraId}`, riga.valutazione] as const)
  ));
  const fasce = [
    { nome: "1–3", bilancio: nuovoBilancio() },
    { nome: "4–7", bilancio: nuovoBilancio() },
    { nome: "8+", bilancio: nuovoBilancio() },
  ];
  let senzaRating = 0;

  for (const partita of partite) {
    const { SquadraCasaId: casa, SquadraOspiteId: ospite, GolCasa, GolOspite, torneo } = partita;
    if (casa === null || ospite === null || casa === ospite || GolCasa === null || GolOspite === null) continue;
    const allenaCasa = partita.sostitutoCasaId === null
      ? torneo.partecipazioni.some((p) => p.squadraId === casa) : partita.sostitutoCasaId === partecipanteId;
    const allenaOspite = partita.sostitutoOspiteId === null
      ? torneo.partecipazioni.some((p) => p.squadraId === ospite) : partita.sostitutoOspiteId === partecipanteId;
    if (!allenaCasa && !allenaOspite) continue;
    const giocoId = videogiocoTorneo(torneo, giochiPerNome).id;
    const ratingCasa = giocoId === null ? undefined : rating.get(`${giocoId}:${casa}`);
    const ratingOspite = giocoId === null ? undefined : rating.get(`${giocoId}:${ospite}`);
    if (ratingCasa === undefined || ratingOspite === undefined) {
      senzaRating++;
      continue;
    }

    const sfavoritaCasa = ratingCasa < ratingOspite;
    if (sfavoritaCasa ? !allenaCasa : !allenaOspite) continue;
    const nomeFascia = fasciaSvantaggio(Math.max(ratingCasa, ratingOspite), Math.min(ratingCasa, ratingOspite));
    const fascia = fasce.find(({ nome }) => nome === nomeFascia);
    if (fascia) aggiungiRisultato(fascia.bilancio, sfavoritaCasa ? GolCasa : GolOspite, sfavoritaCasa ? GolOspite : GolCasa);
  }

  return (
    <section id="rendimento-da-sfavorito" className="mb-8 scroll-mt-28 rounded-3xl border border-white/10 bg-[#0d1320] p-5 sm:p-8">
      <h2 className="text-2xl font-black text-white">Rendimento da sfavorito</h2>
      <p className="mt-2 text-sm text-slate-400">Partite con una squadra dal rating inferiore a quello dell’avversaria nello stesso videogioco. I punti si basano sul risultato nei tempi di gioco.</p>
      {fasce.some(({ bilancio }) => bilancio.partite > 0) ? (
        <table className="mt-5 w-full text-left text-sm tabular-nums">
          <thead className="text-slate-400">
            <tr>{["Scarto rating", "Partite", "Vittorie", "Punti / partita"].map((nome) => <th key={nome} scope="col" className="px-2 py-2">{nome}</th>)}</tr>
          </thead>
          <tbody>
            {fasce.map(({ nome, bilancio }) => (
              <tr key={nome} className="border-t border-white/10">
                <th scope="row" className="px-2 py-3 text-amber-200">{nome}</th>
                <td className="px-2 py-3">{bilancio.partite}</td>
                <td className="px-2 py-3">{bilancio.vittorie}</td>
                <td className="px-2 py-3">{bilancio.partite ? puntiPerPartita(bilancio).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="mt-5 text-slate-300">Nessuna partita da sfavorito con entrambi i rating disponibili.</p>}
      {senzaRating > 0 && <p className="mt-4 text-xs text-slate-400">Rating incompleti per {senzaRating} {senzaRating === 1 ? "partita" : "partite"}.</p>}
    </section>
  );
}
