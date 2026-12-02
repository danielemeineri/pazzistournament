type GiocoTorneo = {
  videogioco: string | null;
  gioco: { id: number; nome: string } | null;
};

export function videogiocoTorneo(torneo: GiocoTorneo, giochiPerNome: ReadonlyMap<string, { id: number; nome: string }>) {
  const nomeStorico = torneo.videogioco?.trim();
  const gioco = torneo.gioco ?? giochiPerNome.get(normalizzaNomeVideogioco(nomeStorico ?? ""));
  return {
    id: gioco?.id ?? null,
    chiave: gioco ? String(gioco.id) : `storico:${normalizzaNomeVideogioco(nomeStorico ?? "")}`,
    nome: gioco?.nome ?? (nomeStorico || "Videogioco non indicato"),
  };
}

export function normalizzaNomeVideogioco(nome: string) {
  return nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("it");
}

export type Bilancio = {
  partite: number;
  vittorie: number;
  pareggi: number;
  sconfitte: number;
  punti: number;
  differenzaReti: number;
};

export function nuovoBilancio(): Bilancio {
  return { partite: 0, vittorie: 0, pareggi: 0, sconfitte: 0, punti: 0, differenzaReti: 0 };
}

export function aggiungiRisultato(bilancio: Bilancio, golFatti: number, golSubiti: number) {
  bilancio.partite++;
  bilancio.differenzaReti += golFatti - golSubiti;
  if (golFatti > golSubiti) {
    bilancio.vittorie++;
    bilancio.punti += 3;
  } else if (golFatti === golSubiti) {
    bilancio.pareggi++;
    bilancio.punti++;
  } else {
    bilancio.sconfitte++;
  }
}

export function puntiPerPartita(bilancio: Bilancio) {
  return bilancio.partite ? bilancio.punti / bilancio.partite : 0;
}

export function fasciaSvantaggio(ratingAvversario: number, ratingProprio: number) {
  const scarto = ratingAvversario - ratingProprio;
  if (scarto <= 0) return null;
  if (scarto <= 3) return "1–3";
  if (scarto <= 7) return "4–7";
  return "8+";
}

type Allenatore = { id: number; nome: string };
export type ConfrontoPerGioco = {
  chiave: string;
  nome: string;
  allenatori: ({ allenatore: Allenatore } & Bilancio)[];
};

type RisultatoSquadra = {
  torneo: GiocoTorneo;
  allenatore: Allenatore;
  golFatti: number;
  golSubiti: number;
};

export function confrontaAllenatoriSquadra(
  risultati: RisultatoSquadra[],
  giochiPerNome: ReadonlyMap<string, { id: number; nome: string }>,
): ConfrontoPerGioco[] {
  const perGioco = new Map<string, {
    nome: string;
    allenatori: Map<number, { allenatore: Allenatore } & Bilancio>;
  }>();

  for (const partita of risultati) {
    const gioco = videogiocoTorneo(partita.torneo, giochiPerNome);
    const gruppo = perGioco.get(gioco.chiave) ?? { nome: gioco.nome, allenatori: new Map() };
    const riga = gruppo.allenatori.get(partita.allenatore.id) ?? {
      allenatore: partita.allenatore,
      ...nuovoBilancio(),
    };
    aggiungiRisultato(riga, partita.golFatti, partita.golSubiti);
    gruppo.allenatori.set(partita.allenatore.id, riga);
    perGioco.set(gioco.chiave, gruppo);
  }

  return [...perGioco.entries()].map(([chiave, gruppo]) => ({
    chiave,
    nome: gruppo.nome,
    allenatori: [...gruppo.allenatori.values()].sort((a, b) =>
      puntiPerPartita(b) - puntiPerPartita(a) ||
      b.differenzaReti - a.differenzaReti ||
      b.partite - a.partite ||
      a.allenatore.nome.localeCompare(b.allenatore.nome, "it")
    ),
  })).sort((a, b) => b.allenatori.length - a.allenatori.length || a.nome.localeCompare(b.nome, "it"));
}
