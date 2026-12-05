import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three'
import { createRobotRig, applyJointAngles, loadRobotModel } from '../assets/robotModel'
import { renderConfig } from '../config'
import { Component } from '../engine/component'
import { disposeObject } from '../engine/dispose'
import { type Engine } from '../engine/engine'
import { ui } from '../state/uiState'

const handPosition = new Vector3()

function createPlaceholder(): Group {
  const group = new Group()
  const body = new Mesh(
    new BoxGeometry(0.93, 0.28, 0.79),
    new MeshStandardMaterial({ color: renderConfig.brandGray }),
  )
  body.position.y = 0.14
  const mast = new Mesh(
    new BoxGeometry(0.12, 0.8, 0.12),
    new MeshStandardMaterial({ color: renderConfig.brandGreen }),
  )
  mast.position.set(0.3, 0.68, 0)
  for (const mesh of [body, mast]) {
    mesh.castShadow = true
    mesh.receiveShadow = true
  }
  group.add(body, mast)
  return group
}

// Shows the robot model under a pose root. A box stands in while the model loads and if it fails.
// The six joint angles come from the UI state and are applied through the node hierarchy.
export class RobotActor extends Component {
  private readonly root: Object3D
  private placeholder: Group | undefined
  private joints: Object3D[] = []
  private endEffector: Object3D | undefined
  private unsubscribe: (() => void) | undefined

  constructor(engine: Engine, root: Object3D) {
    super(engine)
    this.root = root
  }

  awake(): void {
    this.placeholder = createPlaceholder()
    this.root.add(this.placeholder)
    this.unsubscribe = ui.manipulatorJoints.subscribe(() => this.applyJoints())
  }

  start(): void {
    loadRobotModel().then(
      (source) => {
        if (this.destroyed) {
          return
        }
        const rig = createRobotRig(source)
        if (this.placeholder) {
          this.root.remove(this.placeholder)
          disposeObject(this.placeholder)
          this.placeholder = undefined
        }
        this.root.add(rig.root)
        this.joints = rig.joints
        this.endEffector = rig.endEffector
        this.applyJoints()
      },
      () => ui.assetError.set(true),
    )
  }

  onDestroy(): void {
    this.unsubscribe?.()
  }

  private applyJoints(): void {
    if (!this.endEffector) {
      return
    }
    applyJointAngles(this.joints, ui.manipulatorJoints.get())
    // Forward kinematics comes from the node hierarchy. The flange position is read in the robot's own frame.
    this.root.updateMatrixWorld(true)
    this.root.worldToLocal(this.endEffector.getWorldPosition(handPosition))
    ui.endEffector.set({
      x: Math.round(handPosition.x * 1000) / 1000,
      y: Math.round(handPosition.y * 1000) / 1000,
      z: Math.round(handPosition.z * 1000) / 1000,
    })
    this.engine.invalidate()
  }
}
