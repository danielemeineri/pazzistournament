export type EventoGol = {
  id: number;
  squadraId: number;
  minuto: number;
  recupero: number | null;
  periodo: string;
  tipo: string;
};

function ordinePeriodo(periodo: string): number {
  switch (periodo) {
    case "PT":
    case "PRIMO_TEMPO":
      return 1;
    case "ST":
    case "SECONDO_TEMPO":
      return 2;
    case "SUPPLEMENTARI":
      return 3;
    default:
      return 4;
  }
}

function ordinaEventiGol(gol: EventoGol[]): EventoGol[] {
  return [...gol].sort(
    (a, b) =>
      confrontaMinuti(a, b) || a.id - b.id
  );
}

export function squadraCheHaSegnato(
  evento: EventoGol,
  squadraCasaId: number,
  squadraOspiteId: number
): number | null {
  if (evento.tipo === "AUTOGOL") {
    if (evento.squadraId === squadraCasaId) {
      return squadraOspiteId;
    }

    if (evento.squadraId === squadraOspiteId) {
      return squadraCasaId;
    }

    return null;
  }

  if (
    evento.squadraId !== squadraCasaId &&
    evento.squadraId !== squadraOspiteId
  ) {
    return null;
  }

  return evento.squadraId;
}

export function eventiGolCoerenti(
  gol: EventoGol[],
  squadraCasaId: number,
  squadraOspiteId: number,
  golCasaFinali: number,
  golOspiteFinali: number
): EventoGol[] | null {
  if (
    golCasaFinali < 0 ||
    golOspiteFinali < 0 ||
    gol.length !== golCasaFinali + golOspiteFinali
  ) {
    return null;
  }

  const eventi = ordinaEventiGol(gol);

  let risultatoCasa = 0;
  let risultatoOspite = 0;

  for (const evento of eventi) {
    const squadra = squadraCheHaSegnato(
      evento,
      squadraCasaId,
      squadraOspiteId
    );

    if (squadra === null) return null;

    if (squadra === squadraCasaId) {
      risultatoCasa++;
    } else {
      risultatoOspite++;
    }
  }

  if (
    risultatoCasa !== golCasaFinali ||
    risultatoOspite !== golOspiteFinali
  ) {
    return null;
  }

  return eventi;
}

export type PartitaConGol = {
  SquadraCasaId: number;
  SquadraOspiteId: number;
  GolCasa: number;
  GolOspite: number;
  gol: EventoGol[];
};

type Rimonta = {
  squadraId: number;
  svantaggio: number;
  punteggioPrima: string;
  golDecisivo: EventoGol;
};

export function analizzaAndamento(partita: PartitaConGol) {
  const { SquadraCasaId: casaId, SquadraOspiteId: ospiteId } = partita;
  const eventi = eventiGolCoerenti(partita.gol, casaId, ospiteId, partita.GolCasa, partita.GolOspite);
  if (!eventi?.length || casaId === ospiteId) return null;

  const vincitoreId = partita.GolCasa === partita.GolOspite
    ? null : partita.GolCasa > partita.GolOspite ? casaId : ospiteId;
  let casa = 0;
  let ospite = 0;
  let primoGolId: number | null = null;
  let svantaggio = 0;
  let punteggioPrima = "";
  let golDecisivo: EventoGol | null = null;

  for (const evento of eventi) {
    const squadraId = squadraCheHaSegnato(evento, casaId, ospiteId);
    primoGolId ??= squadraId;
    const eraInVantaggio = vincitoreId === casaId ? casa > ospite : ospite > casa;

    if (squadraId === casaId) casa++;
    else ospite++;

    if (vincitoreId === null) continue;
    const differenza = vincitoreId === casaId ? casa - ospite : ospite - casa;
    if (-differenza > svantaggio) {
      svantaggio = -differenza;
      punteggioPrima = `${casa}–${ospite}`;
    }
    if (!eraInVantaggio && differenza > 0) golDecisivo = evento;
  }

  const rimonta: Rimonta | null = vincitoreId !== null && svantaggio > 0 && golDecisivo
    ? { squadraId: vincitoreId, svantaggio, punteggioPrima, golDecisivo } : null;
  return { primoGolId, vincitoreId, rimonta };
}

export function confrontaMinuti(a: EventoGol, b: EventoGol) {
  return ordinePeriodo(a.periodo) - ordinePeriodo(b.periodo) ||
    a.minuto - b.minuto || (a.recupero ?? 0) - (b.recupero ?? 0);
}

export function minutoGol(gol: EventoGol) {
  const minuto = gol.recupero ? `${gol.minuto}+${gol.recupero}′` : `${gol.minuto}′`;
  return gol.periodo === "SUPPLEMENTARI" ? `${minuto} (supplementari)` : minuto;
}
