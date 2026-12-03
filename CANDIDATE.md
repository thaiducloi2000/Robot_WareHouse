# 3D Web Engineer take-home test

## Context

This repository was built under time pressure. It runs, but it has problems with performance, memory, resources, and architecture.

Read the repository before you change it. Use code reading, browser tools, profiling, and tests to find problems. We will not give you an issue list.

Repair the application. Add the multi-robot work. Keep working behavior.

## Review scope

The review covers required behavior and code health.

Review these areas:

- Simulation correctness: differential-drive motion, acceleration, limits, telemetry, and keyboard input.
- Manipulator correctness: six-joint controls and forward kinematics.
- Fleet behavior: instancing, independent robot state, bounds selection, camera follow, and free orbit.
- Runtime cost: React update rate, animation-loop work, allocations, draw calls, and frame rate.
- Memory and resources: trails, Three.js objects, loaded assets, page navigation, event listeners, and cleanup.
- Design quality: configuration, state ownership, module boundaries, comments, and diagnosis evidence.

Use profiling and browser checks. Focus on problems that affect correctness, performance, memory, resources, or maintenance. You do not need to fix every minor style preference.

## Required tools

Use these tools:

- TypeScript.
- React.
- Plain Three.js.

Do not use React Three Fiber or another 3D engine.

You may use WebGL or WebGPU. If you use WebGPU, explain the reason, browser requirements, and fallback behavior in `README.md`.

Use the robot asset at `public/models/ridgeback_franka.glb`.

## Application requirements

Keep these pages in the top navigation:

1. Mobile base.
2. Manipulator.
3. Robot fleet.

Each page must work after repeated navigation.

### Mobile base

- Drive the base with the arrow keys.
- Use differential-drive motion.
- Use the configured speed limit.
- Use the configured acceleration profile.
- Show a trajectory trail.
- Show position, orientation, and velocity.
- Keep the performance panel.



### Manipulator

- Load the supplied GLB asset.
- Keep six joint sliders.
- Apply forward kinematics to the manipulator chain.
- Keep the sliders responsive while the scene runs.



### Robot fleet

Extend the existing fleet page:

- Support at least 100 robots.
- Use `THREE.InstancedMesh` for repeated robot geometry.
- Keep independent joint state for robots.
- Select any robot with a raycast against its bounds.
- Show the selected robot.
- Follow the selected robot with camera.
- Keep free orbit rotation during camera follow. Do not lock the camera to one angle.

Read values from the repository configuration. Do not replace them with unrelated hard-coded values.

## Performance target

The application must feel smooth at about 60 FPS on an ordinary desktop laptop. The reviewer will use a laptop, not a mobile device or a high-end gaming computer.

Use the performance panel and browser tools to measure the result. Record the test conditions and before and after values in `DIAGNOSIS.md`.

Support for 1,000 or more robots with good performance is bonus work.

## Diagnosis report

Create `DIAGNOSIS.md` during your work. Do not wait until the end.

As you read code, profile, and test, note each important finding. Record how you fixed bugs, performance problems, memory issues, and resource problems. Record how you verified each fix.

For each important problem, include:

- What you found.
- The effect on CPU, GPU, memory, resources, correctness, or maintenance.
- How you fixed it.
- How you tested the fix.

Use values from the application panel or browser tools. State when a browser tool cannot give a reliable value. List known limits that remain after your work.

## Code quality

- Keep configuration in one place.
- Add short comments for code that needs explanation.
- Do not leave dead code or broken behavior.



## Submission

Submit these items within 3-4 days after you receive this repository:

- Compilable source code.
- A `README.md` with run, test, and extension instructions.
- Regular commits. Make one or more meaningful commits for each major work area.
- A video demonstration.
- `DIAGNOSIS.md`.

Push the source to a private GitHub repository. Share it with:

- `hdang@symbotic.com`
- `gvo@symbotic.com`
- `vquach@symbotic.com`

You may use GenAI, Copilot, Cursor, or another AI tool. No extra report is required. You must understand and explain the submitted code.

## Available package scripts

Use any compatible package manager. Install dependencies before you run the package scripts.

- `dev`: start the development server.
- `build`: create a production build.
- `lint`: check code quality.
- `type-check`: check TypeScript.
- `preview`: preview the production build.

