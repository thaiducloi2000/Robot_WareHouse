import {
  AmbientLight,
  DirectionalLight,
  GridHelper,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from 'three'
import { renderConfig } from '../config'
import { Component } from '../engine/component'
import { type Engine } from '../engine/engine'

export type StageOptions = {
  floorSize: number
  shadowRadius: number
  // The shadow window stays centred on this point so a small map gives sharp shadows.
  focus: Vector3
}

// Floor, grid and lights.
export class Stage extends Component {
  private readonly options: StageOptions
  private readonly sun = new DirectionalLight('#ffffff', renderConfig.sunIntensity)
  private readonly sunOffset = new Vector3(...renderConfig.sunOffset)
  private readonly shadowFocus = new Vector3(Number.NaN)

  constructor(engine: Engine, options: StageOptions) {
    super(engine)
    this.options = options
  }

  awake(): void {
    const { floorSize, shadowRadius } = this.options
    const { sun } = this
    sun.castShadow = true
    sun.shadow.mapSize.set(renderConfig.shadowMapSize, renderConfig.shadowMapSize)
    const shadowCamera = sun.shadow.camera
    shadowCamera.left = -shadowRadius
    shadowCamera.right = shadowRadius
    shadowCamera.top = shadowRadius
    shadowCamera.bottom = -shadowRadius
    shadowCamera.near = 0.5
    shadowCamera.far = this.sunOffset.length() + shadowRadius * 2
    shadowCamera.updateProjectionMatrix()

    const grid = new GridHelper(
      floorSize,
      floorSize,
      renderConfig.gridMajorColor,
      renderConfig.gridMinorColor,
    )
    const floor = new Mesh(
      new PlaneGeometry(floorSize, floorSize),
      new MeshStandardMaterial({ color: renderConfig.floorColor }),
    )
    // The floor sits just below the grid to avoid depth fighting.
    floor.position.y = -0.01
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    // Static objects never recompute their matrices after this point.
    for (const object of [grid, floor]) {
      object.updateMatrix()
      object.matrixAutoUpdate = false
    }

    this.engine.scene.add(
      new AmbientLight(renderConfig.ambientColor, renderConfig.ambientIntensity),
      sun,
      sun.target,
      grid,
      floor,
    )
    this.moveSun()
  }

  lateUpdate(): void {
    if (!this.shadowFocus.equals(this.options.focus)) {
      this.moveSun()
    }
  }

  private moveSun(): void {
    const { focus } = this.options
    this.shadowFocus.copy(focus)
    this.sun.target.position.copy(focus)
    this.sun.position.copy(focus).add(this.sunOffset)
    this.engine.invalidate()
  }
}
