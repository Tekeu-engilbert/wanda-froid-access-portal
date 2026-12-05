import { lineHt, totals, type Line } from "@/lib/invoice";

const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const pct = (r: number) => `${r.toLocaleString("fr-FR")} %`;

export function LinesTable({ lines }: { lines: Line[] }) {
  const t = totals(lines);
  return (
    <>
      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr className="bg-navy text-left text-white">
            <th className="p-1.5">Désignation</th><th className="p-1.5 text-right">Qté</th><th className="p-1.5 text-right">P.U. HT</th><th className="p-1.5 text-right">TVA</th><th className="p-1.5 text-right">Total HT</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.label} className="border-b border-neutral-300">
              <td className="p-1.5">{l.label}</td>
              <td className="p-1.5 text-right">{l.qty.toLocaleString("fr-FR")}</td>
              <td className="p-1.5 text-right">{eur(l.unitHt)}</td>
              <td className="p-1.5 text-right">{pct(l.vat)}</td>
              <td className="p-1.5 text-right">{eur(lineHt(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex justify-end">
        <table className="w-64 border-collapse">
          <tbody>
            <tr><td className="p-1">Total HT</td><td className="p-1 text-right font-semibold">{eur(t.ht)}</td></tr>
            {t.vatLines.map((v) => (
              <tr key={v.rate}><td className="p-1">TVA {pct(v.rate)} sur {eur(v.base)}</td><td className="p-1 text-right">{eur(v.vat)}</td></tr>
            ))}
            <tr><td className="p-1">Total TVA</td><td className="p-1 text-right font-semibold">{eur(t.tva)}</td></tr>
            <tr className="bg-navy text-white"><td className="p-1.5 font-bold">Total TTC</td><td className="p-1.5 text-right text-sm font-bold">{eur(t.ttc)}</td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ClientBlock({ title = "Client", lines }: { title?: string; lines: string[] }) {
  return (
    <div className="ml-auto mt-4 w-[85mm] rounded border border-neutral-400 p-2.5">
      <p className="text-[9px] font-bold uppercase text-neutral-500">{title}</p>
      {lines.map((l, i) => <p key={l} className={i === 0 ? "text-sm font-bold" : ""}>{l}</p>)}
    </div>
  );
}
