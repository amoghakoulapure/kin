import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BOOK_META, SPREADS } from '../config/spreads';
import { useKin } from '../context/KinContext';
import { AudioEngine } from '../lib/AudioEngine';
import { BookScene } from './BookScene';
import { OverlayHUD } from './OverlayHUD';
import { SpreadLeftPage } from './SpreadPages';
import { KinBrand } from './KinBrand';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

const ReducedMotionBook: React.FC<{
  isOpen: boolean;
  spreadIndex: number;
  onOpenBook: () => void;
  onChangeSpread: (next: number) => void;
}> = ({ isOpen, spreadIndex, onOpenBook, onChangeSpread }) => {
  const spread = SPREADS[spreadIndex] || SPREADS[0];

  if (!isOpen) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#EAE4D7] p-6">
        <button
          type="button"
          onClick={() => {
            AudioEngine.playCoverToggle(true);
            onOpenBook();
          }}
          className="group relative flex h-[540px] w-[400px] flex-col items-center justify-between rounded-r-md border-l-8 border-[#1B201B] bg-[#262B26] p-10 text-[#C5A059] shadow-2xl transition-opacity duration-500"
        >
          <div className="h-full w-full border border-[#C5A059]/60 p-6 flex flex-col items-center justify-between">
            <KinBrand variant="mark" tone="gold" className="h-14 w-14 mt-4" />
            <div className="text-center">
              <h1 className="font-display text-[48px] font-semibold uppercase tracking-[0.08em] text-[#C5A059]">
                {BOOK_META.title}
              </h1>
              <p className="mt-2 font-display italic text-[18px] text-[#C5A059]/85">
                {BOOK_META.subtitle}
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]/75">
              Click Cover to Open
            </span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#EAE4D7] p-4 sm:p-10">
      <div className="grid h-[min(78vh,680px)] w-full max-w-5xl grid-cols-1 md:grid-cols-2 overflow-hidden rounded border border-[#231F1D]/18 bg-[#FAF6EE] shadow-2xl transition-opacity duration-500">
        <div className="h-full overflow-hidden border-r border-[#231F1D]/12 p-8 sm:p-10">
          <SpreadLeftPage spreadIndex={spreadIndex} onJumpSpread={onChangeSpread} />
        </div>
        <div
          className="hidden md:flex flex-col items-center justify-between p-10"
          style={{
            background: `linear-gradient(180deg, ${spread.layers[0]} 0%, ${spread.layers[1]} 48%, ${spread.layers[3]} 100%)`,
          }}
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#FAF6EE]/80 bg-[#231F1D]/35 px-3 py-1 rounded-full">
            {spread.phaseName} · {spread.timeLabel}
          </span>
          <div className="text-center text-[#FAF6EE] drop-shadow">
            <div className="font-display italic text-[28px]">{spread.title}</div>
            <p className="mt-2 font-serif text-[14px] max-w-[30ch] opacity-90">{spread.dioramaCaption}</p>
          </div>
          <div className="flex items-center gap-2">
            {spread.layers.map((c, idx) => (
              <span key={c + idx} className="h-3 w-3 rounded-full border border-[#FAF6EE]/40" style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface FolioShowcaseProps {
  onExitFolio: () => void;
}

export const FolioShowcase: React.FC<FolioShowcaseProps> = ({ onExitFolio }) => {
  const { toast } = useKin();
  const reducedMotion = usePrefersReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [tiltInspect, setTiltInspect] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);

  const handleToggleCover = useCallback(() => setIsOpen(v => !v), []);
  const handleOpenBook = useCallback(() => setIsOpen(true), []);
  const handleChangeSpread = useCallback((next: number) => {
    setSpreadIndex(Math.max(0, Math.min(SPREADS.length - 1, next)));
  }, []);
  const handleToggleMute = useCallback(() => setMuted(AudioEngine.toggleMute()), []);

  return (
    <main className="relative h-screen w-full overflow-hidden bg-[#EAE4D7]">
      {/* Return to primary Sprint Plan & PM Workspace */}
      <div className="fixed right-5 top-4 z-40">
        <button
          type="button"
          onClick={onExitFolio}
          className="flex items-center gap-1.5 rounded-full border border-[#231F1D]/15 bg-[#231F1D]/85 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#FAF6EE] shadow-md backdrop-blur-md transition hover:bg-[#231F1D]"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#C5A059]" />
          Sprint Workspace
        </button>
      </div>

      {reducedMotion ? (
        <ReducedMotionBook
          isOpen={isOpen}
          spreadIndex={spreadIndex}
          onOpenBook={handleOpenBook}
          onChangeSpread={handleChangeSpread}
        />
      ) : (
        <BookScene
          isOpen={isOpen}
          spreadIndex={spreadIndex}
          tiltInspect={tiltInspect}
          onOpenBook={handleOpenBook}
          onChangeSpread={handleChangeSpread}
          renderLeftPage={idx => <SpreadLeftPage spreadIndex={idx} onJumpSpread={handleChangeSpread} compact />}
        />
      )}

      <OverlayHUD
        isOpen={isOpen}
        spreadIndex={spreadIndex}
        muted={muted}
        tiltInspect={tiltInspect}
        readerOpen={readerOpen}
        reducedMotion={reducedMotion}
        toast={toast}
        onToggleCover={handleToggleCover}
        onChangeSpread={handleChangeSpread}
        onToggleMute={handleToggleMute}
        onToggleTilt={() => setTiltInspect(v => !v)}
        onSetReaderOpen={setReaderOpen}
      />
    </main>
  );
};

export default FolioShowcase;
