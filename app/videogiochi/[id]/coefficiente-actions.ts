
"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { aggiornaCoefficienteNazionale } from "@/lib/statistiche/aggiorna-coefficiente-nazionale";

export async function ricalcolaCoefficientiVideogioco(
  videogiocoId: number
) {
  await requireAdmin();

  if (!Number.isInteger(videogiocoId) || videogiocoId <= 0) {
    throw new Error("Videogioco non valido.");
  }

  const tornei = await prisma.torneo.findMany({
    where: {
      videogiocoId,
    },
    select: {
      id: true,
      nome: true,
      anno: true,
    },
    orderBy: [
      { anno: "asc" },
      { id: "asc" },
    ],
  });

  let aggiornati = 0;
  let saltati = 0;
  let squadreElaborate = 0;
  let eventiRegistrati = 0;

  const errori: {
    torneoId: number;
    torneoNome: string;
    messaggio: string;
  }[] = [];

  const squadreSenzaNazione = new Set<string>();

  for (const torneo of tornei) {
    try {
      const risultato = await aggiornaCoefficienteNazionale(torneo.id);

      if (risultato.aggiornato !== true) {
        saltati++;
        continue;
      }

      aggiornati++;
      squadreElaborate += risultato.squadreElaborate;
      eventiRegistrati += risultato.eventiRegistrati;

      for (const nome of risultato.squadreSenzaNazione) {
        squadreSenzaNazione.add(nome);
      }
    } catch (errore) {
      errori.push({
        torneoId: torneo.id,
        torneoNome: torneo.nome,
        messaggio:
          errore instanceof Error
            ? errore.message
            : "Errore sconosciuto durante il ricalcolo.",
      });
    }
  }

  return {
    totaleTornei: tornei.length,
    aggiornati,
    saltati,
    squadreElaborate,
    eventiRegistrati,
    squadreSenzaNazione: Array.from(squadreSenzaNazione).sort(),
    errori,
  };
}
