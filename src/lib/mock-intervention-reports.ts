export type ReportPhoto = { name: string; dataUrl: string };

export type InterventionReport = {
  interventionId: string;
  reportNumber: string;
  visitType: string;
  arrivalTime: string;
  departureTime: string;
  findings: string;
  workDone: string;
  measurements: { hp: string; bp: string; roomTemperature: string; supplyTemperature: string; compressorAmps: string; other: string };
  partsUsed: string;
  refrigerantAdded: string;
  refrigerantRecovered: string;
  recommendations: string;
  followUp: string;
  photos: ReportPhoto[];
  technicianName: string;
  clientName: string;
  clientComment: string;
  status: "brouillon" | "valide";
  updatedAt: string;
};

export const createEmptyReport = (interventionId: string, technicianName: string): InterventionReport => ({
  interventionId,
  reportNumber: `BI-${interventionId}`,
  visitType: "Dépannage",
  arrivalTime: "",
  departureTime: "",
  findings: "",
  workDone: "",
  measurements: { hp: "", bp: "", roomTemperature: "", supplyTemperature: "", compressorAmps: "", other: "" },
  partsUsed: "",
  refrigerantAdded: "0",
  refrigerantRecovered: "0",
  recommendations: "",
  followUp: "Aucune",
  photos: [],
  technicianName,
  clientName: "",
  clientComment: "",
  status: "brouillon",
  updatedAt: new Date().toISOString(),
});
