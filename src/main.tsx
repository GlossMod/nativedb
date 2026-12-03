import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router'
import { DatabaseRoute, MissingPage } from './views/DatabasePage'
import '@fontsource-variable/instrument-sans/index.css'
import '@fontsource-variable/mulish/index.css'
import '@fontsource-variable/spline-sans-mono/index.css'
import '@mdi/font/css/materialdesignicons.css'
import './theme.css'

createRoot(document.getElementById('app')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/:locale/:namespace/:nativeName" element={<DatabaseRoute />} />
      <Route path="/:locale/:game/:namespace/:nativeName" element={<DatabaseRoute />} />
      <Route path="/:locale?/:game?" element={<DatabaseRoute />} />
      <Route path="*" element={<MissingPage />} />
    </Routes>
  </BrowserRouter>,
)
