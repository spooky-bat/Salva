import { create } from 'zustand';
import type { Feature, Geometry, Point } from 'geojson';
import { makeId } from '@/lib/id';
import { platform } from '@/lib/platform';
import {
  loadSessionStored,
  registerSessionParticipant,
  saveSessionStored,
} from '@/lib/contracts/sessions';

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

function loadFeatures(): SalvaFeature[] {
  const stored = loadSessionStored<SalvaFeature[]>(STORAGE_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

function persist(features: SalvaFeature[]): void {
  saveSessionStored(STORAGE_KEY, features);
}

export const useGeoJsonStore = create<GeoJsonState>((set, get) => ({
  features: loadFeatures(),

  addMarker: (label, lat, lon) => {
    const id = makeId('marker');
    const feature: Feature<Point, SalvaFeatureProps> = {
      type: 'Feature',
      id,
      properties: {
        id,
        label,
        kind: 'marker',
        createdAt: platform.clock.now(),
      },
      geometry: {
        type: 'Point',
        coordinates: [lon, lat],
      },
    };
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

registerSessionParticipant('geojson', () => {
  useGeoJsonStore.setState({ features: loadFeatures() });
});
