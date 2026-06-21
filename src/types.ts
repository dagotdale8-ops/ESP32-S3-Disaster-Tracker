export interface Earthquake {
  id: string;
  magnitude: number;
  depth: number;
  region: string;
  lat: number;
  lng: number;
  time: Date;
  timestamp: string;
}

export interface Volcano {
  name: string;
  lat: number;
  lng: number;
  alertLevel: number;
  status: string;
}

export interface Typhoon {
  name: string;
  lat: number;
  lng: number;
  windSpeed: number;
  pressure: number;
  category: number;
}

export interface Flood {
  province: string;
  intensity: 'Low' | 'Moderate' | 'High';
  affectedAreas: number;
}

export interface DisasterAlert {
  type: 'earthquake' | 'volcano' | 'typhoon' | 'flood';
  title: string;
  location: string;
  time: Date;
  severity: 'critical' | 'warning' | 'info';
  description: string;
}

export interface DisasterData {
  earthquakes: Earthquake[];
  volcanoes: Volcano[];
  typhoons: Typhoon[];
  floods: Flood[];
  alerts: DisasterAlert[];
  lastUpdated: Date;
}

export type EmergencyLevel = 'NORMAL' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
