// Calcul des totaux d'un devis ou d'une facture (montants en euros, arrondis au centime).
// Le taux 0 est réservé aux données de démonstration : il ne vaut pas reconnaissance d’une exonération.\nexport type VatRate = 0 | 20 | 10 | 5.5;
export type Line = { label: string; qty: number; unitHt: number; vat: VatRate };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function lineHt(l: Line): number {
  return r2(l.qty * l.unitHt);
}

export function totals(lines: Line[]) {
  const byRate = new Map<VatRate, { base: number; vat: number }>();
  for (const l of lines) {
    const cur = byRate.get(l.vat) ?? { base: 0, vat: 0 };
    cur.base = r2(cur.base + lineHt(l));
    byRate.set(l.vat, cur);
  }
  const vatLines = [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, v]) => ({ rate, base: v.base, vat: r2((v.base * rate) / 100) }));
  const ht = r2(vatLines.reduce((s, v) => s + v.base, 0));
  const tva = r2(vatLines.reduce((s, v) => s + v.vat, 0));
  return { ht, tva, ttc: r2(ht + tva), vatLines };
}
