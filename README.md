# 3D Catalog · Modular furniture

Configure a cabinet in a browser, inspect its materials in a room and export a view for discussion with a client. This is a visualization tool. Confirm dimensions, tolerances and hardware separately before fabrication.

## Explore the scene

| Question | Source |
| --- | --- |
| How is a cabinet assembled? | [Cabinet geometry](src/cabinetBuilder.js) and [modular furniture](src/modularFurniture.js) |
| How do surfaces change? | [Material channels](src/materialChannels.js) and [textures](src/textures.js) |
| Where does it sit in the room? | [Room environment](src/roomEnvironment.js) and [wall controls](src/wallGizmos.js) |
| How can a client review a view? | [Snapshot export](src/snapshotExporter.js) |

## Local preview

Use Node.js and npm with a WebGL-capable browser.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. Change a cabinet finish, orbit the camera and compare the exported image with the viewport. Run `npm run build` to produce the static bundle.

[IVS · Nguyễn Minh Triết](https://minhtriet.online/)
