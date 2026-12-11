import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export default function NotFoundPage() {
  return (
    <div className="card">
      <EmptyState
        icon="alert"
        title="Page not found"
        message="The page you are looking for does not exist."
        action={<Link to="/" className="btn-primary">Go to dashboard</Link>}
      />
    </div>
  );
}
