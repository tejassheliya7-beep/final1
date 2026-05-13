import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ParkingProvider } from '@/context/ParkingContext';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import Login from '@/pages/Login';

import Dashboard from '@/pages/Dashboard';
import EntryExit from '@/pages/EntryExit';
import SlotView from '@/pages/SlotView';
import Vehicles from '@/pages/Vehicles';
import VisitorPass from '@/pages/VisitorPass';
import Billing from '@/pages/Billing';
import Reports from '@/pages/Reports';
import Alerts from '@/pages/Alerts';
import ParkingMap from '@/pages/ParkingMap';

function App() {
  return (
    <BrowserRouter>
      <Toaster theme="dark" richColors position="top-right" />
      <ParkingProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route path="/" element={<ProtectedRoute><Navigate to="/dashboard" replace /></ProtectedRoute>} />
          
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/entry-exit" element={<ProtectedRoute><EntryExit /></ProtectedRoute>} />
          <Route path="/slots" element={<ProtectedRoute><SlotView /></ProtectedRoute>} />
          <Route path="/vehicles" element={<ProtectedRoute><Vehicles /></ProtectedRoute>} />
          <Route path="/visitor-pass" element={<ProtectedRoute><VisitorPass /></ProtectedRoute>} />
          <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
          <Route path="/alerts" element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
          <Route path="/map" element={<ProtectedRoute><ParkingMap /></ProtectedRoute>} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ParkingProvider>
    </BrowserRouter>
  );
}

export default App;
