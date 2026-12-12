import type { MaterialKind } from './types';

export const EXTERIOR_PRESETS = {
  limestone: { name: 'Limestone', material: 'stone', color: '#e2e4e6' },
  brick: { name: 'Warm brick', material: 'brick', color: '#a45d46' },
  darkBrick: { name: 'Dark clinker brick', material: 'brick', color: '#8a746c' },
  plaster: { name: 'Ivory render', material: 'plaster', color: '#e0ddd4' },
  timber: { name: 'Cedar cladding', material: 'timber', color: '#ab8b68' },
  concrete: { name: 'Architectural concrete', material: 'concrete', color: '#bfc3c5' },
  glass: { name: 'Curtain-wall glass', material: 'glass', color: '#6b8698' },
  metal: { name: 'Brushed metal cladding', material: 'metal', color: '#8d949a' },
} as const satisfies Record<string, { name: string; material: MaterialKind; color: string }>;

export type ExteriorPreset = keyof typeof EXTERIOR_PRESETS;
