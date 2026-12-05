import { useEffect, useRef } from 'react'
import { Engine } from '../engine/engine'
import { buildScene } from '../scenes/buildScene'
import { ui } from '../state/uiState'
import { useSlice } from '../state/useSlice'
import { type PageKey } from '../types'
import { PerformancePanel } from './PerformancePanel'

type RobotCanvasProps = {
  page: PageKey
  robotCount?: number
}

// Hosts one engine per mount. The engine is fully disposed when the page changes or unmounts.
export function RobotCanvas({ page, robotCount = 1 }: RobotCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const assetError = useSlice(ui.assetError)

  useEffect(() => {
    const mountElement = mountRef.current
    if (!mountElement) {
      return undefined
    }

    let engine: Engine
    try {
      engine = new Engine(mountElement)
    } catch {
      // Keep the page usable when the browser blocks WebGL.
      const fallbackCanvas = document.createElement('canvas')
      fallbackCanvas.dataset.rendererFallback = 'true'
      const message = document.createElement('p')
      message.className = 'viewport-message'
      message.textContent = 'WebGL is not available in this browser.'
      mountElement.append(fallbackCanvas, message)
      return () => {
        fallbackCanvas.remove()
        message.remove()
      }
    }

    buildScene(engine, page, robotCount)
    engine.start()
    return () => engine.dispose()
  }, [page, robotCount])

  return (
    <div className="page-layout">
      <div className="viewport-card">
        <div ref={mountRef} data-testid="three-viewport" />
        {assetError && (
          <p className="viewport-message" role="alert">
            The robot model failed to load. A placeholder is shown instead.
          </p>
        )}
        <div className="viewport-diagnostics">
          <PerformancePanel showTelemetry={page === 'base'} />
        </div>
      </div>
    </div>
  )
}
