import { Mesh, Vector3, type Group, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { manipulatorConfig } from '../config'
import { clamp } from '../simulation'

export type RobotRig = {
  root: Group
  // Joint nodes in J1..J6 order.
  joints: Object3D[]
  endEffector: Object3D
}

const axisVectors = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) }

let modelPromise: Promise<Group> | undefined

// The 11 MB asset is fetched and parsed once. Each scene clones it and shares the geometry.
export function loadRobotModel(): Promise<Group> {
  modelPromise ??= new GLTFLoader()
    .loadAsync(`${import.meta.env.BASE_URL}${manipulatorConfig.modelUrl}`)
    .then((gltf) => {
      gltf.scene.traverse((child) => {
        if (child instanceof Mesh) {
          child.castShadow = true
          child.receiveShadow = true
        }
      })
      return gltf.scene
    })
    .catch((error: unknown) => {
      // Allow a retry on the next mount.
      modelPromise = undefined
      throw error
    })
  return modelPromise
}

export function findNode(root: Object3D, name: string): Object3D {
  const node = root.getObjectByName(name)
  if (!node) {
    throw new Error(`Robot model has no node named ${name}`)
  }
  return node
}

export function createRobotRig(source: Group): RobotRig {
  const root = source.clone(true)
  return {
    root,
    joints: manipulatorConfig.joints.map((joint) => findNode(root, joint.node)),
    endEffector: findNode(root, manipulatorConfig.endEffectorNode),
  }
}

// Joint nodes carry no rotation in the asset, so the angle replaces the rotation outright.
export function applyJointAngles(joints: readonly Object3D[], angles: readonly number[]): void {
  manipulatorConfig.joints.forEach((config, index) => {
    const node = joints[index]
    if (node) {
      const angle = clamp(angles[index] ?? 0, config.min, config.max)
      node.quaternion.setFromAxisAngle(axisVectors[config.axis], config.sign * angle)
    }
  })
}
