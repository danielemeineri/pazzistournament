import { aggiungiRisultato, nuovoBilancio, videogiocoTorneo, type Bilancio } from "./confronti-allenatori";
import {
  normalizzaFase, ordinaGare, qualificataSfida, raggruppaGarePerCoppia,
  turniEliminazione, type GaraEliminazione,
} from "./sfide-eliminazione";

type Allenatore = { id: number; nome: string };
type PartitaRivalita = GaraEliminazione & {
  gironeId: number | null;
  Fase: string | null;
  sostitutoCasaId: number | null;
  sostitutoOspiteId: number | null;
};
type TorneoRivalita = {
  id: number;
  nome: string;
  anno: number;
  andataRitorno: boolean;
  gioco: { id: number; nome: string } | null;
  videogioco: string | null;
  partecipazioni: { squadraId: number; partecipanteId: number | null }[];
  trofei: { squadraVincitriceId: number | null }[];
  partite: PartitaRivalita[];
};

type GaraDecisiva = {
  torneoId: number;
  torneo: string;
  partitaId: string;
  fase: string;
  vincitoreId: number | null;
};

type Rivalita = {
  chiave: string;
  a: Allenatore;
  b: Allenatore;
  totale: Bilancio;
  perGioco: Map<string, { nome: string; bilancio: Bilancio }>;
  finali: GaraDecisiva[];
  eliminazioni: GaraDecisiva[];
};

export function calcolaRivalita(
  allenatori: Allenatore[],
  tornei: TorneoRivalita[],
  giochiPerNome: ReadonlyMap<string, { id: number; nome: string }>,
) {
  const rivalita = new Map<string, Rivalita>();
  const ordine = [...allenatori].sort((a, b) => a.id - b.id);
  for (const [indice, a] of ordine.entries()) {
    for (const b of ordine.slice(indice + 1)) {
      const chiave = `${a.id}:${b.id}`;
      rivalita.set(chiave, { chiave, a, b, totale: nuovoBilancio(), perGioco: new Map(), finali: [], eliminazioni: [] });
    }
  }

  for (const torneo of tornei) {
    const gioco = videogiocoTorneo(torneo, giochiPerNome);
    const titolari = new Map(torneo.partecipazioni.map((p) => [p.squadraId, p.partecipanteId]));
    const partitePerTurno = new Map<string, PartitaRivalita[]>();

    function allenatoriInPartita(partita: PartitaRivalita) {
      const { SquadraCasaId: casa, SquadraOspiteId: ospite } = partita;
      if (casa === null || ospite === null || casa === ospite) return null;
      const casaId = partita.sostitutoCasaId ?? titolari.get(casa);
      const ospiteId = partita.sostitutoOspiteId ?? titolari.get(ospite);
      if (casaId == null || ospiteId == null || casaId === ospiteId) return null;
      const coppia = rivalita.get(`${Math.min(casaId, ospiteId)}:${Math.max(casaId, ospiteId)}`);
      return coppia ? { coppia, casaId, ospiteId } : null;
    }

    for (const partita of torneo.partite) {
      const fase = normalizzaFase(partita.Fase);
      if (partita.gironeId === null) {
        const gare = partitePerTurno.get(fase) ?? [];
        gare.push(partita);
        partitePerTurno.set(fase, gare);
      }
      if (!partita.Completata || partita.GolCasa === null || partita.GolOspite === null) continue;
      const allenatori = allenatoriInPartita(partita);
      if (!allenatori) continue;
      const { coppia, casaId } = allenatori;
      const aInCasa = coppia.a.id === casaId;
      const golFatti = aInCasa ? partita.GolCasa : partita.GolOspite;
      const golSubiti = aInCasa ? partita.GolOspite : partita.GolCasa;
      const riga = coppia.perGioco.get(gioco.chiave) ?? { nome: gioco.nome, bilancio: nuovoBilancio() };
      aggiungiRisultato(coppia.totale, golFatti, golSubiti);
      aggiungiRisultato(riga.bilancio, golFatti, golSubiti);
      coppia.perGioco.set(gioco.chiave, riga);
    }

    for (const [indice, fase] of turniEliminazione.entries()) {
      const gare = partitePerTurno.get(fase) ?? [];
      const finale = fase === "Finale";
      const campione = finale ? torneo.trofei[0]?.squadraVincitriceId ?? null : null;
      const prossimoTurno = partitePerTurno.get(turniEliminazione[indice + 1]) ?? [];
      for (const sfida of raggruppaGarePerCoppia(gare)) {
        const andataRitorno = torneo.andataRitorno && !finale;
        const ultima = ordinaGare(sfida).at(-1)!;
        if ((andataRitorno && sfida.length < 2) ||
          sfida.some((gara) => !gara.Completata || gara.GolCasa === null || gara.GolOspite === null)) continue;

        const allenatori = allenatoriInPartita(ultima);
        if (!allenatori) continue;
        const qualificata = qualificataSfida(sfida, andataRitorno, prossimoTurno, campione);
        const garaDecisiva = {
          torneoId: torneo.id,
          torneo: `${torneo.nome} ${torneo.anno}`,
          partitaId: ultima.id.toString(),
          fase,
          vincitoreId: qualificata === null ? null
            : qualificata === ultima.SquadraCasaId ? allenatori.casaId : allenatori.ospiteId,
        };
        if (finale) allenatori.coppia.finali.push(garaDecisiva);
        if (qualificata !== null) allenatori.coppia.eliminazioni.push(garaDecisiva);
      }
    }
  }

  return [...rivalita.values()].sort((a, b) =>
    b.totale.partite - a.totale.partite || a.a.nome.localeCompare(b.a.nome, "it") || a.b.nome.localeCompare(b.b.nome, "it")
  );
}
