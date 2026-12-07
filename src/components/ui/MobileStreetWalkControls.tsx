import { useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

type Direction = 'forward' | 'back' | 'left' | 'right';

interface MobileStreetWalkControlsProps {
  onMoveChange: (input: { x: number; y: number }) => void;
  onLookDelta: (dx: number, dy: number) => void;
}

export function MobileStreetWalkControls({ onMoveChange, onLookDelta }: MobileStreetWalkControlsProps) {
  const heldRef = useRef(new Set<Direction>());
  const lookRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const setDirection = (direction: Direction, pressed: boolean) => {
    if (pressed) heldRef.current.add(direction);
    else heldRef.current.delete(direction);
    onMoveChange({
      x: Number(heldRef.current.has('right')) - Number(heldRef.current.has('left')),
      y: Number(heldRef.current.has('back')) - Number(heldRef.current.has('forward')),
    });
  };

  const directionButton = (direction: Direction, label: string, Icon: typeof ChevronUp, position: string) => (
    <button
      key={direction}
      type="button"
      aria-label={label}
      className={`pointer-events-auto grid h-11 w-11 place-items-center rounded-xl border border-white/35 bg-slate-950/75 text-white shadow-lg active:bg-sky-600 ${position}`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDirection(direction, true);
      }}
      onPointerUp={() => setDirection(direction, false)}
      onPointerCancel={() => setDirection(direction, false)}
      onLostPointerCapture={() => setDirection(direction, false)}
    ><Icon className="h-5 w-5" /></button>
  );

  return <>
    <div className="pointer-events-none fixed bottom-5 left-[62%] z-40 grid grid-cols-3 grid-rows-3 gap-1" aria-label="Street Walk movement">
      {directionButton('forward', 'Walk forward', ChevronUp, 'col-start-2 row-start-1')}
      {directionButton('left', 'Walk left', ChevronLeft, 'col-start-1 row-start-2')}
      {directionButton('back', 'Walk backward', ChevronDown, 'col-start-2 row-start-2')}
      {directionButton('right', 'Walk right', ChevronRight, 'col-start-3 row-start-2')}
      <span className="col-span-3 row-start-3 text-center text-[10px] font-medium text-white drop-shadow">Hold arrows to walk</span>
    </div>
    <div
      className="fixed left-1/2 right-2 top-[34%] bottom-[27%] z-[25] touch-none"
      aria-label="Swipe to look around"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        lookRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const last = lookRef.current;
        if (!last || last.id !== event.pointerId) return;
        onLookDelta(event.clientX - last.x, event.clientY - last.y);
        lookRef.current = { ...last, x: event.clientX, y: event.clientY };
      }}
      onPointerUp={() => { lookRef.current = null; }}
      onPointerCancel={() => { lookRef.current = null; }}
    >
      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-950/40 px-3 py-1 text-[10px] text-white/80">Swipe here to look</span>
    </div>
  </>;
}
