type ClassificaSquadra = {
  squadraId: number;
  nome: string;
  stemma: string | null;
  giocatore: string;
  pg: number;
  v: number;
  n: number;
  p: number;
  gf: number;
  gs: number;
  dr: number;
  punti: number;
};

export function calcolaClassifica(
  partecipazioni: {
    squadraId: number;
    squadra: {
      id: number;
      nome: string;
      stemma: string | null;
    };
    partecipante: {
      nome: string;
    } | null;
  }[],
  partite: {
    SquadraCasaId: number | null;
    SquadraOspiteId: number | null;
    GolCasa: number | null;
    GolOspite: number | null;
    Completata: boolean | null;
  }[]
): ClassificaSquadra[] {
  const classifica = new Map<number, ClassificaSquadra>();

  for (const partecipazione of partecipazioni) {
    classifica.set(partecipazione.squadraId, {
      squadraId: partecipazione.squadraId,
      nome: partecipazione.squadra.nome,
      stemma: partecipazione.squadra.stemma,
      giocatore:
        partecipazione.partecipante?.nome ||
        "Giocatore non assegnato",
      pg: 0,
      v: 0,
      n: 0,
      p: 0,
      gf: 0,
      gs: 0,
      dr: 0,
      punti: 0,
    });
  }

  for (const partita of partite) {
    if (
      !partita.Completata ||
      partita.SquadraCasaId === null ||
      partita.SquadraOspiteId === null ||
      partita.GolCasa === null ||
      partita.GolOspite === null
    ) {
      continue;
    }

    const casa = classifica.get(partita.SquadraCasaId);
    const ospite = classifica.get(partita.SquadraOspiteId);

    if (!casa || !ospite) {
      continue;
    }

    casa.pg += 1;
    ospite.pg += 1;

    casa.gf += partita.GolCasa;
    casa.gs += partita.GolOspite;

    ospite.gf += partita.GolOspite;
    ospite.gs += partita.GolCasa;

    if (partita.GolCasa > partita.GolOspite) {
      casa.v += 1;
      ospite.p += 1;
      casa.punti += 3;
    } else if (partita.GolCasa < partita.GolOspite) {
      ospite.v += 1;
      casa.p += 1;
      ospite.punti += 3;
    } else {
      casa.n += 1;
      ospite.n += 1;
      casa.punti += 1;
      ospite.punti += 1;
    }
  }

  const risultato = Array.from(classifica.values());

  for (const squadra of risultato) {
    squadra.dr = squadra.gf - squadra.gs;
  }

  risultato.sort((a, b) => {
    if (b.punti !== a.punti) {
      return b.punti - a.punti;
    }

    if (b.dr !== a.dr) {
      return b.dr - a.dr;
    }

    if (b.gf !== a.gf) {
      return b.gf - a.gf;
    }

    return a.nome.localeCompare(b.nome);
  });

  return risultato;
}
