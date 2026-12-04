# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

---

## Realistic digital-twin upgrade (what was actually built)

The running app (`npm run dev`) now draws the real OpenStreetMap neighbourhood procedurally; nothing here is a survey.

**Evidence levels**
- Verified from OpenStreetMap (`public/data/saifee_park_osm.geojson`): building footprints and positions, road centrelines, landuse areas, named places, the geographic anchor (Saifee Masjid at 19.11413, 72.875916).
- Inferred from `references/ColonyMAP.pdf`: zone names and adjacency; the 10 PDF-only markers (Kohinoor Bakery, Decent Tailor, ...) in `src/data/ezziMarkers.ts`. These come from a similarity fit to 8 buildings present in both sources (RMS 16 m inside the control area). The Ezzi markers lie 150-280 m outside that area, so their real error is larger and unmeasured. They are labelled APPROXIMATE in the app.
- Approximation (not verified): building heights (only 9 buildings have an OSM level count; others use a footprint-area estimate), facade design, colours, balconies, shopfronts, rooftop tanks, trees, parked cars, street lights, compound walls and gates.
- Saifee Masjid: hand-built model; the photographs it was based on are not in this workspace, so it is NOT verified in this version.

**Code map**
- Ground: `src/components/world/UrbanGround.tsx` with `src/utils/{groundCtx,roadBuilder,compoundBuilder,treeScatter,streetProps,groundTextures}.ts`.
- Buildings: `src/components/world/ArchetypeBuildings.tsx`, `src/utils/{buildingPlan,buildingArchetype,buildingBuilder,facadePainters,facadeDraw}.ts` (six archetypes, merged into ~10 meshes, ~250k triangles).
- Labels: `DomLabel.tsx` (plain DOM labels; replaces drei `<Html>`, which caused React unmount errors).
- Collision: `src/utils/collision.ts` now pushes the player out of the real OSM polygons.

**Tests** (`claude-tools/`)
- `node claude-tools/test_core.mjs`: routing, collision, Ezzi markers, building plan and triangle budget.
- `python claude-tools/interact.py`: headless Chrome; hover, click, search, Street Walk overlay, console errors.
- `python claude-tools/shot.py <name> "cam=px,py,pz,tx,ty,tz"`: screenshot from a given camera. `?ground=0` hides the procedural ground.

**Not done**
- Blender GLB export of these modules (the original v1/v2 blockout files are untouched and unused at runtime).
- Photo-based Saifee Masjid, Al Jamea and gate refinement (no verified photographs available).
- Performance measured only under software rendering.
"# 3DMap" 
"# 3DMap" 
