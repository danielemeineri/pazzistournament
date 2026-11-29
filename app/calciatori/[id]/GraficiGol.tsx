type Riga = {
  gioco: string;
  torneo: { id: number; nome: string; anno: number };
  squadra: { id: number; nome: string };
  gol: number;
};

function punto(angolo: number, profondita = 0) {
  return `${140 + 112 * Math.cos(angolo)} ${70 + 53 * Math.sin(angolo) + profondita}`;
}

function arco(inizio: number, fine: number) {
  return `A 112 53 0 ${fine - inizio > Math.PI ? 1 : 0} 1 ${punto(fine)}`;
}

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
  let fine = -Math.PI / 2;
  const voci = [...dati].sort((a, b) => b[1].gol - a[1].gol).map(([id, voce], i) => {
    const inizio = fine;
    const quota = voce.gol / totale;
    fine += quota * Math.PI * 2;
    const tinta = [43, 201, 164, 267, 14, 224][i] ?? (i * 137.5) % 360;
    return { id, ...voce, quota, inizio, fine, tinta, colore: `hsl(${tinta} 72% 61%)` };
  });
  const prefisso = titolo.replace(/ /g, "-");
  return <article className="min-w-0 rounded-3xl border border-amber-200/20 bg-gradient-to-b from-[#1a304c] via-[#101d32] to-[#0b1629] p-5 shadow-xl">
    <h3 className="text-xl font-bold text-amber-100">{titolo}</h3>
    {totale ? <>
      <svg aria-hidden="true" viewBox="0 0 280 166" className="mx-auto my-3 block w-full max-w-80">
        <defs>
          <radialGradient id={prefisso+"-ombra"}><stop stopColor="#000" stopOpacity=".7"/><stop offset="1" stopColor="#000" stopOpacity="0"/></radialGradient>
          {voci.map((v,i) => <linearGradient key={v.id} id={prefisso+i} x2=".75" y2="1">
            <stop stopColor={`hsl(${v.tinta} 84% 77%)`}/><stop offset=".48" stopColor={v.colore}/><stop offset="1" stopColor={`hsl(${v.tinta} 68% 46%)`}/>
          </linearGradient>)}
        </defs>
        <ellipse cx="140" cy="121" rx="134" ry="39" fill={`url(#${prefisso}-ombra)`}/>
        {voci.map(v => {
          // La parete è visibile solo nella metà anteriore dell'ellisse.
          const a = Math.max(0, v.inizio), b = Math.min(Math.PI, v.fine);
          if (b <= a) return null;
          return <path key={v.id} fill={`hsl(${v.tinta} 60% 32%)`}
            d={`M ${punto(a)} ${arco(a,b)} L ${punto(b,18)} A 112 53 0 0 0 ${punto(a,18)} Z`}/>;
        })}
        {voci.map((v,i) => voci.length === 1
          ? <ellipse key={v.id} cx="140" cy="70" rx="112" ry="53" fill={`url(#${prefisso+i})`} stroke="#fff5" />
          : <path key={v.id} d={`M 140 70 L ${punto(v.inizio)} ${arco(v.inizio,v.fine)} Z`}
              fill={`url(#${prefisso+i})`} stroke="#fff5" strokeWidth=".8" strokeLinejoin="round" />)}
      </svg>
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
