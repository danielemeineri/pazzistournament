import Link from "next/link";
import { prisma } from "@/lib/prisma";

type Persona = { id: number; nome: string };
type Posizione = Persona & { punti: number; partite: Set<bigint>; stemma?: string | null };
type Gioco = Persona & { valutazioniSquadre: { squadraId: number; valutazione: number }[] };
const carta = "rounded-3xl border border-white/10 bg-[#101d32] p-5";
const titolo = "mb-3 text-lg font-bold text-amber-200";

function registra(mappa: Map<number, Posizione>, persona: Persona & { stemma?: string | null }, punti: number, partita: bigint) {
  const riga = mappa.get(persona.id) ?? { ...persona, punti: 0, partite: new Set<bigint>() };
  riga.punti += punti;
  riga.partite.add(partita);
  mappa.set(persona.id, riga);
}
function ordina(mappa: Map<number, Posizione>) {
  return [...mappa.values()].sort((a,b) => b.punti-a.punti || a.nome.localeCompare(b.nome, "it"));
}

export default async function StatisticheGioco({ gioco }: { gioco: Gioco }) {
  const torneo = { OR: [{ videogiocoId: gioco.id }, { videogiocoId: null, videogioco: { equals: gioco.nome, mode: "insensitive" as const } }] };
  const [partite, coppe, partecipanti] = await Promise.all([
    prisma.partita.findMany({
      where: { torneo, Completata: true, GolCasa: { not: null }, GolOspite: { not: null } },
      orderBy: { id: "asc" },
      select: {
        id: true, TorneoId: true, GolCasa: true, GolOspite: true, AiRigori: true, RigoriCasa: true, RigoriOspite: true,
        squadraCasa: { select: { id: true, nome: true } }, squadraOspite: { select: { id: true, nome: true } },
        storicoRanking: { select: { variazione: true, rankingSquadra: { select: { tipo: true, squadra: { select: { id:true, nome:true, stemma:true } } } } } },
        storicoRankingAllenatori: { select: { variazione: true, rankingAllenatore: { select: { partecipante: { select: { id:true, nome:true } } } } } },
        gol: { where: { tipo: { not: "AUTOGOL" } }, select: { calciatoreTorneo: { select: { calciatore: { select: { id:true, nome:true } }, squadra: { select: { nome:true } } } } } }
      }
    }),
    prisma.trofeo.findMany({ where: { torneo, tipo: "VINCITORE_TORNEO" }, select: { partecipanteVincitoreId: true } }),
    prisma.partecipante.findMany({select: {id:true, nome:true}})
  ]);
  const squadre = new Map<number,Posizione>();
  const allenatori = new Map<number,Posizione>();
  for (const p of partecipanti) {
    if (p.nome.trim().toUpperCase() !== "CPU") allenatori.set(p.id, {...p, punti:0, partite:new Set()});
  }
  const marcatori = new Map<number, Persona & { gol: number; maglie: Set<string> }>();
  const overall = new Map(gioco.valutazioniSquadre.map(v => [v.squadraId,v.valutazione]));
  let impresa: { gap:number; descrizione:string; href:string } | undefined;
  for (const p of partite) {
    // Per ogni squadra usa una sola variazione; preferisci la classifica di categoria.
    const preferite = new Map<number, (typeof p.storicoRanking)[number]>();
    for (const r of p.storicoRanking) {
      const id = r.rankingSquadra.squadra.id;
      if (!preferite.has(id) || r.rankingSquadra.tipo !== "MISTO") preferite.set(id,r);
    }
    for (const r of preferite.values()) registra(squadre,r.rankingSquadra.squadra,r.variazione,p.id);
    for (const r of p.storicoRankingAllenatori) {
      const persona = r.rankingAllenatore.partecipante;
      if (allenatori.has(persona.id)) registra(allenatori,persona,r.variazione,p.id);
    }
    for (const g of p.gol) {
      const { calciatore, squadra } = g.calciatoreTorneo;
      const voce = marcatori.get(calciatore.id) ?? { ...calciatore, gol:0, maglie:new Set<string>() };
      voce.gol++;
      voce.maglie.add(squadra.nome);
      marcatori.set(voce.id,voce);
    }
    const casa = p.squadraCasa, ospite = p.squadraOspite;
    if (!casa || !ospite || p.GolCasa === null || p.GolOspite === null) continue;
    const rc = overall.get(casa.id), ro = overall.get(ospite.id);
    if (rc === undefined || ro === undefined) continue;
    let scarto = p.GolCasa-p.GolOspite;
    const rigori = !scarto && p.AiRigori && p.RigoriCasa !== null && p.RigoriOspite !== null;
    if (rigori) scarto = (p.RigoriCasa ?? 0)-(p.RigoriOspite ?? 0);
    const gap = Math.sign(scarto)*(ro-rc);
    if (gap > (impresa?.gap ?? 0)) impresa = {
      gap, href: '/tornei/'+p.TorneoId+'/partite/'+p.id,
      descrizione: casa.nome+' ('+rc+') '+p.GolCasa+'–'+p.GolOspite+' '+ospite.nome+' ('+ro+')'+(rigori ? ' · '+p.RigoriCasa+'–'+p.RigoriOspite+' d.c.r.' : '')
    };
  }
  const top = ordina(squadre).slice(0,5);
  const tecnici = ordina(allenatori);
  const maxGol = [...marcatori.values()].reduce((max,p) => Math.max(max,p.gol),0);
  return <section className="mb-12"><h2 className="mb-5 text-3xl font-black">Statistiche di {gioco.nome}</h2>
    {!partite.length ? <p>Nessuna partita conclusa.</p> : <div className="grid gap-4 md:grid-cols-2">
      <article className={carta}><h3 className={titolo}>Top 5 squadre</h3>
        {top.length ? <ol className="space-y-3">{top.map((s,i) => <li className="flex flex-wrap items-center gap-2" key={s.id}><b>{i+1}.</b>{s.stemma && <img src={s.stemma} alt="" className="size-7 object-contain" />}<b>{s.nome}</b><span>OVR {overall.get(s.id) ?? "—"} · {s.punti} pt · {s.partite.size} PG</span></li>)}</ol> : "Nessun dato ranking disponibile."}
      </article>
      <article className={carta}><h3 className={titolo}>Miglior marcatore</h3>
        {!maxGol && "Nessun gol attribuito."}{[...marcatori.values()].filter(p => p.gol===maxGol).map(p => <p key={p.id}><Link className="font-bold underline" href={'/calciatori/'+p.id}>{p.nome}</Link> · {p.gol} gol · {[...p.maglie].join(", ")}</p>)}
      </article>
      <article className={carta}><h3 className={titolo}>Classifica allenatori</h3><ol className="space-y-2">{tecnici.map(a => <li key={a.id}><b>{a.nome}</b> · {a.punti} pt · {a.partite.size} PG · {coppe.filter(t => t.partecipanteVincitoreId===a.id).length} coppe</li>)}</ol></article>
      <article className={carta}><h3 className={titolo}>Impresa più grande</h3>{impresa ? <><p className="mb-2">Vittoria con {impresa.gap} punti di overall in meno</p><Link className="font-bold underline" href={impresa.href}>{impresa.descrizione}</Link></> : "Nessuna vittoria contro una squadra con overall superiore tra le partite valutabili."}</article>
    </div>}
  </section>;
}
