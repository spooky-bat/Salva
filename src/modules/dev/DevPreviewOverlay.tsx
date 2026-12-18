import { useDevPrefsStore } from '@/lib/contracts/dev';
import { RadialMenuPreview } from './RadialMenuPreview';

export function DevPreviewOverlay() {
  const open = useDevPrefsStore((s) => s.radialPreviewOpen);
  const shape = useDevPrefsStore((s) => s.radialShape);
  const setRadialShape = useDevPrefsStore((s) => s.setRadialShape);
  const setRadialPreviewOpen = useDevPrefsStore(
    (s) => s.setRadialPreviewOpen
  );

  if (!open) return null;

  return (
    <RadialMenuPreview
      shape={shape}
      onSelectShape={setRadialShape}
      onClose={() => setRadialPreviewOpen(false)}
    />
  );
}
