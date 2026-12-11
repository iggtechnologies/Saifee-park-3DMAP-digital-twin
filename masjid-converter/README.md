# Madresa scan -> GLB exporter

Rebuilds the 17 LiDAR scan meshes from `scan/geo.js` exactly like `buildReal()` /
`realMatrix()` in `index.html`, and writes ONE `.glb` with the JPEG textures embedded.

## Folder structure

```
madresa-glb-export/
├── package.json
├── export-glb.mjs          <- the script (export + validation)
├── index.html              <- your original page (read only: constants + code guards)
├── scan/
│   ├── geo.js              <- your original (read only)
│   ├── t0_1k.jpg ... t16_1k.jpg
│   └── t0_2k.jpg ... t16_2k.jpg   (optional, only for --tex 2k)
└── output/
    └── madresa_scan.glb    <- created by the script
```

## Install and run

```bash
cd madresa-glb-export
npm install            # installs three@0.160.0 (needs Node 18+)
npm run export         # exports AND validates
```

Validate an existing file again: `npm run validate`
Options: `node export-glb.mjs --help`
