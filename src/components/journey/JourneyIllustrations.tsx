import type { ReactNode } from 'react';

interface IllustrationProps {
  stage: 'hero' | number;
  className?: string;
}

const FRAME =
  'w-full h-full select-none';

function ArchBackdrop({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={FRAME}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="224" height="144" rx="16" fill="#F4EDE0" stroke="#DDD2BE" strokeWidth="1.2" />
      <path
        d="M52 140V74C52 38 82 22 120 22C158 22 188 38 188 74V140"
        fill="#FAF6EE"
        stroke="#C5A467"
        strokeWidth="1.2"
        strokeOpacity="0.65"
      />
      <line x1="36" y1="140" x2="204" y2="140" stroke="#C5A467" strokeWidth="1.2" strokeOpacity="0.5" />
      {children}
    </svg>
  );
}

export function JourneyIllustration({ stage, className = '' }: IllustrationProps) {
  return (
    <div className={`aspect-[3/2] w-full max-w-[280px] mx-auto ${className}`}>
      {stage === 'hero' && (
        <ArchBackdrop>
          {/* Twin flanking arches & central lantern */}
          <path d="M76 140V84C76 60 95 46 120 46C145 46 164 60 164 84V140" stroke="#163329" strokeWidth="1.8" />
          <path d="M98 140V102C98 89 108 80 120 80C132 80 142 89 142 102V140" fill="#163329" fillOpacity="0.08" stroke="#163329" strokeWidth="1.5" />
          <line x1="120" y1="22" x2="120" y2="54" stroke="#9A7B3E" strokeWidth="1.4" />
          <path d="M113 60L120 52L127 60L124 72H116L113 60Z" fill="#C5A467" fillOpacity="0.35" stroke="#9A7B3E" strokeWidth="1.4" />
          <circle cx="120" cy="63" r="2.5" fill="#163329" />
        </ArchBackdrop>
      )}

      {stage === 1 && (
        <ArchBackdrop>
          {/* Breakfast & Coffee: Ceramic cup, saucer & warm plate */}
          <ellipse cx="116" cy="118" rx="44" ry="8" fill="#E9DFCB" stroke="#163329" strokeWidth="1.5" />
          <path d="M88 86H144V104C144 114 132 120 116 120C100 120 88 114 88 104V86Z" fill="#FAF6EE" stroke="#163329" strokeWidth="1.7" />
          <path d="M144 90H154C159 90 162 94 162 99C162 104 159 108 154 108H143" stroke="#163329" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M104 74C104 68 109 66 109 60" stroke="#9A7B3E" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M117 72C117 65 122 63 122 56" stroke="#9A7B3E" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M130 74C130 68 135 66 135 60" stroke="#9A7B3E" strokeWidth="1.5" strokeLinecap="round" />
        </ArchBackdrop>
      )}

      {stage === 2 && (
        <ArchBackdrop>
          {/* Freshen Up: Arched mirror & basin */}
          <path d="M96 90V56C96 44 106 36 120 36C134 36 144 44 144 56V90H96Z" fill="#E8EFEA" stroke="#163329" strokeWidth="1.6" />
          <path d="M86 102H154L148 124C146 129 140 132 134 132H106C100 132 94 129 92 124L86 102Z" fill="#FAF6EE" stroke="#163329" strokeWidth="1.7" />
          <path d="M120 84V96" stroke="#9A7B3E" strokeWidth="2" strokeLinecap="round" />
          <path d="M116 96H124" stroke="#9A7B3E" strokeWidth="2" strokeLinecap="round" />
          <path d="M108 60L124 46" stroke="#C5A467" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.7" />
        </ArchBackdrop>
      )}

      {stage === 3 && (
        <ArchBackdrop>
          {/* ITS Scan: Identity card & geometric scan frame */}
          <rect x="74" y="60" width="92" height="58" rx="8" fill="#FAF6EE" stroke="#163329" strokeWidth="1.8" />
          <rect x="84" y="72" width="22" height="26" rx="3" fill="#E9DFCB" stroke="#9A7B3E" strokeWidth="1.3" />
          <line x1="115" y1="76" x2="154" y2="76" stroke="#163329" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="115" y1="86" x2="148" y2="86" stroke="#3D5248" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="115" y1="96" x2="138" y2="96" stroke="#3D5248" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="66" y1="89" x2="174" y2="89" stroke="#C5A467" strokeWidth="1.8" strokeDasharray="4 3" />
        </ArchBackdrop>
      )}

      {stage === 4 && (
        <ArchBackdrop>
          {/* Collect Your Stickers: Layered editorial badge seals */}
          <rect x="80" y="64" width="54" height="54" rx="10" fill="#E9DFCB" stroke="#9A7B3E" strokeWidth="1.5" />
          <rect x="104" y="54" width="58" height="58" rx="10" fill="#FAF6EE" stroke="#163329" strokeWidth="1.8" />
          <circle cx="133" cy="83" r="15" fill="#163329" fillOpacity="0.08" stroke="#9A7B3E" strokeWidth="1.6" />
          <path d="M126 83L131 88L141 78" stroke="#163329" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </ArchBackdrop>
      )}

      {stage === 5 && (
        <ArchBackdrop>
          {/* Enter the Sehen: Open arched colonnade & perspective floor */}
          <path d="M74 140V76C74 52 94 38 120 38C146 38 166 52 166 76V140" stroke="#163329" strokeWidth="1.8" />
          <path d="M96 140V88C96 72 106 62 120 62C134 62 144 72 144 88V140" stroke="#9A7B3E" strokeWidth="1.5" />
          <line x1="96" y1="140" x2="72" y2="140" stroke="#163329" strokeWidth="1.5" />
          <line x1="120" y1="106" x2="120" y2="140" stroke="#C5A467" strokeWidth="1.3" strokeDasharray="3 3" />
          <path d="M108 140L116 116H124L132 140" fill="#163329" fillOpacity="0.1" />
        </ArchBackdrop>
      )}

      {stage === 6 && (
        <ArchBackdrop>
          {/* Be Seated & Wait: Geometric rug & calm seating cushion */}
          <rect x="70" y="96" width="100" height="28" rx="6" fill="#E9DFCB" stroke="#9A7B3E" strokeWidth="1.5" />
          <rect x="88" y="74" width="64" height="26" rx="8" fill="#FAF6EE" stroke="#163329" strokeWidth="1.8" />
          <path d="M98 86H142" stroke="#C5A467" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="120" cy="54" r="6" fill="#C5A467" fillOpacity="0.3" stroke="#9A7B3E" strokeWidth="1.4" />
        </ArchBackdrop>
      )}

      {stage === 7 && (
        <ArchBackdrop>
          {/* Important Reminder — Araz Your DD & Cheque */}
          <rect x="68" y="58" width="104" height="62" rx="8" fill="#FAF6EE" stroke="#163329" strokeWidth="1.9" />
          <rect x="74" y="64" width="92" height="50" rx="5" stroke="#C5A467" strokeWidth="1.1" />
          <line x1="84" y1="78" x2="132" y2="78" stroke="#163329" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="84" y1="90" x2="152" y2="90" stroke="#3D5248" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="84" y1="102" x2="122" y2="102" stroke="#3D5248" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="148" cy="100" r="10" fill="#C5A467" fillOpacity="0.28" stroke="#9A7B3E" strokeWidth="1.6" />
          <path d="M144 100L147 103L153 97" stroke="#163329" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </ArchBackdrop>
      )}

      {stage === 8 && (
        <ArchBackdrop>
          {/* Important Reminder — Collect Cards & Stickers */}
          <rect x="72" y="64" width="64" height="48" rx="7" fill="#E9DFCB" stroke="#9A7B3E" strokeWidth="1.6" />
          <rect x="98" y="54" width="70" height="52" rx="7" fill="#FAF6EE" stroke="#163329" strokeWidth="1.9" />
          <line x1="108" y1="70" x2="156" y2="70" stroke="#163329" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="108" y1="81" x2="144" y2="81" stroke="#3D5248" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="152" cy="92" r="9" fill="#C5A467" fillOpacity="0.32" stroke="#9A7B3E" strokeWidth="1.5" />
          <path d="M148 92L151 95L156 89" stroke="#163329" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </ArchBackdrop>
      )}

      {stage === 9 && (
        <ArchBackdrop>
          {/* Hawaij: Folded petition envelope with gold seal */}
          <rect x="76" y="64" width="88" height="54" rx="7" fill="#FAF6EE" stroke="#163329" strokeWidth="1.8" />
          <path d="M78 66L120 96L162 66" stroke="#163329" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="120" cy="96" r="7" fill="#C5A467" fillOpacity="0.35" stroke="#9A7B3E" strokeWidth="1.5" />
        </ArchBackdrop>
      )}

      {stage === 10 && (
        <ArchBackdrop>
          {/* Vajebaat Araz: Serene Mashrabiya arch & warm light */}
          <path d="M88 136V80C88 58 102 44 120 44C138 44 152 58 152 80V136" fill="#163329" fillOpacity="0.06" stroke="#163329" strokeWidth="1.8" />
          <circle cx="120" cy="76" r="14" fill="#C5A467" fillOpacity="0.22" stroke="#9A7B3E" strokeWidth="1.5" />
          <line x1="98" y1="112" x2="142" y2="112" stroke="#9A7B3E" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="104" y1="124" x2="136" y2="124" stroke="#9A7B3E" strokeWidth="1.4" strokeLinecap="round" />
        </ArchBackdrop>
      )}

      {stage === 11 && (
        <ArchBackdrop>
          {/* Takhmeen for 1449 H: Open ledger book */}
          <path d="M72 62C88 56 106 58 120 66C134 58 152 56 168 62V118C152 112 134 114 120 122C106 114 88 112 72 118V62Z" fill="#FAF6EE" stroke="#163329" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="120" y1="66" x2="120" y2="122" stroke="#9A7B3E" strokeWidth="1.5" />
          <line x1="84" y1="80" x2="108" y2="80" stroke="#3D5248" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="84" y1="92" x2="108" y2="92" stroke="#3D5248" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="132" y1="80" x2="156" y2="80" stroke="#9A7B3E" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="132" y1="92" x2="152" y2="92" stroke="#3D5248" strokeWidth="1.4" strokeLinecap="round" />
        </ArchBackdrop>
      )}

      {stage === 12 && (
        <ArchBackdrop>
          {/* Namaaz, Niyaaz & Departure: Dome, hospitality platter & departing path */}
          <path d="M96 94C96 76 106 64 120 64C134 64 144 76 144 94H96Z" fill="#163329" fillOpacity="0.1" stroke="#163329" strokeWidth="1.7" />
          <line x1="120" y1="54" x2="120" y2="64" stroke="#9A7B3E" strokeWidth="1.6" strokeLinecap="round" />
          <ellipse cx="120" cy="112" rx="34" ry="8" fill="#E9DFCB" stroke="#9A7B3E" strokeWidth="1.5" />
          <path d="M108 136L116 122H124L132 136" stroke="#163329" strokeWidth="1.5" strokeLinecap="round" />
        </ArchBackdrop>
      )}
    </div>
  );
}
