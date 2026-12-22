import { t } from '@/lib/i18n';
import { clearCursorSession, setCursorSession } from '@/lib/contracts/cursor';
import { boundsFromCorners } from './tileMath';
import { useOfflineMapUiStore } from './store';

const PICK_SESSION_ID = 'offline-map-rect';

function resetPick(): void {
  useOfflineMapUiStore.getState().setCornerA(null);
}

/**
 * Dwuetapowe wskazywanie prostokąta kursorem: pierwsze zatwierdzenie zapisuje
 * narożnik A, drugie wyznacza obszar z A i bieżącego położenia kursora.
 */
export function startRectPick(): void {
  const ui = useOfflineMapUiStore.getState();
  ui.setPendingBounds(null);
  ui.setCornerA(null);

  const stage2 = (lat: number, lon: number) => {
    const cornerA = useOfflineMapUiStore.getState().cornerA;
    if (cornerA) {
      useOfflineMapUiStore
        .getState()
        .setPendingBounds(boundsFromCorners(cornerA, { lat, lon }));
    }
    useOfflineMapUiStore.getState().setCornerA(null);
    clearCursorSession(PICK_SESSION_ID);
    return true;
  };

  const startStage2 = () => {
    setCursorSession(PICK_SESSION_ID, stage2, {
      hint: t('offlineMap.pickSecond'),
      onCancel: resetPick,
    });
  };

  const stage1 = (lat: number, lon: number) => {
    useOfflineMapUiStore.getState().setCornerA({ lat, lon });
    // Po zatwierdzeniu confirmCursor zamyka sesję — kolejny etap startuje
    // w mikrozadaniu, żeby nie został od razu wyrejestrowany.
    queueMicrotask(startStage2);
    return true;
  };

  setCursorSession(PICK_SESSION_ID, stage1, {
    hint: t('offlineMap.pickFirst'),
    onCancel: resetPick,
  });
}
