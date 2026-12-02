
import { prisma } from "@/lib/prisma";
import { analizzaAndamento, confrontaMinuti, eventiGolCoerenti, squadraCheHaSegnato, type EventoGol } from "./andamento-partita";

type EsitoRimonta = "CASA" | "OSPITE" | null;

type PartitaRimonta = NonNullable<NonNullable<ReturnType<typeof analizzaAndamento>>["rimonta"]> & {
  id: string;
  torneoId: number;
  risultato: string;
};

export type DettaglioRimonte = {
  primoGolSubito: number;
  pareggiRecuperati: number;
  vittorieRecuperate: number;
  primoGolSegnato: number;
  pareggiDopoVantaggio: number;
  sconfitteDopoVantaggio: number;
  maggiore: PartitaRimonta | null;
  tardiva: PartitaRimonta | null;
};

export type StatisticheRimontePartecipante = {
  rimonteVinte: number;
  rimonteVinteMinutiFinali: number;
  dettaglio: DettaglioRimonte;
};

function eGolNeiMinutiFinali(evento: EventoGol): boolean {
  return (
    (evento.periodo === "ST" ||
      evento.periodo === "SECONDO_TEMPO") &&
    evento.minuto >= 76 &&
    evento.minuto <= 90
  );
}

function verificaRimontaVincenteNeiMinutiFinali(
  gol: EventoGol[],
  squadraCasaId: number,
  squadraOspiteId: number,
  golCasaFinali: number,
  golOspiteFinali: number
): EsitoRimonta {
  if (golCasaFinali === golOspiteFinali) return null;

  const eventi = eventiGolCoerenti(
    gol,
    squadraCasaId,
    squadraOspiteId,
    golCasaFinali,
    golOspiteFinali
  );

  if (!eventi) return null;

  let risultatoCasa = 0;
  let risultatoOspite = 0;

  let casaEraInSvantaggio = false;
  let ospiteEraInSvantaggio = false;

  let casaHaCompletatoRimontaNelFinale = false;
  let ospiteHaCompletatoRimontaNelFinale = false;

  for (const evento of eventi) {
    const risultatoPrimaCasa = risultatoCasa;
    const risultatoPrimaOspite = risultatoOspite;

    const squadra = squadraCheHaSegnato(
      evento,
      squadraCasaId,
      squadraOspiteId
    );

    if (squadra === squadraCasaId) {
      risultatoCasa++;
    } else if (squadra === squadraOspiteId) {
      risultatoOspite++;
    } else {
      return null;
    }

    if (risultatoCasa < risultatoOspite) {
      casaEraInSvantaggio = true;
    }

    if (risultatoOspite < risultatoCasa) {
      ospiteEraInSvantaggio = true;
    }

    if (!eGolNeiMinutiFinali(evento)) continue;

    if (
      squadra === squadraCasaId &&
      risultatoPrimaCasa <= risultatoPrimaOspite &&
      risultatoCasa > risultatoOspite &&
      casaEraInSvantaggio
    ) {
      casaHaCompletatoRimontaNelFinale = true;
    }

    if (
      squadra === squadraOspiteId &&
      risultatoPrimaOspite <= risultatoPrimaCasa &&
      risultatoOspite > risultatoCasa &&
      ospiteEraInSvantaggio
    ) {
      ospiteHaCompletatoRimontaNelFinale = true;
    }
  }

  if (
    golCasaFinali > golOspiteFinali &&
    casaHaCompletatoRimontaNelFinale
  ) {
    return "CASA";
  }

  if (
    golOspiteFinali > golCasaFinali &&
    ospiteHaCompletatoRimontaNelFinale
  ) {
    return "OSPITE";
  }

  return null;
}

export async function getStatisticheRimontePartecipante(
  partecipanteId: number
): Promise<StatisticheRimontePartecipante> {
  const partite = await prisma.partita.findMany({
    where: {
      Completata: true,
      OR: [
        { sostitutoCasaId: partecipanteId },
        { sostitutoOspiteId: partecipanteId },
        { torneo: { partecipazioni: { some: { partecipanteId } } } },
      ],
      SquadraCasaId: { not: null },
      SquadraOspiteId: { not: null },
      GolCasa: { not: null },
      GolOspite: { not: null },
    },
    orderBy: { id: "asc" },
    select: {
      id: true,
      TorneoId: true,
      SquadraCasaId: true,
      SquadraOspiteId: true,
      GolCasa: true,
      GolOspite: true,
      sostitutoCasaId: true,
      sostitutoOspiteId: true,
      torneo: {
        select: {
          partecipazioni: {
            select: {
              squadraId: true,
              partecipanteId: true,
            },
          },
        },
      },
      gol: {
        select: {
          id: true,
          squadraId: true,
          minuto: true,
          recupero: true,
          periodo: true,
          tipo: true,
        },
      },
    },
  });

  let rimonteVinte = 0;
  let rimonteVinteMinutiFinali = 0;
  const dettaglio: DettaglioRimonte = {
    primoGolSubito: 0,
    pareggiRecuperati: 0,
    vittorieRecuperate: 0,
    primoGolSegnato: 0,
    pareggiDopoVantaggio: 0,
    sconfitteDopoVantaggio: 0,
    maggiore: null,
    tardiva: null,
  };

  for (const partita of partite) {
    const squadraCasaId = partita.SquadraCasaId;
    const squadraOspiteId = partita.SquadraOspiteId;
    const golCasa = partita.GolCasa;
    const golOspite = partita.GolOspite;

    if (
      squadraCasaId === null ||
      squadraOspiteId === null ||
      golCasa === null ||
      golOspite === null
    ) {
      continue;
    }

    const partecipazioneCasa = partita.torneo.partecipazioni.find(
      (p) => p.squadraId === squadraCasaId
    );

    const partecipazioneOspite = partita.torneo.partecipazioni.find(
      (p) => p.squadraId === squadraOspiteId
    );

    // Il sostituto ha precedenza sul partecipante titolare,
    // esattamente come nella classifica globale.
    const allenatoreCasa =
      partita.sostitutoCasaId ??
      partecipazioneCasa?.partecipanteId;

    const allenatoreOspite =
      partita.sostitutoOspiteId ??
      partecipazioneOspite?.partecipanteId;

    const latiAllenati = [];
    if (allenatoreCasa === partecipanteId) latiAllenati.push(squadraCasaId);
    if (allenatoreOspite === partecipanteId) latiAllenati.push(squadraOspiteId);
    if (!latiAllenati.length) continue;

    const andamento = analizzaAndamento({
      SquadraCasaId: squadraCasaId,
      SquadraOspiteId: squadraOspiteId,
      GolCasa: golCasa,
      GolOspite: golOspite,
      gol: partita.gol,
    });
    if (!andamento) continue;

    for (const squadraId of latiAllenati) {
      if (andamento.primoGolId === squadraId) {
        dettaglio.primoGolSegnato++;
        if (andamento.vincitoreId === null) dettaglio.pareggiDopoVantaggio++;
        else if (andamento.vincitoreId !== squadraId) dettaglio.sconfitteDopoVantaggio++;
      } else {
        dettaglio.primoGolSubito++;
        if (andamento.vincitoreId === null) dettaglio.pareggiRecuperati++;
        else if (andamento.vincitoreId === squadraId) dettaglio.vittorieRecuperate++;
      }
    }

    if (andamento.rimonta && latiAllenati.includes(andamento.rimonta.squadraId)) {
      rimonteVinte++;
      const rimonta = {
        ...andamento.rimonta,
        id: partita.id.toString(),
        torneoId: partita.TorneoId,
        risultato: `${golCasa}–${golOspite}`,
      };
      if (!dettaglio.maggiore || rimonta.svantaggio > dettaglio.maggiore.svantaggio) {
        dettaglio.maggiore = rimonta;
      }
      if (!dettaglio.tardiva || confrontaMinuti(rimonta.golDecisivo, dettaglio.tardiva.golDecisivo) > 0) {
        dettaglio.tardiva = rimonta;
      }
    }

    const vincitoreFinale =
      verificaRimontaVincenteNeiMinutiFinali(
        partita.gol,
        squadraCasaId,
        squadraOspiteId,
        golCasa,
        golOspite
      );

    if (vincitoreFinale !== null) {
      const allenatoreVincitore =
        vincitoreFinale === "CASA"
          ? allenatoreCasa
          : allenatoreOspite;

      if (allenatoreVincitore === partecipanteId) {
        rimonteVinteMinutiFinali++;
      }
    }
  }

  return {
    rimonteVinte,
    rimonteVinteMinutiFinali,
    dettaglio,
  };
}
