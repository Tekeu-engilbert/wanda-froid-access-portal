import type { Line } from "./invoice";
// Lignes fictives de démonstration. Le taux 0 % est un placeholder technique, pas une exonération fiscale.
export const quoteLines: Line[] = [
  { label: "Compresseur Tecumseh CAJ4519Z (fourniture)", qty: 1, unitHt: 1850, vat: 0 },
  { label: "Fluide frigorigène R-449A (kg)", qty: 4.5, unitHt: 68, vat: 0 },
  { label: "Main-d'œuvre technicien (heure)", qty: 6, unitHt: 65, vat: 0 },
  { label: "Déplacement zone Lyon", qty: 1, unitHt: 45, vat: 0 },
];
export const invoiceLines: Line[] = [
  { label: "Entretien annuel climatiseur mural Daikin", qty: 1, unitHt: 120, vat: 0 },
  { label: "Remplacement filtre (fourniture)", qty: 2, unitHt: 18, vat: 0 },
  { label: "Remplacement thermostat programmable (rénovation énergétique)", qty: 1, unitHt: 210, vat: 0 },
  { label: "Kit de nettoyage antibactérien", qty: 1, unitHt: 25, vat: 0 },
];
