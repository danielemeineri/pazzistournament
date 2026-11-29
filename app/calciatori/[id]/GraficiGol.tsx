type Riga = {
  gioco: string;
  torneo: { id: number; nome: string; anno: number };
  squadra: { id: number; nome: string };
  gol: number;
};

function Torta({ titolo, righe, gruppo }: {
  titolo: string;
  righe: Riga[];
  gruppo: (r: Riga) => [string | number, string];
}) {
  const dati = new Map<string | number, { nome: string; gol: number }>();
  let totale = 0;
  for (const r of righe) {
    if (!r.gol) continue;
    const [id, nome] = gruppo(r);
    dati.set(id, { nome, gol: (dati.get(id)?.gol ?? 0) + r.gol });
    totale += r.gol;
  }
  let fine = 0;
  const voci = [...dati].sort((a,b) => b[1].gol - a[1].gol).map(([id, voce], i) => {
    const inizio = fine;
    const quota = voce.gol / totale;
    fine += quota * 100;
    const colore = i === 0 ? "#edc471" : 'hsl(' + ((205 + (i-1)*137.5) % 360) + ' 68% 62%)';
    return { id, ...voce, quota, colore, arco: colore + ' ' + inizio + '% ' + fine + '%' };
  });
  return <article className="min-w-0 rounded-3xl border border-white/10 bg-[#101d32] p-5">
    <h3 className="text-xl font-bold">{titolo}</h3>
    {totale ? <>
      <div aria-hidden="true" className="mx-auto my-6 size-36 rounded-full" style={{ background: 'conic-gradient(' + voci.map(v => v.arco).join(', ') + (voci.length === 1 ? ', #edc471 100%' : '') + ')' }} />
      <ul className="space-y-2">{voci.map(v => <li key={v.id} className="flex items-baseline gap-2 text-sm">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: v.colore }} />
        <span className="flex-1">{v.nome}</span><span>{v.gol} gol · {v.quota.toLocaleString('it-IT', { style:'percent', maximumFractionDigits:1 })}</span>
      </li>)}</ul>
    </> : <p className="mt-4 text-slate-400">Nessun gol registrato.</p>}
  </article>;
}

export default function GraficiGol({ righe }: { righe: Riga[] }) {
  return <section><h2 className="mb-5 text-3xl font-black">I gol in carriera</h2>
    <div className="grid gap-4 lg:grid-cols-3">
      <Torta titolo="Per videogioco" righe={righe} gruppo={r => [r.gioco.toLocaleLowerCase('it'), r.gioco]} />
      <Torta titolo="Per torneo" righe={righe} gruppo={r => [r.torneo.id, r.torneo.nome + ' · ' + r.torneo.anno]} />
      <Torta titolo="Per squadra" righe={righe} gruppo={r => [r.squadra.id, r.squadra.nome]} />
    </div></section>;
}
