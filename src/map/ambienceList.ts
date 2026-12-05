import type { AmbiencePreset } from '../model/types';

export const AMBIENCES: { id: AmbiencePreset; label: string; description: string }[] = [
  { id: 'silent', label: 'Silent', description: 'Nothing but the walk' },
  { id: 'office', label: 'Office', description: 'Ventilation and a faint ballast hum' },
  { id: 'backrooms', label: 'Backrooms', description: 'Ballasts, breathing air handling, a compressor somewhere' },
  { id: 'plant', label: 'Plant room', description: 'Machinery, close and loud' },
  { id: 'elevator', label: 'Elevator music', description: 'Gentle electric keys and an original lounge melody' },
  { id: 'baths', label: 'Bath music', description: 'Slow suspended chords, soft glass bells and a spacious echo' },
];
