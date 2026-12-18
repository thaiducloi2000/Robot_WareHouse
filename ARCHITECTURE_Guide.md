# Architecture Plan: Unity-style lifecycle

Status: draft for review. No code has been changed.

## 1. Problem

`src/components/RobotCanvas.tsx` is one React effect that owns everything:

- DOM key listeners, simulation, scene setup, rendering and metrics.
- A `requestAnimationFrame` loop that calls `setState` twice per frame.
- Global mutable state (`activeRobotId`).
- Partial cleanup (renderer, geometries, materials and the GLB are never disposed).

There is no frame ordering and no object lifecycle. React owns the 3D scene when it should only own the UI around it.

## 2. Goal

Replace the effect with a small engine layer that follows Unity's execution order for Input, Transform, Camera Orbit and Render. React keeps only the UI (pages, sliders, panels).

## 3. Frame order

```
rAF(t)
 ├─ Time.tick(t)            clamp deltaTime, advance frameCount
 ├─ Input.beginFrame()      snapshot keys / mouse, compute Down / Up / delta
 ├─ Start()                 first-time init for newly added components
 ├─ FixedUpdate x n         fixed-dt accumulator -> drive step
 ├─ Update                  read Input -> commands, selection, joint targets
 ├─ LateUpdate              camera follow + orbit, trail append
 ├─ Render                  renderer.render(scene, camera)
 └─ EndOfFrame              deferred Destroy, Input.endFrame, stats sample (~4 Hz)
```

Component lifecycle:

```
Awake -> OnEnable -> Start -> Update / FixedUpdate / LateUpdate -> OnDisable -> OnDestroy
```

`Engine.dispose()` runs `OnDestroy` in reverse creation order, then frees GPU resources.

## 4. Module layout

```
src/engine/
  Time.ts             deltaTime, fixedDeltaTime, unscaled time, frameCount
  Input.ts            GetKey / GetKeyDown / GetKeyUp, GetAxis, mouse delta, wheel
  Component.ts        base class with the lifecycle hooks
  GameObject.ts       wraps a THREE.Object3D (the Transform) and its components
  Scene.ts            owns GameObjects, runs the phases, deferred Start / Destroy
  RenderSystem.ts     WebGLRenderer, single resize path, DPR cap, dispose
  ResourceTracker.ts  tracks geometries / materials / textures for disposal
  Engine.ts           loop and phase ordering, start() / dispose()
src/behaviours/
  DifferentialDrive.ts
  ManipulatorRig.ts
  FleetController.ts
  FleetSelection.ts
  OrbitCamera.ts
  Trail.ts
  ModelLoader.ts
src/ui/               React only: pages, sliders, PerformancePanel
src/config.ts         all tunables (axes, camera, fixed dt, shadow size, links, joints)
```

## 5. Design per area

### 5.1 Input

- Events are bound to the canvas, not `window`. They are buffered and read once per frame in `beginFrame`.
- `GetKeyDown` / `GetKeyUp` are true for exactly one frame.
- `blur` and `visibilitychange` reset all keys (fixes the stuck-throttle bug).
- `preventDefault` runs only for mapped keys while the canvas has focus, so range sliders keep native arrow-key behavior.
- Axes (`Vertical`, `Horizontal`) are declared in config with Unity-style `gravity` and `sensitivity` smoothing.
- Opposite keys cancel instead of last-writer-wins.

### 5.2 Transform

- `Object3D` is the Transform. It already has local/world, parent/child and cached matrices, so there is no custom transform math.
- The pose (x, z, yaw) lives on a root group. The GLB sits under it. This fixes the per-frame `position.set` that overwrites the model centering offset.
- The manipulator drives the GLB's own joint nodes. Forward kinematics comes from the scene graph hierarchy. This replaces the `rotation.z = atan2(...)` hack.
- Drive runs in `FixedUpdate` with left and right wheel speeds:
  - The robot can rotate in place.
  - The speed limit applies per wheel.
  - Acceleration uses the configured profile.
- Rendering reads the pose, with optional interpolation between fixed steps.

### 5.3 Camera orbit

- One `OrbitCamera` component runs in `LateUpdate`, after every target has moved.
- It keeps its own `yaw`, `pitch` and `distance`, driven by mouse drag and wheel through `Input`.
- Its `pivot` is either free or damped toward the selected robot.
- Follow only moves the pivot. It never writes the angles, so free orbit stays unlocked while following.

### 5.4 Render

- `RenderSystem` is the only owner of the renderer.
  - One `ResizeObserver`. The duplicate `window.resize` listener is removed.
  - Pixel ratio is capped.
  - Shadow map goes from 8192 to 2048 with a fitted frustum.
- Stats come from `renderer.info` and a frame-time ring buffer. They are sampled at about 4 Hz and published to React through `useSyncExternalStore`. React no longer re-renders per frame, and FPS is measured correctly.
- `dispose()` disposes tracked resources, the renderer and the model, and calls `forceContextLoss()`.

### 5.5 React bridge

- `useEngine(factory)` creates the engine in an effect and destroys it in cleanup. It is safe under StrictMode and repeated navigation.
- Sliders write to a shared manipulator state read in `Update`, so the canvas does not re-render on slider change.
- Selection and follow state reach the sidebar through the same throttled store.

## 6. Tasks

Each task ends with a review gate and a commit.

1. Setup: `git init`, baseline commit, `DIAGNOSIS.md` skeleton, baseline measurements of the current app.
2. Engine core: `Time`, `Component`, `GameObject`, `Scene`, `Engine` and the phase loop.
3. `Input` system, replacing the key listeners.
4. `RenderSystem`, `ResourceTracker`, throttled stats bridge, `useEngine` hook. `RobotCanvas` becomes a thin host and the base page runs on the new loop.
5. Transform: pose root and `DifferentialDrive` in `FixedUpdate`. Trail as a ring buffer capped at `trailLimit`.
6. `OrbitCamera`: orbit and zoom first, follow later.
7. Manipulator: inspect the GLB node names, bind joint nodes to the sliders, remove the fake matrix math.
8. Fleet: `InstancedMesh`, per-robot state, bounds raycast selection, camera follow.
9. Cleanup and verification:
   - Remove dead code.
   - Fix the `allowedHosts` fallback in `vite.config.ts`.
   - Run the leak check across repeated navigation.
   - Write `README.md` and finish `DIAGNOSIS.md`.

## 7. Existing bugs this plan removes

| Finding | Where | Fixed in |
| --- | --- | --- |
| Trail allocates meshes forever and ignores `trailLimit` | `RobotCanvas.tsx:304` | Task 5 |
| No renderer or resource disposal | `RobotCanvas.tsx:341` | Task 4 |
| `setState` every frame, listeners re-bound every frame, wrong FPS | `RobotCanvas.tsx:322`, `:177` | Task 4 |
| 100 separate meshes, no selection or follow, fleet rotates with base robot | `RobotCanvas.tsx:94`, `:301` | Task 8 |
| Fake forward kinematics (Y-only joints, `atan2` on `rotation.z`) | `simulation.ts:78` | Task 7 |
| Turn depends on speed, cannot rotate in place | `simulation.ts:49` | Task 5 |
| Global `preventDefault`, stuck keys, last-writer-wins | `RobotCanvas.tsx:146` | Task 3 |
| 8192 shadow map, unfitted frustum | `RobotCanvas.tsx:222` | Task 4 |
| Model offset overwritten each frame | `RobotCanvas.tsx:290` | Task 5 |
| Double resize handling, scattered hard-coded values | `RobotCanvas.tsx:267` | Task 4, 9 |

## 8. Open decisions

1. **Engine weight.** Thin lifecycle layer (this plan, recommended) or a fuller ECS.
2. **Orbit camera.** Custom `OrbitCamera` (recommended, because follow plus free orbit is simpler with our own yaw/pitch/distance) or three's `OrbitControls`.
3. **Renderer lifetime.** One renderer per page mount, fully disposed (recommended), or one persistent renderer that swaps scenes.
4. **Fixed timestep.** Fixed-step drive with interpolation (recommended) or drive in `Update` with variable dt.
5. **Tests.** Add `vitest` as a dev dependency for unit tests of `Time`, `Input` and the drive model, or skip automated tests.

## 9. Known unknowns

- The GLB structure (node names, joint hierarchy, mesh count) has not been inspected. Task 7 and Task 8 depend on it. For the fleet, instancing an articulated robot probably means one `InstancedMesh` per link, with per-instance matrices from FK.
- No baseline FPS or memory numbers exist yet. Task 1 records them for `DIAGNOSIS.md`.

## 10. Full issue list

Found by reading `src/` and by the earlier code review. Nothing was built or run, so none of these are measured yet. Issue 37 comes from the review agent only; `vite.config.ts` has not been read directly. The last column is the task that fixes it.

### Critical: performance and memory

| # | Issue | Location | Task |
|---|---|---|---|
| 1 | Trail creates a Mesh, BoxGeometry, material, Line and LineBasicMaterial every 6th frame. Nothing is removed or disposed. `trailPoints` is unbounded. | `RobotCanvas.tsx:304` | 5 |
| 2 | `simulationConfig.trailLimit` (2400) is never used. | `config.ts:15` | 5 |
| 3 | The trail "Line" wraps a `BoxGeometry`, so it is not a real line. | `RobotCanvas.tsx:312` | 5 |
| 4 | Cleanup never disposes the renderer, scene geometries and materials, the GLB, the fallback robot or the fleet markers, and never calls `forceContextLoss`. Each page switch leaks a WebGL context. | `RobotCanvas.tsx:341` | 4 |
| 5 | A GLB that finishes loading after unmount is added to a dead scene. The GLB is re-fetched and re-parsed on every mount. | `RobotCanvas.tsx:252` | 4 |
| 6 | `setMetrics` and `setTelemetry` run every frame, so React re-renders at 60 Hz. | `RobotCanvas.tsx:322` | 4 |
| 7 | Shadow map is 8192x8192 (about 256 MB GPU), allocated on every mount. | `RobotCanvas.tsx:222` | 4 |
| 8 | Fleet is 100 separate meshes, each with its own geometry and material: 100 draw calls, 200 undisposed resources. | `RobotCanvas.tsx:98` | 8 |

### Correctness

| # | Issue | Location | Task |
|---|---|---|---|
| 9 | FPS is wrong: `previousTime` is overwritten before use and delta is clamped to 0.1, so FPS is instantaneous and cannot fall below 10. | `RobotCanvas.tsx:279-323` | 4 |
| 10 | Angular velocity is `turn x speed / wheelBase`, not from wheel speeds. The robot cannot rotate in place and reversing inverts the turn. | `simulation.ts:49` | 5 |
| 11 | Speed limit is not applied per wheel, so the outer wheel can exceed it. | `simulation.ts:44` | 5 |
| 12 | Telemetry angular velocity is recomputed from the command, not taken from simulated state. | `simulation.ts:72` | 5 |
| 13 | Forward kinematics rotates every joint about Y only and is never applied to the GLB joint nodes. | `simulation.ts:77` | 7 |
| 14 | `rotation.z = atan2(elements[1], elements[0])` is always 0 or pi for a Y rotation. The whole robot flips when the joint sum passes +-90 degrees, otherwise the sliders do nothing visible. | `RobotCanvas.tsx:296` | 7 |
| 15 | Link lengths are hard-coded in the FK function, and `jointLimits` lives in `simulation.ts` instead of `config.ts`. | `simulation.ts:5,78` | 7 |
| 16 | Per-frame `loadedModel.position.set(...)` overwrites the centering offset from `fitModelToScene`. The model drives and rotates about the wrong pivot and the trail is offset from the visible robot. | `RobotCanvas.tsx:290` | 5 |
| 17 | `fleetGroup.rotation.y = heading * 0.1` rotates the whole fleet from the single base robot's heading. | `RobotCanvas.tsx:301` | 8 |
| 18 | `createRobotState(id)` uses a 1.0 grid while the markers use a 1.1 x 0.8 grid, so the layouts disagree. | `simulation.ts:21`, `RobotCanvas.tsx:108` | 8 |
| 19 | `RobotState.jointAngles` exists but is unused. The manipulator reads a separate ref. | `types.ts:14` | 7, 8 |

### Input

| # | Issue | Location | Task |
|---|---|---|---|
| 20 | Key listener is on `window` for every page and calls `preventDefault` on all arrow keys. This breaks native arrow-key behavior of the Manipulator sliders and blocks page scroll. | `RobotCanvas.tsx:146` | 3 |
| 21 | Key state is last-writer-wins per axis: hold Up, press Down, release Down, and throttle is 0 while Up is still held. | `RobotCanvas.tsx:154` | 3 |
| 22 | No blur or visibility reset. A lost keyup leaves the robot driving. | `RobotCanvas.tsx:144` | 3 |
| 23 | The listener effect depends on `[telemetry]`, so listeners are removed and re-added every frame. | `RobotCanvas.tsx:177` | 3 |

### Fleet requirements not implemented

| # | Issue | Location | Task |
|---|---|---|---|
| 24 | No `InstancedMesh`. | `RobotCanvas.tsx:94` | 8 |
| 25 | No per-robot independent joint state, no raycast selection against bounds, no camera follow, no orbit controls. | `RobotCanvas.tsx` | 6, 8 |
| 26 | Sidebar shows "Selection: none" and "Camera follow: off" as static text. | `FleetPage.tsx:18,21` | 8 |
| 27 | `bonusRobotCount` (1000) is unused. | `config.ts:7` | 8 |

### Architecture and maintainability

| # | Issue | Location | Task |
|---|---|---|---|
| 28 | One 360-line component mixes input, simulation, scene building, rendering and metrics. React owns the scene. | `RobotCanvas.tsx` | 2-4 |
| 29 | Module-level mutable global `activeRobotId` would be shared across mounted canvases. | `RobotCanvas.tsx:54` | 8 |
| 30 | Scene effect depends on `[page, robotCount]`, so a page or count change rebuilds the whole scene. | `RobotCanvas.tsx:347` | 4 |
| 31 | Default prop `jointAngles = [0,...]` creates a new array each render and re-triggers the effect that copies it into the ref. | `RobotCanvas.tsx:131` | 4, 7 |
| 32 | Resize is handled twice (`window` listener and `ResizeObserver`), each running `setSize`. Pixel ratio is never refreshed. | `RobotCanvas.tsx:267,338` | 4 |
| 33 | Brand colors, floor size, marker spacing, camera and light settings are scattered outside the single config. | `RobotCanvas.tsx` | 4, 9 |
| 34 | Fallback robot geometry and materials are never disposed. Model load errors are swallowed by an empty callback. | `RobotCanvas.tsx:78,262` | 4 |
| 35 | No `DIAGNOSIS.md`, no tests, and `README.md` has no run, test or extension instructions. | project root | 1, 9 |
| 36 | The folder is not a git repository, but the submission requires regular commits. | project root | 1 |

### Security and config

| # | Issue | Location | Task |
|---|---|---|---|
| 37 | `allowedHosts` falls back to `true` when `PREVIEW_HOST` is unset and `host: true` binds all interfaces. That disables Vite's host check despite the comment saying it is env-gated. (Review agent only.) | `vite.config.ts:9` | 9 |
