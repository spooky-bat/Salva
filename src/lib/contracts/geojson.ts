import { create } from 'zustand';
import type { Feature, Geometry, Point } from 'geojson';
import { makeId } from '@/lib/id';
import { platform } from '@/lib/platform';
import { loadStored, saveStored } from '@/lib/persist';

const STORAGE_KEY = 'salva.geojson.v1';

export interface SalvaFeatureProps {
  id: string;
  label: string;
  kind: 'marker' | 'line' | 'polygon';
  createdAt: number;
}

export type SalvaFeature = Feature<Geometry, SalvaFeatureProps>;

interface GeoJsonState {
  features: SalvaFeature[];
  addMarker: (label: string, lat: number, lon: number) => SalvaFeature;
  removeFeature: (id: string) => void;
  clear: () => void;
}

const stored = loadStored<SalvaFeature[]>(STORAGE_KEY, []);

function persist(features: SalvaFeature[]): void {
  saveStored(STORAGE_KEY, features);
}

export const useGeoJsonStore = create<GeoJsonState>((set, get) => ({
  features: Array.isArray(stored) ? stored : [],

  addMarker: (label, lat, lon) => {
    const feature: Feature<Point, SalvaFeatureProps> = {
      type: 'Feature',
      id: makeId('marker'),
      properties: {
        id: makeId('marker'),
        label,
        kind: 'marker',
        createdAt: platform.clock.now(),
      },
      geometry: {
        type: 'Point',
        coordinates: [lon, lat],
      },
    };
    // id encji i właściwości spójne
    feature.properties.id = feature.id as string;
    const features = [...get().features, feature as SalvaFeature];
    persist(features);
    set({ features });
    return feature as SalvaFeature;
  },

  removeFeature: (id) => {
    const features = get().features.filter(
      (f) => f.id !== id && f.properties?.id !== id
    );
    persist(features);
    set({ features });
  },

  clear: () => {
    persist([]);
    set({ features: [] });
  },
}));
