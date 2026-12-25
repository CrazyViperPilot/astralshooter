/** Alle Stimmen der Kampagne. */
export interface Speaker {
  name: string
  role: string
  color: string
  /** Tonhöhe des Funkgeräuschs in Hertz. */
  pitch: number
}

export const cast: Record<string, Speaker> = {
  voss: { name: 'Kommandantin Voss', role: 'Hohe Warte', color: '#ffc06a', pitch: 205 },
  mira: { name: 'Mira Taal', role: 'Funkerin', color: '#7fe9ff', pitch: 262 },
  jost: { name: 'Jost Harkort', role: 'Schichtleiter', color: '#e0a57c', pitch: 118 },
  ines: { name: 'Ines Okoro', role: 'Werkstofftechnikerin', color: '#a9f0a0', pitch: 288 },
  amal: { name: 'Dr. Amal Reuter', role: 'Ärztin', color: '#d9e4ff', pitch: 224 },
  viktor: { name: 'Viktor Halm', role: 'Konstrukteur', color: '#c5b69d', pitch: 134 },
  thea: { name: 'Thea Morgen', role: 'Archivarin', color: '#ffd9ef', pitch: 241 },
  noor: { name: 'Noor Ekdahl', role: 'Falke 06', color: '#ff9d7a', pitch: 252 },
  lot: { name: 'LOT', role: 'Leitsystem', color: '#8dffd0', pitch: 392 },
  tomas: { name: 'Tomas Voss', role: 'Steiger, Schicht Neun', color: '#fff3c4', pitch: 142 },
  schicht: { name: 'Schicht Neun', role: 'im Gitter', color: '#fff3c4', pitch: 170 },
  riegel: { name: 'Der Riegel', role: 'Zweite Weisung', color: '#ff5f4a', pitch: 62 },
  log: { name: 'Logbuch', role: 'Aufzeichnung', color: '#9bb6cc', pitch: 0 },
}

/** Eigene Level dürfen beliebige Namen verwenden. */
export const speaker = (who: string): Speaker =>
  (Object.hasOwn(cast, who) && cast[who]) || { name: who, role: '', color: '#cfe3f3', pitch: 200 }
