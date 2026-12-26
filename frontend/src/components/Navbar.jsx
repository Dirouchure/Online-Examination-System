import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, setTheme, themes } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const roleMenuRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (roleMenuRef.current && !roleMenuRef.current.contains(event.target)) {
        setRoleMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    setRoleMenuOpen(false);
  }, [location.pathname]);

  if (!user) return null;

  const isInstructor = user.role === 'instructor';
  const isAdmin = user.role === 'admin';
  const homePath = isAdmin ? '/admin' : isInstructor ? '/instructor' : '/student';

  function handleLogout() {
    logout();
    navigate('/login');
  }

  if (user.role === 'student') {
    function submitStudentSearch(value) {
      window.dispatchEvent(new CustomEvent('student-dashboard-search', { detail: value }));
      navigate('/student#exams');
    }

    return (
      <>
        <aside className="student-sidebar">
          <Link to="/student" className="student-sidebar-brand">CloudExam</Link>
          <nav className="student-sidebar-nav" aria-label="Student main navigation">
            <Link to="/student" className={location.pathname === '/student' ? 'active' : ''}>Dashboard</Link>
            <Link to="/student#exams" className="">Exams</Link>
            <Link to="/results" className={location.pathname.startsWith('/results') ? 'active' : ''}>My Results</Link>
            <Link to="/student/settings" className={location.pathname === '/student/settings' ? 'active' : ''}>Settings</Link>
            <Link to="/support">Help &amp; Support</Link>
          </nav>
        </aside>
        <header className="student-topbar">
          <form
            className="student-search"
            onSubmit={(event) => {
              event.preventDefault();
              submitStudentSearch(event.currentTarget.elements.search.value);
            }}
          >
            <input name="search" type="search" placeholder="Search exams, subjects, courses..." />
          </form>
          <div className="student-topbar-actions">
            <button type="button" className="student-topbar-icon" title="Notifications" onClick={() => navigate('/student/settings')}>
              <span aria-hidden="true">●</span>
              <span className="notification-dot" />
            </button>
            <button type="button" className="student-profile-button" onClick={() => navigate('/profile')}>
              <span className="student-profile-avatar">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user.name || 'ST').slice(0, 2).toUpperCase()}
              </span>
              <span>{user.name}</span>
            </button>
            <div className="admin-navbar-menu" ref={roleMenuRef}>
              <button
                type="button"
                className="admin-navbar-menu-button"
                aria-label="Student menu"
                aria-expanded={roleMenuOpen}
                onClick={() => setRoleMenuOpen((open) => !open)}
              >
                <span aria-hidden="true">⋮</span>
              </button>
              {roleMenuOpen && (
                <div className="admin-navbar-menu-popover">
                  <button type="button" onClick={() => navigate('/profile')}>My Profile</button>
                  <button type="button" onClick={() => navigate('/student/settings')}>Edit Profile</button>
                  <button type="button" onClick={() => navigate('/profile')}>Change Password</button>
                  <button type="button" onClick={() => navigate('/results')}>Exam History</button>
                  <button type="button" onClick={() => navigate('/student/settings')}>Notifications</button>
                  <button type="button" onClick={() => navigate('/about')}>About System</button>
                  <button type="button" className="role-menu-danger" onClick={handleLogout}>Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>
      </>
    );
  }

  if (isInstructor) {
    return (
      <>
        <aside className="student-sidebar">
          <Link to="/instructor" className="student-sidebar-brand">CloudExam</Link>
          <nav className="student-sidebar-nav" aria-label="Instructor main navigation">
            <Link to="/instructor" className={location.pathname === '/instructor' ? 'active' : ''}>Dashboard</Link>
            <Link to="/instructor/create" className={location.pathname === '/instructor/create' ? 'active' : ''}>Create Exam</Link>
            <Link to="/results" className={location.pathname.startsWith('/results') ? 'active' : ''}>Results</Link>
            <Link to="/student-performance" className={location.pathname === '/student-performance' ? 'active' : ''}>Student Performance</Link>
            <Link to="/profile" className={location.pathname === '/profile' ? 'active' : ''}>Profile</Link>
          </nav>
        </aside>
        <header className="student-topbar">
          <form
            className="student-search"
            onSubmit={(event) => {
              event.preventDefault();
              navigate('/instructor');
            }}
          >
            <input name="search" type="search" placeholder="Search instructor tools..." />
          </form>
          <div className="student-topbar-actions">
            <button type="button" className="student-topbar-icon" title="Notifications" onClick={() => navigate('/profile')}>
              <span aria-hidden="true">●</span>
              <span className="notification-dot" />
            </button>
            <button type="button" className="student-profile-button" onClick={() => navigate('/profile')}>
              <span className="student-profile-avatar">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user.name || 'IN').slice(0, 2).toUpperCase()}
              </span>
              <span>{user.name}</span>
            </button>
            <div className="admin-navbar-menu" ref={roleMenuRef}>
              <button
                type="button"
                className="admin-navbar-menu-button"
                aria-label="Instructor menu"
                aria-expanded={roleMenuOpen}
                onClick={() => setRoleMenuOpen((open) => !open)}
              >
                <span aria-hidden="true">⋮</span>
              </button>
              {roleMenuOpen && (
                <div className="admin-navbar-menu-popover">
                  <button type="button" onClick={() => navigate('/profile')}>My Profile</button>
                  <button type="button" onClick={() => navigate('/profile')}>Change Password</button>
                  <button type="button" onClick={() => navigate('/support')}>Help &amp; Support</button>
                  <button type="button" onClick={() => navigate('/about')}>About System</button>
                  <button type="button" className="role-menu-danger" onClick={handleLogout}>Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>
      </>
    );
  }

  if (isAdmin) {
    return (
      <>
        <aside className="student-sidebar">
          <Link to="/admin" className="student-sidebar-brand">CloudExam</Link>
          <nav className="student-sidebar-nav" aria-label="Admin main navigation">
            <Link to="/admin" className={location.pathname === '/admin' ? 'active' : ''}>Manager Console</Link>
            <Link to="/instructor/create" className={location.pathname === '/instructor/create' ? 'active' : ''}>Create Exam</Link>
            <Link to="/results" className={location.pathname.startsWith('/results') ? 'active' : ''}>Results</Link>
            <Link to="/student-performance" className={location.pathname === '/student-performance' ? 'active' : ''}>Performance</Link>
            <Link to="/admin/settings" className={location.pathname === '/admin/settings' ? 'active' : ''}>System Settings</Link>
            <Link to="/support" className={location.pathname === '/support' ? 'active' : ''}>Help &amp; Support</Link>
          </nav>
        </aside>
        <header className="student-topbar">
          <form
            className="student-search"
            onSubmit={(event) => {
              event.preventDefault();
              navigate('/admin');
            }}
          >
            <input name="search" type="search" placeholder="Search system management..." />
          </form>
          <div className="student-topbar-actions">
            <button type="button" className="student-topbar-icon" title="Notifications" onClick={() => navigate('/admin/settings')}>
              <span aria-hidden="true">●</span>
              <span className="notification-dot" />
            </button>
            <button type="button" className="student-profile-button" onClick={() => navigate('/admin/profile')}>
              <span className="student-profile-avatar">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user.name || 'AD').slice(0, 2).toUpperCase()}
              </span>
              <span>{user.name}</span>
            </button>
            <div className="admin-navbar-menu" ref={roleMenuRef}>
              <button
                type="button"
                className="admin-navbar-menu-button"
                aria-label="Admin menu"
                aria-expanded={roleMenuOpen}
                onClick={() => setRoleMenuOpen((open) => !open)}
              >
                <span aria-hidden="true">⋮</span>
              </button>
              {roleMenuOpen && (
                <div className="admin-navbar-menu-popover">
                  <button type="button" onClick={() => navigate('/admin/profile')}>My Profile</button>
                  <button type="button" onClick={() => navigate('/profile')}>Change Password</button>
                  <button type="button" onClick={() => navigate('/admin/settings')}>System Settings</button>
                  <button type="button" onClick={() => navigate('/support')}>Help &amp; Support</button>
                  <button type="button" onClick={() => navigate('/about')}>About System</button>
                  <button type="button" className="role-menu-danger" onClick={handleLogout}>Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>
      </>
    );
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <Link to={homePath} className="navbar-brand">
            CloudExam
          </Link>
          <span className={`role-pill role-${user.role}`}>
            {isAdmin ? 'Admin / Manager' : user.role}
          </span>

          <nav className="navbar-links">
            <Link
              to={homePath}
              className={location.pathname === homePath ? 'nav-link active' : 'nav-link'}
            >
              {isAdmin ? 'Manager Console' : 'Dashboard'}
            </Link>
            {(isInstructor || isAdmin) && (
              <Link
                to="/instructor/create"
                className={location.pathname === '/instructor/create' ? 'nav-link active' : 'nav-link'}
              >
                Create Exam
              </Link>
            )}
            <Link
              to="/results"
              className={location.pathname.startsWith('/results') ? 'nav-link active' : 'nav-link'}
            >
              Results
            </Link>
          </nav>
        </div>

        <div className="navbar-right role-navbar-right">
          <div className="nav-theme-pills" role="group" aria-label="Switch system theme">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`nav-theme-btn ${theme === t.id ? 'active' : ''}`}
                onClick={() => setTheme(t.id)}
                title={`Switch to ${t.label}`}
              >
                {t.id === 'ocean' ? 'Ocean' : t.id === 'neon' ? 'Neon' : 'Royal'}
              </button>
            ))}
          </div>
          <span className="user-label">{user.name}</span>
          <div className="admin-navbar-menu" ref={roleMenuRef}>
              <button
                type="button"
                className="admin-navbar-menu-button"
                aria-label={`${isAdmin ? 'Admin' : isInstructor ? 'Instructor' : 'Student'} menu`}
                aria-expanded={roleMenuOpen}
                onClick={() => setRoleMenuOpen((open) => !open)}
              >
                <span aria-hidden="true">⋮</span>
              </button>
              {roleMenuOpen && (
                <div className="admin-navbar-menu-popover">
                  {isAdmin ? (
                    <>
                      <button type="button" onClick={() => navigate('/admin/profile')}>My Profile</button>
                      <button type="button" onClick={() => navigate('/admin/profile')}>Edit Profile</button>
                      <button type="button" onClick={() => navigate('/profile')}>Change Password</button>
                      <button type="button" onClick={() => navigate('/admin')}>Manage Students</button>
                      <button type="button" onClick={() => navigate('/admin')}>Manage Instructors</button>
                      <button type="button" onClick={() => navigate('/admin')}>Manage Courses</button>
                      <button type="button" onClick={() => navigate('/admin')}>Manage Exams</button>
                      <button type="button" onClick={() => navigate('/admin')}>Manage Questions</button>
                      <button type="button" onClick={() => navigate('/admin')}>Reports &amp; Analytics</button>
                      <button type="button" onClick={() => navigate('/admin/settings')}>System Settings</button>
                      <button type="button" onClick={() => navigate('/admin/settings')}>Notifications</button>
                      <button type="button" onClick={() => navigate('/admin')}>Activity Logs</button>
                      <button type="button" onClick={() => navigate('/support')}>Help &amp; Support</button>
                      <button type="button" onClick={() => navigate('/about')}>About System</button>
                      <button type="button" className="role-menu-danger" onClick={handleLogout}>Logout</button>
                    </>
                  ) : (
                    <>
                      {user.role === 'student' ? (
                        <>
                          <button type="button" onClick={() => navigate('/profile')}>My Profile</button>
                          <button type="button" onClick={() => navigate('/student/settings')}>Edit Profile</button>
                          <button type="button" onClick={() => navigate('/profile')}>Change Password</button>
                          <button type="button" onClick={() => navigate('/results')}>Exam History</button>
                          <button type="button" onClick={() => navigate('/student/settings')}>Notifications</button>
                          <button type="button" onClick={() => navigate('/about')}>About System</button>
                          <button
                            type="button"
                            className="role-menu-danger"
                            onClick={handleLogout}
                          >
                            Logout
                          </button>
                        </>
                      ) : isInstructor ? (
                        <>
                          <button type="button" onClick={() => navigate('/profile')}>My Profile</button>
                          <button type="button" onClick={() => navigate('/profile')}>Edit Profile</button>
                          <button type="button" onClick={() => navigate('/profile')}>Change Password</button>
                          <button type="button" onClick={() => navigate('/instructor')}>My Courses</button>
                          <button type="button" onClick={() => navigate('/instructor/create')}>Manage Questions</button>
                          <button type="button" onClick={() => navigate('/results')}>Exam History</button>
                          <button type="button" onClick={() => navigate('/student-performance')}>Student Performance</button>
                          <button type="button" onClick={() => navigate('/profile')}>Notifications</button>
                          <button type="button" onClick={() => navigate('/support')}>Help &amp; Support</button>
                          <button type="button" onClick={() => navigate('/about')}>About System</button>
                          <button type="button" className="role-menu-danger" onClick={handleLogout}>Logout</button>
                        </>
                      ) : null}
                    </>
                  )}
                </div>
              )}
            </div>
        </div>
      </div>
    </header>
  );
}
