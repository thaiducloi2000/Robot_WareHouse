import { useEffect, useRef, useState } from 'react'
import {
  AmbientLight,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  GridHelper,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { simulationConfig } from '../config'
import {
  advanceRobotState,
  calculateManipulatorTransforms,
  createRobotState,
  getTelemetry,
} from '../simulation'
import { type PageKey, type RenderMetrics, type RobotCommand, type Telemetry } from '../types'
import { PerformancePanel } from './PerformancePanel'

type RobotCanvasProps = {
  page: PageKey
  jointAngles?: number[]
  robotCount?: number
}

type PerformanceWithMemory = Performance & {
  memory?: {
    usedJSHeapSize: number
  }
}

function enableShadows(object: Object3D): void {
  object.traverse((child) => {
    if (child instanceof Mesh) {
      child.castShadow = true
      child.receiveShadow = true
    }
  })
}

let activeRobotId = 0

const initialMetrics: RenderMetrics = {
  fps: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  memoryMegabytes: 0,
}

const initialTelemetry: Telemetry = {
  positionX: 0,
  positionZ: 0,
  headingDegrees: 0,
  linearVelocity: 0,
  angularVelocity: 0,
}

// Match the supplied logo with green actions and gray scene details.
const brandGreen = '#78be20'
const brandGray = '#53565a'
const brandLightGray = '#c8c9c7'

function createFallbackRobot(): Group {
  const group = new Group()
  const body = new Mesh(
    new BoxGeometry(1.3, 0.35, 1),
    new MeshStandardMaterial({ color: brandGray }),
  )
  const mast = new Mesh(
    new BoxGeometry(0.22, 0.85, 0.22),
    new MeshStandardMaterial({ color: brandGreen }),
  )
  mast.position.y = 0.55
  group.add(body, mast)
  enableShadows(group)
  return group
}

function addFleetMarkers(scene: Scene, robotCount: number): Group {
  const fleetGroup = new Group()
  activeRobotId = Math.min(activeRobotId, Math.max(robotCount - 1, 0))

  for (let robotIndex = 0; robotIndex < robotCount; robotIndex += 1) {
    const marker = new Mesh(
      new BoxGeometry(0.5, 0.16, 0.36),
      new MeshStandardMaterial({
        color: robotIndex === activeRobotId ? brandGreen : brandGray,
      }),
    )
    marker.castShadow = true
    marker.receiveShadow = true
    marker.userData.robotId = robotIndex
    marker.position.set((robotIndex % 10) * 1.1 - 5, 0.1, Math.floor(robotIndex / 10) * 0.8 - 4)
    fleetGroup.add(marker)
  }

  scene.add(fleetGroup)
  return fleetGroup
}

function fitModelToScene(model: Object3D): void {
  const bounds = new Box3().setFromObject(model)
  const size = bounds.getSize(new Vector3())
  const largestDimension = Math.max(size.x, size.y, size.z)
  const scale = largestDimension > 0 ? 1.8 / largestDimension : 1

  model.scale.setScalar(scale)
  bounds.setFromObject(model)
  const center = bounds.getCenter(new Vector3())
  model.position.sub(center)
  model.position.y += 0.2
}

export function RobotCanvas({
  page,
  jointAngles = [0, 0, 0, 0, 0, 0],
  robotCount = 1,
}: RobotCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const commandRef = useRef<RobotCommand>({ throttle: 0, turn: 0 })
  const jointAnglesRef = useRef<number[]>(jointAngles)
  const [metrics, setMetrics] = useState<RenderMetrics>(initialMetrics)
  const [telemetry, setTelemetry] = useState<Telemetry>(initialTelemetry)

  useEffect(() => {
    jointAnglesRef.current = jointAngles
  }, [jointAngles])

  useEffect(() => {
    // Keep keyboard handling aligned with the active page state.
    const handleKeyChange = (event: KeyboardEvent, isPressed: boolean) => {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        return
      }

      event.preventDefault()
      const direction = isPressed ? 1 : 0

      if (event.key === 'ArrowUp') {
        commandRef.current.throttle = direction
      }
      if (event.key === 'ArrowDown') {
        commandRef.current.throttle = -direction
      }
      if (event.key === 'ArrowLeft') {
        commandRef.current.turn = -direction
      }
      if (event.key === 'ArrowRight') {
        commandRef.current.turn = direction
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => handleKeyChange(event, true)
    const handleKeyUp = (event: KeyboardEvent) => handleKeyChange(event, false)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [telemetry])

  useEffect(() => {
    const mountElement = mountRef.current
    if (!mountElement) {
      return undefined
    }

    const scene = new Scene()
    scene.background = new Color('#e5e7eb')

    const camera = new PerspectiveCamera(
      45,
      mountElement.clientWidth / Math.max(mountElement.clientHeight, 1),
      0.1,
      1000,
    )
    camera.position.set(5, 4.5, 7)
    camera.lookAt(0, 0, 0)

    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true })
    } catch {
      // Keep the page usable when the browser blocks WebGL.
      const fallbackCanvas = document.createElement('canvas')
      fallbackCanvas.dataset.rendererFallback = 'true'
      fallbackCanvas.width = mountElement.clientWidth
      fallbackCanvas.height = mountElement.clientHeight
      mountElement.appendChild(fallbackCanvas)

      return () => fallbackCanvas.remove()
    }

    renderer.setSize(mountElement.clientWidth, mountElement.clientHeight)
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.outputColorSpace = SRGBColorSpace
    // Enable the shadow path so ground contact remains visible in the scene.
    renderer.shadowMap.enabled = true
    mountElement.appendChild(renderer.domElement)

    const ambientLight = new AmbientLight(brandLightGray, 1.8)
    const directionalLight = new DirectionalLight('#ffffff', 2.4)
    directionalLight.position.set(5, 8, 4)
    directionalLight.castShadow = true
    directionalLight.shadow.mapSize.width = 8192
    directionalLight.shadow.mapSize.height = 8192
    scene.add(ambientLight, directionalLight)

    const grid = new GridHelper(20, 20, brandGray, '#8a8c8a')
    scene.add(grid)

    const floor = new Mesh(
      new PlaneGeometry(20, 20),
      new MeshStandardMaterial({ color: '#e5e7eb' }),
    )
    floor.position.y = -0.01
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    // Keep the floor below the grid to avoid depth overlap.
    scene.add(floor)

    const fallbackRobot = createFallbackRobot()
    fallbackRobot.position.y = 0.2
    scene.add(fallbackRobot)

    const fleetGroup = page === 'fleet' ? addFleetMarkers(scene, robotCount) : undefined
    const trailPoints: Vector3[] = []
    let loadedModel: Object3D | undefined
    let robotState = createRobotState()
    let previousTime = performance.now()
    let frameCount = 0
    let animationFrame = 0

    const loader = new GLTFLoader()
    loader.load(
      '/models/ridgeback_franka.glb',
      (gltf) => {
        loadedModel = gltf.scene
        fitModelToScene(loadedModel)
        enableShadows(loadedModel)
        scene.add(loadedModel)
        scene.remove(fallbackRobot)
      },
      undefined,
      () => {
        // The simple robot remains visible when the optional model cannot load.
      },
    )

    const handleResize = () => {
      const width = mountElement.clientWidth
      const height = Math.max(mountElement.clientHeight, 1)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }

    // Track container changes caused by sidebar toggles, not only window resizes.
    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(mountElement)

    const renderFrame = (time: number) => {
      const deltaSeconds = Math.min((time - previousTime) / 1000, 0.1)
      previousTime = time
      robotState = advanceRobotState(
        robotState,
        commandRef.current,
        deltaSeconds,
        simulationConfig,
      )

      if (loadedModel) {
        loadedModel.position.set(robotState.x, 0.2, robotState.z)
        loadedModel.rotation.y = -robotState.heading

        const transforms = calculateManipulatorTransforms(jointAnglesRef.current)
        const endTransform = transforms[transforms.length - 1]
        if (endTransform) {
          loadedModel.rotation.z = Math.atan2(endTransform.elements[1], endTransform.elements[0])
        }
      }

      if (fleetGroup) {
        fleetGroup.rotation.y = robotState.heading * 0.1
      }

      if (frameCount % 6 === 0) {
        trailPoints.push(new Vector3(robotState.x, 0.02, robotState.z))
        const trailGeometry = new BoxGeometry(0.05, 0.02, 0.05)
        const trailMaterial = new MeshStandardMaterial({ color: brandGreen })
        const trailMarker = new Mesh(trailGeometry, trailMaterial)
        trailMarker.position.copy(trailPoints[trailPoints.length - 1])
        scene.add(trailMarker)

        const trailLine = new Line(
          new BoxGeometry(0.01, 0.01, 0.01),
          new LineBasicMaterial({ color: brandGreen }),
        )
        trailLine.position.copy(trailPoints[trailPoints.length - 1])
        scene.add(trailLine)
      }

      renderer.render(scene, camera)
      const elapsedSeconds = Math.max(time - (previousTime - deltaSeconds * 1000), 1)
      setMetrics({
        fps: 1000 / Math.max(elapsedSeconds, 1),
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        memoryMegabytes:
          ((performance as PerformanceWithMemory).memory?.usedJSHeapSize ?? 0) /
          (1024 * 1024),
      })
      setTelemetry(getTelemetry(robotState, commandRef.current, simulationConfig))

      frameCount += 1
      animationFrame = requestAnimationFrame(renderFrame)
    }

    window.addEventListener('resize', handleResize)
    animationFrame = requestAnimationFrame(renderFrame)

    return () => {
      cancelAnimationFrame(animationFrame)
      window.removeEventListener('resize', handleResize)
      resizeObserver.disconnect()
      renderer.domElement.remove()
    }
  }, [page, robotCount])

  return (
    <div className="page-layout">
      <div className="viewport-card">
        <div ref={mountRef} data-testid="three-viewport" />
        <div className="viewport-diagnostics">
          <PerformancePanel
            metrics={metrics}
            telemetry={page === 'base' ? telemetry : undefined}
          />
        </div>
      </div>
    </div>
  )
}
