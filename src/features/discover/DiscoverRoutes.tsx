import { Route, Routes } from 'react-router-dom'
import { DiscoverPage } from './DiscoverPage'
import { IdeaHubDetailPage } from './IdeaHubDetailPage'

/** /discover/* — open to every role. */
export function DiscoverRoutes() {
  return (
    <Routes>
      <Route index element={<DiscoverPage />} />
      <Route path=":id" element={<IdeaHubDetailPage />} />
    </Routes>
  )
}
