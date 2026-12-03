import { useState } from 'react'
import './App.css'
import { BasePage } from './pages/BasePage'
import { FleetPage } from './pages/FleetPage'
import { ManipulatorPage } from './pages/ManipulatorPage'
import { type PageKey } from './types'

const pages: Array<{ key: PageKey; label: string }> = [
  { key: 'base', label: 'Mobile base' },
  { key: 'manipulator', label: 'Manipulator' },
  { key: 'fleet', label: 'Robot fleet' },
]

function App() {
  const [activePage, setActivePage] = useState<PageKey>('base')

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          {/* Use the supplied brand mark for the simulation workspace. */}
          <img className="brand-logo" src="/sym_logo.png" alt="Symbotic" />
          <div>
            <p className="eyebrow">Simulation team</p>
            <h1>Warehouse robot viewer</h1>
          </div>
        </div>
        <p className="header-note">Mid-level starter repository</p>
      </header>

      <nav className="top-nav" aria-label="Simulation pages">
        {pages.map((page) => (
          <button
            key={page.key}
            type="button"
            className={activePage === page.key ? 'nav-button active' : 'nav-button'}
            aria-current={activePage === page.key ? 'page' : undefined}
            onClick={() => setActivePage(page.key)}
          >
            {page.label}
          </button>
        ))}
      </nav>

      <main className="page-content">
        {activePage === 'base' && <BasePage />}
        {activePage === 'manipulator' && <ManipulatorPage />}
        {activePage === 'fleet' && <FleetPage />}
      </main>
    </div>
  )
}

export default App
