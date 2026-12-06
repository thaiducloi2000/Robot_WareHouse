# Diagnosis

- Status: fixes for findings #1-35 and #37-40 are implemented in the source following Guide_Step_1 through Guide_Step_5. Section 7a records their implementation locations. Type-check, lint, unit tests and production build passed in this run. The user confirmed that browser interaction checks and the foreign Host header check were normal; laptop performance measurements remain outstanding (sections 8-9). The tables below preserve the original findings and their proposed verification. Task numbers refer to `ARCHITECTURE_PLAN.md` section 6.
- Version : 0.1.0

## How to read the tables

- **Reporter**: `AI` or `Author`. All rows below were reported by AI.
- **Reviewer**: the Author of this reponsitory (ducloi.thai)
- **Detail** holds the four items `CANDIDATE.md` asks for, in this order:
  - **Found**: what the problem is.
  - **Effect**: the impact on CPU, GPU, memory, resources, correctness or maintenance.
  - **Fix**: how it will be fixed (planned task).
  - **Test**: how the fix will be verified.
- **Date**: date the finding was reported.

## 1. Critical: performance and memory

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 1 | Trail grows without bound | **Found:** `RobotCanvas.tsx:304` creates a Mesh, BoxGeometry, MeshStandardMaterial, Line and LineBasicMaterial every 6th frame. None are removed or disposed. `trailPoints` is never trimmed.<br>**Effect:** Memory, CPU, GPU. About 10 markers and 10 lines per second at 60 fps, even when the robot is stationary. Scene graph, draw calls and heap grow forever, and the cadence depends on display refresh rate.<br>**Fix:** One pre-allocated ring-buffer `Line` (Task 5).<br>**Test:** Drive 5 minutes and compare `geometries`, draw calls and JS heap before and after. | AI | Author | 2026-12-04 |
| 2 | `trailLimit` config is never used | **Found:** `config.ts:15` defines `trailLimit: 2400` but nothing reads it.<br>**Effect:** Maintenance, correctness. The trail cap in config is a dead setting.<br>**Fix:** Size the ring buffer from `trailLimit` (Task 5).<br>**Test:** Change the value and confirm the trail length follows it. | AI | Author | 2026-12-04 |
| 3 | Trail "Line" is a box | **Found:** `RobotCanvas.tsx:312` builds the `Line` from a `BoxGeometry(0.01, 0.01, 0.01)`.<br>**Effect:** Correctness, GPU. It draws a degenerate line per tick, not a continuous trajectory.<br>**Fix:** Real `BufferGeometry` with a position attribute and `setDrawRange` (Task 5).<br>**Test:** Visual check of a continuous trail. | AI | Author | 2026-12-04 |
| 4 | No renderer or resource disposal on unmount | **Found:** Cleanup at `RobotCanvas.tsx:341` only cancels rAF, removes listeners and removes the canvas. It never calls `renderer.dispose()` or `forceContextLoss()`, and never disposes scene geometries, materials, the GLB, the fallback robot or the fleet markers.<br>**Effect:** GPU, memory, resources. Each page switch leaks a WebGLRenderer, its context, GPU buffers and the 8192 shadow map. StrictMode doubles it in dev. After about 16 switches the browser evicts old contexts ("Too many active WebGL contexts").<br>**Fix:** `ResourceTracker` plus `Engine.dispose()` with `forceContextLoss()` (Task 4).<br>**Test:** Navigate between pages 50 times and watch `renderer.info.memory`, JS heap and console warnings. | AI | Author | 2026-12-04 |
| 5 | GLB loads after unmount and is re-fetched every mount | **Found:** `RobotCanvas.tsx:252` starts `GLTFLoader.load` with no cancel flag, and the model is never cached.<br>**Effect:** Resources, memory. A late load adds the model to a dead scene. The file is fetched and parsed on every mount.<br>**Fix:** Guard with a disposed flag and cache the parsed asset in `ModelLoader` (Task 4).<br>**Test:** Navigate away during load and check the Network tab for one fetch and no console errors. | AI | Author | 2026-12-04 |
| 6 | React re-renders every frame | **Found:** `RobotCanvas.tsx:322` calls `setMetrics` and `setTelemetry` each animation frame, both with new objects.<br>**Effect:** CPU. A full React reconcile of the canvas and panels at 60 Hz or more, plus GC churn.<br>**Fix:** Sample stats at about 4 Hz and publish through `useSyncExternalStore` (Task 4).<br>**Test:** React Profiler commit count per second before and after. | AI | Author | 2026-12-04 |
| 7 | 8192x8192 shadow map | **Found:** `RobotCanvas.tsx:222` sets `shadow.mapSize` to 8192 and leaves the shadow camera frustum at its default.<br>**Effect:** GPU. About 256 MB of depth target re-rendered every frame and allocated on every mount. Shadows are still clipped because the default frustum covers about 10 units against a 20-unit floor.<br>**Fix:** 2048 map with a fitted frustum (Task 4).<br>**Test:** GPU memory and frame time on an integrated GPU, plus a visual check that shadows are not clipped. | AI | Author | 2026-12-04 |
| 8 | Fleet is 100 separate meshes | **Found:** `RobotCanvas.tsx:98` loops and creates a Mesh, BoxGeometry and material per robot.<br>**Effect:** CPU, GPU, memory. 100 draw calls and 200 undisposed GPU resources. 1000 robots is infeasible.<br>**Fix:** `InstancedMesh` (Task 8).<br>**Test:** Compare draw calls and frame time at 100 and 1000 robots. | AI | Author | 2026-12-04 |

## 2. Correctness

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 9 | FPS value is wrong | **Found:** `RobotCanvas.tsx:279-323` overwrites `previousTime` before computing elapsed time, and delta is clamped to 0.1.<br>**Effect:** Correctness. The reported FPS is an instantaneous value that cannot fall below 10, so the performance panel misreports slow frames.<br>**Fix:** Frame-time ring buffer averaged over a window (Task 4).<br>**Test:** Throttle the CPU in DevTools and compare the panel value with the DevTools FPS meter. | AI | Author | 2026-12-04 |
| 10 | Robot cannot rotate in place | **Found:** `simulation.ts:49` computes `angularVelocity = turn * nextSpeed / wheelBase`.<br>**Effect:** Correctness. ArrowLeft or ArrowRight alone gives zero rotation. Reversing while turning inverts the turn direction. This is not differential-drive.<br>**Fix:** Left and right wheel speeds in `FixedUpdate` (Task 5).<br>**Test:** Unit test: opposite wheel speeds give pure rotation. Manual check of in-place rotation. | AI | Author | 2026-12-04 |
| 11 | Speed limit not applied per wheel | **Found:** `simulation.ts:44` clamps only the body speed.<br>**Effect:** Correctness. When driving and turning, the outer wheel speed can exceed `maxVelocityMetersPerSecond`.<br>**Fix:** Clamp each wheel to the configured limit (Task 5).<br>**Test:** Unit test with full throttle and full turn, asserting both wheels stay within the limit. | AI | Author | 2026-12-04 |
| 12 | Telemetry angular velocity is not simulated state | **Found:** `simulation.ts:72` recomputes angular velocity from the current command and speed.<br>**Effect:** Correctness. The displayed value can differ from the real motion, for example during acceleration.<br>**Fix:** Read angular velocity from simulated state (Task 5).<br>**Test:** Compare the panel value with the heading change over time. | AI | Author | 2026-12-04 |
| 13 | Forward kinematics is not a real chain | **Found:** `simulation.ts:77` rotates every joint about Y only and is never applied to the GLB joint nodes.<br>**Effect:** Correctness. Six joints do not behave as distinct axes. About 18 Matrix4 objects are allocated per frame, with redundant `clone()` calls.<br>**Fix:** Drive the GLB joint nodes and let the scene graph compose the chain (Task 7). Inspect the GLB first.<br>**Test:** Move each slider and compare the end-effector pose with an independently computed expected pose. | AI | Author | 2026-12-04 |
| 14 | Sliders flip the whole robot | **Found:** `RobotCanvas.tsx:296` sets `loadedModel.rotation.z = atan2(elements[1], elements[0])` from the end-effector matrix.<br>**Effect:** Correctness. For a pure Y rotation `elements[1]` is always 0, so the result is 0 or pi. The whole robot, base included, flips upside down when the joint sum passes +-90 degrees. Otherwise sliders have no visible effect on the arm.<br>**Fix:** Remove it and bind joints to GLB nodes (Task 7).<br>**Test:** Sweep each slider through its full range and confirm the base stays upright and the arm moves. | AI | Author | 2026-12-04 |
| 15 | Link and joint data outside config | **Found:** `simulation.ts:5` holds `jointLimits` and `simulation.ts:78` hard-codes `linkLengths`.<br>**Effect:** Maintenance. Breaks the "keep configuration in one place" rule.<br>**Fix:** Move both to `config.ts` (Task 7).<br>**Test:** Grep for remaining literals. Change a value and confirm behavior follows. | AI | Author | 2026-12-04 |
| 16 | Model pose overwrites centering offset | **Found:** `RobotCanvas.tsx:290` calls `loadedModel.position.set(x, 0.2, z)` every frame, replacing the offset `fitModelToScene` applied with `model.position.sub(center)`. The `rotation.z` write also combines with `rotation.y` in the default XYZ Euler order.<br>**Effect:** Correctness. The model drives and rotates about the wrong pivot and the trail is offset from the visible robot.<br>**Fix:** Put the pose on a parent root group and keep the model offset local (Task 5).<br>**Test:** Rotate in place and confirm the robot spins about its center, and that the trail starts under the robot. | AI | Author | 2026-12-04 |
| 17 | Whole fleet rotates with the base robot | **Found:** `RobotCanvas.tsx:301` sets `fleetGroup.rotation.y = heading * 0.1`.<br>**Effect:** Correctness. Fleet markers rotate in response to the single base robot driven by the arrow keys.<br>**Fix:** Remove it. Each robot owns its own state (Task 8).<br>**Test:** Drive the base and confirm fleet robots do not move. | AI | Author | 2026-12-04 |
| 18 | Two fleet grid layouts disagree | **Found:** `simulation.ts:21` places robots on a 1.0 grid while `RobotCanvas.tsx:108` uses a 1.1 x 0.8 grid.<br>**Effect:** Correctness. Simulation state and rendered positions do not match.<br>**Fix:** One layout source in config (Task 8).<br>**Test:** Assert that instance positions equal robot state positions. | AI | Author | 2026-12-04 |
| 19 | `RobotState.jointAngles` unused | **Found:** `types.ts:14` declares `jointAngles`, but the manipulator reads a separate ref in `RobotCanvas.tsx:136`.<br>**Effect:** Maintenance. Two sources of truth for joint state, and no per-robot joint state for the fleet.<br>**Fix:** Use it as the single per-robot joint state (Tasks 7, 8).<br>**Test:** Set different joints on two robots and confirm they stay independent. | AI | Author | 2026-12-04 |

## 3. Input

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 20 | Global key capture breaks sliders and scroll | **Found:** `RobotCanvas.tsx:146` binds on `window` for every page and calls `preventDefault` on all arrow keys.<br>**Effect:** Correctness. Arrow keys cannot adjust a focused range slider on the Manipulator page, and page scrolling is blocked.<br>**Fix:** Bind to the canvas and prevent default only for mapped keys with canvas focus (Task 3).<br>**Test:** Focus a slider, press arrows, confirm it moves. Confirm the robot still drives with canvas focus. | AI | Author | 2026-12-04 |
| 21 | Opposite keys are last-writer-wins | **Found:** `RobotCanvas.tsx:154` writes throttle and turn per key event.<br>**Effect:** Correctness. Hold Up, press Down, release Down: throttle is 0 while Up is still held.<br>**Fix:** Track pressed keys and derive the axis from the set (Task 3).<br>**Test:** Unit test the key sequence above. | AI | Author | 2026-12-04 |
| 22 | No blur or visibility reset | **Found:** `RobotCanvas.tsx:144` has no `blur` or `visibilitychange` handling.<br>**Effect:** Correctness. Press Up, alt-tab, release: the keyup is lost and the robot drives at full throttle indefinitely.<br>**Fix:** Reset all keys on blur and visibility change (Task 3).<br>**Test:** Hold a key, switch tabs, return, and confirm the robot decelerates. | AI | Author | 2026-12-04 |
| 23 | Key listeners re-bound every frame | **Found:** `RobotCanvas.tsx:177` lists `[telemetry]` as an effect dependency, and `telemetry` changes every frame.<br>**Effect:** CPU, resources. Two listeners are removed and added 60 times per second.<br>**Fix:** One listener set bound once for the engine lifetime (Task 3).<br>**Test:** Count `addEventListener` calls over 10 seconds. | AI | Author | 2026-12-04 |

## 4. Fleet requirements not implemented

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 24 | No `InstancedMesh` | **Found:** `RobotCanvas.tsx:94` builds individual meshes. `CANDIDATE.md` requires `THREE.InstancedMesh`.<br>**Effect:** Requirement gap, GPU (see #8).<br>**Fix:** `FleetController` with instanced links (Task 8).<br>**Test:** Draw calls independent of robot count. | AI | Author | 2026-12-04 |
| 25 | No per-robot state, selection, follow or orbit | **Found:** No raycast, no per-robot joint state, no camera follow, no orbit controls anywhere in `RobotCanvas.tsx`.<br>**Effect:** Requirement gap. Selection, follow and free orbit are all missing.<br>**Fix:** `FleetSelection` (bounds raycast) and `OrbitCamera` with follow (Tasks 6, 8).<br>**Test:** Click any of 100 robots, confirm selection and follow, and confirm orbit stays free while following. | AI | Author | 2026-12-04 |
| 26 | Fleet sidebar is static text | **Found:** `FleetPage.tsx:18,21` hard-codes "Selection: none" and "Camera follow: off".<br>**Effect:** Requirement gap. "Show the selected robot" is not met.<br>**Fix:** Bind to the engine store (Task 8).<br>**Test:** The sidebar updates when a robot is selected. | AI | Author | 2026-12-04 |
| 27 | Bonus robot count unused | **Found:** `config.ts:7` defines `bonusRobotCount: 1000` and nothing reads it.<br>**Effect:** Maintenance. Dead setting. The 1,000 robot bonus has no entry point.<br>**Fix:** Use it for a 1,000-robot mode (Task 8).<br>**Test:** Run at 1,000 robots and record FPS in this file. | AI | Author | 2026-12-04 |

## 5. Architecture and maintainability

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 28 | One component owns everything | **Found:** `RobotCanvas.tsx` is a single 360-line component mixing input, simulation, scene setup, rendering and metrics.<br>**Effect:** Maintenance. React owns the 3D scene, there is no frame ordering and no object lifecycle.<br>**Fix:** Engine layer with Unity-style lifecycle (Tasks 2-4).<br>**Test:** `RobotCanvas` reduced to a thin host. Lint and type-check pass. | AI | Author | 2026-12-04 |
| 29 | Module-level mutable global | **Found:** `RobotCanvas.tsx:54` declares `let activeRobotId = 0`.<br>**Effect:** Correctness. State is shared across mounted canvases and survives unmount.<br>**Fix:** Move selection into per-engine state (Task 8).<br>**Test:** Mount twice and confirm independent selection. | AI | Author | 2026-12-04 |
| 30 | Whole scene rebuilds on prop change | **Found:** `RobotCanvas.tsx:347` makes the scene effect depend on `[page, robotCount]`.<br>**Effect:** CPU, resources. A change tears down and rebuilds the renderer and scene.<br>**Fix:** Build once per mount, pass changes through engine state (Task 4).<br>**Test:** Change robot count and confirm the renderer instance is unchanged. | AI | Author | 2026-12-04 |
| 31 | New default array every render | **Found:** `RobotCanvas.tsx:131` defaults `jointAngles = [0, 0, 0, 0, 0, 0]`, which creates a new array on each render.<br>**Effect:** CPU. It re-triggers the effect at line 140 on every render.<br>**Fix:** Shared manipulator state outside React props (Tasks 4, 7).<br>**Test:** Confirm the effect no longer runs per render. | AI | Author | 2026-12-04 |
| 32 | Resize handled twice | **Found:** `RobotCanvas.tsx:267,338` registers both a `window` resize listener and a `ResizeObserver`, both calling `renderer.setSize`.<br>**Effect:** CPU, GPU. Each window resize reallocates the drawing buffer twice. Pixel ratio is not refreshed when the window moves between displays.<br>**Fix:** One `ResizeObserver` in `RenderSystem` with a capped pixel ratio (Task 4).<br>**Test:** Count `setSize` calls per resize. | AI | Author | 2026-12-04 |
| 33 | Config values scattered | **Found:** Brand colors, floor size, marker spacing, camera and light settings are literals in `RobotCanvas.tsx`.<br>**Effect:** Maintenance. Breaks "keep configuration in one place".<br>**Fix:** Move to `config.ts` (Tasks 4, 9).<br>**Test:** Grep for literals. | AI | Author | 2026-12-04 |
| 34 | Fallback robot not disposed, load errors swallowed | **Found:** `RobotCanvas.tsx:78` creates the fallback geometry and materials with no disposal, and `RobotCanvas.tsx:262` passes an empty error callback.<br>**Effect:** Resources, maintenance. A failed GLB load is silent.<br>**Fix:** Track and dispose, and report the load error (Task 4).<br>**Test:** Rename the GLB and confirm a visible error and no leak. | AI | Author | 2026-12-04 |
| 35 | Missing deliverables | **Found:** No `DIAGNOSIS.md` (now created), no tests, and `README.md` has no run, test or extension instructions.<br>**Effect:** Requirement gap against the submission list.<br>**Fix:** Task 1 and Task 9.<br>**Test:** Follow the README from a clean clone. | AI | Author | 2026-12-04 |
| 36 | No meaningful Git commits | **Found:** The workspace already has a Git repository and remote; the original report incorrectly described the working folder as uninitialized.<br>**Effect:** Without local commits, the submission cannot show work by area.<br>**Fix:** Created separate local commits for simulation, engine/behaviors/state, and React pages. The documentation/configuration group is committed separately.<br>**Test:** `git log` lists the work-area commits. Push and reviewer sharing remain pending. | AI | Author | 2026-12-04 |

## 6. Security and config

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 37 | Host check disabled by default | **Found:** `vite.config.ts:10,12` sets `allowedHosts` to `true` when `PREVIEW_HOST` is unset, and `host: true` binds all interfaces. The comment on line 9 says this must not be committed. Verified by reading the file.<br>**Effect:** Security. Dev and preview servers accept any Host header on all interfaces, which re-opens DNS rebinding and host spoofing.<br>**Fix:** Default to localhost only or an empty list, and keep the env override (Task 9).<br>**Test:** Request with a foreign Host header and confirm it is rejected. | AI | Author | 2026-12-04 |

## 7. Added after GLB inspection

Found by parsing the GLB header and node tree (read-only), and by checking the render loop against the dirty-flag requirement.

| # | Issue | Detail | Reporter | Reviewer | Date |
|---|---|---|---|---|---|
| 38 | Everything redraws every frame, even when nothing changed | **Found:** `RobotCanvas.tsx:279-336` calls `renderer.render` on every animation frame and `setMetrics` / `setTelemetry` every frame, whether or not the robot, camera, sliders or selection changed.<br>**Effect:** CPU, GPU, battery. A stationary scene still pays for a full render and a full React reconcile at 60 Hz.<br>**Fix:** Dirty-flag pattern in two layers (Task 4, 5, 8): (1) render-on-demand, where components call `invalidate()` only when a transform, camera, joint, selection, resize or asset load changed; (2) a UI store that publishes a new snapshot only when a displayed value changed. See `ARCHITECTURE_PLAN.md` section 5.6.<br>**Test:** Idle page: renders per second = 0 and React commits per second = 0. Drive, orbit and move a slider: each triggers renders, and only the affected panel rows re-render. | AI | Author | 2026-12-04 |
| 39 | Robot asset is heavy: about 110k triangles each | **Found:** `public/models/ridgeback_franka.glb` is 11.1 MB with 14 nodes, 14 meshes, 1 material, 1 texture and 109,764 triangles. Largest parts: Link6 21,269, Link0 20,264, Link7 11,806.<br>**Effect:** GPU. 100 full-detail robots is about 11 M triangles per frame, doubled by the shadow pass. 1,000 robots is about 110 M, which is not reachable at 60 FPS on a laptop even with instancing.<br>**Fix:** Fleet uses instanced low-poly proxy geometry per link, with the full GLB only for the selected robot. Fleet shadows off or low resolution (Task 8).<br>**Test:** Triangles and draw calls in the panel at 100 and 1,000 robots, and FPS on a laptop. | AI | Author | 2026-12-04 |
| 40 | GLB does not encode joint axes, and has 7 joints for 6 sliders | **Found:** The arm is `Base > Link0 > Link1 > ... > Link7 > Hand > fingers`. Nodes carry translation only, with no rotation or scale, and there are no skins or animations. There are 7 link joints (Link1-Link7) but 6 sliders. The existing `jointLimits` match Franka Panda joints 1-6.<br>**Effect:** Correctness. Rotation axes cannot be read from the file, so a wrong axis would bend the arm incorrectly.<br>**Fix:** Map J1-J6 to Link1-Link6 and keep Link7, Hand and fingers fixed. Determine each axis (likely Y for J1, J3, J5 and Z for J2, J4, J6, from the link offsets) by sweeping each slider, and store them in `config.ts` (Task 7).<br>**Test:** Sweep each joint through its limits, check the arm folds as a Franka arm should, and compare the end-effector with a hand-computed pose. | AI | Author | 2026-12-04 |

## 7a. Fix status

| Issues | Status | Where |
| --- | --- | --- |
| 1-3 | Fixed | `behaviours/trail.ts`, `trailBuffer.ts`: one pre-allocated `Line`, ring buffer sized by `trailLimit`, only new points uploaded |
| 4, 5, 34 | Fixed | `engine/engine.ts`, `engine/dispose.ts`, `assets/robotModel.ts`: full disposal and `forceContextLoss`, cached GLB, load errors shown |
| 6, 9 | Fixed | `engine/frameStats.ts`, `state/`: metrics every 250 ms, FPS from rendered frames |
| 7 | Fixed | 2048 shadow map with a window that follows the camera pivot (`behaviours/stage.ts`) |
| 8, 24, 27, 39 | Fixed | `behaviours/fleet.ts`: one `InstancedMesh` per link with box proxies from the GLB bounds, 100 or 1,000 robots |
| 10-12, 16 | Fixed | `simulation.ts`, `behaviours/differentialDrive.ts`: per-wheel speeds and acceleration, pose root group, telemetry from simulated state |
| 13-15, 19, 40 | Fixed | `assets/robotModel.ts`, `config.ts`: joints bound to GLB nodes, axes and limits in config |
| 17, 18, 25, 26, 29 | Fixed | `behaviours/fleet.ts`, `pages/FleetPage.tsx`: per-robot state, bounds raycast, follow, free orbit, selection shown |
| 20-23 | Fixed | `engine/input.ts`: one listener set, ignores form controls, key set, blur reset |
| 28, 30-33 | Fixed | `RobotCanvas` is a thin host, one scene per mount, one `ResizeObserver`, values in `config.ts` |
| 35 | Fixed | README, this file, 27 unit tests (`pnpm test`) |
| 36 | Fixed locally | Four work-area commits exist in the current Git repository; remote push and reviewer sharing are pending |
| 37 | Fixed and verified | `vite.config.ts`: host check stays on, `PREVIEW_HOST` adds one allowed host. The user confirmed that a foreign Host header is rejected as expected |
| 38 | Fixed | Render-on-demand plus equality-checked slices (`ARCHITECTURE_PLAN.md` 5.6) |

Bugs found while verifying in the browser:

- The trail drew as a fan of lines to the origin. When several fixed steps ran in one frame, only the last point was uploaded. Pending slots are now tracked and uploaded once per frame.
- A second selection in the same frame could drop the previous robot's instance update. Update ranges now accumulate until the renderer uploads them.
- `getTelemetry` rounding produced values like 1.2000000000000002. Found by a unit test, fixed by scaling by a power of ten.

## 8. Verification and measurements

### Checks run for the current source

| Check | Result |
| --- | --- |
| `pnpm type-check` | Passed (`tsc -b --pretty false`) |
| `pnpm lint` | Passed (`eslint .`) |
| `pnpm test` | Passed: 6 files, 27 tests |
| `pnpm build` | Passed: Vite production bundle generated |

The build reports that the minified JavaScript chunk is about 823 kB, above Vite's 500 kB advisory threshold. This is a bundle-size warning; the build succeeds.

### Runtime performance

The FPS results below are user-reported from their machine and are approximately 100 FPS in each listed scene. The hardware, browser and measurement method were not recorded. These results are a minimal performance check; detailed performance measurements remain outstanding.

### Minimal performance test

| Scene | Robots | Average FPS | Result |
| --- | ---: | ---: | --- |
| Mobile Base | 1 | ~100 | Pass |
| Manipulator | 1 | ~100 | Pass |
| Fleet | 100 | ~100 | Pass |
| Fleet | 1,000 | ~100 | Pass |

| Measurement requested by `CANDIDATE.md` | Current result |
| --- | --- |
| Before/after FPS on target laptop | Not measured |
| FPS at 100 and 1,000 robots | ~100 FPS for both fleet sizes (user-reported; see test table) |
| Draw calls and triangles while driving | Not measured |
| JS heap over a five-minute drive | Not measured; browser support is limited |
| GPU memory | Not available through a standard browser API |
| Browser interaction checks (base driving, manipulator sliders, fleet selection/follow/orbit, idle rendering) | User confirmed normal |
| Repeated page navigation and console warnings | Not measured |
| Foreign Host header rejection | User confirmed normal |

## 9. Known limits and remaining submission work

- The minimal performance check reports approximately 100 FPS in each listed scene. Detailed runtime measurements (before/after comparison, draw calls, triangles, five-minute heap trend and navigation behavior) still need manual measurement. Browser interactions and foreign Host header rejection were confirmed normal by the user. Record measurement conditions and panel values here; do not infer GPU memory from JavaScript heap.
- The fleet uses box proxies for unselected robots. The selected robot uses the supplied detailed GLB.
- Axis mapping follows the Franka convention documented in `src/config.ts`; the six-joint motion should still be visually checked against the physical reference.
- The production JavaScript chunk exceeds Vite's 500 kB advisory threshold.
- A video demonstration and private GitHub sharing with the named reviewers have not been completed. The current Git remote is configured, but this work has not been pushed.
