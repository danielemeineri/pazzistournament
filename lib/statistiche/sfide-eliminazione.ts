export function normalizzaFase(fase: string | null) {
  if (!fase) return "Altre partite";

  const valore = fase.toLowerCase();

  if (valore.includes("girone") || valore.includes("gruppo")) {
    return "Fase a gironi";
  }

  if (valore.includes("sedices") || valore.includes("round of 32")) {
    return "Sedicesimi di finale";
  }

  if (valore.includes("ottav") || valore.includes("round of 16")) {
    return "Ottavi di finale";
  }

  if (valore.includes("quart") || valore.includes("quarter")) {
    return "Quarti di finale";
  }

  if (valore.includes("semif") || valore.includes("semi")) {
    return "Semifinali";
  }

  if (
    valore.includes("terzo") ||
    valore.includes("3°") ||
    valore.includes("3º")
  ) {
    return "Finale 3° posto";
  }

  if (valore.includes("finale") || valore === "final") {
    return "Finale";
  }

  return fase;
}

export type GaraEliminazione = {
  id: bigint;
  NumeroGara: number;
  dataPartita: Date | null;
  Completata: boolean | null;
  SquadraCasaId: number | null;
  SquadraOspiteId: number | null;
  GolCasa: number | null;
  GolOspite: number | null;
  AiRigori: boolean;
  RigoriCasa: number | null;
  RigoriOspite: number | null;
};

export const turniEliminazione = [
  "Sedicesimi di finale",
  "Ottavi di finale",
  "Quarti di finale",
  "Semifinali",
  "Finale",
] as const;

export function ordinaGare<T extends GaraEliminazione>(gare: T[]): T[] {
  return [...gare].sort((a, b) =>
    (a.NumeroGara ?? 0) - (b.NumeroGara ?? 0) ||
    (a.dataPartita?.getTime() ?? 0) - (b.dataPartita?.getTime() ?? 0) ||
    a.id.toString().localeCompare(b.id.toString())
  );
}

// Evidenzia la qualificazione, non la vittoria della singola gara.
// Nei doppi confronti il verdetto compare soltanto dopo il ritorno.
function vincitoreSfida(gareOriginali: GaraEliminazione[], richiedeRitorno: boolean): number | null {
  const gare = ordinaGare(gareOriginali);
  if (richiedeRitorno && gare.length < 2) return null;
  if (!gare.length || gare.some((g) => !g.Completata || g.GolCasa == null || g.GolOspite == null)) return null;
  const prima = gare[0];
  const casaId = prima.SquadraCasaId;
  const ospiteId = prima.SquadraOspiteId;
  if (casaId == null || ospiteId == null || casaId === ospiteId) return null;
  let golCasa = 0;
  let golOspite = 0;
  for (const gara of gare) {
    if (gara.SquadraCasaId === casaId && gara.SquadraOspiteId === ospiteId) {
      golCasa += gara.GolCasa ?? 0;
      golOspite += gara.GolOspite ?? 0;
    } else if (gara.SquadraCasaId === ospiteId && gara.SquadraOspiteId === casaId) {
      golCasa += gara.GolOspite ?? 0;
      golOspite += gara.GolCasa ?? 0;
    } else return null;
  }
  if (golCasa !== golOspite) return golCasa > golOspite ? casaId : ospiteId;
  // In caso di parità aggregata valgono i rigori registrati, non i gol in trasferta.
  const garaRigori = [...gare].reverse().find((g) => g.AiRigori && g.RigoriCasa != null && g.RigoriOspite != null && g.RigoriCasa !== g.RigoriOspite);
  if (!garaRigori) return null;
  return (garaRigori.RigoriCasa! > garaRigori.RigoriOspite!) ? garaRigori.SquadraCasaId ?? null : garaRigori.SquadraOspiteId ?? null;
}

// In una sfida terminata in parità, il passaggio effettivo al turno seguente
// è prova del qualificato. Se il dato non esiste, non inventiamo il verdetto.
export function qualificataSfida(
  gare: GaraEliminazione[],
  richiedeRitorno: boolean,
  partiteTurnoSuccessivo: GaraEliminazione[],
  campioneId: number | null = null
): number | null {
  const qualificataDaRisultato = vincitoreSfida(gare, richiedeRitorno);
  if (qualificataDaRisultato != null) return qualificataDaRisultato;
  if (!gare.length || (richiedeRitorno && gare.length < 2) ||
      gare.some(g => !g.Completata || g.GolCasa == null || g.GolOspite == null)) return null;
  const squadre = [gare[0].SquadraCasaId, gare[0].SquadraOspiteId].filter((id): id is number => id != null);
  if (squadre.length !== 2) return null;
  const presenti = squadre.filter(id => partiteTurnoSuccessivo.some(p => p.SquadraCasaId === id || p.SquadraOspiteId === id));
  if (presenti.length === 1) return presenti[0];
  if (campioneId != null && squadre.includes(campioneId)) return campioneId;
  return null;
}

export function raggruppaGarePerCoppia<T extends GaraEliminazione>(gare: T[]): T[][] {
  const sfide = new Map<string, T[]>();
  for (const gara of gare) {
    const { SquadraCasaId: casa, SquadraOspiteId: ospite } = gara;
    if (casa === null || ospite === null || casa === ospite) continue;
    const chiave = `${Math.min(casa, ospite)}:${Math.max(casa, ospite)}`;
    const sfida = sfide.get(chiave);
    if (sfida) sfida.push(gara);
    else sfide.set(chiave, [gara]);
  }
  return [...sfide.values()];
}
