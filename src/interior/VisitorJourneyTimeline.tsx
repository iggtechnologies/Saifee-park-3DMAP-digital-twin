import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

const STAGES: readonly [string, string][] = [
  ['Breakfast & Coffee', 'Have your breakfast and coffee first.'],
  ['Freshen Up', 'Freshen up before you go in.'],
  ['ITS Scan & Stickers', 'Scan your ITS card at the counter and collect your stickers.'],
  ['Enter the Sehen', 'Enter the Sehen area, be seated and wait for your turn.'],
  [
    'Araz Your DD & Cheque',
    'When your turn comes, make araz of your DD and cheque. Collect your Takhmeen card and Tashreef stickers. Please do not forget this.',
  ],
  ['Hawaij', 'Be seated again. If you wish, submit your Hawaij to Huzurala TUS.'],
  ['Vajebaat Araz', 'Wait patiently for Maula TUS. Do your Vajebaat araz as per the nizaam.'],
  ['Takhmeen for 1449 H', 'Do your Takhmeen for next year, 1449 H.'],
  ['Namaaz & Niyaaz', 'After Namaaz, proceed to Niyaaz at your respective centre.'],
  ['Proceed to Your Destination', 'Proceed towards your respective destination.'],
];

export function VisitorJourneyTimeline() {
  const [collapsed, setCollapsed] = useState(false);
  const [active, setActive] = useState(0);

  const selectStage = (next: number) =>
    setActive(Math.max(0, Math.min(STAGES.length - 1, next)));

  const [title, instruction] = STAGES[active];
  const stepLabel = String(active + 1).padStart(2, '0');

  return (
    <aside
      data-testid="visitor-journey"
      aria-label="Your Journey"
      className="fixed bottom-0 inset-x-0 z-50 md:bottom-auto md:left-4 md:top-4 md:right-auto md:w-[380px] border-t md:border border-[#DDD2BE] bg-[#FAF6EE]/95 text-[#163329] rounded-t-2xl md:rounded-xl shadow-[0_8px_30px_rgba(22,51,41,0.14)] backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:pb-0"
    >
      {/* Editorial Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E5DCCB]">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9A7B3E]">
            Visitor Itinerary
          </p>
          <h2 className="font-serif text-xl sm:text-[22px] font-semibold leading-tight text-[#163329] tracking-tight">
            Your Journey
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand Your Journey' : 'Collapse Your Journey'}
          data-testid="journey-collapse"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CCB6] bg-[#F4EDE0] px-2.5 py-1.5 text-[11px] font-medium text-[#163329] hover:border-[#A88444] transition-colors shrink-0"
        >
          <span>{collapsed ? 'Expand' : 'Collapse'}</span>
          {collapsed ? (
            <ChevronUp className="h-3.5 w-3.5 text-[#9A7B3E] md:hidden" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-[#9A7B3E] md:hidden" />
          )}
          {collapsed ? (
            <ChevronDown className="hidden md:inline h-3.5 w-3.5 text-[#9A7B3E]" />
          ) : (
            <ChevronUp className="hidden md:inline h-3.5 w-3.5 text-[#9A7B3E]" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="flex flex-col">
          {/* Numbered Step Index: horizontally scrollable on mobile, 5x2 grid on desktop */}
          <nav
            aria-label="Journey steps"
            className="border-b border-[#E5DCCB] bg-[#F4EDE0]/60 px-4 py-3"
          >
            <div className="flex md:grid md:grid-cols-5 gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
              {STAGES.map(([stageTitle], index) => {
                const isSelected = index === active;
                const num = String(index + 1).padStart(2, '0');
                return (
                  <button
                    key={stageTitle}
                    type="button"
                    onClick={() => selectStage(index)}
                    aria-current={isSelected ? 'step' : undefined}
                    aria-label={`Step ${num}: ${stageTitle}`}
                    data-testid={`journey-step-${index + 1}`}
                    className={`shrink-0 min-w-[2.6rem] md:min-w-0 py-1.5 px-2.5 rounded-md border text-xs font-semibold tracking-wider transition-colors ${
                      isSelected
                        ? 'border-[#163329] bg-[#163329] text-[#FAF6EE]'
                        : 'border-[#DDD2BE] bg-[#FAF6EE] text-[#4C5F56] hover:border-[#A88444] hover:text-[#163329]'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Selected Step Content Area */}
          <div className="px-5 py-6 md:py-7 min-h-[140px] md:min-h-[190px] flex flex-col justify-center">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7B3E]"
              data-testid="journey-step-counter"
            >
              Step {stepLabel} of {String(STAGES.length).padStart(2, '0')}
            </p>
            <h3
              className="mt-2 font-serif text-xl sm:text-2xl font-semibold leading-snug text-[#163329]"
              data-testid="journey-step-title"
            >
              {title}
            </h3>
            <p
              className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#3D5248]"
              data-testid="journey-step-description"
            >
              {instruction}
            </p>
          </div>

          {/* Previous / Next Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-[#E5DCCB] bg-[#F4EDE0]/70 px-5 py-3">
            <button
              type="button"
              onClick={() => selectStage(active - 1)}
              disabled={active === 0}
              data-testid="journey-prev"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C6AD] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#163329] hover:border-[#A88444] disabled:cursor-not-allowed disabled:opacity-35 transition-colors"
              aria-label="Previous journey stage"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-[#9A7B3E]" />
              <span>Previous</span>
            </button>

            <span className="text-[11px] font-medium tracking-wider text-[#6A7770]">
              {stepLabel} / {String(STAGES.length).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={() => selectStage(active + 1)}
              disabled={active === STAGES.length - 1}
              data-testid="journey-next"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#163329] bg-[#163329] px-3.5 py-2 text-xs font-semibold text-[#FAF6EE] hover:bg-[#1D4235] disabled:cursor-not-allowed disabled:opacity-35 transition-colors"
              aria-label="Next journey stage"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#C5A467]" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
