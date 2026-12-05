import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, LayoutGrid, Shuffle, SlidersHorizontal, X } from 'lucide-react';
import { BACKROOMS_SEED } from './demo/ids';
import type { BackroomsOptions } from './demo/backrooms';
import { generateOfficeLayout } from './demo/officeLayout';

function BackroomsOptionsModal({
  seed,
  size,
  busy,
  onSeedChange,
  onSizeChange,
  onSubmit,
  onClose,
}: {
  seed: string;
  size: number;
  busy: boolean;
  onSeedChange: (seed: string) => void;
  onSizeChange: (size: number) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialogRef.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  const layout = useMemo(() => generateOfficeLayout(`${seed.trim() || BACKROOMS_SEED}/office/0`, size), [seed, size]);
  const walls = useMemo(
    () =>
      layout.boundaries
        .map(e => {
          const [x, y] = e.start,
            [xx, yy] = e.end;
          if (!e.passage) return `M${x},${y}L${xx},${yy}`;
          return `M${x},${y}l${(xx - x) * 0.3},${(yy - y) * 0.3}M${x + (xx - x) * 0.7},${y + (yy - y) * 0.7}L${xx},${yy}`;
        })
        .join(''),
    [layout.boundaries],
  );

  return (
    <dialog
      ref={dialogRef}
      className="modal backrooms-modal"
      aria-label="Backrooms generator options"
      onCancel={onClose}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="backrooms-modal-body"
        onSubmit={e => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="modal-head">
          <div>
            <h2>The Backrooms · Generator</h2>
            <p className="modal-sub">Customize the procedural office seed and floor dimensions before generating.</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="backrooms-modal-grid">
          <svg
            className="backrooms-preview"
            viewBox={`-0.5 -0.5 ${size + 1} ${size + 1}`}
            role="img"
            aria-label={`Generated office plan with ${layout.rooms.length} connected rooms`}
          >
            <rect width={size} height={size} fill="#aea16d" />
            {layout.rooms.map((room, i) => (
              <rect
                key={i}
                x={room.x}
                y={room.y}
                width={room.width}
                height={room.depth}
                fill="#e3d59b"
                opacity={0.2 + room.noise * 0.6}
              />
            ))}
            <path d={walls} fill="none" stroke="#665b35" strokeWidth="0.085" />
          </svg>

          <div className="backrooms-modal-fields">
            <label className="backrooms-field">
              Layout seed
              <span className="backrooms-seed">
                <input
                  value={seed}
                  maxLength={80}
                  onChange={e => onSeedChange(e.target.value)}
                  aria-label="Office layout seed"
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Randomize office seed"
                  title="Randomize seed"
                  onClick={() => onSeedChange(crypto.randomUUID().slice(0, 8))}
                >
                  <Shuffle size={16} />
                </button>
              </span>
            </label>

            <label className="backrooms-field">
              Floor size
              <select value={size} onChange={e => onSizeChange(Number(e.target.value))} aria-label="Office floor size">
                <option value={24}>144 × 144 m</option>
                <option value={28}>168 × 168 m</option>
                <option value={36}>216 × 216 m</option>
              </select>
            </label>

            <span className="backrooms-count">
              {layout.rooms.length} rooms on Level 0 · 3 office levels · 2 bath levels
            </span>
          </div>
        </div>

        <footer>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit" disabled={busy}>
            {busy ? 'Generating…' : 'Generate & open'}
            <ArrowRight size={15} />
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function BackroomsCard({ onOpen }: { onOpen: (options: BackroomsOptions) => Promise<void> }) {
  const [seed, setSeed] = useState(BACKROOMS_SEED),
    [size, setSize] = useState(28),
    [busy, setBusy] = useState(false),
    [modalOpen, setModalOpen] = useState(false);

  const launch = async () => {
    setBusy(true);
    try {
      await onOpen({ seed, size });
      setModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="home-card demo backrooms-card">
        <span className="home-card-icon">
          <LayoutGrid size={26} />
        </span>
        <strong>The Backrooms · Offices &amp; pools</strong>
        <p>
          Procedurally generated endless yellow offices, vast open galleries and tiled bath levels with clear pools and
          winding water slides.
        </p>
        <span className="home-card-footer backrooms-footer">
          <button type="button" className="home-open backrooms-action" disabled={busy} onClick={() => void launch()}>
            {busy ? 'Generating…' : 'Open offices'}
            <ArrowRight size={15} />
          </button>
          <button
            type="button"
            className="backrooms-options-btn"
            aria-label="Backrooms generator options"
            title="Configure seed and floor size"
            onClick={() => setModalOpen(true)}
          >
            <SlidersHorizontal size={13} />
            <span>Options</span>
          </button>
        </span>
      </div>

      {modalOpen && (
        <BackroomsOptionsModal
          seed={seed}
          size={size}
          busy={busy}
          onSeedChange={setSeed}
          onSizeChange={setSize}
          onSubmit={() => void launch()}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}
