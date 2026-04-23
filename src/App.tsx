import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { api } from './api/client'

import MonthlyOverview from './pages/MonthlyOverview'
import Timeline from './pages/Timeline'
import Transactions from './pages/Transactions'
import Installments from './pages/Installments'
import Settings from './pages/Settings'
import Onboarding from './pages/Onboarding'
import Sidebar from './components/layout/Sidebar'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
})

function MainLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()

  // Always check onboarding status when the app loads
  const { data: status, isLoading } = useQuery({
    queryKey: ['onboarding_status'],
    queryFn: api.onboarding.getStatus,
  })

  // Redirect to onboarding if needed and not already there
  useEffect(() => {
    if (!isLoading && status?.needsOnboarding && location.pathname !== '/onboarding') {
      navigate('/onboarding')
    }
  }, [status, isLoading, navigate, location.pathname])

  // If on onboarding page, don't render Sidebar
  if (location.pathname === '/onboarding') {
    return (
      <div className="app-layout">
        <main className="main-content" style={{ padding: 0 }}>
          {children}
        </main>
      </div>
    )
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        {children}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <MainLayout>
          <Routes>
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/overview" element={<MonthlyOverview />} />
            <Route path="/timeline" element={<Timeline />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/installments" element={<Installments />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </MainLayout>
      </Router>
    </QueryClientProvider>
  )
}
