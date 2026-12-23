import { Component, type ReactNode } from 'react'
import { Link } from 'react-router'

/** Stands in for the 3D view when its files cannot be fetched or it stops working. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="loading" role="alert">
        <div className="loading__failed">
          <p>The 3D view could not be loaded. Please check your connection.</p>
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            Try again
          </button>{' '}
          <Link className="btn" to="/list">
            List of all flats
          </Link>
        </div>
      </div>
    )
  }
}
