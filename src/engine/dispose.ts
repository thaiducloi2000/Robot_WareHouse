import {
  DirectionalLight,
  InstancedMesh,
  Line,
  Mesh,
  Points,
  Texture,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'

function disposeMaterial(material: Material): void {
  for (const value of Object.values(material)) {
    if (value instanceof Texture) {
      value.dispose()
    }
  }
  material.dispose()
}

// Frees GPU resources behind an object tree. Shared assets are re-uploaded if a later renderer uses them.
export function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    if (object instanceof Mesh || object instanceof Line || object instanceof Points) {
      const { geometry, material } = object as { geometry: BufferGeometry; material: Material | Material[] }
      geometry.dispose()
      for (const item of Array.isArray(material) ? material : [material]) {
        disposeMaterial(item)
      }
    }
    if (object instanceof InstancedMesh) {
      object.dispose()
    }
    if (object instanceof DirectionalLight) {
      object.shadow.dispose()
    }
  })
}
