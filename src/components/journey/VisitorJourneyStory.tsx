import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookmarkCheck, ListOrdered, X } from 'lucide-react';
import { JourneyIllustration } from './JourneyIllustrations';

export interface JourneyStage {
  number: number;
  title: string;
  instruction: string;
  important?: boolean;
}

export const VISITOR_JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    number: 1,
    title: 'Breakfast & Coffee',
    instruction: 'Have your breakfast and coffee first.',
  },
  {
    number: 2,
    title: 'Freshen Up',
    instruction: 'Freshen up before you go in.',
  },
  {
    number: 3,
    title: 'ITS Scan',
    instruction: 'Scan your ITS card at the counter.',
  },
  {
    number: 4,
    title: 'Collect Your Stickers',
    instruction: 'Collect your stickers after scanning.',
  },
  {
    number: 5,
    title: 'Enter the Sehen',
    instruction: 'Enter the Sehen area.',
  },
  {
    number: 6,
    title: 'Be Seated & Wait',
    instruction: 'Be seated and wait for your turn.',
  },
  {
    number: 7,
    title: 'Araz Your DD & Cheque',
    instruction: 'When your turn comes, make araz of your DD and cheque.',
    important: true,
  },
  {
    number: 8,
    title: 'Collect Your Takhmeen Card & Tashreef Stickers',
    instruction: 'Collect your Takhmeen card and Tashreef stickers. Please do not forget this.',
    important: true,
  },
  {
    number: 9,
    title: 'Hawaij',
    instruction: 'Be seated again. If you wish, submit your Hawaij to Huzurala TUS.',
  },
  {
    number: 10,
    title: 'Vajebaat Araz',
    instruction: 'Wait patiently for Maula TUS. Do your Vajebaat araz as per the nizaam.',
  },
  {
    number: 11,
    title: 'Takhmeen for 1449 H',
    instruction: 'Do your Takhmeen for next year, 1449 H.',
  },
  {
    number: 12,
    title: 'Namaaz',
    instruction: 'Offer Namaaz calmly in the Masjid.',
  },
  {
    number: 13,
    title: 'Niyaaz and Refreshments',
    instruction: 'After Namaaz, proceed to Niyaaz and refreshments at your respective centre.',
  },
  {
    number: 14,
    title: 'Departure',
    instruction: 'Proceed towards your respective destination.',
  },
];

type JourneyView = 'opening' | 'story' | 'timeline';

interface VisitorJourneyStoryProps {
  open: boolean;
  onDismiss: () => void;
  activeStageIndex: number;
  onChangeStageIndex: (index: number) => void;
}

export function VisitorJourneyStory({
  open,
  onDismiss,
  activeStageIndex,
  onChangeStageIndex,
}: VisitorJourneyStoryProps) {
  const [view, setView] = useState<JourneyView>('opening');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      } else if (view === 'story' && event.key === 'ArrowRight') {
        onChangeStageIndex(Math.min(VISITOR_JOURNEY_STAGES.length - 1, activeStageIndex + 1));
      } else if (view === 'story' && event.key === 'ArrowLeft') {
        onChangeStageIndex(Math.max(0, activeStageIndex - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, view, activeStageIndex, onChangeStageIndex, onDismiss]);

  if (!open) return null;

  const clampedIndex = Math.max(0, Math.min(VISITOR_JOURNEY_STAGES.length - 1, activeStageIndex));
  const stage = VISITOR_JOURNEY_STAGES[clampedIndex];
  const stageNumberLabel = String(stage.number).padStart(2, '0');
  const totalStagesLabel = String(VISITOR_JOURNEY_STAGES.length).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0F1F19]/65 backdrop-blur-sm sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Your Journey, Step by Step"
      data-testid="visitor-journey-story"
    >
      <div className="relative flex flex-col w-full h-full sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl bg-[#FAF6EE] text-[#163329] sm:rounded-2xl border-0 sm:border sm:border-[#DDD2BE] shadow-[0_24px_64px_rgba(15,31,25,0.28)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] overflow-hidden">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-[#E5DCCB] bg-[#FAF6EE] shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9A7B3E]">
              Saifee Masjid · Visitor Guide
            </p>
            <p className="font-serif text-base sm:text-lg font-semibold text-[#163329] truncate">
              {view === 'timeline' ? 'Journey Overview' : 'Your Journey'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {view === 'story' && (
              <button
                type="button"
                onClick={() => setView('timeline')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CCB6] bg-[#F4EDE0] px-3 py-2 text-xs font-medium text-[#163329] hover:border-[#A88444] transition-colors"
                data-testid="journey-view-all"
              >
                <ListOrdered className="h-3.5 w-3.5 text-[#9A7B3E]" />
                <span>View Journey</span>
              </button>
            )}
            {view === 'timeline' && (
              <button
                type="button"
                onClick={() => setView('story')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CCB6] bg-[#F4EDE0] px-3 py-2 text-xs font-medium text-[#163329] hover:border-[#A88444] transition-colors"
                data-testid="journey-back-to-story"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#9A7B3E]" />
                <span>Back to Story</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close visitor journey"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8CCB6] bg-[#F4EDE0] text-[#3D5248] hover:text-[#163329] hover:border-[#A88444] transition-colors"
              data-testid="journey-close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Subtle Progress Strip */}
        <div className="px-5 sm:px-7 pt-3 pb-1 shrink-0" aria-hidden="true">
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${VISITOR_JOURNEY_STAGES.length}, minmax(0, 1fr))` }}
          >
            {VISITOR_JOURNEY_STAGES.map((item, idx) => {
              const isActive = view !== 'opening' && idx === clampedIndex;
              const isPassed = view !== 'opening' && idx < clampedIndex;
              return (
                <span
                  key={item.number}
                  className={`h-1 rounded-full transition-colors duration-300 ${
                    isActive
                      ? 'bg-[#163329]'
                      : isPassed
                        ? 'bg-[#C5A467]'
                        : 'bg-[#E5DCCB]'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 sm:py-7">
          {view === 'opening' && (
            <div
              className="flex flex-col items-center text-center max-w-lg mx-auto motion-safe:animate-[fadeIn_280ms_ease-out]"
              data-testid="journey-opening-screen"
            >
              <JourneyIllustration stage="hero" className="mb-5" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A7B3E]">
                Fourteen Stages · Saifee Masjid
              </p>
              <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold leading-tight text-[#163329]">
                Your Journey, Step by Step
              </h1>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#3D5248]">
                Follow this simple guide to understand the process and prepare for your visit.
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full">
                <button
                  type="button"
                  onClick={() => {
                    onChangeStageIndex(0);
                    setView('story');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#163329] px-6 py-3.5 text-sm font-semibold text-[#FAF6EE] shadow-sm hover:bg-[#1E4437] transition-colors"
                  data-testid="journey-begin"
                >
                  <span>Begin Journey</span>
                  <ArrowRight className="h-4 w-4 text-[#C5A467]" />
                </button>
                <button
                  type="button"
                  onClick={() => setView('timeline')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8CCB6] bg-[#F4EDE0] px-5 py-3.5 text-sm font-medium text-[#163329] hover:border-[#A88444] transition-colors"
                  data-testid="journey-explore-all"
                >
                  <ListOrdered className="h-4 w-4 text-[#9A7B3E]" />
                  <span>Explore All Steps</span>
                </button>
              </div>
            </div>
          )}

          {view === 'story' && (
            <div
              key={stage.number}
              className="flex flex-col items-center text-center max-w-lg mx-auto motion-safe:transition-opacity motion-safe:duration-300"
              data-testid="journey-story-screen"
            >
              <JourneyIllustration stage={stage.number} className="mb-5" />

              <p
                className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A7B3E]"
                data-testid="journey-stage-counter"
              >
                Stage {stageNumberLabel} of {totalStagesLabel}
              </p>

              <h2
                className="mt-2 font-serif text-2xl sm:text-3xl font-semibold leading-snug text-[#163329]"
                data-testid="journey-stage-title"
              >
                {stage.title}
              </h2>

              {stage.important ? (
                <div
                  className="mt-4 w-full rounded-xl border border-[#C5A467] bg-[#F4EDE0] px-5 py-4 text-left shadow-[0_4px_18px_rgba(154,123,62,0.08)]"
                  data-testid="journey-important-reminder"
                >
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A7B3E]">
                    <BookmarkCheck className="h-4 w-4 shrink-0" />
                    <span>Important Reminder</span>
                  </div>
                  <p
                    className="mt-2 text-sm sm:text-base leading-relaxed text-[#163329]"
                    data-testid="journey-stage-instruction"
                  >
                    {stage.instruction}
                  </p>
                </div>
              ) : (
                <p
                  className="mt-3 whitespace-pre-line text-sm sm:text-base leading-relaxed text-[#3D5248]"
                  data-testid="journey-stage-instruction"
                >
                  {stage.instruction}
                </p>
              )}
            </div>
          )}

          {view === 'timeline' && (
            <div className="space-y-2.5" data-testid="journey-timeline-screen">
              {VISITOR_JOURNEY_STAGES.map((item, idx) => {
                const isSelected = idx === clampedIndex;
                const isCompleted = idx < clampedIndex;
                const numLabel = String(item.number).padStart(2, '0');
                return (
                  <button
                    key={item.number}
                    type="button"
                    onClick={() => {
                      onChangeStageIndex(idx);
                      setView('story');
                    }}
                    aria-current={isSelected ? 'step' : undefined}
                    data-testid={`journey-timeline-item-${item.number}`}
                    className={`w-full flex items-start gap-3.5 rounded-xl border p-3.5 sm:p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-[#163329] bg-[#F4EDE0]'
                        : isCompleted
                          ? 'border-[#E5DCCB] bg-[#F4EDE0]/45 opacity-75 hover:border-[#C5A467] hover:opacity-100'
                          : 'border-[#E5DCCB] bg-[#FAF6EE] hover:border-[#C5A467] hover:bg-[#F4EDE0]/60'
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold tracking-wider ${
                        isSelected
                          ? 'bg-[#163329] text-[#FAF6EE]'
                          : isCompleted
                            ? 'border border-[#C5A467]/60 bg-[#FAF6EE] text-[#9A7B3E] line-through'
                            : item.important
                              ? 'border border-[#C5A467] bg-[#F4EDE0] text-[#9A7B3E]'
                              : 'border border-[#DDD2BE] bg-[#F4EDE0] text-[#3D5248]'
                      }`}
                    >
                      {numLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-serif text-base font-semibold text-[#163329] ${
                            isCompleted ? 'line-through decoration-[#9A7B3E]/70' : ''
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.important && (
                          <span className="rounded-full border border-[#C5A467]/70 bg-[#FAF6EE] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9A7B3E]">
                            Important
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1 text-xs sm:text-sm leading-relaxed text-[#3D5248] ${
                          isCompleted ? 'line-through decoration-[#3D5248]/50' : ''
                        }`}
                      >
                        {item.instruction.replace(/\n+/g, ' ')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Navigation for Story Mode */}
        {view === 'story' && (
          <footer className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-t border-[#E5DCCB] bg-[#F4EDE0]/75 shrink-0">
            <button
              type="button"
              onClick={() => onChangeStageIndex(Math.max(0, clampedIndex - 1))}
              disabled={clampedIndex === 0}
              data-testid="journey-prev"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CCB6] bg-[#FAF6EE] px-4 py-2.5 text-sm font-medium text-[#163329] hover:border-[#A88444] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowLeft className="h-4 w-4 text-[#9A7B3E]" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-medium tracking-[0.15em] text-[#786D58]">
              {stageNumberLabel} / {totalStagesLabel}
            </span>

            {clampedIndex < VISITOR_JOURNEY_STAGES.length - 1 ? (
              <button
                type="button"
                onClick={() => onChangeStageIndex(clampedIndex + 1)}
                data-testid="journey-next"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#163329] px-5 py-2.5 text-sm font-semibold text-[#FAF6EE] hover:bg-[#1E4437] transition-colors"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4 text-[#C5A467]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onDismiss}
                data-testid="journey-finish"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#163329] px-5 py-2.5 text-sm font-semibold text-[#FAF6EE] hover:bg-[#1E4437] transition-colors"
              >
                <span>Return to Map</span>
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}
