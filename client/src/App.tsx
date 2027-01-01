import { BrowserRouter, Routes, Route, useLocation, Navigate as RouteNavigate } from 'react-router-dom';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import LoginModal from './components/LoginModal';
import ElementSelector from './components/ElementSelector';
import Navigate from './pages/Navigate';
import MonitorList from './pages/MonitorList';
import Billing from './pages/Billing';
import Alerts from './pages/Alerts';
import DashboardHome from './pages/DashboardHome';
import Analytics from './pages/Analytics';
import Integrations from './pages/Integrations';
import NotFound from './pages/NotFound';
import './index.css';
import ProtectedRoute from './components/protected-route';

function AppRoutes() {
  const location = useLocation();
  const state = location.state as { backgroundLocation?: Location };
  const backgroundLocation = state?.backgroundLocation;

  return (
    <>
      <Routes location={backgroundLocation || location}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth view="login" />} />
        <Route path="/signup" element={<Auth view="signup" />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/navigate" element={<Navigate />}>
            <Route index element={<RouteNavigate to="/navigate/monitors" replace />} />
            <Route path="monitors" element={<MonitorList />} />
            <Route path="pinning" element={<ElementSelector />} />
            <Route path="billing" element={<Billing />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="integrations" element={<Integrations />} />
            <Route path="dashboard" element={<DashboardHome />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      
      {backgroundLocation && (
        <Routes>
          <Route path="/login" element={<LoginModal />} />
        </Routes>
      )}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
