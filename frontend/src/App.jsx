import { Route, Routes } from 'react-router-dom'
import { ProtectedRoute, PublicRoute, RoleRedirect } from './components/ProtectedRoute'
import LandlordDashboard from './pages/LandlordDashboard'
import Login from './pages/Login'
import PropertyDetail from './pages/PropertyDetail'
import PropertyEdit from './pages/PropertyEdit'
import PropertyNew from './pages/PropertyNew'
import Register from './pages/Register'
import TenantDashboard from './pages/TenantDashboard'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RoleRedirect />} />
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/landlord" element={<ProtectedRoute role="landlord"><LandlordDashboard /></ProtectedRoute>} />
      <Route path="/landlord/properties/new" element={<ProtectedRoute role="landlord"><PropertyNew /></ProtectedRoute>} />
      <Route path="/landlord/properties/:id" element={<ProtectedRoute role="landlord"><PropertyDetail /></ProtectedRoute>} />
      <Route path="/landlord/properties/:id/edit" element={<ProtectedRoute role="landlord"><PropertyEdit /></ProtectedRoute>} />
      <Route path="/tenant" element={<ProtectedRoute role="tenant"><TenantDashboard /></ProtectedRoute>} />
      <Route path="*" element={<RoleRedirect />} />
    </Routes>
  )
}
