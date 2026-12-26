import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { adminApi, attemptsApi, examsApi, uploadsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ACADEMIC_LEVELS, getLevelLabel } from '../constants/academicLevels';
import LeaderboardPanel from '../components/LeaderboardPanel';

export default function AdminDashboard() {
  const { user, updateUserProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [exams, setExams] = useState([]);
  const [results, setResults] = useState([]);
  const [logs, setLogs] = useState([]);
  const [examLevelFilter, setExamLevelFilter] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('cloudexam_admin_settings'));
      return saved?.defaultExamFilter || 'all';
    } catch {
      return 'all';
    }
  });
  const [analytics, setAnalytics] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [adminSettings, setAdminSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cloudexam_admin_settings')) || {
        compactTables: false,
        systemAlerts: true,
        defaultExamFilter: 'all',
        refreshIntervalMinutes: 0,
      };
    } catch {
      return {
        compactTables: false,
        systemAlerts: true,
        defaultExamFilter: 'all',
        refreshIntervalMinutes: 0,
      };
    }
  });
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    avatarS3Key: user?.avatarS3Key || null,
  });
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'instructor',
    academicLevel: 'grade_9',
  });
  const [creatingUser, setCreatingUser] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    academicLevel: 'grade_9',
    active: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadAll() {
    setError('');
    try {
      const [ovRes, uRes, eRes, rRes, lRes] = await Promise.all([
        adminApi.overview(),
        adminApi.listUsers(),
        examsApi.list(),
        attemptsApi.listResults(),
        adminApi.listAuditLogs(),
      ]);
      setOverview(ovRes.overview);
      setUsers(uRes.users || []);
      setExams(eRes.exams || []);
      setResults(rRes.results || []);
      setLogs(lRes.logs || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (location.pathname === '/admin/profile') {
      setActiveTab('profile');
    } else if (location.pathname === '/admin/settings') {
      setActiveTab('settings');
    } else if (location.pathname === '/admin') {
      setActiveTab((current) => (current === 'profile' || current === 'settings' ? 'overview' : current));
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return;
    setProfile({
      name: user.name || '',
      phone: user.phone || '',
      bio: user.bio || '',
      avatarS3Key: user.avatarS3Key || null,
    });
    setAvatarPreview(user.avatarUrl || '');
  }, [user]);

  useEffect(() => {
    const minutes = Number(adminSettings.refreshIntervalMinutes || 0);
    if (!minutes) return undefined;
    const intervalId = window.setInterval(loadAll, minutes * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [adminSettings.refreshIntervalMinutes]);

  function updateAdminSetting(key, value) {
    setAdminSettings((current) => ({ ...current, [key]: value }));
    setSettingsSaved(false);
  }

  function saveAdminSettings(e) {
    e.preventDefault();
    localStorage.setItem('cloudexam_admin_settings', JSON.stringify(adminSettings));
    setExamLevelFilter(
      adminSettings.defaultExamFilter === 'all' ? 'all' : adminSettings.defaultExamFilter
    );
    setSettingsSaved(true);
  }

  function cancelProfileEdit() {
    setProfile({
      name: user?.name || '',
      phone: user?.phone || '',
      bio: user?.bio || '',
      avatarS3Key: user?.avatarS3Key || null,
    });
    setAvatarPreview(user?.avatarUrl || '');
    setProfileEditing(false);
  }

  async function handleAdminAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    setUploadingAvatar(true);
    try {
      const { s3Key } = await uploadsApi.uploadToS3(
        file,
        'profile-avatar',
        user?.userId || 'admin'
      );
      setProfile((current) => ({ ...current, avatarS3Key: s3Key }));
      setAvatarPreview(URL.createObjectURL(file));
      setMessage('Profile photo uploaded to S3. Save the profile to apply it.');
    } catch (err) {
      setError(err.message || 'Could not upload admin profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function saveAdminProfile(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setProfileSaving(true);
    try {
      await updateUserProfile({
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        bio: profile.bio.trim(),
        avatarS3Key: profile.avatarS3Key,
      });
      setProfileEditing(false);
      setMessage('Admin profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update admin profile.');
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setCreatingUser(true);
    try {
      const res = await adminApi.createUser(newUser);
      setUsers((prev) => [res.user, ...prev]);
      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'instructor',
        academicLevel: 'grade_9',
      });
      setMessage(`Created user ${res.user.email} (${res.user.role}).`);
      const ov = await adminApi.overview();
      setOverview(ov.overview);
    } catch (err) {
      setError(err.message || 'Could not create user.');
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleUpdateUser(targetUserId, patch) {
    setError('');
    setMessage('');
    try {
      const res = await adminApi.updateUser(targetUserId, patch);
      setUsers((prev) => prev.map((u) => (u.userId === targetUserId ? res.user : u)));
      setMessage(`Updated user ${res.user.email}.`);
    } catch (err) {
      setError(err.message || 'Could not update user.');
    }
  }

  async function handleDeleteUser(targetUser) {
    if (!window.confirm(`Delete user "${targetUser.email}"?`)) return;
    setError('');
    try {
      await adminApi.deleteUser(targetUser.userId);
      setUsers((prev) => prev.filter((u) => u.userId !== targetUser.userId));
      setMessage(`Deleted user ${targetUser.email}.`);
    } catch (err) {
      setError(err.message || 'Could not delete user.');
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

  async function saveStudentEdit(e) {
    e.preventDefault();
    if (!editingStudent) return;
    await handleUpdateUser(editingStudent.userId, studentForm);
    setEditingStudent(null);
  }

  async function handleToggleExamStatus(exam) {
    const nextStatus = exam.status === 'published' ? 'draft' : 'published';
    try {
      const res = await examsApi.update(exam.examId, { status: nextStatus });
      setExams((prev) => prev.map((e) => (e.examId === exam.examId ? res.exam : e)));
    } catch (err) {
      setError(err.message || 'Failed to update exam.');
    }
  }

  async function handleDeleteExam(exam) {
    if (!window.confirm(`Delete exam "${exam.title}" and all its questions?`)) return;
    try {
      await examsApi.remove(exam.examId);
      setExams((prev) => prev.filter((e) => e.examId !== exam.examId));
      setMessage(`Deleted exam "${exam.title}".`);
    } catch (err) {
      setError(err.message || 'Failed to delete exam.');
    }
  }

  async function handleViewAnalytics(examId) {
    setError('');
    try {
      const res = await examsApi.analytics(examId);
      setAnalytics(res.analytics);
    } catch (err) {
      setError(err.message || 'Failed to load analytics.');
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

  return (
    <div className={`page-container ${adminSettings.compactTables ? 'admin-compact-tables' : ''}`}>
      <div className="page-header">
        <div>
          <h1>Admin / Manager Control Center</h1>
          <p className="muted-text">
            Controls the entire examination system: users, students, exams, questions, results, and system settings.
          </p>
        </div>
        <div className="card-actions">
          <button type="button" className="btn btn-outline" onClick={loadAll}>
            Refresh Data
          </button>
          <Link to="/instructor/create" className="btn btn-primary">
            + Create Exam
          </Link>
        </div>
      </div>

      <div className="admin-account-strip">
        <button
          type="button"
          className="admin-account-summary"
          onClick={() => navigate('/admin/profile')}
        >
          <span className="admin-account-avatar">
            {user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user?.name || 'AD').slice(0, 2).toUpperCase()}
          </span>
          <span>
            <strong>{user?.name || 'Administrator'}</strong>
            <small>{user?.email}</small>
          </span>
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      <div className="tab-bar admin-core-tabs" aria-label="Admin management sections">
        {[
          ['overview', 'System Overview'],
          ['users', `Users (${users.length})`],
          ['exams', `All Exams (${exams.length})`],
          ['questions', `Questions (${exams.reduce((sum, exam) => sum + Number(exam.questionCount || 0), 0)})`],
          ['students', `Students (${users.filter((u) => u.role === 'student').length})`],
          ['results', `All Results (${results.length})`],
          ['logs', `Audit Logs (${logs.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab-btn ${activeTab === key ? 'active' : ''}`}
            onClick={() => {
              navigate('/admin');
              setActiveTab(key);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="muted-text">Loading system data...</p>
      ) : (
        <>
          {activeTab === 'overview' && (
            <section className="admin-control-grid" aria-label="Admin controls">
              {[
                ['users', 'Manage Users', 'Create and manage system accounts'],
                ['exams', 'Manage Exams', 'Publish, draft, edit, and remove exams'],
                ['questions', 'Manage Questions', 'Open exams to edit their question banks'],
                ['students', 'Manage Students', 'Review and update student accounts'],
                ['results', 'Manage Results', 'Review attempts and submitted scores'],
              ].map(([key, title, description]) => (
                <button
                  type="button"
                  className="admin-control-card"
                  key={key}
                  onClick={() => {
                    navigate('/admin');
                    setActiveTab(key);
                  }}
                >
                  <strong>{title}</strong>
                  <span>{description}</span>
                  <small>Open →</small>
                </button>
              ))}
            </section>
          )}
          {activeTab === 'overview' && overview && (
            <>
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-label">Total Users</div>
                  <div className="stat-value">{overview.users.total}</div>
                  <p className="muted-text" style={{ marginTop: 6 }}>
                    {overview.users.students} students • {overview.users.instructors} instructors •{' '}
                    {overview.users.admins} admins
                  </p>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Total Exams</div>
                  <div className="stat-value">{overview.exams.total}</div>
                  <p className="muted-text" style={{ marginTop: 6 }}>
                    {overview.exams.published} published • {overview.exams.drafts} drafts
                  </p>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Exam Attempts</div>
                  <div className="stat-value">{overview.attempts.total}</div>
                  <p className="muted-text" style={{ marginTop: 6 }}>
                    {overview.attempts.submitted} submitted • {overview.attempts.passRate}% pass rate
                  </p>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Amazon S3 Storage</div>
                  <div className="stat-value">{overview.storage.objectCount} files</div>
                  <p className="muted-text" style={{ marginTop: 6 }}>
                    {(overview.storage.totalBytes / 1024).toFixed(1)} KB in {overview.storage.bucket}
                  </p>
                </div>
              </div>

              {overview.exams.byLevel && (
                <div className="panel-card" style={{ marginBottom: 24 }}>
                  <h2 className="section-title">Exams by Academic Level (Grade 9 – University)</h2>
                  <div className="stats-grid" style={{ marginBottom: 0 }}>
                    {ACADEMIC_LEVELS.map((lvl) => (
                      <div key={lvl.id} className="stat-card">
                        <div className="stat-label">{lvl.label}</div>
                        <div className="stat-value">{overview.exams.byLevel[lvl.id] || 0}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="panel-card admin-health-panel" style={{ marginBottom: 24 }}>
                <div className="advanced-card-heading">
                  <div>
                    <span className="advanced-eyebrow">Operational status</span>
                    <h2 className="section-title" style={{ marginTop: 4 }}>System Health</h2>
                  </div>
                  <span className={`health-status ${adminSettings.systemAlerts ? 'healthy' : ''}`}>
                    {adminSettings.systemAlerts ? 'Monitoring On' : 'Monitoring Paused'}
                  </span>
                </div>
                <div className="admin-health-grid">
                  <div>
                    <strong>{overview.exams.published}</strong>
                    <span>Published Exams</span>
                  </div>
                  <div>
                    <strong>{overview.exams.total ? Math.round((overview.exams.published / overview.exams.total) * 100) : 0}%</strong>
                    <span>Publishing Coverage</span>
                  </div>
                  <div>
                    <strong>{overview.attempts.passRate}%</strong>
                    <span>Attempt Pass Rate</span>
                  </div>
                  <div>
                    <strong>{overview.storage.objectCount}</strong>
                    <span>S3 Objects</span>
                  </div>
                </div>
              </div>

              <h2 className="section-title">Recent Amazon S3 Objects</h2>
              {overview.storage.recentObjects.length === 0 ? (
                <div className="panel-card">
                  <p className="muted-text">No objects stored in S3 yet.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>S3 Object Key</th>
                        <th>Size</th>
                        <th>Last Modified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.storage.recentObjects.map((obj) => (
                        <tr key={obj.key}>
                          <td>
                            <code>{obj.key}</code>
                          </td>
                          <td>{obj.size} B</td>
                          <td>{new Date(obj.lastModified).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {activeTab === 'users' && (
            <div className="two-col-layout">
              <div className="panel-card">
                <h2 className="section-title">Create User Account</h2>
                <form onSubmit={handleCreateUser}>
                  <div className="form-group">
                    <label htmlFor="adm-name">Full Name</label>
                    <input
                      id="adm-name"
                      type="text"
                      value={newUser.name}
                      onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="adm-email">Email</label>
                    <input
                      id="adm-email"
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="adm-pwd">Password</label>
                    <input
                      id="adm-pwd"
                      type="password"
                      value={newUser.password}
                      onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="adm-role">Role</label>
                    <select
                      id="adm-role"
                      value={newUser.role}
                      onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                    >
                      <option value="student">Student</option>
                      <option value="instructor">Instructor</option>
                      <option value="admin">Admin / Manager</option>
                    </select>
                  </div>
                  {newUser.role === 'student' && (
                    <div className="form-group">
                      <label htmlFor="adm-level">Grade / Level</label>
                      <select
                        id="adm-level"
                        value={newUser.academicLevel}
                        onChange={(e) => setNewUser((p) => ({ ...p, academicLevel: e.target.value }))}
                      >
                        {ACADEMIC_LEVELS.map((lvl) => (
                          <option key={lvl.id} value={lvl.id}>
                            {lvl.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary" disabled={creatingUser}>
                    {creatingUser ? 'Creating...' : 'Create User'}
                  </button>
                </form>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Level</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isSelf = u.userId === user.userId;
                      return (
                        <tr key={u.userId}>
                          <td>
                            <strong>{u.name}</strong>
                            <div className="muted-text" style={{ fontSize: 12 }}>
                              {u.email}
                            </div>
                          </td>
                          <td>
                            <select
                              value={u.role}
                              disabled={isSelf}
                              onChange={(e) => handleUpdateUser(u.userId, { role: e.target.value })}
                              style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)' }}
                            >
                              <option value="student">student</option>
                              <option value="instructor">instructor</option>
                              <option value="admin">admin / manager</option>
                            </select>
                          </td>
                          <td>
                            {u.role === 'student' ? (
                              <select
                                value={u.academicLevel || 'grade_9'}
                                onChange={(e) =>
                                  handleUpdateUser(u.userId, { academicLevel: e.target.value })
                                }
                                style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)' }}
                              >
                                {ACADEMIC_LEVELS.map((lvl) => (
                                  <option key={lvl.id} value={lvl.id}>
                                    {lvl.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="muted-text">All Levels</span>
                            )}
                          </td>
                          <td>
                            <span className={`status-badge ${u.active !== false ? 'status-published' : 'status-failed'}`}>
                              {u.active !== false ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td>
                            <div className="card-actions">
                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() =>
                                      handleUpdateUser(u.userId, { active: u.active === false })
                                    }
                                  >
                                    {u.active !== false ? 'Suspend' : 'Activate'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleDeleteUser(u)}
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                              {isSelf && <span className="muted-text">Current Admin</span>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <>
              {editingStudent && (
                <form className="panel-card" onSubmit={saveStudentEdit} style={{ marginBottom: 16 }}>
                  <h2 className="section-title">Update Student: {editingStudent.name}</h2>
                  <div className="two-col-layout">
                    <div className="form-group">
                      <label htmlFor="admin-student-name">Full Name</label>
                      <input
                        id="admin-student-name"
                        value={studentForm.name}
                        onChange={(e) => setStudentForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="admin-student-email">Email</label>
                      <input
                        id="admin-student-email"
                        type="email"
                        value={studentForm.email}
                        onChange={(e) => setStudentForm((p) => ({ ...p, email: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="admin-student-level">Academic Level</label>
                      <select
                        id="admin-student-level"
                        value={studentForm.academicLevel}
                        onChange={(e) => setStudentForm((p) => ({ ...p, academicLevel: e.target.value }))}
                      >
                        {ACADEMIC_LEVELS.map((level) => (
                          <option key={level.id} value={level.id}>{level.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="admin-student-status">Status</label>
                      <select
                        id="admin-student-status"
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
                    <button type="submit" className="btn btn-primary">Save Student</button>
                    <button type="button" className="btn btn-outline" onClick={() => setEditingStudent(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Email</th>
                      <th>Academic Level</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter((u) => u.role === 'student').map((student) => (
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
                {users.filter((u) => u.role === 'student').length === 0 && (
                  <p className="muted-text" style={{ padding: 16 }}>No student accounts found.</p>
                )}
              </div>
            </>
          )}

          {activeTab === 'questions' && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Exam</th>
                    <th>Level</th>
                    <th>Questions</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((exam) => (
                    <tr key={exam.examId}>
                      <td><strong>{exam.title}</strong></td>
                      <td>{getLevelLabel(exam.academicLevel)}</td>
                      <td>{exam.questionCount || 0}</td>
                      <td>{exam.status}</td>
                      <td>
                        <Link
                          to={`/instructor/exams/${exam.examId}`}
                          className="btn btn-outline btn-sm"
                        >
                          Manage Questions
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'exams' && (
            <>
              {analytics && (
                <div className="panel-card" style={{ marginBottom: 20 }}>
                  <div className="page-header" style={{ marginBottom: 12 }}>
                    <h2 style={{ margin: 0 }}>Analytics: {analytics.title}</h2>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setAnalytics(null)}
                    >
                      Close
                    </button>
                  </div>
                  <p className="muted-text">
                    Submitted: {analytics.submittedCount} • Pass Rate: {analytics.passRate}% • Avg:{' '}
                    {analytics.averagePercentage}%
                  </p>
                </div>
              )}

              <LeaderboardPanel data={leaderboard} onClose={() => setLeaderboard(null)} />

              <div className="page-header" style={{ marginBottom: 14 }}>
                <h2 className="section-title" style={{ margin: 0 }}>
                  All System Exams
                </h2>
                <select
                  value={examLevelFilter}
                  onChange={(e) => setExamLevelFilter(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)' }}
                >
                  <option value="all">All Levels (Grade 9 – University)</option>
                  {ACADEMIC_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cards-grid">
                {exams
                  .filter(
                    (e) =>
                      examLevelFilter === 'all' ||
                      (e.academicLevel || 'university') === examLevelFilter
                  )
                  .map((exam) => (
                  <div key={exam.examId} className="exam-card">
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <h3>{exam.title}</h3>
                        <span className={`status-badge status-${exam.status}`}>{exam.status}</span>
                      </div>
                      <p className="muted-text">By {exam.creatorName || exam.createdBy}</p>
                      <div className="exam-meta">
                        <span className="meta-chip">{getLevelLabel(exam.academicLevel)}</span>
                        {exam.subject && <span className="meta-chip">{exam.subject}</span>}
                        <span className="meta-chip">{exam.durationMinutes} mins</span>
                        <span className="meta-chip">{exam.questionCount || 0} questions</span>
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
                        onClick={() => handleToggleExamStatus(exam)}
                      >
                        {exam.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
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
            </>
          )}

          {activeTab === 'results' && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Exam</th>
                    <th>Student</th>
                    <th>Score</th>
                    <th>Percentage</th>
                    <th>Outcome</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.attemptId}>
                      <td>{r.examTitle}</td>
                      <td>
                        {r.studentName}
                        <div className="muted-text" style={{ fontSize: 12 }}>
                          {r.studentEmail}
                        </div>
                      </td>
                      <td>
                        {r.status === 'submitted'
                          ? `${r.earnedPoints ?? r.score}/${r.maxPoints ?? r.totalQuestions}`
                          : 'In Progress'}
                      </td>
                      <td>{r.status === 'submitted' ? `${r.percentage}%` : '—'}</td>
                      <td>
                        {r.status === 'submitted' ? (
                          <span className={`status-badge ${r.passed ? 'status-passed' : 'status-failed'}`}>
                            {r.passed ? 'Passed' : 'Failed'}
                          </span>
                        ) : (
                          <span className="status-badge status-draft">In Progress</span>
                        )}
                      </td>
                      <td>
                        {r.status === 'submitted' ? (
                          <Link to={`/results/${r.attemptId}`} className="btn btn-outline btn-sm">
                            Breakdown
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Entity ID</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.eventKey}>
                      <td>{new Date(log.createdAt).toLocaleString()}</td>
                      <td>
                        <code>{log.action}</code>
                      </td>
                      <td>
                        <span className={`role-pill role-${log.actorRole}`}>{log.actorRole}</span>
                      </td>
                      <td>
                        <code>{log.entityId}</code>
                      </td>
                      <td>
                        <small className="muted-text">{JSON.stringify(log.details || {})}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="panel-card admin-profile-panel">
              <div className="advanced-card-heading">
                <div>
                  <span className="advanced-eyebrow">Account</span>
                  <h2 className="section-title" style={{ marginTop: 4 }}>Admin Profile</h2>
                </div>
                {!profileEditing && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setProfileEditing(true)}
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              {profileEditing ? (
                <form onSubmit={saveAdminProfile}>
                  <div className="avatar-upload-box" style={{ marginBottom: 18 }}>
                    <div className="student-avatar-lg">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Admin profile" />
                      ) : (
                        (profile.name || user?.name || 'AD').slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div>
                      <label htmlFor="admin-avatar-file" className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                        {uploadingAvatar ? 'Uploading...' : 'Upload Profile Photo'}
                      </label>
                      <input
                        id="admin-avatar-file"
                        type="file"
                        accept="image/*"
                        onChange={handleAdminAvatarUpload}
                        disabled={uploadingAvatar}
                        style={{ display: 'none' }}
                      />
                      {avatarPreview && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ marginLeft: 8 }}
                          onClick={() => {
                            setProfile((current) => ({ ...current, avatarS3Key: null }));
                            setAvatarPreview('');
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="admin-profile-name">Full Name</label>
                    <input
                      id="admin-profile-name"
                      type="text"
                      value={profile.name}
                      onChange={(e) => setProfile((current) => ({ ...current, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="admin-profile-phone">Phone Number</label>
                    <input
                      id="admin-profile-phone"
                      type="tel"
                      value={profile.phone}
                      onChange={(e) => setProfile((current) => ({ ...current, phone: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="admin-profile-bio">Bio / Description</label>
                    <textarea
                      id="admin-profile-bio"
                      rows={4}
                      value={profile.bio}
                      onChange={(e) => setProfile((current) => ({ ...current, bio: e.target.value }))}
                    />
                  </div>
                  <div className="card-actions" style={{ justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-outline" onClick={cancelProfileEdit}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                      {profileSaving ? 'Saving...' : 'Save Profile'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="admin-profile-details">
                  <div className="admin-profile-avatar">
                    {user?.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name || 'Admin profile'} />
                    ) : (
                      (user?.name || 'AD').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <p><strong>Full Name:</strong> {user?.name || 'Not set'}</p>
                  <p><strong>Email:</strong> {user?.email || 'Not set'}</p>
                  <p><strong>Role:</strong> <span className={`role-pill role-${user?.role}`}>{user?.role}</span></p>
                  <p><strong>Phone Number:</strong> {user?.phone || 'Not set'}</p>
                  <p style={{ marginBottom: 0 }}><strong>Bio / Description:</strong> {user?.bio || 'Not set'}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <form className="panel-card admin-settings-panel" onSubmit={saveAdminSettings}>
              <h2 className="section-title">Admin Settings</h2>
              <p className="muted-text" style={{ marginBottom: 18 }}>
                Configure the admin console preferences stored on this device.
              </p>
              {settingsSaved && <div className="alert-success">Admin settings saved.</div>}

              <label className="setting-toggle-row">
                <div>
                  <strong>Compact tables</strong>
                  <div className="muted-text" style={{ fontSize: 12 }}>
                    Apply denser table rows across the admin console.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(adminSettings.compactTables)}
                  onChange={(e) => updateAdminSetting('compactTables', e.target.checked)}
                />
              </label>

              <label className="setting-toggle-row">
                <div>
                  <strong>System health alerts</strong>
                  <div className="muted-text" style={{ fontSize: 12 }}>
                    Show operational monitoring status on System Overview.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(adminSettings.systemAlerts)}
                  onChange={(e) => updateAdminSetting('systemAlerts', e.target.checked)}
                />
              </label>

              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="admin-default-exam-filter">Default Exam Level Filter</label>
                  <select
                    id="admin-default-exam-filter"
                    value={adminSettings.defaultExamFilter}
                    onChange={(e) => updateAdminSetting('defaultExamFilter', e.target.value)}
                  >
                    <option value="all">All Levels</option>
                    {ACADEMIC_LEVELS.map((level) => (
                      <option key={level.id} value={level.id}>{level.label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="admin-refresh-interval">Automatic Refresh</label>
                  <select
                    id="admin-refresh-interval"
                    value={adminSettings.refreshIntervalMinutes}
                    onChange={(e) => updateAdminSetting('refreshIntervalMinutes', Number(e.target.value))}
                  >
                    <option value={0}>Off</option>
                    <option value={5}>Every 5 minutes</option>
                    <option value={15}>Every 15 minutes</option>
                    <option value={30}>Every 30 minutes</option>
                  </select>
                </div>
              </div>

              <div className="card-actions" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary">Save Admin Settings</button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
