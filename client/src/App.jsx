import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';

/** Only lets logged-in users through; others go to /login. */
function Protected({ children }) {
  const { user, checking, sessionError, retrySession } = useAuth();
  if (checking) return <p className="center muted">Loading…</p>;
  if (sessionError) {
    return (
      <div className="card auth-card center">
        <div className="alert">{sessionError}</div>
        <button className="btn btn-primary" onClick={retrySession}>Try again</button>
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

/** Logged-in users don't need the login/register pages. */
function GuestOnly({ children }) {
  const { user, checking, sessionError } = useAuth();
  if (checking) return null;
  if (sessionError) return <Navigate to="/" replace />;
  return user ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
