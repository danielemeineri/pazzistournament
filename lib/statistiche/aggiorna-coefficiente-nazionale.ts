
import { prisma } from "@/lib/prisma";
import { calcolaPuntiCoefficienteNazionale } from "@/lib/statistiche/calcolo-coefficiente-nazionale";

type RisultatoAggiornamentoCoefficiente =
  | {
      aggiornato: false;
      motivo: string;
      torneoId: number;
    }
  | {
      aggiornato: true;
      torneoId: number;
      torneoNome: string;
      videogiocoId: number;
      anno: number;
      squadreElaborate: number;
      eventiRegistrati: number;
      squadreSenzaNazione: string[];
    };

export async function aggiornaCoefficienteNazionale(
  torneoId: number
): Promise<RisultatoAggiornamentoCoefficiente> {
  return prisma.$transaction(
    async (tx) => {
      const torneo = await tx.torneo.findUnique({
        where: { id: torneoId },
        include: {
          partecipazioni: {
            include: {
              squadra: true,
            },
          },
          partite: true,
          trofei: {
            where: {
              tipo: "VINCITORE_TORNEO",
            },
          },
        },
      });

      if (!torneo) {
        throw new Error("Torneo non trovato.");
      }

      if (torneo.videogiocoId === null) {
        return {
          aggiornato: false,
          motivo: "Il torneo non ha un videogioco collegato.",
          torneoId,
        };
      }

      // Nel coefficiente internazionale consideriamo esclusivamente i club.
      const partecipazioniClub = torneo.partecipazioni.filter(
        (partecipazione) =>
          partecipazione.squadra.tipo.toLowerCase() === "club"
      );

      const squadre = partecipazioniClub.map((partecipazione) => ({
        id: partecipazione.squadra.id,
        nome: partecipazione.squadra.nome,
        nazione: partecipazione.squadra.nazione,
      }));

      const partite = torneo.partite.map((partita) => ({
        id: partita.id,
        NumeroGara: partita.NumeroGara,
        dataPartita: partita.dataPartita,
        Completata: partita.Completata,
        SquadraCasaId: partita.SquadraCasaId,
        SquadraOspiteId: partita.SquadraOspiteId,
        GolCasa: partita.GolCasa,
        GolOspite: partita.GolOspite,
        AiRigori: partita.AiRigori,
        RigoriCasa: partita.RigoriCasa,
        RigoriOspite: partita.RigoriOspite,
        Fase: partita.Fase,
      }));

      const trofeoVincitore = torneo.trofei.find(
        (trofeo) => trofeo.tipo === "VINCITORE_TORNEO"
      );

      // Il vincitore viene considerato soltanto se è un club partecipante.
      const squadraVincitriceRegistrata =
        trofeoVincitore?.squadraVincitriceId ?? null;

      const squadraVincitriceId =
        squadraVincitriceRegistrata !== null &&
        squadre.some(
          (squadra) => squadra.id === squadraVincitriceRegistrata
        )
          ? squadraVincitriceRegistrata
          : null;

      const risultati = calcolaPuntiCoefficienteNazionale({
        squadre,
        partite,
        squadraVincitriceId,
        andataRitorno: torneo.andataRitorno,
      });

      // Ricostruisce esclusivamente le partecipazioni dei club.
      // Elimina anche eventuali vecchie registrazioni delle nazionali.
      await tx.partecipazioneCoefficienteNazione.deleteMany({
        where: {
          torneoId,
        },
      });

      let eventiRegistrati = 0;

      for (const risultato of risultati) {
        const partecipazione =
          await tx.partecipazioneCoefficienteNazione.create({
            data: {
              torneoId: torneo.id,
              videogiocoId: torneo.videogiocoId,
              anno: torneo.anno,
              squadraId: risultato.squadraId,
              nazione: risultato.nazione,
            },
            select: {
              id: true,
            },
          });

        if (risultato.eventi.length > 0) {
          const creazioneVoci =
            await tx.voceCoefficienteNazione.createMany({
              data: risultato.eventi.map((evento) => ({
                partecipazioneId: partecipazione.id,
                partitaId: evento.partitaId,
                tipo: evento.tipo,
                riferimento: evento.riferimento,
                punti: evento.punti,
                descrizione: evento.descrizione,
              })),
            });

          eventiRegistrati += creazioneVoci.count;
        }
      }

      const squadreSenzaNazione = risultati
        .filter((risultato) => !risultato.nazione)
        .map((risultato) => risultato.squadraNome);

      return {
        aggiornato: true,
        torneoId: torneo.id,
        torneoNome: torneo.nome,
        videogiocoId: torneo.videogiocoId,
        anno: torneo.anno,
        squadreElaborate: risultati.length,
        eventiRegistrati,
        squadreSenzaNazione,
      };
    },
    {
      maxWait: 10000,
      timeout: 60000,
    }
  );
}
