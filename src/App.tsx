// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
import { flatIdFrom, getUnit, isDivided } from './data'
import { pageTitle } from './lib/title'
import { ComparePage } from './pages/ComparePage'
import { EnquirePage } from './pages/EnquirePage'
import { ExplorePage } from './pages/ExplorePage'
import { InsidePage } from './pages/InsidePage'
import { ListPage } from './pages/ListPage'
import { PicturesPage } from './pages/PicturesPage'
import { ShortlistPage } from './pages/ShortlistPage'
import { useStaff } from './state/staff'
import { StaffDialog } from './ui/StaffDialog'

function FlatAddress({ children }: { children: ReactNode }) {
  const { flatId } = useParams()
  const { pathname, search } = useLocation()
  const id = flatIdFrom(flatId)
  if (id && id !== flatId) return <Navigate to={pathname.replace(`/flat/${flatId}`, `/flat/${id}`) + search} replace />
  return children
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = pageTitle(pathname)
  }, [pathname])
  const seen = flatIdFrom(pathname.match(/^\/flat\/(\w+)/)?.[1])
  const id = seen && !isDivided(getUnit(seen)!) ? seen : undefined
  useEffect(() => {
    if (!id || !import.meta.env.PROD) return
    const ahead = (work: (a: typeof import('./lib/ahead')) => void) => void import('./lib/ahead').then(work).catch(() => {})
    const soon = setTimeout(() => ahead((a) => a.shapes(getUnit(id)!.type)), 1500)
    const later = setTimeout(() => ahead((a) => a.pictures(id.replace(/^\d+/, '')[0]!)), 15000)
    return () => {
      clearTimeout(soon)
      clearTimeout(later)
    }
  }, [id])
  useEffect(() => {
    let last = Date.now()
    void useStaff.getState().refresh()
    const again = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 60_000) return
      last = Date.now()
      void useStaff.getState().refresh()
    }
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [])
  return (
    <>
    <StaffDialog />
    <Routes>
      <Route path="/" element={<FlatAddress><ExplorePage /></FlatAddress>} />
      <Route path="/floor/:floor" element={<FlatAddress><ExplorePage /></FlatAddress>} />
      <Route path="/flat/:flatId" element={<FlatAddress><ExplorePage /></FlatAddress>} />
      <Route path="/flat/:flatId/:view" element={<FlatAddress><InsidePage /></FlatAddress>} />
      <Route path="/list" element={<ListPage />} />
      <Route path="/shortlist" element={<ShortlistPage />} />
      <Route path="/compare" element={<ComparePage />} />
      <Route path="/enquire" element={<EnquirePage />} />
      <Route path="/pictures" element={<PicturesPage />} />
      <Route path="*" element={<ListPage />} />
    </Routes>
    </>
  )
}
