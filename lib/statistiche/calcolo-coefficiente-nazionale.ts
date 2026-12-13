
import {
  normalizzaFase,
  qualificataSfida,
  raggruppaGarePerCoppia,
  type GaraEliminazione,
} from "@/lib/statistiche/sfide-eliminazione";

export type EventoCoefficiente =
  | "VITTORIA"
  | "PAREGGIO"
  | "QUALIFICAZIONE_QUARTI"
  | "QUALIFICAZIONE_SEMIFINALE"
  | "QUALIFICAZIONE_FINALE"
  | "VITTORIA_TORNEO";

export type PartitaCoefficiente = GaraEliminazione & {
  Fase: string | null;
};

export type SquadraCoefficiente = {
  id: number;
  nome: string;
  nazione: string | null;
};

export type EventoCalcolato = {
  partitaId: bigint | null;
  tipo: EventoCoefficiente;
  riferimento: string;
  punti: number;
  descrizione: string;
};

export type RisultatoSquadraCoefficiente = {
  squadraId: number;
  squadraNome: string;
  nazione: string | null;
  puntiTotali: number;
  eventi: EventoCalcolato[];
};

type InputCalcoloCoefficiente = {
  squadre: SquadraCoefficiente[];
  partite: PartitaCoefficiente[];
  squadraVincitriceId: number | null;
  andataRitorno: boolean;
};

const BONUS_FASI: {
  fase: string;
  tipo: EventoCoefficiente;
  punti: number;
  descrizione: string;
}[] = [
  {
    fase: "Quarti di finale",
    tipo: "QUALIFICAZIONE_QUARTI",
    punti: 1,
    descrizione: "Qualificazione ai quarti di finale",
  },
  {
    fase: "Semifinali",
    tipo: "QUALIFICAZIONE_SEMIFINALE",
    punti: 1,
    descrizione: "Qualificazione alle semifinali",
  },
  {
    fase: "Finale",
    tipo: "QUALIFICAZIONE_FINALE",
    punti: 1,
    descrizione: "Qualificazione alla finale",
  },
];

export function calcolaPuntiCoefficienteNazionale({
  squadre,
  partite,
  squadraVincitriceId,
  andataRitorno,
}: InputCalcoloCoefficiente): RisultatoSquadraCoefficiente[] {
  const risultati = new Map<number, RisultatoSquadraCoefficiente>();

  for (const squadra of squadre) {
    risultati.set(squadra.id, {
      squadraId: squadra.id,
      squadraNome: squadra.nome,
      nazione: squadra.nazione?.trim() || null,
      puntiTotali: 0,
      eventi: [],
    });
  }

  function aggiungiEvento(
    squadraId: number,
    evento: EventoCalcolato
  ) {
    const risultato = risultati.get(squadraId);

    if (!risultato) return;

    risultato.eventi.push(evento);
    risultato.puntiTotali += evento.punti;
  }

  // 1. Punti ottenuti nelle singole partite
  for (const partita of partite) {
    if (
      partita.Completata !== true ||
      partita.GolCasa === null ||
      partita.GolCasa === undefined ||
      partita.GolOspite === null ||
      partita.GolOspite === undefined ||
      partita.SquadraCasaId === null ||
      partita.SquadraOspiteId === null
    ) {
      continue;
    }

    const casaId = partita.SquadraCasaId;
    const ospiteId = partita.SquadraOspiteId;

    if (!risultati.has(casaId) || !risultati.has(ospiteId)) {
      continue;
    }

    const riferimento = `partita:${partita.id.toString()}`;

    if (partita.GolCasa > partita.GolOspite) {
      aggiungiEvento(casaId, {
        partitaId: partita.id,
        tipo: "VITTORIA",
        riferimento,
        punti: 2,
        descrizione: "Vittoria nella partita",
      });
    } else if (partita.GolOspite > partita.GolCasa) {
      aggiungiEvento(ospiteId, {
        partitaId: partita.id,
        tipo: "VITTORIA",
        riferimento,
        punti: 2,
        descrizione: "Vittoria nella partita",
      });
    } else {
      aggiungiEvento(casaId, {
        partitaId: partita.id,
        tipo: "PAREGGIO",
        riferimento,
        punti: 1,
        descrizione: "Pareggio nella partita",
      });

      aggiungiEvento(ospiteId, {
        partitaId: partita.id,
        tipo: "PAREGGIO",
        riferimento,
        punti: 1,
        descrizione: "Pareggio nella partita",
      });
    }
  }

  // 2. Bonus per le fasi raggiunte
  for (const bonus of BONUS_FASI) {
    const squadreNellaFase = new Set<number>();

    for (const partita of partite) {
      if (normalizzaFase(partita.Fase) !== bonus.fase) {
        continue;
      }

      if (partita.SquadraCasaId !== null) {
        squadreNellaFase.add(partita.SquadraCasaId);
      }

      if (partita.SquadraOspiteId !== null) {
        squadreNellaFase.add(partita.SquadraOspiteId);
      }
    }

    for (const squadraId of squadreNellaFase) {
      if (!risultati.has(squadraId)) continue;

      aggiungiEvento(squadraId, {
        partitaId: null,
        tipo: bonus.tipo,
        riferimento: `bonus:${bonus.fase}`,
        punti: bonus.punti,
        descrizione: bonus.descrizione,
      });
    }
  }

  // 3. Bonus per la vittoria del torneo
  let campioneId = squadraVincitriceId;

  // Se non è registrato il vincitore nel trofeo,
  // proviamo a ricavarlo dalla finale.
  if (campioneId === null) {
    const partiteFinale = partite.filter(
      (partita) => normalizzaFase(partita.Fase) === "Finale"
    );

    const sfideFinale = raggruppaGarePerCoppia(partiteFinale);

    if (sfideFinale.length === 1) {
      campioneId = qualificataSfida(
        sfideFinale[0],
        andataRitorno,
        [],
        null
      );
    }
  }

  if (campioneId !== null && risultati.has(campioneId)) {
    aggiungiEvento(campioneId, {
      partitaId: null,
      tipo: "VITTORIA_TORNEO",
      riferimento: "bonus:campione",
      punti: 2,
      descrizione: "Vittoria del torneo",
    });
  }

  return Array.from(risultati.values()).sort(
    (a, b) =>
      b.puntiTotali - a.puntiTotali ||
      a.squadraNome.localeCompare(b.squadraNome)
  );
}
