import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { LoginPage } from './pages/LoginPage'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { AppStorePage } from './pages/AppStorePage'
import { DashboardPage } from './pages/DashboardPage'
import { MapBuilderPage } from './pages/MapBuilderPage'
import { RoutePlannerPage } from './pages/RoutePlannerPage'
import { MissionTrackerPage } from './pages/MissionTrackerPage'
import { EmergencyStopPage } from './pages/EmergencyStopPage'
import { InteractiveRobotPage } from './pages/InteractiveRobotPage'
import { SchedulerPage } from './pages/SchedulerPage'
import { MissionBuilderAppPage } from './pages/MissionBuilderAppPage'
import { useAuth } from './hooks/useAuth'

function RootRedirect() {
  const { session, loading } = useAuth()
  if (loading) return null
  return session ? <Navigate to="/store" replace /> : <Navigate to="/login" replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />

        <Route path="/store" element={<ProtectedRoute><AppStorePage /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/map-builder" element={<ProtectedRoute><MapBuilderPage /></ProtectedRoute>} />
        <Route path="/route-planner" element={<ProtectedRoute><RoutePlannerPage /></ProtectedRoute>} />
        <Route path="/mission-tracker" element={<ProtectedRoute><MissionTrackerPage /></ProtectedRoute>} />
        <Route path="/scheduler" element={<ProtectedRoute><SchedulerPage /></ProtectedRoute>} />
        <Route path="/mission-builder" element={<ProtectedRoute><MissionBuilderAppPage /></ProtectedRoute>} />
        <Route path="/emergency-stop" element={<ProtectedRoute><EmergencyStopPage /></ProtectedRoute>} />
        <Route path="/interactive-robot" element={<ProtectedRoute><InteractiveRobotPage /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
