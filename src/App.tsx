import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import MonthlyOverview from './pages/MonthlyOverview'
import Timeline from './pages/Timeline'
import Transactions from './pages/Transactions'
import Installments from './pages/Installments'
import Settings from './pages/Settings'

export default function App() {
  useEffect(() => {
    const saved = localStorage.getItem('cashflow-theme') ?? 'light'
    document.documentElement.setAttribute('data-theme', saved)
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Navigate to="/overview" replace />} />
          <Route path="overview" element={<MonthlyOverview />} />
          <Route path="timeline" element={<Timeline />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="installments" element={<Installments />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
