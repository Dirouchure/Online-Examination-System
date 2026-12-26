import { Link } from 'react-router-dom';
import SystemSettingsPanel from '../components/SystemSettingsPanel';

export default function StudentSettingsPage() {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="muted-text">
            Manage your student profile, theme, video background, and exam preferences.
          </p>
        </div>
        <Link to="/student" className="btn btn-outline">
          Back to Dashboard
        </Link>
      </div>

      <SystemSettingsPanel />
    </div>
  );
}
