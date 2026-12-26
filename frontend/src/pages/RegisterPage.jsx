import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ACADEMIC_LEVELS,
  UNIVERSITY_YEARS,
  UNIVERSITY_DEPARTMENTS,
} from '../constants/academicLevels';

export default function RegisterPage() {
  const { register } = useAuth();
  const { theme, setTheme, themes } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('student');
  const [academicLevel, setAcademicLevel] = useState('grade_9');
  const [universityYear, setUniversityYear] = useState('Year 1');
  const [department, setDepartment] = useState('Computer Science');
  const [studentCode, setStudentCode] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (role === 'student' && academicLevel === 'university' && !department.trim()) {
      setError('Department is required for university students.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        role,
        academicLevel: role === 'student' ? academicLevel : undefined,
        universityYear:
          role === 'student' && academicLevel === 'university' ? universityYear : undefined,
        department:
          role === 'student' && academicLevel === 'university' ? department.trim() : undefined,
        studentCode: role === 'student' ? studentCode.trim() || undefined : undefined,
        phone: role === 'student' ? phone.trim() || undefined : undefined,
      });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`login-scene theme-${theme}`}>
      <div className="login-orb login-orb-1" />
      <div className="login-orb login-orb-2" />

      <div className="login-theme-bar" role="group" aria-label="Choose style">
        <span className="theme-bar-label">Choose Style:</span>
        {themes.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`theme-chip-btn ${theme === t.id ? 'active' : ''}`}
            onClick={() => setTheme(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="login-card-single auth-register-card">
        <div className="login-top-bar" />
        <div className="login-card-header">
          <div className="login-pill-center">
            <span className="status-dot-live" />
            <span>CloudExam Portal</span>
          </div>
          <h1>Create Account</h1>
          <p className="subtitle" style={{ marginBottom: 18 }}>
            Register as a student or instructor (Grade 9 – University)
          </p>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              type="text"
              placeholder="e.g. Sara Ahmed"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-email">Email Address</label>
            <input
              id="reg-email"
              type="email"
              placeholder="you@exam.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="reg-role">Account Role</label>
              <select id="reg-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="student">Student</option>
                <option value="instructor">Instructor</option>
              </select>
            </div>

            {role === 'student' && (
              <div className="form-group">
                <label htmlFor="reg-level">Grade / Level</label>
                <select
                  id="reg-level"
                  value={academicLevel}
                  onChange={(e) => setAcademicLevel(e.target.value)}
                >
                  {ACADEMIC_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {role === 'student' && (
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="reg-student-code">Student ID <span className="optional-label">(optional)</span></label>
                <input
                  id="reg-student-code"
                  type="text"
                  placeholder="e.g. STU-2026-001"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="reg-phone">Phone <span className="optional-label">(optional)</span></label>
                <input
                  id="reg-phone"
                  type="tel"
                  placeholder="e.g. +1 555 0100"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
          )}

          {role === 'student' && academicLevel === 'university' && (
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="reg-university-year">University Year</label>
                <select
                  id="reg-university-year"
                  value={universityYear}
                  onChange={(e) => setUniversityYear(e.target.value)}
                  required
                >
                  {UNIVERSITY_YEARS.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="reg-department">Department</label>
                <input
                  id="reg-department"
                  list="reg-department-list"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Select or enter department"
                  required
                />
                <datalist id="reg-department-list">
                  {UNIVERSITY_DEPARTMENTS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
            </div>
          )}

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                type="password"
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                type="password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button className="btn-login-submit" type="submit" disabled={submitting}>
            {submitting && <span className="btn-spinner" />}
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
