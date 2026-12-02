import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { calcolaVincitoreTorneo } from "@/lib/trofei";
import { minutoGol, type EventoGol } from "@/lib/statistiche/andamento-partita";
import {
  confrontaCronologia, haRisultato, trovaGareDecisive, trovaPrimati, trovaRimontaTorneo, type GaraFilm,
} from "@/lib/statistiche/film-torneo";
import { normalizzaFase } from "@/lib/statistiche/sfide-eliminazione";

type Props = {
  torneoId: number;
  campioneId: number | null;
  partite: (GaraFilm & { gol: EventoGol[] })[];
  gironi: Parameters<typeof trovaGareDecisive>[0];
};

function RigaPartita({ torneoId, gara, dettaglio }: { torneoId: number; gara: GaraFilm; dettaglio?: string }) {
  const rigori = gara.AiRigori && gara.RigoriCasa !== null && gara.RigoriOspite !== null
    ? ` (${gara.RigoriCasa}–${gara.RigoriOspite} ai rigori)` : "";
  return (
    <Link href={`/tornei/${torneoId}/partite/${gara.id}`} className="block rounded-xl bg-white/5 px-4 py-3 transition hover:bg-amber-300/10">
      <span className="font-bold text-slate-100">{gara.squadraCasa?.nome} <span className="text-amber-200">{gara.GolCasa}–{gara.GolOspite}</span> {gara.squadraOspite?.nome}{rigori}</span>
      {dettaglio && <span className="mt-1 block text-sm text-slate-400">{dettaglio}</span>}
    </Link>
  );
}

export default async function FilmTorneo({ torneoId, campioneId, partite, gironi }: Props) {
  const vincitrice = campioneId ?? calcolaVincitoreTorneo(partite);
  const gareValide = partite.filter(haRisultato).sort(confrontaCronologia);
  const cammino = gareValide.filter((gara) => gara.SquadraCasaId === vincitrice || gara.SquadraOspiteId === vincitrice);
  const primaGara = cammino[0];
  const nomeVincitrice = primaGara
    ? (primaGara.SquadraCasaId === vincitrice ? primaGara.squadraCasa.nome : primaGara.squadraOspite.nome)
    : null;
  const decisive = trovaGareDecisive(gironi, partite, vincitrice);
  const migliorRimonta = trovaRimontaTorneo(partite);

  const primaData = partite.every((gara) => gara.dataPartita !== null) ? gareValide[0]?.dataPartita : null;
  const precedenti = primaData ? await prisma.partita.findMany({
    where: {
      TorneoId: { not: torneoId },
      Completata: true,
      dataPartita: { lt: primaData },
      GolCasa: { not: null }, GolOspite: { not: null },
      SquadraCasaId: { not: null }, SquadraOspiteId: { not: null },
    },
    select: { GolCasa: true, GolOspite: true, SquadraCasaId: true, SquadraOspiteId: true },
  }) : [];
  const primati = trovaPrimati(gareValide, precedenti.filter((gara) => gara.SquadraCasaId !== gara.SquadraOspiteId));

  return (
    <section id="film-torneo" className="pt-chapter mb-12 scroll-mt-24 rounded-3xl border border-amber-300/20 bg-[#0d1320] p-5 sm:p-8">
      <h2 className="text-3xl font-black text-white sm:text-4xl">Il film del torneo</h2>
      <div className="mt-6 grid gap-7 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 text-xl font-black text-amber-200">{nomeVincitrice ? `Il cammino di ${nomeVincitrice}` : "Il cammino del vincitore"}</h3>
          <ol className="space-y-2">
            {cammino.map((gara) => (
              <li key={gara.id.toString()}><RigaPartita torneoId={torneoId} gara={gara} dettaglio={normalizzaFase(gara.Fase)} /></li>
            ))}
          </ol>
          {!cammino.length && <p className="text-sm text-slate-400">Vincitore da confermare.</p>}
        </div>
        <div className="space-y-6">
          {gironi.length > 0 && (
            <div>
              <h3 className="mb-3 text-xl font-black text-amber-200">Partite decisive dei gironi</h3>
              {decisive.length > 0 ? (
                <ul className="space-y-2">
                  {decisive.map(({ gironeId, girone, gara, risultatoAlternativo, subentrante, esclusa, decideTitolo }) => (
                    <li key={gironeId}>
                      <RigaPartita torneoId={torneoId} gara={gara} dettaglio={`${girone} · Con ${risultatoAlternativo} ${subentrante} ${decideTitolo ? "avrebbe vinto il torneo" : "si sarebbe qualificata"} al posto di ${esclusa}.`} />
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-400">Nessuna partita decisiva individuata nell’ultima giornata.</p>}
            </div>
          )}
          {migliorRimonta && (
            <div>
              <h3 className="mb-3 text-xl font-black text-amber-200">La rimonta del torneo</h3>
              <RigaPartita
                torneoId={torneoId}
                gara={migliorRimonta.gara}
                dettaglio={`Dal ${migliorRimonta.rimonta.punteggioPrima} al ${migliorRimonta.gara.GolCasa}–${migliorRimonta.gara.GolOspite} · Gol decisivo al ${minutoGol(migliorRimonta.rimonta.golDecisivo)}`}
              />
            </div>
          )}
          {primati.length > 0 && (
            <div>
              <h3 className="mb-1 text-xl font-black text-amber-200">Record battuti</h3>
              <p className="mb-3 text-xs text-slate-400">Confronto con le partite datate prima dell’inizio dell’edizione.</p>
              <ul className="space-y-2">
                {primati.map(({ titolo, gara, valore, precedente }) => (
                  <li key={titolo}><RigaPartita torneoId={torneoId} gara={gara} dettaglio={`${titolo} · ${valore}, precedente ${precedente}`} /></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
