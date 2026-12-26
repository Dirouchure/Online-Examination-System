import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { attemptsApi, examsApi, instructorApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ACADEMIC_LEVELS, getLevelLabel } from '../constants/academicLevels';
import LeaderboardPanel from '../components/LeaderboardPanel';

export default function InstructorDashboard() {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [results, setResults] = useState([]);
  const [students, setStudents] = useState([]);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    academicLevel: 'grade_9',
    active: true,
  });
  const [savingStudent, setSavingStudent] = useState(false);
  const [levelFilter, setLevelFilter] = useState('all');
  const [analytics, setAnalytics] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setError('');
    try {
      const [examData, resData, studentData] = await Promise.all([
        examsApi.list(),
        attemptsApi.listResults(),
        instructorApi.listStudents(),
      ]);
      setExams(examData.exams || []);
      setResults(resData.results || []);
      setStudents(studentData.users || []);
    } catch (err) {
      setError(err.message || 'Failed to load instructor dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleToggleStatus(exam) {
    const nextStatus = exam.status === 'published' ? 'draft' : 'published';
    try {
      const res = await examsApi.update(exam.examId, { status: nextStatus });
      setExams((prev) => prev.map((e) => (e.examId === exam.examId ? res.exam : e)));
    } catch (err) {
      setError(err.message || 'Could not update exam status.');
    }
  }

  async function handleDeleteExam(exam) {
    if (!window.confirm(`Delete "${exam.title}" and all its questions?`)) return;
    try {
      await examsApi.remove(exam.examId);
      setExams((prev) => prev.filter((e) => e.examId !== exam.examId));
      if (analytics && analytics.examId === exam.examId) {
        setAnalytics(null);
      }
    } catch (err) {
      setError(err.message || 'Could not delete exam.');
    }
  }

  async function handleViewAnalytics(examId) {
    setLoadingAnalytics(true);
    setError('');
    try {
      const res = await examsApi.analytics(examId);
      setAnalytics(res.analytics);
    } catch (err) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoadingAnalytics(false);
    }
  }

  async function handleViewLeaderboard(examId) {
    setError('');
    try {
      const res = await examsApi.leaderboard(examId);
      setLeaderboard(res);
    } catch (err) {
      setError(err.message || 'Failed to load leaderboard.');
    }
  }

  function beginStudentEdit(student) {
    setEditingStudent(student);
    setStudentForm({
      name: student.name || '',
      email: student.email || '',
      academicLevel: student.academicLevel || 'grade_9',
      active: student.active !== false,
    });
  }

  async function saveStudent(e) {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingStudent(true);
    setError('');
    try {
      const res = await instructorApi.updateStudent(editingStudent.userId, studentForm);
      setStudents((current) =>
        current.map((student) => (student.userId === res.user.userId ? res.user : student))
      );
      setEditingStudent(null);
    } catch (err) {
      setError(err.message || 'Could not update student.');
    } finally {
      setSavingStudent(false);
    }
  }

  const publishedCount = exams.filter((e) => e.status === 'published').length;
  const submittedCount = results.filter((r) => r.status === 'submitted').length;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Instructor Dashboard</h1>
          <p className="muted-text">Manage exams, questions, and student analytics, {user.name}.</p>
        </div>
        <div className="card-actions">
          <Link to="/results" className="btn btn-outline">
            Student Results
          </Link>
          <Link to="/instructor/create" className="btn btn-primary">
            + Create New Exam
          </Link>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Exams</div>
          <div className="stat-value">{exams.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Published Exams</div>
          <div className="stat-value">{publishedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Student Submissions</div>
          <div className="stat-value">{submittedCount}</div>
        </div>
      </div>

      <div className="panel-card" style={{ marginBottom: 28 }}>
        <div className="page-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0 }}>Manage Students</h2>
            <p className="muted-text">Update student account details and status.</p>
          </div>
        </div>

        {editingStudent && (
          <form onSubmit={saveStudent} className="panel-card" style={{ marginBottom: 16 }}>
            <h3 style={{ marginTop: 0 }}>Update {editingStudent.name}</h3>
            <div className="two-col-layout">
              <div className="form-group">
                <label htmlFor="instructor-student-name">Full Name</label>
                <input
                  id="instructor-student-name"
                  value={studentForm.name}
                  onChange={(e) => setStudentForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="instructor-student-email">Email</label>
                <input
                  id="instructor-student-email"
                  type="email"
                  value={studentForm.email}
                  onChange={(e) => setStudentForm((p) => ({ ...p, email: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="instructor-student-level">Academic Level</label>
                <select
                  id="instructor-student-level"
                  value={studentForm.academicLevel}
                  onChange={(e) => setStudentForm((p) => ({ ...p, academicLevel: e.target.value }))}
                >
                  {ACADEMIC_LEVELS.map((level) => (
                    <option key={level.id} value={level.id}>{level.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="instructor-student-status">Status</label>
                <select
                  id="instructor-student-status"
                  value={studentForm.active ? 'active' : 'suspended'}
                  onChange={(e) =>
                    setStudentForm((p) => ({ ...p, active: e.target.value === 'active' }))
                  }
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
            <div className="card-actions">
              <button type="submit" className="btn btn-primary" disabled={savingStudent}>
                {savingStudent ? 'Saving...' : 'Save Student'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditingStudent(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Student</th><th>Email</th><th>Academic Level</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.userId}>
                  <td><strong>{student.name}</strong></td>
                  <td>{student.email}</td>
                  <td>{getLevelLabel(student.academicLevel)}</td>
                  <td>
                    <span className={`status-badge ${student.active !== false ? 'status-passed' : 'status-failed'}`}>
                      {student.active !== false ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => beginStudentEdit(student)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {students.length === 0 && <p className="muted-text" style={{ padding: 16 }}>No student accounts found.</p>}
        </div>
      </div>

      {analytics && (
        <div className="panel-card" style={{ marginBottom: 28 }}>
          <div className="page-header" style={{ marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0 }}>Analytics: {analytics.title}</h2>
              <p className="muted-text">
                Submitted: {analytics.submittedCount} / Total Attempts: {analytics.totalAttempts}
              </p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setAnalytics(null)}>
              Close
            </button>
          </div>

          <div className="stats-grid" style={{ marginBottom: 16 }}>
            <div className="stat-card">
              <div className="stat-label">Pass Rate</div>
              <div className="stat-value">{analytics.passRate}%</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Average Score</div>
              <div className="stat-value">{analytics.averagePercentage}%</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Highest / Lowest</div>
              <div className="stat-value">
                {analytics.highestPercentage}% / {analytics.lowestPercentage}%
              </div>
            </div>
          </div>

          {analytics.questionStats && analytics.questionStats.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Question</th>
                    <th>Correct Responses</th>
                    <th>Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.questionStats.map((qs) => (
                    <tr key={qs.questionId}>
                      <td>{qs.prompt}</td>
                      <td>
                        {qs.correctCount} / {qs.totalSubmissions}
                      </td>
                      <td>{qs.accuracyPercentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <LeaderboardPanel data={leaderboard} onClose={() => setLeaderboard(null)} />

      <div className="page-header" style={{ marginBottom: 14 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          Your Exams (Grade 9 – University)
        </h2>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)' }}
        >
          <option value="all">All Academic Levels</option>
          {ACADEMIC_LEVELS.map((lvl) => (
            <option key={lvl.id} value={lvl.id}>
              {lvl.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="muted-text">Loading exams...</p>
      ) : exams.filter((e) => levelFilter === 'all' || (e.academicLevel || 'university') === levelFilter).length === 0 ? (
        <div className="panel-card">
          <p className="muted-text">No exams found for this level. Click &quot;Create New Exam&quot; to begin.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {exams
            .filter((e) => levelFilter === 'all' || (e.academicLevel || 'university') === levelFilter)
            .map((exam) => (
            <div key={exam.examId} className="exam-card">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <h3>{exam.title}</h3>
                  <span className={`status-badge status-${exam.status}`}>{exam.status}</span>
                </div>
                <p className="muted-text">{exam.description || 'No description'}</p>
                <div className="exam-meta">
                  <span className="meta-chip">{getLevelLabel(exam.academicLevel)}</span>
                  {exam.subject && <span className="meta-chip">{exam.subject}</span>}
                  <span className="meta-chip">{exam.durationMinutes} mins</span>
                  <span className="meta-chip">{exam.questionCount || 0} questions</span>
                  <span className="meta-chip">Pass: {exam.passingScore ?? 50}%</span>
                  {exam.accessCode && <span className="meta-chip">Code: {exam.accessCode}</span>}
                </div>
              </div>

              <div className="card-actions">
                <Link to={`/instructor/exams/${exam.examId}`} className="btn btn-primary btn-sm">
                  Manage Questions
                </Link>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleToggleStatus(exam)}
                >
                  {exam.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={loadingAnalytics}
                  onClick={() => handleViewAnalytics(exam.examId)}
                >
                  Analytics
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleViewLeaderboard(exam.examId)}
                >
                  Leaderboard
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeleteExam(exam)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
