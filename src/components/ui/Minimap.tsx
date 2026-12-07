import { useCallback, useMemo } from 'react';
import { Maximize2, Minimize2, Map as MapIcon } from 'lucide-react';
import { LANDMARKS } from '../../data/landmarks';
import { ROAD_EDGES, ROAD_NODES } from '../../data/roads';
import type { LandmarkCategory, RouteResult } from '../../types/map';
import type { OsmWorldData } from '../../utils/osmLoader';

interface MinimapProps {
  osmWorld?: OsmWorldData | null;
  visible: boolean;
  expanded: boolean;
  playerPos: [number, number];
  headingDeg: number;
  activeRoute: RouteResult | null;
  selectedId: string | null;
  onToggleVisible: () => void;
  onToggleExpanded: () => void;
  onSelectLandmark: (id: string) => void;
}

const FALLBACK_BOUNDS = { minX: -250, maxX: 250, minZ: -210, maxZ: 200 };
const CATEGORY_COLORS: Record<LandmarkCategory, string> = {
  religious: '#34d399',
  gate: '#fbbf24',
  education: '#60a5fa',
  commercial: '#f59e0b',
  residential: '#cbd5e1',
  mohalla: '#c084fc',
  medical: '#fb7185',
  area: '#a3e635',
  'road-exit': '#94a3b8',
};

export function Minimap({
  osmWorld,
  visible,
  expanded,
  playerPos,
  headingDeg,
  activeRoute,
  selectedId,
  onToggleVisible,
  onToggleExpanded,
  onSelectLandmark,
}: MinimapProps) {
  const width = expanded ? 320 : 196;
  const height = expanded ? 262 : 160;

  const bounds = osmWorld?.bounds ?? FALLBACK_BOUNDS;

  const toSvg = useCallback(
    (x: number, z: number): [number, number] => {
      const sx = ((x - bounds.minX) / Math.max(1, bounds.maxX - bounds.minX)) * width;
      const sy = ((z - bounds.minZ) / Math.max(1, bounds.maxZ - bounds.minZ)) * height;
      return [sx, sy];
    },
    [bounds, width, height],
  );

  const nodeMap = useMemo(
    () => new Map(ROAD_NODES.map((n) => [n.id, n.position])),
    [],
  );
  const roadPaths = useMemo(() => {
    if (osmWorld) {
      return osmWorld.roads.map((road) => ({
        id: road.id,
        d: road.points
          .map((point, index) => {
            const [sx, sy] = toSvg(point[0], point[1]);
            return `${index === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
          })
          .join(' '),
        width: road.width > 7 ? 2.2 : 1.1,
      }));
    }

    return ROAD_EDGES.flatMap((edge) => {
      const a = nodeMap.get(edge.from);
      const b = nodeMap.get(edge.to);
      if (!a || !b) return [];
      const [x1, y1] = toSvg(a[0], a[1]);
      const [x2, y2] = toSvg(b[0], b[1]);
      return [{ id: edge.id, x1, y1, x2, y2, width: edge.isInternal ? 2 : 3 }];
    });
  }, [osmWorld, nodeMap, toSvg]);

  const routePathD = useMemo(
    () =>
      activeRoute
        ? activeRoute.points
            .map((point, index) => {
              const [sx, sy] = toSvg(point[0], point[1]);
              return `${index === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
            })
            .join(' ')
        : '',
    [activeRoute, toSvg],
  );

  if (!visible) {
    return (
      <button
        onClick={onToggleVisible}
        title="Show Minimap (M)"
        className="fixed bottom-2.5 left-2.5 md:bottom-4 md:left-4 z-30 px-3 py-2 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-700/70 text-slate-200 hover:bg-slate-800 shadow-xl text-xs font-medium flex items-center gap-1.5"
      >
        <MapIcon className="w-3.5 h-3.5 text-sky-400" />
        <span>Minimap (M)</span>
      </button>
    );
  }

  const [px, py] = toSvg(playerPos[0], playerPos[1]);
  const landmarks = osmWorld?.landmarks ?? LANDMARKS;

  return (
    <div className="fixed bottom-2.5 left-2.5 md:bottom-4 md:left-4 z-30 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden max-w-[calc(100vw-4.5rem)]">
      <div className="px-2.5 sm:px-3 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 truncate">
          {osmWorld ? 'Marol / Saifee Park' : 'Saifee Park Map'}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleExpanded}
            title={expanded ? 'Collapse Minimap' : 'Expand Minimap'}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </button>
          <button
            onClick={onToggleVisible}
            title="Hide Minimap (M)"
            className="px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-white rounded"
          >
            Hide
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`block bg-slate-950/90 ${expanded ? 'w-[min(320px,calc(100vw-4.5rem))] h-auto' : 'w-[144px] h-[118px] sm:w-[196px] sm:h-[160px]'}`}
      >
        {/* OSM Roads or Fallback Roads */}
        {roadPaths.map((road) =>
          'd' in road ? (
            <path
              key={road.id}
              d={road.d}
              fill="none"
              stroke="#475569"
              strokeWidth={road.width}
              strokeLinecap="round"
            />
          ) : (
            <line
              key={road.id}
              x1={road.x1}
              y1={road.y1}
              x2={road.x2}
              y2={road.y2}
              stroke="#475569"
              strokeWidth={road.width}
              strokeLinecap="round"
            />
          ),
        )}

        {/* Active route path */}
        {routePathD && (
          <path
            d={routePathD}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Landmarks */}
        {landmarks.map((lm) => {
          const [lx, ly] = toSvg(lm.position[0], lm.position[2]);
          const isSel = selectedId === lm.id;
          const isMasjid = /saifee masjid/i.test(lm.name);
          const fill = isMasjid ? CATEGORY_COLORS.religious : CATEGORY_COLORS[lm.category];
          const showLabel = isSel || (expanded && (isMasjid || lm.category === 'gate'));
          const labelY = ly + (lm.category === 'gate' ? -14 : 3);
          return (
            <g key={lm.id} className="cursor-pointer" onClick={() => onSelectLandmark(lm.id)}>
              <title>{lm.name} · {lm.category}</title>
              <circle
                cx={lx}
                cy={ly}
                r={isMasjid || lm.category === 'medical' || lm.category === 'gate' ? 4.2 : isSel ? 4 : 2.7}
                fill={isSel ? '#38bdf8' : fill}
                stroke="#0f172a"
                strokeWidth={0.8}
              />
              {showLabel && (
                <text
                  x={lx + 5}
                  y={labelY}
                  fontSize="7.5"
                  fill="#e2e8f0"
                  className="pointer-events-none select-none"
                >
                  {lm.name}
                </text>
              )}
            </g>
          );
        })}

        {/* Player position + directional cone */}
        <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
          <polygon points="0,-11 -5,2 5,2" fill="rgba(56, 189, 248, 0.4)" />
          <circle r={4} fill="#0ea5e9" stroke="#ffffff" strokeWidth={1.5} />
        </g>
      </svg>
      <div className={`${expanded ? 'flex' : 'hidden sm:flex'} flex-wrap gap-x-2 gap-y-1 px-2.5 py-1.5 border-t border-slate-800 text-[9px] text-slate-300`}>
        {[
          ['#34d399', 'Masjid'],
          ['#c084fc', 'Mohallas'],
          ['#fb7185', 'Medical'],
          ['#60a5fa', 'Education'],
          ['#f59e0b', 'Shops'],
          ['#fbbf24', 'Gate'],
        ].map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
