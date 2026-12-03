export interface FisheryLocation {
  id: string;
  name: string;
  region?: string;
  state?: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  usgsStationId?: string;
  /** Supports both standalone °F/°C display and BiteWindow Vector7 telemetry */
  waterTemp?: number;
  waterTempF?: number;
  flowRate?: string;
  streamflowCfs?: number;
  barometerHpa?: number;
  barometer3hDelta?: number;
  elevationMeters?: number;
}
