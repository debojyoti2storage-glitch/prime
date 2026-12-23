import { useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
import { flatIdFrom } from './data'
import { pageTitle } from './lib/title'
import { ComparePage } from './pages/ComparePage'
import { EnquirePage } from './pages/EnquirePage'
import { ExplorePage } from './pages/ExplorePage'
import { InsidePage } from './pages/InsidePage'
import { ListPage } from './pages/ListPage'
import { ShortlistPage } from './pages/ShortlistPage'

/** Sends "7c" and the older "703" to the proper address, /flat/7C. */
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
  return (
    <Routes>
      {/* The same wrapper on all three keeps the 3D scene alive when moving between them. */}
      <Route path="/" element={<FlatAddress><ExplorePage /></FlatAddress>} />
      <Route path="/floor/:floor" element={<FlatAddress><ExplorePage /></FlatAddress>} />
      <Route path="/flat/:flatId" element={<FlatAddress><ExplorePage /></FlatAddress>} />
      <Route path="/flat/:flatId/:view" element={<FlatAddress><InsidePage /></FlatAddress>} />
      <Route path="/list" element={<ListPage />} />
      <Route path="/shortlist" element={<ShortlistPage />} />
      <Route path="/compare" element={<ComparePage />} />
      <Route path="/enquire" element={<EnquirePage />} />
      <Route path="*" element={<ListPage />} />
    </Routes>
  )
}
