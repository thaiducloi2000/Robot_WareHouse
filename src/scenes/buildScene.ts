import { Group } from 'three'
import { DifferentialDrive } from '../behaviours/differentialDrive'
import { Fleet } from '../behaviours/fleet'
import { layoutFleet } from '../behaviours/fleetLayout'
import { OrbitCamera } from '../behaviours/orbitCamera'
import { RobotActor } from '../behaviours/robotActor'
import { Stage } from '../behaviours/stage'
import { TelemetryReporter } from '../behaviours/telemetryReporter'
import { Trail } from '../behaviours/trail'
import { cameraConfig, fleetConfig, renderConfig } from '../config'
import { type Engine } from '../engine/engine'
import { createRobotState } from '../simulation'
import { ui } from '../state/uiState'
import { type PageKey } from '../types'

// Registration order is the late-update order: poses first, then the camera, then things that follow the camera.
export function buildScene(engine: Engine, page: PageKey, robotCount: number): void {
  if (page === 'base') {
    const root = new Group()
    engine.scene.add(root)
    ui.follow.set(true)
    const drive = engine.add(new DifferentialDrive(engine, createRobotState(), root))
    engine.add(new RobotActor(engine, root))
    engine.add(new Trail(engine, drive))
    engine.add(new TelemetryReporter(engine, drive))
    const orbit = engine.add(new OrbitCamera(engine, cameraConfig.views.base))
    orbit.followTarget = root
    engine.add(
      new Stage(engine, {
        floorSize: renderConfig.baseFloorSizeMeters,
        shadowRadius: renderConfig.shadowRadiusMeters,
        focus: orbit.pivot,
      }),
    )
    return
  }

  if (page === 'manipulator') {
    const root = new Group()
    engine.scene.add(root)
    engine.add(new RobotActor(engine, root))
    const orbit = engine.add(new OrbitCamera(engine, cameraConfig.views.manipulator))
    engine.add(
      new Stage(engine, {
        floorSize: renderConfig.manipulatorFloorSizeMeters,
        shadowRadius: renderConfig.shadowRadiusMeters,
        focus: orbit.pivot,
      }),
    )
    return
  }

  const { widthMeters } = layoutFleet(robotCount, fleetConfig.spacingMeters)
  const view = cameraConfig.views.fleet
  const orbit = new OrbitCamera(engine, {
    ...view,
    distance: Math.max(view.distance, widthMeters * cameraConfig.fleetDistancePerMeter),
  })
  // The drive moves the selected robot only. The fleet binds it to the robot on selection.
  const drive = engine.add(new DifferentialDrive(engine, createRobotState(), new Group()))
  engine.add(new Fleet(engine, robotCount, drive, orbit))
  engine.add(orbit)
  engine.add(
    new Stage(engine, {
      floorSize: Math.ceil(widthMeters + fleetConfig.floorMarginMeters * 2),
      shadowRadius: renderConfig.fleetShadowRadiusMeters,
      focus: orbit.pivot,
    }),
  )
}
