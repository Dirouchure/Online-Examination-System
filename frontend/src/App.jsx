import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import Navbar from './components/Navbar';
import LoginVideoBackground from './components/LoginVideoBackground';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import StudentDashboard from './pages/StudentDashboard';
import StudentSettingsPage from './pages/StudentSettingsPage';
import InstructorDashboard from './pages/InstructorDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CreateExamPage from './pages/CreateExamPage';
import TakeExamPage from './pages/TakeExamPage';
import ResultsPage from './pages/ResultsPage';
import ProfilePage from './pages/ProfilePage';
import SupportPage from './pages/SupportPage';
import AboutSystemPage from './pages/AboutSystemPage';
import StudentPerformancePage from './pages/StudentPerformancePage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="page-container">
        <p className="muted-text">Loading session...</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to={user.role === 'instructor' ? '/instructor' : '/student'} replace />;
}

function AppRoutes() {
  const { user } = useAuth();
  const { theme, videoBackground } = useTheme();
  const location = useLocation();
  const isLoginRoute =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/forgot-password';

  return (
    <>
      {isLoginRoute ? (
        <LoginVideoBackground theme="neon" />
      ) : videoBackground ? (
        <LoginVideoBackground theme={theme} />
      ) : (
        <div className={`static-scene-bg theme-${theme}`} aria-hidden="true" />
      )}
      <div
        className={`app-foreground ${
          user?.role === 'student'
            ? 'student-app-layout'
            : user?.role === 'instructor'
              ? 'instructor-app-layout'
              : user?.role === 'admin'
                ? 'admin-app-layout'
                : ''
        }`}
      >
        <Navbar />
        <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={user ? <HomeRedirect /> : <LoginPage />} />
        <Route path="/register" element={user ? <HomeRedirect /> : <RegisterPage />} />
        <Route path="/forgot-password" element={user ? <HomeRedirect /> : <ForgotPasswordPage />} />

        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/settings"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exam/:examId"
          element={
            <ProtectedRoute allowedRole="student">
              <TakeExamPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/profile"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/instructor"
          element={
            <ProtectedRoute allowedRole="instructor">
              <InstructorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/create"
          element={
            <ProtectedRoute allowedRole={['instructor', 'admin']}>
              <CreateExamPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/exams/:examId"
          element={
            <ProtectedRoute allowedRole={['instructor', 'admin']}>
              <CreateExamPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/results"
          element={
            <ProtectedRoute>
              <ResultsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/results/:attemptId"
          element={
            <ProtectedRoute>
              <ResultsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <SupportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/about"
          element={
            <ProtectedRoute>
              <AboutSystemPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student-performance"
          element={
            <ProtectedRoute allowedRole={['instructor', 'admin']}>
              <StudentPerformancePage />
            </ProtectedRoute>
          }
        />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </div>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
