import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Only render children when logged in; otherwise go to /login. */
export default function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    // Remember where the user wanted to go, so we can return after login
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}
