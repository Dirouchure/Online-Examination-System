import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptsApi, examsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_LEVELS,
  DIFFICULTY_LEVELS,
  UNIVERSITY_YEARS,
  getLevelLabel,
} from '../constants/academicLevels';
import LeaderboardPanel from '../components/LeaderboardPanel';
import SystemSettingsPanel from '../components/SystemSettingsPanel';

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'ST'
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [exams, setExams] = useState([]);
  const [results, setResults] = useState([]);
  const [levelFilter, setLevelFilter] = useState(() =>
    user?.preferences?.defaultLevelFilter === 'all' ? 'all' : user?.academicLevel || 'all'
  );
  const [selectedYear, setSelectedYear] = useState(user?.universityYear || 'all');
  const [selectedDept, setSelectedDept] = useState(user?.department || 'all');
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewExam, setPreviewExam] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const bookmarkKey = `cloudexam_bookmarks_${user?.userId || 'guest'}`;
  const [bookmarkedIds, setBookmarkedIds] = useState(() => {
    try {
      const saved = localStorage.getItem(`cloudexam_bookmarks_${user?.userId || 'guest'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    Promise.all([examsApi.list(), attemptsApi.listResults()])
      .then(([examData, resData]) => {
        setExams(examData.exams || []);
        setResults(resData.results || []);
      })
      .catch((err) => setError(err.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function handleExternalSearch(event) {
      setSearchQuery(String(event.detail || ''));
      window.requestAnimationFrame(() => {
        document.querySelector('#exams')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    window.addEventListener('student-dashboard-search', handleExternalSearch);
    return () => window.removeEventListener('student-dashboard-search', handleExternalSearch);
  }, []);

  function toggleBookmark(examId) {
    setBookmarkedIds((prev) => {
      const next = prev.includes(examId) ? prev.filter((id) => id !== examId) : [...prev, examId];
      localStorage.setItem(bookmarkKey, JSON.stringify(next));
      return next;
    });
  }

  function clearAllBookmarks() {
    setBookmarkedIds([]);
    localStorage.setItem(bookmarkKey, JSON.stringify([]));
  }

  function handleSelectLevel(lvlId) {
    setLevelFilter(lvlId);
    setSelectedYear('all');
    setSelectedDept('all');
    setSelectedCourse('all');
  }

  function handleSelectYear(year) {
    setSelectedYear(year);
    setSelectedDept('all');
    setSelectedCourse('all');
  }

  function handleSelectDept(dept) {
    setSelectedDept(dept);
    setSelectedCourse('all');
  }

  const submittedResults = results.filter((r) => r.status === 'submitted');
  const passedCount = submittedResults.filter((r) => Boolean(r.passed)).length;
  const passRate =
    submittedResults.length > 0 ? Math.round((passedCount / submittedResults.length) * 100) : 0;
  const avgScore =
    submittedResults.length > 0
      ? Math.round(
          submittedResults.reduce((acc, r) => acc + Number(r.percentage || 0), 0) /
            submittedResults.length
        )
      : 0;

  const now = Date.now();
  const activeAttempts = results
    .filter(
      (attempt) =>
        attempt.status === 'in_progress' &&
        (!attempt.expiresAt || new Date(attempt.expiresAt).getTime() > now)
    )
    .sort((a, b) => new Date(b.updatedAt || b.startedAt || 0) - new Date(a.updatedAt || a.startedAt || 0));
  const attemptedExamIds = new Set(results.map((attempt) => attempt.examId).filter(Boolean));
  const recommendedExams = exams
    .filter(
      (exam) =>
        !attemptedExamIds.has(exam.examId) &&
        (!user?.academicLevel || !exam.academicLevel || exam.academicLevel === user.academicLevel)
    )
    .slice(0, 3);
  const targetScore = Number(user?.preferences?.targetScore ?? 80);
  const goalProgress = targetScore > 0 ? Math.min(100, Math.round((avgScore / targetScore) * 100)) : 0;
  const continueAttempt = activeAttempts[0];
  const continueExam = continueAttempt
    ? exams.find((exam) => exam.examId === continueAttempt.examId)
    : recommendedExams[0];
  const continueTitle =
    continueExam?.title ||
    continueAttempt?.examTitle ||
    continueAttempt?.examId ||
    'Choose an exam';

  const levelCounts = ACADEMIC_LEVELS.reduce((acc, lvl) => {
    acc[lvl.id] = exams.filter((e) => (e.academicLevel || 'university') === lvl.id).length;
    return acc;
  }, {});

  // University guided picker options
  const universityExams = exams.filter((e) => (e.academicLevel || 'university') === 'university');
  const availableYears = UNIVERSITY_YEARS.filter((yr) =>
    universityExams.some((e) => e.universityYear === yr)
  );
  const yearFilteredUni = universityExams.filter(
    (e) => selectedYear === 'all' || e.universityYear === selectedYear
  );
  const availableDepts = Array.from(
    new Set(yearFilteredUni.map((e) => e.department).filter(Boolean))
  );
  const deptFilteredUni = yearFilteredUni.filter(
    (e) => selectedDept === 'all' || e.department === selectedDept
  );
  const availableCourses = Array.from(
    new Set(deptFilteredUni.map((e) => e.course).filter(Boolean))
  );
  const readyCourseExams =
    levelFilter === 'university' && selectedCourse !== 'all'
      ? deptFilteredUni.filter((e) => e.course === selectedCourse)
      : [];

  const filteredExams = exams
    .filter((exam) => {
      const level = exam.academicLevel || 'university';
      if (levelFilter !== 'all' && level !== levelFilter) return false;
      if (levelFilter === 'university') {
        if (selectedYear !== 'all' && exam.universityYear !== selectedYear) return false;
        if (selectedDept !== 'all' && exam.department !== selectedDept) return false;
        if (selectedCourse !== 'all' && exam.course !== selectedCourse) return false;
      }
      if (difficultyFilter !== 'all' && (exam.difficulty || 'Intermediate') !== difficultyFilter) {
        return false;
      }
      if (savedOnly && !bookmarkedIds.includes(exam.examId)) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(exam.title || '').toLowerCase().includes(q) ||
        String(exam.subject || '').toLowerCase().includes(q) ||
        String(exam.department || '').toLowerCase().includes(q) ||
        String(exam.course || '').toLowerCase().includes(q) ||
        String(exam.description || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (user?.preferences?.showSavedFirst) {
        const aSaved = bookmarkedIds.includes(a.examId) ? 1 : 0;
        const bSaved = bookmarkedIds.includes(b.examId) ? 1 : 0;
        if (bSaved !== aSaved) return bSaved - aSaved;
      }
      return 0;
    });

  async function handleViewLeaderboard(examId) {
    setError('');
    try {
      const res = await examsApi.leaderboard(examId);
      setLeaderboard(res);
    } catch (err) {
      setError(err.message || 'Could not load leaderboard.');
    }
  }

  const showStats = user?.preferences?.showStats !== false;
  const showRecentSubmissions = user?.preferences?.showRecentSubmissions !== false;
  const dashboardLayout = user?.preferences?.dashboardLayout || 'grid';
  const sectionOrder = user?.preferences?.sectionOrder || 'exams_first';

  const examsSection = (
    <>
      <div className="filter-toolbar" id="exams">
        <div className="filter-toolbar-top">
          <div>
            <h2 className="section-title" style={{ margin: 0 }}>
              Explore Exams
            </h2>
            <p className="muted-text">
              Showing {filteredExams.length} of {exams.length} published exams
            </p>
          </div>
          <input
            type="search"
            className="search-input"
            placeholder="Search exam, subject, department, or course..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="toolbar-filters-row">
          <div className="level-pills">
            <button
              type="button"
              className={`level-pill-btn ${levelFilter === 'all' ? 'active' : ''}`}
              onClick={() => handleSelectLevel('all')}
            >
              <span>All Levels</span>
              <span className="pill-count">{exams.length}</span>
            </button>
            {ACADEMIC_LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                className={`level-pill-btn ${levelFilter === lvl.id ? 'active' : ''}`}
                onClick={() => handleSelectLevel(lvl.id)}
              >
                <span>{lvl.label}</span>
                <span className="pill-count">{levelCounts[lvl.id] || 0}</span>
              </button>
            ))}
          </div>

          <div className="card-actions">
            <select
              className="filter-select"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              aria-label="Filter by difficulty"
            >
              <option value="all">All Difficulties</option>
              {DIFFICULTY_LEVELS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`btn-bookmark ${savedOnly ? 'saved' : ''}`}
              onClick={() => setSavedOnly((v) => !v)}
            >
              {savedOnly ? `★ Saved Only (${bookmarkedIds.length})` : `☆ Saved (${bookmarkedIds.length})`}
            </button>
          </div>
        </div>
      </div>

      {levelFilter === 'university' && (
        <div className="uni-navigator">
          <div className="uni-nav-header">
            <div>
              <h3 style={{ margin: '0 0 2px', color: '#1e1b4b' }}>
                University Exam Finder
              </h3>
              <p className="muted-text">
                Select your Year, Department, and Course step-by-step, then click Take Exam.
              </p>
            </div>
            {(selectedYear !== 'all' || selectedDept !== 'all' || selectedCourse !== 'all') && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleSelectLevel('university')}
              >
                Reset University Filters
              </button>
            )}
          </div>

          <div className="uni-step-group">
            <span className="uni-step-label">Step 1 — Choose Academic Year</span>
            <div className="level-pills">
              <button
                type="button"
                className={`level-pill-btn ${selectedYear === 'all' ? 'active' : ''}`}
                onClick={() => handleSelectYear('all')}
              >
                All Years
              </button>
              {(availableYears.length > 0 ? availableYears : UNIVERSITY_YEARS).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  className={`level-pill-btn ${selectedYear === yr ? 'active' : ''}`}
                  onClick={() => handleSelectYear(yr)}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          <div className="uni-step-group">
            <span className="uni-step-label">Step 2 — Choose Department</span>
            <div className="level-pills">
              <button
                type="button"
                className={`level-pill-btn ${selectedDept === 'all' ? 'active' : ''}`}
                onClick={() => handleSelectDept('all')}
              >
                All Departments
              </button>
              {availableDepts.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  className={`level-pill-btn ${selectedDept === dept ? 'active' : ''}`}
                  onClick={() => handleSelectDept(dept)}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>

          <div className="uni-step-group">
            <span className="uni-step-label">Step 3 — Choose Course</span>
            <div className="level-pills">
              <button
                type="button"
                className={`level-pill-btn ${selectedCourse === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedCourse('all')}
              >
                All Courses
              </button>
              {availableCourses.map((crs) => (
                <button
                  key={crs}
                  type="button"
                  className={`level-pill-btn ${selectedCourse === crs ? 'active' : ''}`}
                  onClick={() => setSelectedCourse(crs)}
                >
                  {crs}
                </button>
              ))}
            </div>
          </div>

          {readyCourseExams.length > 0 && (
            <div className="uni-ready-banner">
              <div>
                <strong>{readyCourseExams[0].course}</strong>
                <div className="muted-text">
                  {readyCourseExams[0].universityYear} • {readyCourseExams[0].department} •{' '}
                  {readyCourseExams[0].durationMinutes} mins •{' '}
                  {readyCourseExams[0].questionCount || 0} questions
                </div>
              </div>
              <div className="card-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setPreviewExam(readyCourseExams[0])}
                >
                  Preview Info
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Number(readyCourseExams[0].questionCount || 0) === 0}
                  onClick={() => navigate(`/exam/${readyCourseExams[0].examId}`)}
                >
                  Take Exam Now
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="dashboard-loading" aria-label="Loading exams" aria-live="polite">
          {[0, 1, 2].map((item) => (
            <div className="dashboard-skeleton-card" key={item}>
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line" />
              <div className="skeleton-actions">
                <div className="skeleton-button" />
                <div className="skeleton-button" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredExams.length === 0 ? (
        <div className="dashboard-empty-state panel-card">
          <div className="empty-state-icon" aria-hidden="true">⌕</div>
          <h3>No exams found</h3>
          <p className="muted-text">
            No published exams matched your current filters. Try resetting the filters or choosing another level.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              handleSelectLevel('all');
              setDifficultyFilter('all');
              setSavedOnly(false);
              setSearchQuery('');
            }}
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className={dashboardLayout === 'list' ? 'cards-list' : 'cards-grid'}>
          {filteredExams.map((exam) => {
            const examAttempts = results.filter((r) => r.examId === exam.examId);
            const submittedForExam = examAttempts.filter((a) => a.status === 'submitted');
            const bestPct =
              submittedForExam.length > 0
                ? Math.max(...submittedForExam.map((a) => Number(a.percentage || 0)))
                : null;
            const activeAttempt = examAttempts.find(
              (a) => a.status === 'in_progress' && new Date(a.expiresAt).getTime() > Date.now()
            );
            const maxAttempts = Number(exam.maxAttempts || 0);
            const limitReached =
              !activeAttempt && maxAttempts > 0 && examAttempts.length >= maxAttempts;
            const isBookmarked = bookmarkedIds.includes(exam.examId);
            const diff = exam.difficulty || 'Intermediate';

            return (
              <div key={exam.examId} className="student-exam-card">
                <div>
                  <div className="exam-card-badges">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span
                        className={`level-tag ${
                          exam.academicLevel === 'university' ? 'level-tag-university' : ''
                        }`}
                      >
                        {getLevelLabel(exam.academicLevel)}
                      </span>
                      {exam.universityYear && <span className="meta-chip">{exam.universityYear}</span>}
                      {exam.subject && <span className="subject-tag">{exam.subject}</span>}
                      <span className={`diff-badge diff-${diff.toLowerCase()}`}>{diff}</span>
                    </div>

                    <button
                      type="button"
                      className={`btn-bookmark ${isBookmarked ? 'saved' : ''}`}
                      onClick={() => toggleBookmark(exam.examId)}
                      title="Save exam for later"
                    >
                      {isBookmarked ? '★ Saved' : '☆ Save'}
                    </button>
                  </div>

                  {exam.department && (
                    <div className="muted-text" style={{ fontSize: 12, marginBottom: 4 }}>
                      {exam.department}
                      {exam.course ? ` • ${exam.course}` : ''}
                    </div>
                  )}

                  <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{exam.title}</h3>
                  <p className="muted-text">{exam.description || 'No description provided.'}</p>

                  <div className="exam-meta">
                    <span className="meta-chip">{exam.durationMinutes} mins</span>
                    <span className="meta-chip">{exam.questionCount || 0} questions</span>
                    <span className="meta-chip">Pass: {exam.passingScore ?? 50}%</span>
                    <span className="meta-chip">
                      {maxAttempts > 0 ? `Max attempts: ${maxAttempts}` : 'Unlimited attempts'}
                    </span>
                    {exam.requiresAccessCode && <span className="lock-tag">Access Code</span>}
                    {bestPct !== null && <span className="best-score-chip">Best: {bestPct}%</span>}
                  </div>
                </div>

                <div className="student-exam-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={limitReached || Number(exam.questionCount || 0) === 0}
                    onClick={() => navigate(`/exam/${exam.examId}`)}
                  >
                    {Number(exam.questionCount || 0) === 0
                      ? 'No Questions Yet'
                      : limitReached
                        ? 'Max Attempts Reached'
                        : activeAttempt
                          ? 'Resume Exam'
                          : 'Take Exam'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setPreviewExam(exam)}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleViewLeaderboard(exam.examId)}
                  >
                    Leaderboard
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  const recentSubmissionsSection = showRecentSubmissions ? (
    <>
      <h2 className="section-title" id="results">Recent Submissions</h2>
      {submittedResults.length === 0 ? (
        <div className="panel-card" style={{ marginBottom: 28 }}>
          <p className="muted-text">You have not submitted any exams yet.</p>
        </div>
      ) : (
        <div className="table-wrap" style={{ marginBottom: 28 }}>
          <table>
            <thead>
              <tr>
                <th>Exam</th>
                <th>Score</th>
                <th>Percentage</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {submittedResults.slice(0, 5).map((r) => (
                <tr key={r.attemptId}>
                  <td>
                    <strong>{r.examTitle}</strong>
                  </td>
                  <td>
                    {r.earnedPoints ?? r.score}/{r.maxPoints ?? r.totalQuestions}
                  </td>
                  <td>{r.percentage}%</td>
                  <td>
                    <span className={`status-badge ${r.passed ? 'status-passed' : 'status-failed'}`}>
                      {r.passed ? 'Passed' : 'Failed'}
                    </span>
                  </td>
                  <td>{r.submittedAt ? new Date(r.submittedAt).toLocaleString() : '—'}</td>
                  <td>
                    <Link to={`/results/${r.attemptId}`} className="btn btn-outline btn-sm">
                      View Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  ) : null;

  return (
    <div className="page-container student-dashboard">
      <div className="student-hero">
        <div className="student-hero-left">
          <div className="student-avatar">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} />
            ) : (
              getInitials(user.name)
            )}
          </div>
          <div>
            <span className="hero-pill">
              {user.academicLevel ? getLevelLabel(user.academicLevel) : 'Student Portal'} • Grade 9 to University
              {user.studentCode ? ` • ID: ${user.studentCode}` : ''}
            </span>
            <h1>Welcome back, {user.name}</h1>
            <p className="student-hero-sub">
              {user.bio || 'Manage your learning and exam activity from the student menu.'}
            </p>
          </div>
        </div>
      </div>

      <nav className="dashboard-quick-nav" aria-label="Student dashboard sections">
        <a href="#overview">Overview</a>
        <a href="#exams">Explore Exams</a>
        {showRecentSubmissions && <a href="#results">Recent Results</a>}
      </nav>

      {error && <div className="alert-error">{error}</div>}

      {showSettings && (
        <SystemSettingsPanel
          onClose={() => setShowSettings(false)}
          onApplyDefaultLevel={(lvl) => handleSelectLevel(lvl)}
          onClearBookmarks={clearAllBookmarks}
          bookmarkCount={bookmarkedIds.length}
        />
      )}

      {showStats && (
        <div className="stats-grid" id="overview">
          <div className="stat-card student-stat-card stat-accent-blue">
            <div className="stat-label">Published Exams</div>
            <div className="stat-value">{exams.length}</div>
            <p className="muted-text" style={{ marginTop: 4 }}>
              Grade 9 through University
            </p>
          </div>

          <div className="stat-card student-stat-card stat-accent-indigo">
            <div className="stat-label">Completed Attempts</div>
            <div className="stat-value">{submittedResults.length}</div>
            <p className="muted-text" style={{ marginTop: 4 }}>
              Saved in DynamoDB &amp; S3
            </p>
          </div>

          <div className="stat-card student-stat-card stat-accent-emerald">
            <div className="stat-label">
              Average Score (Goal: {user?.preferences?.targetScore ?? 80}%)
            </div>
            <div className="stat-value">{avgScore}%</div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${avgScore}%` }} />
            </div>
          </div>

          <div className="stat-card student-stat-card stat-accent-amber">
            <div className="stat-label">Pass Rate &amp; Saved</div>
            <div className="stat-value">{passRate}%</div>
            <p className="muted-text" style={{ marginTop: 4 }}>
              {passedCount} passed • {bookmarkedIds.length} bookmarked
            </p>
          </div>
        </div>
      )}

      <section className="student-advanced-grid" aria-label="Advanced student learning tools">
        <div className="panel-card continue-learning-card">
          <div className="advanced-card-heading">
            <div>
              <span className="advanced-eyebrow">{continueAttempt ? 'In progress' : 'Recommended next'}</span>
              <h2>Continue Learning</h2>
            </div>
            <span className="advanced-status-dot" aria-hidden="true" />
          </div>
          <h3>{continueTitle}</h3>
          <p className="muted-text">
            {continueAttempt
              ? 'Resume your active attempt and complete it before the session expires.'
              : continueExam
                ? 'Start a recommended exam tailored to your academic level.'
                : 'Complete exams to unlock personalized recommendations.'}
          </p>
          {continueExam && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(`/exam/${continueExam.examId}`)}
              disabled={Number(continueExam.questionCount || 0) === 0}
            >
              {continueAttempt ? 'Resume Exam' : 'Start Recommended Exam'}
            </button>
          )}
        </div>

        <div className="panel-card study-goal-card">
          <span className="advanced-eyebrow">Personal goal</span>
          <h2>Study Goal</h2>
          <div className="goal-progress-row">
            <div
              className="goal-progress-ring"
              style={{ '--goal-progress': `${goalProgress * 3.6}deg` }}
              aria-label={`Study goal progress ${goalProgress}%`}
            >
              <div>
                <strong>{goalProgress}%</strong>
                <span>of goal</span>
              </div>
            </div>
            <div>
              <p><strong>{avgScore}%</strong> average score</p>
              <p><strong>{targetScore}%</strong> target score</p>
              <p className="muted-text">
                {avgScore >= targetScore
                  ? 'Your average has reached the target.'
                  : `${Math.max(0, targetScore - avgScore)} points to reach target.`}
              </p>
            </div>
          </div>
        </div>

        <div className="panel-card recommended-card">
          <div className="advanced-card-heading">
            <div>
              <span className="advanced-eyebrow">For your level</span>
              <h2>Recommended Exams</h2>
            </div>
          </div>
          {recommendedExams.length > 0 ? (
            <div className="recommended-list">
              {recommendedExams.map((exam) => (
                <button
                  type="button"
                  className="recommended-item"
                  key={exam.examId}
                  onClick={() => setPreviewExam(exam)}
                >
                  <span>
                    <strong>{exam.title}</strong>
                    <small>{exam.durationMinutes} mins • {exam.questionCount || 0} questions</small>
                  </span>
                  <span aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted-text">No new recommendations are available right now.</p>
          )}
        </div>
      </section>

      <section className="student-dashboard-insights" aria-label="Upcoming exams and recent activity">
        <div className="panel-card">
          <div className="advanced-card-heading">
            <div>
              <span className="advanced-eyebrow">Schedule</span>
              <h2>Upcoming Exams</h2>
            </div>
          </div>
          {exams.length > 0 ? (
            <div className="dashboard-activity-list">
              {exams.slice(0, 4).map((exam) => (
                <button
                  type="button"
                  className="dashboard-activity-item"
                  key={exam.examId}
                  onClick={() => setPreviewExam(exam)}
                >
                  <span>
                    <strong>{exam.title}</strong>
                    <small>{exam.durationMinutes} mins • {exam.questionCount || 0} questions</small>
                  </span>
                  <span>View</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted-text">No upcoming exams are available.</p>
          )}
        </div>

        <div className="panel-card">
          <div className="advanced-card-heading">
            <div>
              <span className="advanced-eyebrow">Activity</span>
              <h2>Recent Activities</h2>
            </div>
          </div>
          {results.length > 0 ? (
            <div className="dashboard-activity-list">
              {results.slice(0, 5).map((result) => (
                <Link
                  className="dashboard-activity-item"
                  key={result.attemptId}
                  to={`/results/${result.attemptId}`}
                >
                  <span>
                    <strong>{result.examTitle || 'Exam attempt'}</strong>
                    <small>{result.status === 'submitted' ? `${result.percentage ?? 0}% score` : 'In progress'}</small>
                  </span>
                  <span>›</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted-text">No recent activity yet.</p>
          )}
        </div>
      </section>

      <LeaderboardPanel data={leaderboard} onClose={() => setLeaderboard(null)} />

      {sectionOrder === 'results_first' ? (
        <>
          {recentSubmissionsSection}
          {examsSection}
        </>
      ) : (
        <>
          {examsSection}
          {recentSubmissionsSection}
        </>
      )}

      {previewExam && (
        <div className="modal-backdrop" onClick={() => setPreviewExam(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="exam-card-badges">
              <span className="level-tag">{getLevelLabel(previewExam.academicLevel)}</span>
              {previewExam.difficulty && (
                <span className={`diff-badge diff-${previewExam.difficulty.toLowerCase()}`}>
                  {previewExam.difficulty}
                </span>
              )}
            </div>
            <h2 style={{ margin: '0 0 8px' }}>{previewExam.title}</h2>
            {previewExam.department && (
              <p className="muted-text" style={{ marginBottom: 8 }}>
                {previewExam.universityYear} • {previewExam.department} • {previewExam.course}
              </p>
            )}
            <p style={{ marginTop: 0, color: '#334155' }}>
              {previewExam.description || 'No syllabus description provided.'}
            </p>

            <div className="exam-meta" style={{ marginBottom: 20 }}>
              <span className="meta-chip">Duration: {previewExam.durationMinutes} mins</span>
              <span className="meta-chip">Questions: {previewExam.questionCount || 0}</span>
              <span className="meta-chip">Pass Mark: {previewExam.passingScore ?? 50}%</span>
              <span className="meta-chip">Instructor: {previewExam.creatorName || 'Faculty'}</span>
            </div>

            <div className="card-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setPreviewExam(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={Number(previewExam.questionCount || 0) === 0}
                onClick={() => navigate(`/exam/${previewExam.examId}`)}
              >
                Take Exam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
