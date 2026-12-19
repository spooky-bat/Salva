import { Ruler } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { ToolsOverlay } from './ToolsOverlay';
import { ToolsPanel } from './ToolsPanel';

export const toolsModule: SalvaModule = {
  id: 'tools',
  titleKey: 'tools.title',
  descriptionKey: 'tools.description',
  icon: Ruler,
  order: 30,
  rail: false,
  Panel: ToolsPanel,
  MapOverlay: ToolsOverlay,
};
