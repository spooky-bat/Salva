import type {
  GridBuildParams,
  GridBuildResult,
  GridSystemId,
} from './types';
import { buildMgrsViewportGrid } from './viewportMgrs';
import { buildUtmViewportGrid } from './viewportUtm';
import { buildWgs84ViewportGrid } from './viewportWgs84';

/** Buduje siatkę wybranego układu wraz z etykietami dla bieżącego widoku mapy. */
export function buildViewportGrid(
  system: GridSystemId,
  params: GridBuildParams
): GridBuildResult {
  switch (system) {
    case 'utm':
      return buildUtmViewportGrid(params);
    case 'wgs84':
      return buildWgs84ViewportGrid(params);
    case 'mgrs':
    default:
      return buildMgrsViewportGrid(params);
  }
}
