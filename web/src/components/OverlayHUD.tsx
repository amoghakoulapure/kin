import React, { useEffect } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BOOK_META, SPREADS } from '../config/spreads';
import { AudioEngine } from '../lib/AudioEngine';
import { KinBrand } from './KinBrand';
import { SpreadLeftPage } from './SpreadPages';

interface OverlayHUDProps {
  isOpen: boolean;
  spreadIndex: number;
  muted: boolean;
  tiltInspect: boolean;
  readerOpen: boolean;
  reducedMotion: boolean;
  toast: string | null;
  onToggleCover: () => void;
  onChangeSpread: (next: number) => void;
  onToggleMute: () => void;
  onToggleTilt: () => void;
  onSetReaderOpen: (open: boolean) => void;
}

/**
 * Floating bottom-center pill HUD (backdrop-blur-md, bg-[#231F1D]/80, text #FAF6EE)
 * with Previous/Next controls, spread indicator dots, procedural paper-rustle toggle,
 * 3D diorama inspect angle toggle, and Accessible Plain-Text Reader modal.
 */
export const OverlayHUD: React.FC<OverlayHUDProps> = ({
  isOpen,
  spreadIndex,
  muted,
  tiltInspect,
  readerOpen,
  reducedMotion,
  toast,
  onToggleCover,
  onChangeSpread,
  onToggleMute,
  onToggleTilt,
  onSetReaderOpen,
}) => {
  const spread = SPREADS[spreadIndex] || SPREADS[0];

  // Keyboard navigation (Left / Right arrows + Escape)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape' && readerOpen) {
        onSetReaderOpen(false);
      } else if (e.key === 'ArrowRight' && isOpen && spreadIndex < SPREADS.length - 1) {
        onChangeSpread(spreadIndex + 1);
      } else if (e.key === 'ArrowLeft' && isOpen && spreadIndex > 0) {
        onChangeSpread(spreadIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, spreadIndex, readerOpen, onChangeSpread, onSetReaderOpen]);

  return (
    <>
      {/* Subtle Top-Left Gallery Colophon Bar with KIN Wordmark */}
      <div className="pointer-events-none fixed left-5 top-4 z-30 flex items-center gap-3">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#231F1D]/12 bg-[#FAF6EE]/85 px-3.5 py-1.5 shadow-sm backdrop-blur-md">
          <KinBrand variant="wordmark" tone="ink" className="h-4 w-auto" />
          <span className="h-3 w-px bg-[#231F1D]/20" />
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#231F1D]/70">
            {isOpen ? `${spread.phaseName} · ${spread.timeLabel}` : 'Closed Folio'}
          </span>
        </div>
      </div>

      {/* Live Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-full border border-[#C5A059]/45 bg-[#231F1D]/92 px-4 py-1.5 font-mono text-[11px] tracking-[0.06em] text-[#FAF6EE] shadow-lg backdrop-blur-md"
        >
          {toast}
        </div>
      )}

      {/* Floating Bottom-Center Pill HUD */}
      <nav
        aria-label="Book navigation and controls"
        className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#FAF6EE]/15 bg-[#231F1D]/80 px-3 py-2 text-[#FAF6EE] shadow-2xl backdrop-blur-md"
      >
        {/* Cover Open / Close Button with official KIN app icon */}
        <button
          type="button"
          onClick={() => {
            AudioEngine.playCoverToggle(!isOpen);
            onToggleCover();
          }}
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#FAF6EE]/90 transition hover:bg-[#FAF6EE]/12"
          title={isOpen ? 'Close hardcover' : 'Open book'}
        >
          <KinBrand variant="icon" className="h-4 w-4 rounded-[4px]" />
          <span className="hidden sm:inline">{isOpen ? 'Cover' : 'Open'}</span>
        </button>

        <span className="h-4 w-px bg-[#FAF6EE]/18" />

        {/* Previous Spread */}
        <button
          type="button"
          disabled={!isOpen || spreadIndex === 0}
          onClick={() => onChangeSpread(Math.max(0, spreadIndex - 1))}
          className="rounded-full p-1.5 text-[#FAF6EE] transition hover:bg-[#FAF6EE]/12 disabled:opacity-30"
          aria-label="Previous spread"
          title="Previous spread (←)"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* 4 Spread Indicator Dots */}
        <div className="flex items-center gap-2 px-1" role="tablist" aria-label="Book spreads">
          {SPREADS.map(s => {
            const active = isOpen && s.index === spreadIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${s.phaseName} (${s.timeLabel}): ${s.title}`}
                title={`${s.phaseName} (${s.timeLabel}) — ${s.title}`}
                onClick={() => {
                  if (!isOpen) onToggleCover();
                  onChangeSpread(s.index);
                }}
                className={`group relative flex items-center justify-center rounded-full transition-all ${
                  active ? 'h-2.5 w-6 bg-[#C5A059]' : 'h-2 w-2 bg-[#FAF6EE]/40 hover:bg-[#FAF6EE]/80'
                }`}
              />
            );
          })}
        </div>

        {/* Next Spread */}
        <button
          type="button"
          disabled={!isOpen || spreadIndex === SPREADS.length - 1}
          onClick={() => onChangeSpread(Math.min(SPREADS.length - 1, spreadIndex + 1))}
          className="rounded-full p-1.5 text-[#FAF6EE] transition hover:bg-[#FAF6EE]/12 disabled:opacity-30"
          aria-label="Next spread"
          title="Next spread (→)"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <span className="h-4 w-px bg-[#FAF6EE]/18" />

        {/* 3D Diorama Tilt Angle Toggle (hidden when reduced-motion active) */}
        {!reducedMotion && isOpen && (
          <button
            type="button"
            onClick={() => {
              AudioEngine.playFolioClick();
              onToggleTilt();
            }}
            className={`rounded-full p-1.5 transition ${
              tiltInspect ? 'bg-[#C5A059]/30 text-[#C5A059]' : 'text-[#FAF6EE]/85 hover:bg-[#FAF6EE]/12'
            }`}
            aria-label="Toggle 3D diorama camera tilt"
            title="Inspect 3D Paper-Cut Depth"
          >
            <Compass className="h-4 w-4" />
          </button>
        )}

        {/* Procedural Paper-Rustle Sound Toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          className="rounded-full p-1.5 text-[#FAF6EE]/85 transition hover:bg-[#FAF6EE]/12"
          aria-label={muted ? 'Unmute paper audio' : 'Mute paper audio'}
          title={muted ? 'Enable procedural paper audio' : 'Mute procedural paper audio'}
        >
          {muted ? <VolumeX className="h-4 w-4 opacity-60" /> : <Volume2 className="h-4 w-4 text-[#C5A059]" />}
        </button>

        {/* Accessible Plain-Text Reader Modal Trigger */}
        <button
          type="button"
          onClick={() => {
            AudioEngine.playFolioClick();
            onSetReaderOpen(true);
          }}
          className="flex items-center gap-1.5 rounded-full bg-[#FAF6EE]/12 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#FAF6EE] transition hover:bg-[#C5A059] hover:text-[#231F1D]"
          title="Open Accessible Plain-Text Reader"
        >
          <FileText className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Reader</span>
        </button>
      </nav>

      {/* Accessible Plain-Text & Interactive Reader Modal */}
      {readerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="KIN Accessible Plain-Text Reader"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F1D]/65 p-4 backdrop-blur-sm"
          onClick={() => onSetReaderOpen(false)}
        >
          <div
            className="folio-scroll relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded border border-[#231F1D]/20 bg-[#FAF6EE] p-8 sm:p-12 text-[#231F1D] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#231F1D]/15 pb-5">
              <div>
                <KinBrand variant="wordmark" tone="ink" className="h-7 w-auto mb-2" />
                <p className="font-mono text-[10.5px] uppercase tracking-[0.15em] text-[#8C5A3C]">
                  {BOOK_META.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSetReaderOpen(false)}
                className="folio-btn-ghost !p-1.5"
                aria-label="Close reader"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Chapter quick-jump */}
            <div className="mt-5 flex flex-wrap gap-2">
              {SPREADS.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeSpread(s.index)}
                  className={s.index === spreadIndex ? 'folio-btn' : 'folio-btn-ghost'}
                >
                  <BookOpen className="h-3 w-3" />
                  {s.chapterNumeral}: {s.phaseName}
                </button>
              ))}
            </div>

            {/* Full Editorial Essay + Interactive Module in flat accessible layout */}
            <article className="mt-6 space-y-6">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C5A3C]">
                  {spread.chapterNumeral} · {spread.phaseName} ({spread.timeLabel})
                </div>
                <h2 className="folio-heading mt-1">{spread.title}</h2>
                <p className="folio-body folio-dropcap mt-4">{spread.dropCapLead}</p>
                <p className="folio-body mt-3 text-[#231F1D]/80">{spread.editorialBody}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {spread.improveBadges.map(b => (
                    <span
                      key={b}
                      className="rounded border border-[#8C5A3C]/30 bg-[#8C5A3C]/8 px-2 py-0.5 font-mono text-[10px] text-[#8C5A3C]"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#231F1D]/15 pt-5">
                <SpreadLeftPage spreadIndex={spreadIndex} onJumpSpread={onChangeSpread} />
              </div>
            </article>
          </div>
        </div>
      )}
    </>
  );
};
