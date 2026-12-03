import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CreateEvent } from './pages/CreateEvent'
import { Home } from './pages/Home'
import { OrganizerDashboard } from './pages/OrganizerDashboard'
import { ParticipantHome } from './pages/ParticipantHome'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/create" element={<CreateEvent />} />
        <Route path="/o/:token" element={<OrganizerDashboard />} />
        <Route path="/p/:token" element={<ParticipantHome />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
