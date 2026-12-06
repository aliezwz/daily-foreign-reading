import { Route, Routes } from 'react-router-dom'
import { CloudSyncManager } from './components/CloudSyncManager'
import { NotFoundPage } from './components/NotFoundPage'
import { PrintPage } from './pages/PrintPage'
import { ReaderPage } from './pages/ReaderPage'
import { WordbookPage } from './pages/WordbookPage'

export default function App() {
  return (
    <>
      <CloudSyncManager />
      <Routes>
        <Route path="/" element={<ReaderPage />} />
        <Route path="/wordbook" element={<WordbookPage />} />
        <Route
          path="/print/:date/:articleId"
          element={<PrintPage />}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
