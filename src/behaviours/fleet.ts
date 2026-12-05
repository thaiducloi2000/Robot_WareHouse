import {
  Box3,
  BoxGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Ray,
  Raycaster,
  RingGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from 'three'
import {
  applyJointAngles,
  createRobotRig,
  findNode,
  loadRobotModel,
} from '../assets/robotModel'
import { fleetConfig, manipulatorConfig } from '../config'
import { Component } from '../engine/component'
import { type Engine } from '../engine/engine'
import { arraysEqual } from '../state/slice'
import { ui } from '../state/uiState'
import { createRobotState } from '../simulation'
import { type RobotState } from '../types'
import { type Click } from '../engine/input'
import { type DifferentialDrive } from './differentialDrive'
import { initialJointAngles, layoutFleet } from './fleetLayout'
import { type OrbitCamera } from './orbitCamera'

type ProxyLink = { node: Object3D; boxMatrix: Matrix4 }

const up = new Vector3(0, 1, 0)
const unitBox = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5))
const hiddenMatrix = new Matrix4().makeScale(0, 0, 0)

// Many robots as instanced boxes, one instanced mesh per link, with independent joint state.
// The selected robot is swapped for the full model, follows the arrow keys and can be followed by the camera.
export class Fleet extends Component {
  private readonly count: number
  private readonly drive: DifferentialDrive
  private readonly orbit: OrbitCamera
  private readonly selectedRoot = new Group()
  private readonly raycaster = new Raycaster()
  private readonly ndc = new Vector2()
  private readonly localRay = new Ray()
  private readonly offset = new Vector3()
  private readonly hit = new Vector3()
  private readonly robotMatrix = new Matrix4()
  private readonly linkMatrix = new Matrix4()
  private readonly instanceMatrix = new Matrix4()
  private readonly linkBounds = new Box3()
  private states: RobotState[] = []
  // Axis-aligned box of each robot in its own frame, rebuilt whenever its joints change.
  private bounds: Box3[] = []
  private meshes: InstancedMesh[] = []
  private links: ProxyLink[] = []
  private template: Object3D | undefined
  private templateJoints: Object3D[] = []
  private fullJoints: Object3D[] = []
  private selected = -1
  private unsubscribe: (() => void) | undefined

  constructor(engine: Engine, count: number, drive: DifferentialDrive, orbit: OrbitCamera) {
    super(engine)
    this.count = count
    this.drive = drive
    this.orbit = orbit
  }

  awake(): void {
    this.drive.enabled = false
    this.selectedRoot.visible = false
    this.engine.scene.add(this.selectedRoot)
    this.unsubscribe = ui.selection.subscribe(() => this.applySelectedJoints())
  }

  start(): void {
    loadRobotModel().then(
      (source) => {
        if (!this.destroyed) {
          this.build(source)
        }
      },
      () => ui.assetError.set(true),
    )
  }

  update(): void {
    for (const click of this.engine.input.clicks) {
      this.select(this.pick(click))
    }
  }

  lateUpdate(): void {
    if (this.selected >= 0) {
      this.states[this.selected] = this.drive.state
    }
  }

  onDestroy(): void {
    this.unsubscribe?.()
  }

  private build(source: Group): void {
    const template = source.clone(true)
    this.template = template
    this.templateJoints = manipulatorConfig.joints.map((joint) => findNode(template, joint.node))

    const unitGeometry = new BoxGeometry(1, 1, 1)
    this.links = manipulatorConfig.proxyLinks.map(({ node: name, color }) => {
      const node = findNode(template, name)
      const geometry = (node as Mesh).geometry
      geometry.computeBoundingBox()
      const box = geometry.boundingBox ?? new Box3()
      const mesh = new InstancedMesh(
        unitGeometry,
        new MeshStandardMaterial({ color }),
        this.count,
      )
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.castShadow = true
      mesh.receiveShadow = true
      // Instances spread across the whole floor, so the single bounding sphere would be wrong.
      mesh.frustumCulled = false
      this.meshes.push(mesh)
      this.engine.scene.add(mesh)
      const boxMatrix = new Matrix4().compose(
        box.getCenter(new Vector3()),
        new Quaternion(),
        box.getSize(new Vector3()),
      )
      return { node, boxMatrix }
    })

    const layout = layoutFleet(this.count, fleetConfig.spacingMeters)
    layout.slots.forEach((slot, id) => {
      const state = createRobotState(id, slot.x, slot.z)
      state.jointAngles = initialJointAngles(id)
      this.states.push(state)
      this.bounds.push(new Box3())
      this.writeRobot(id)
    })
    this.flushInstances()

    const rig = createRobotRig(source)
    this.fullJoints = rig.joints
    const ring = new Mesh(
      new RingGeometry(
        fleetConfig.selectionRingRadiusMeters - 0.08,
        fleetConfig.selectionRingRadiusMeters,
        48,
      ),
      new MeshBasicMaterial({ color: fleetConfig.selectionRingColor }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.01
    this.selectedRoot.add(rig.root, ring)
    this.engine.invalidate()
  }

  // Writes one robot's link boxes into the instance buffers and refreshes its bounds.
  // A hidden robot keeps live bounds for picking but shows no proxy boxes.
  private writeRobot(id: number, hidden = false): void {
    const state = this.states[id]
    const bounds = this.bounds[id]
    if (!state || !bounds || !this.template) {
      return
    }
    applyJointAngles(this.templateJoints, state.jointAngles)
    this.template.updateMatrixWorld(true)
    this.robotMatrix.makeRotationY(-state.heading).setPosition(state.x, 0, state.z)
    bounds.makeEmpty()
    this.links.forEach((link, index) => {
      this.linkMatrix.multiplyMatrices(link.node.matrixWorld, link.boxMatrix)
      bounds.union(this.linkBounds.copy(unitBox).applyMatrix4(this.linkMatrix))
      this.instanceMatrix.multiplyMatrices(this.robotMatrix, this.linkMatrix)
      this.meshes[index]?.setMatrixAt(id, hidden ? hiddenMatrix : this.instanceMatrix)
    })
  }

  // Uploads only the given robots. Without arguments the whole buffer is uploaded.
  // Ranges accumulate until the renderer uploads them, so two calls in one frame lose nothing.
  private flushInstances(...ids: number[]): void {
    for (const mesh of this.meshes) {
      const attribute = mesh.instanceMatrix
      if (ids.length === 0) {
        attribute.clearUpdateRanges()
      }
      for (const id of ids) {
        attribute.addUpdateRange(id * 16, 16)
      }
      attribute.needsUpdate = true
    }
  }

  private pick(click: Click): number {
    const { camera, renderer } = this.engine
    const { clientWidth, clientHeight } = renderer.domElement
    this.ndc.set((click.x / clientWidth) * 2 - 1, -(click.y / clientHeight) * 2 + 1)
    camera.updateMatrixWorld()
    this.raycaster.setFromCamera(this.ndc, camera)
    const { origin, direction } = this.raycaster.ray

    let nearest = -1
    let nearestDistance = Number.POSITIVE_INFINITY
    this.states.forEach((state, id) => {
      const bounds = this.bounds[id]
      if (!bounds) {
        return
      }
      // Move the ray into the robot's frame, then test its local box. Rotation keeps distances intact.
      this.localRay.origin.copy(origin).sub(this.offset.set(state.x, 0, state.z))
      this.localRay.origin.applyAxisAngle(up, state.heading)
      this.localRay.direction.copy(direction).applyAxisAngle(up, state.heading)
      if (this.localRay.intersectBox(bounds, this.hit)) {
        const distance = this.hit.distanceTo(this.localRay.origin)
        if (distance < nearestDistance) {
          nearestDistance = distance
          nearest = id
        }
      }
    })
    return nearest
  }

  private select(id: number): void {
    if (id === this.selected || !this.template) {
      return
    }
    const previous = this.selected
    if (previous >= 0) {
      // Return the previous robot to its instance slot at the pose it ended with.
      this.states[previous] = this.drive.state
      this.writeRobot(previous)
    }
    this.selected = id

    const state = this.states[id]
    if (state) {
      this.writeRobot(id, true)
      this.selectedRoot.visible = true
      this.drive.bind(state, this.selectedRoot)
      this.drive.enabled = true
      applyJointAngles(this.fullJoints, state.jointAngles)
      this.orbit.followTarget = this.selectedRoot
      ui.follow.set(true)
      ui.selection.set({ robotId: id, jointAngles: [...state.jointAngles] })
    } else {
      this.selectedRoot.visible = false
      this.drive.enabled = false
      this.orbit.followTarget = undefined
      ui.selection.set({ robotId: -1, jointAngles: [] })
    }
    this.flushInstances(...[previous, id].filter((value) => value >= 0))
    this.engine.invalidate()
  }

  // Slider edits arrive through the selection state and change only the selected robot.
  private applySelectedJoints(): void {
    const info = ui.selection.get()
    if (info.robotId < 0 || info.robotId !== this.selected) {
      return
    }
    if (arraysEqual(info.jointAngles, this.drive.state.jointAngles)) {
      return
    }
    this.drive.state = { ...this.drive.state, jointAngles: [...info.jointAngles] }
    this.states[this.selected] = this.drive.state
    this.writeRobot(this.selected, true)
    applyJointAngles(this.fullJoints, info.jointAngles)
    this.engine.invalidate()
  }
}
