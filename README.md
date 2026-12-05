# Robot simulation viewer

A React, TypeScript and plain Three.js application for a mobile base, a six-joint manipulator and an instanced robot fleet.

## Requirements

- Node.js compatible with Vite 8 and pnpm.
- The supplied model at `public/models/ridgeback_franka.glb`.

## Run

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite. Use the navigation buttons to switch between Mobile base, Manipulator and Robot fleet.

## Checks

```sh
pnpm type-check
pnpm lint
pnpm test
pnpm build
```

`pnpm test` runs the Vitest unit tests for simulation, UI slices, input, fixed-step time, trail buffering and fleet layout.

## Controls and pages

- **Mobile base:** focus the viewport and use the arrow keys to drive. Drag to orbit and use the wheel to zoom. The side panel shows trajectory telemetry and renderer counters.
- **Manipulator:** move the six joint sliders. The GLB hierarchy supplies the forward kinematics; the flange position is shown in the sidebar.
- **Robot fleet:** click a robot proxy to select it. The selected robot has independent pose and joint state. The fleet-size controls select the configured standard or bonus count. Follow can be toggled while orbiting remains available.

## Structure

- `src/config.ts`: simulation, robot joints, rendering, camera, input, fleet and UI settings.
- `src/simulation.ts`: differential-drive state updates, wheel mixing, interpolation and telemetry.
- `src/engine/`: fixed-step engine loop, input, render statistics and resource disposal.
- `src/behaviours/`: robot, trail, camera, stage and fleet behaviours.
- `src/assets/robotModel.ts`: cached GLB loading and joint-node binding.
- `src/state/`: equality-checked external UI slices read with `useSyncExternalStore`.
- `src/scenes/buildScene.ts`: assembles page-specific components.

## Configuration and extension

Change robot limits, joint node names and axes in `manipulatorConfig` in `src/config.ts`. Keep simulation constants in `simulationConfig`, and rendering, camera, input and fleet values in their matching config objects. To add a scene behavior, implement the relevant `Component` lifecycle hooks and register it in `buildScene.ts`. For repeated fleet geometry, use instanced meshes through the fleet behavior.

The fleet uses low-poly proxies for every robot and displays the full GLB only for the selected robot. This keeps the default 100-robot and bonus 1,000-robot modes substantially lighter than rendering a full detailed model for each robot.

See `DIAGNOSIS.md` for findings, fixes, verification results and remaining measurements.
