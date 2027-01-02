// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Component, type ReactNode } from 'react'
import { Link } from 'react-router'
import { t } from '../lib/lang'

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
          <p>{t('The 3D view could not be loaded. Please check your connection.')}</p>
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            {t('Try again')}
          </button>{' '}
          <Link className="btn" to="/list">
            {t('List of all flats')}
          </Link>
        </div>
      </div>
    )
  }
}
