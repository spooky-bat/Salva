import type { FeatureCollection, LineString } from 'geojson';

export type GridSystemId = 'mgrs' | 'utm' | 'wgs84';

export type MetricStepM = 1 | 10 | 100 | 1000 | 10000 | 100000;

export type GridLineKind = 'gzd' | 'major' | 'minor';

export interface GridEdgeTick {
  id: string;
  side: 'top' | 'bottom' | 'left' | 'right';
  posPx: number;
  label: string;
  kind: GridLineKind;
  valueM: number;
}

export interface GridSquareLabel {
  id: string;
  xPx: number;
  yPx: number;
  label: string;
  kind: 'gzd' | 'square';
}

export interface GeoViewportBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface GridLineFeatureProps {
  kind: GridLineKind;
  axis: 'easting' | 'northing' | 'gzd' | 'lat' | 'lon';
  gzd: string;
  label: string;
}

export interface GridBuildParams {
  bounds: GeoViewportBounds;
  zoom: number;
  centerLat: number;
  widthPx: number;
  heightPx: number;
  project: (lon: number, lat: number) => { x: number; y: number };
}

export interface GridBuildResult {
  stepM: number;
  stepLabel: string;
  primaryZoneLabel: string | null;
  geoJson: FeatureCollection<LineString, GridLineFeatureProps>;
  edgeTicks: GridEdgeTick[];
  squareLabels: GridSquareLabel[];
}
