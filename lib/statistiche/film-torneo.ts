import { analizzaAndamento, confrontaMinuti, type EventoGol } from "./andamento-partita";
import { calcolaClassifica } from "./classifica-girone";
import { normalizzaFase, turniEliminazione, type GaraEliminazione } from "./sfide-eliminazione";

type Squadra = { id: number; nome: string };
export type GaraFilm = GaraEliminazione & {
  Fase: string | null;
  OraPartita: Date | null;
  giornata: number | null;
  gironeId: number | null;
  squadraCasa: Squadra | null;
  squadraOspite: Squadra | null;
};

type GironeFilm = {
  id: number;
  nome: string;
  partecipazioni: Parameters<typeof calcolaClassifica>[0];
  partite: GaraFilm[];
};

export function confrontaCronologia(a: GaraFilm, b: GaraFilm) {
  return (a.dataPartita?.getTime() ?? Number.MAX_SAFE_INTEGER) -
    (b.dataPartita?.getTime() ?? Number.MAX_SAFE_INTEGER) ||
    (a.OraPartita?.getTime() ?? Number.MAX_SAFE_INTEGER) -
    (b.OraPartita?.getTime() ?? Number.MAX_SAFE_INTEGER) ||
    a.NumeroGara - b.NumeroGara ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function haRisultato<T extends GaraFilm>(gara: T): gara is T & {
  SquadraCasaId: number;
  SquadraOspiteId: number;
  GolCasa: number;
  GolOspite: number;
  squadraCasa: Squadra;
  squadraOspite: Squadra;
} {
  return gara.Completata === true && gara.GolCasa !== null && gara.GolOspite !== null &&
    gara.squadraCasa !== null && gara.squadraOspite !== null &&
    gara.SquadraCasaId !== null && gara.SquadraOspiteId !== null &&
    gara.SquadraCasaId !== gara.SquadraOspiteId;
}

export function trovaRimontaTorneo(partite: (GaraFilm & { gol: EventoGol[] })[]) {
  return partite.filter(haRisultato).flatMap((gara) => {
    const rimonta = analizzaAndamento(gara)?.rimonta;
    return rimonta ? [{ gara, rimonta }] : [];
  }).sort((a, b) => b.rimonta.svantaggio - a.rimonta.svantaggio ||
    confrontaMinuti(b.rimonta.golDecisivo, a.rimonta.golDecisivo) || confrontaCronologia(a.gara, b.gara))[0];
}

export function trovaGareDecisive(gironi: GironeFilm[], partite: GaraFilm[], campioneId: number | null) {
  const primoTurno = turniEliminazione.map((fase) =>
    partite.filter((gara) => gara.gironeId === null && normalizzaFase(gara.Fase) === fase)
  ).find((gare) => gare.length > 0);

  const finalistiGirone = primoTurno
    ? new Set(primoTurno.filter(haRisultato).flatMap((gara) => [gara.SquadraCasaId, gara.SquadraOspiteId]))
    : new Set(campioneId !== null && gironi.length === 1 ? [campioneId] : []);
  if (!finalistiGirone.size || primoTurno?.some((gara) => !haRisultato(gara))) return [];

  const numeroQualificate = (girone: GironeFilm) => girone.partecipazioni
    .filter(({ squadraId }) => finalistiGirone.has(squadraId)).length;
  if (new Set(gironi.map(numeroQualificate)).size > 1) return [];
  if (gironi.reduce((totale, girone) => totale + numeroQualificate(girone), 0) !== finalistiGirone.size) return [];

  return gironi.flatMap((girone) => {
    const gare = girone.partite.filter(haRisultato);
    if (!gare.length || gare.length !== girone.partite.length) return [];
    const classifica = calcolaClassifica(girone.partecipazioni, gare);
    const qualificate = classifica.filter(({ squadraId }) => finalistiGirone.has(squadraId));
    if (!qualificate.length || qualificate.length === classifica.length ||
      classifica.slice(0, qualificate.length).some(({ squadraId }) => !finalistiGirone.has(squadraId))) return [];

    const tutteConGiornata = gare.every((gara) => gara.giornata !== null);
    const tutteDatate = gare.every((gara) => gara.dataPartita !== null);
    if (!tutteConGiornata && !tutteDatate) return [];
    const giornata = (gara: GaraFilm) => tutteConGiornata ? gara.giornata! : gara.dataPartita!.getTime();
    const ultimaGiornata = Math.max(...gare.map(giornata));
    const ultimeGare = gare.filter((gara) => giornata(gara) === ultimaGiornata).sort((a, b) => confrontaCronologia(b, a));

    for (const gara of ultimeGare) {
      const { GolCasa, GolOspite } = gara;
      const pareggio = Math.min(GolCasa, GolOspite);
      const risultatiAlternativi = [[GolCasa + 1, GolOspite], [GolCasa, GolOspite + 1]];
      if (GolCasa !== GolOspite) risultatiAlternativi.push([pareggio, pareggio], [GolOspite, GolCasa]);

      for (const [golCasa, golOspite] of risultatiAlternativi) {
        const scenario = gare.map((item) => item.id === gara.id
          ? { ...item, GolCasa: golCasa, GolOspite: golOspite } : item);
        const altraClassifica = calcolaClassifica(girone.partecipazioni, scenario);
        const altreQualificate = altraClassifica.slice(0, qualificate.length);
        const subentrante = altreQualificate.find(({ squadraId }) => !finalistiGirone.has(squadraId));
        const esclusa = qualificate.find(({ squadraId }) => !altreQualificate.some((riga) => riga.squadraId === squadraId));
        if (subentrante && esclusa) return [{
          gironeId: girone.id,
          girone: girone.nome,
          gara,
          risultatoAlternativo: `${golCasa}–${golOspite}`,
          subentrante: subentrante.nome,
          esclusa: esclusa.nome,
          decideTitolo: !primoTurno,
        }];
      }
    }
    return [];
  });
}

type Risultato = { GolCasa: number | null; GolOspite: number | null };
export function trovaPrimati<T extends Risultato>(gare: T[], precedenti: Risultato[]) {
  if (!precedenti.length) return [];
  const metriche = [
    { titolo: "Più gol in una partita", valore: (g: Risultato) => g.GolCasa! + g.GolOspite! },
    { titolo: "Maggior scarto", valore: (g: Risultato) => Math.abs(g.GolCasa! - g.GolOspite!) },
  ];

  return metriche.flatMap(({ titolo, valore }) => {
    const limite = precedenti.reduce((massimo, gara) => Math.max(massimo, valore(gara)), 0);
    const migliore = gare.reduce<T | null>((record, gara) =>
      valore(gara) > (record ? valore(record) : limite) ? gara : record, null);
    return migliore ? [{ titolo, gara: migliore, valore: valore(migliore), precedente: limite }] : [];
  });
}
