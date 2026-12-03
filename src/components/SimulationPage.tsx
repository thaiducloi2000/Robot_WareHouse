import { useEffect, useRef, useState, type ReactNode } from 'react'

type SimulationPageProps = {
  title: string
  description: string
  sidebarContent?: ReactNode
  children: ReactNode
}

export function SimulationPage({
  title,
  description,
  sidebarContent,
  children,
}: SimulationPageProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const openButtonRef = useRef<HTMLButtonElement>(null)
  const pageClassName = isSidebarOpen ? 'simulation-page' : 'simulation-page sidebar-collapsed'
  const sidebarClassName = isSidebarOpen ? 'page-sidebar' : 'page-sidebar collapsed'

  useEffect(() => {
    if (!isSidebarOpen) {
      // Return focus to the visible control after the sidebar closes.
      openButtonRef.current?.focus()
    }
  }, [isSidebarOpen])

  return (
    <div className={pageClassName}>
      <aside
        className={sidebarClassName}
        aria-hidden={!isSidebarOpen}
        aria-label={`${title} details`}
      >
        <div className="sidebar-header">
          <span className="sidebar-title">View details</span>
          <button
            type="button"
            className="sidebar-toggle"
            aria-label="Collapse view details"
            aria-expanded={isSidebarOpen}
            onClick={() => setIsSidebarOpen(false)}
          >
            Hide
          </button>
        </div>
        <div className="sidebar-content">
          <div className="page-heading">
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {sidebarContent}
        </div>
      </aside>
      <section className="page-stage" aria-label={`${title} view`}>
        <button
          type="button"
          className="sidebar-open-button"
          ref={openButtonRef}
          aria-label="Open view details"
          aria-expanded={isSidebarOpen}
          onClick={() => setIsSidebarOpen(true)}
        >
          Details
        </button>
        {children}
      </section>
    </div>
  )
}
