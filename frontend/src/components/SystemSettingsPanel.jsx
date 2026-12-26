import { useEffect, useState } from 'react';
import { authApi, uploadsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ACADEMIC_LEVELS,
  UNIVERSITY_DEPARTMENTS,
  UNIVERSITY_YEARS,
  getLevelLabel,
} from '../constants/academicLevels';

function getPasswordStrength(pwd) {
  if (!pwd) return { label: 'None', score: 0 };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
  return { label: labels[score] || 'Weak', score };
}

export default function SystemSettingsPanel({
  onClose,
  onApplyDefaultLevel,
  onClearBookmarks,
  bookmarkCount = 0,
}) {
  const { user, updateUserProfile } = useAuth();
  const { theme, setTheme, themes, videoBackground, setVideoBackground } = useTheme();
  const [activeTab, setActiveTab] = useState('profile');

  const prefs = user?.preferences || {};
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [studentCode, setStudentCode] = useState(user?.studentCode || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarS3Key, setAvatarS3Key] = useState(user?.avatarS3Key || null);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [isProfileEditing, setIsProfileEditing] = useState(false);

  const [academicLevel, setAcademicLevel] = useState(user?.academicLevel || 'grade_9');
  const [universityYear, setUniversityYear] = useState(user?.universityYear || 'Year 1');
  const [department, setDepartment] = useState(user?.department || 'Computer Science');

  // Layout & Placement settings ("change the place of features")
  const [dashboardLayout, setDashboardLayout] = useState(prefs.dashboardLayout || 'grid');
  const [sectionOrder, setSectionOrder] = useState(prefs.sectionOrder || 'exams_first');
  const [showStats, setShowStats] = useState(prefs.showStats !== false);
  const [showRecentSubmissions, setShowRecentSubmissions] = useState(
    prefs.showRecentSubmissions !== false
  );
  const [defaultLevelFilter, setDefaultLevelFilter] = useState(
    prefs.defaultLevelFilter || 'my_level'
  );

  // Exam & Study controls
  const [autoSaveMs, setAutoSaveMs] = useState(Number(prefs.autoSaveMs) || 1000);
  const [examFontSize, setExamFontSize] = useState(prefs.examFontSize || 'normal');
  const [targetScore, setTargetScore] = useState(Number(prefs.targetScore ?? 80));
  const [confirmBeforeSubmit, setConfirmBeforeSubmit] = useState(
    prefs.confirmBeforeSubmit !== false
  );
  const [soundAlerts, setSoundAlerts] = useState(prefs.soundAlerts !== false);
  const [showSavedFirst, setShowSavedFirst] = useState(Boolean(prefs.showSavedFirst));
  const [timerAlerts, setTimerAlerts] = useState(prefs.timerAlerts !== false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    prefs.notificationsEnabled !== false
  );
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(
    prefs.keyboardShortcuts !== false
  );

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setStudentCode(user.studentCode || '');
    setBio(user.bio || '');
    setAvatarS3Key(user.avatarS3Key || null);
    setAvatarPreview(user.avatarUrl || '');
    setAcademicLevel(user.academicLevel || 'grade_9');
    setUniversityYear(user.universityYear || 'Year 1');
    setDepartment(user.department || 'Computer Science');
  }, [user]);

  async function handleAvatarUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setError('');
    setSuccess('');
    setUploadingAvatar(true);
    try {
      const { s3Key } = await uploadsApi.uploadToS3(file, 'profile-avatar', user?.userId || 'me');
      setAvatarS3Key(s3Key);
      setAvatarPreview(URL.createObjectURL(file));
      setSuccess('Profile photo uploaded to Amazon S3. Click "Save All Settings" to apply.');
    } catch (err) {
      setError(err.message || 'Failed to upload profile photo to S3.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveAll(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const updated = await updateUserProfile({
        name: name.trim(),
        phone: phone.trim(),
        studentCode: studentCode.trim(),
        bio: bio.trim(),
        avatarS3Key,
        academicLevel,
        universityYear: academicLevel === 'university' ? universityYear : null,
        department: academicLevel === 'university' ? department.trim() : null,
        preferences: {
          theme,
          videoBackground,
          dashboardLayout,
          sectionOrder,
          showStats,
          showRecentSubmissions,
          autoSaveMs: Number(autoSaveMs),
          examFontSize,
          targetScore: Number(targetScore),
          confirmBeforeSubmit,
          soundAlerts,
          showSavedFirst,
          timerAlerts,
          notificationsEnabled,
          keyboardShortcuts,
          defaultLevelFilter,
        },
      });
      if (onApplyDefaultLevel) {
        onApplyDefaultLevel(
          defaultLevelFilter === 'all' ? 'all' : updated.academicLevel || 'all'
        );
      }
      setIsProfileEditing(false);
      setSuccess('All student settings and profile changes saved to DynamoDB!');
    } catch (err) {
      setError(err.message || 'Failed to save student settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setChangingPwd(true);
    try {
      const res = await authApi.changePassword({ currentPassword, newPassword });
      setSuccess(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setChangingPwd(false);
    }
  }

  function handleResetDefaults() {
    setTheme('neon');
    setVideoBackground(true);
    setDashboardLayout('grid');
    setSectionOrder('exams_first');
    setShowStats(true);
    setShowRecentSubmissions(true);
    setDefaultLevelFilter('my_level');
    setAutoSaveMs(1000);
    setExamFontSize('normal');
    setTargetScore(80);
    setConfirmBeforeSubmit(true);
    setSoundAlerts(true);
    setShowSavedFirst(false);
    setTimerAlerts(true);
    setNotificationsEnabled(true);
    setKeyboardShortcuts(true);
    setSuccess('Defaults restored. Click "Save All Settings" to save.');
  }

  function handleCancelProfileEdit() {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setStudentCode(user?.studentCode || '');
    setBio(user?.bio || '');
    setAvatarS3Key(user?.avatarS3Key || null);
    setAvatarPreview(user?.avatarUrl || '');
    setAcademicLevel(user?.academicLevel || 'grade_9');
    setUniversityYear(user?.universityYear || 'Year 1');
    setDepartment(user?.department || 'Computer Science');
    setIsProfileEditing(false);
  }

  const pwdStrength = getPasswordStrength(newPassword);

  return (
    <div className="panel-card settings-panel" style={{ marginBottom: 24 }}>
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: '0 0 4px' }}>Student Settings Hub</h2>
          <p className="muted-text">
            Manage your student profile, password, dashboard placement, appearance, and exam tools.
          </p>
        </div>
        {onClose && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Close Settings
          </button>
        )}
      </div>

      <div className="tab-bar" role="tablist" aria-label="Student setting sections">
        {[
          ['profile', 'Student Profile'],
          ['security', 'Password & Security'],
          ['layout', 'Appearance & Place'],
          ['exam', 'Exam & Study Features'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab-btn ${activeTab === key ? 'active' : ''}`}
            onClick={() => {
              setActiveTab(key);
              if (key !== 'profile') setIsProfileEditing(false);
              setError('');
              setSuccess('');
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      {activeTab === 'security' ? (
        <div className="two-col-layout">
          <div className="settings-section">
            <h3 className="settings-section-title">Change / Set New Password</h3>
            <form onSubmit={handlePasswordChange}>
              <div className="form-group">
                <label htmlFor="sec-cur-pwd">Current Password</label>
                <input
                  id="sec-cur-pwd"
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="sec-new-pwd">New Password</label>
                <input
                  id="sec-new-pwd"
                  type={showPasswords ? 'text' : 'password'}
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                {newPassword && (
                  <div style={{ marginTop: 8 }}>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, pwdStrength.score * 25)}%` }}
                      />
                    </div>
                    <small className="muted-text">Strength: {pwdStrength.label}</small>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="sec-cnf-pwd">Confirm New Password</label>
                <input
                  id="sec-cnf-pwd"
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <label className="remember-label" style={{ marginBottom: 14 }}>
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(e) => setShowPasswords(e.target.checked)}
                />
                <span>Show passwords</span>
              </label>

              <button type="submit" className="btn btn-primary" disabled={changingPwd}>
                {changingPwd ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="settings-section">
            <h3 className="settings-section-title">Account &amp; Security Overview</h3>
            <p>
              <strong>Account Email:</strong> {user?.email}
            </p>
            <p>
              <strong>Role:</strong> <span className="role-pill role-student">{user?.role}</span>
            </p>
            <p>
              <strong>Student ID:</strong> {studentCode || 'Not set yet'}
            </p>
            <p>
              <strong>Member Since:</strong>{' '}
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Active'}
            </p>
            <p style={{ marginBottom: 0 }}>
              <strong>Last Updated:</strong>{' '}
              {user?.updatedAt ? new Date(user.updatedAt).toLocaleString() : 'Never updated'}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSaveAll}>
          {activeTab === 'profile' && (
            !isProfileEditing ? (
              <div className="two-col-layout">
                <div className="settings-section">
                  <h3 className="settings-section-title">Student Profile</h3>
                  <p><strong>Full Name:</strong> {user?.name || name || 'Not set'}</p>
                  <p><strong>Student ID / Roll No.:</strong> {user?.studentCode || 'Not set'}</p>
                  <p><strong>Phone Number:</strong> {user?.phone || 'Not set'}</p>
                  <p><strong>Email:</strong> {user?.email || 'Not set'}</p>
                  <p><strong>Theme:</strong> {themes.find((item) => item.id === theme)?.label || theme}</p>
                  <p style={{ marginBottom: 0 }}><strong>Bio / Study Note:</strong> {user?.bio || 'Not set'}</p>
                  <div style={{ marginTop: 16 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setIsProfileEditing(true)}
                    >
                      Edit Profile
                    </button>
                  </div>
                </div>
                <div className="settings-section">
                  <h3 className="settings-section-title">Academic Details</h3>
                  <p><strong>Academic Level:</strong> {getLevelLabel(user?.academicLevel || academicLevel)}</p>
                  { (user?.academicLevel || academicLevel) === 'university' && (
                    <>
                      <p><strong>University Year:</strong> {user?.universityYear || universityYear}</p>
                      <p style={{ marginBottom: 0 }}><strong>Department:</strong> {user?.department || department}</p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="two-col-layout">
                <div className="settings-section">
                <h3 className="settings-section-title">Profile Photo (Amazon S3) &amp; Identity</h3>
                <div className="avatar-upload-box">
                  <div className="student-avatar-lg">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Student avatar" />
                    ) : (
                      (name || 'ST').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <label htmlFor="avatar-file" className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                      {uploadingAvatar ? 'Uploading to S3...' : 'Upload Profile Photo'}
                    </label>
                    <input
                      id="avatar-file"
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      style={{ display: 'none' }}
                      disabled={uploadingAvatar}
                    />
                    {avatarPreview && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        style={{ marginLeft: 8 }}
                        onClick={() => {
                          setAvatarS3Key(null);
                          setAvatarPreview('');
                        }}
                      >
                        Remove
                      </button>
                    )}
                    <div className="muted-text" style={{ fontSize: 12, marginTop: 6 }}>
                      Stored securely in Amazon S3 via Presigned URL.
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="prof-name">Full Name</label>
                  <input
                    id="prof-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="prof-code">Student ID / Roll No.</label>
                    <input
                      id="prof-code"
                      type="text"
                      placeholder="e.g. STU-2026-041"
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-phone">Phone Number</label>
                    <input
                      id="prof-phone"
                      type="tel"
                      placeholder="+252 61 ..."
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="prof-bio">Bio / Study Note</label>
                  <textarea
                    id="prof-bio"
                    rows={3}
                    placeholder="Write a short bio or your academic goals..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginTop: 16 }}>
                  <label>Profile Theme</label>
                  <div className="level-pills">
                    {[
                      { id: 'light', label: 'Light' },
                      { id: 'dark', label: 'Dark' },
                    ].map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        className={`level-pill-btn ${theme === option.id ? 'active' : ''}`}
                        onClick={() => setTheme(option.id)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

                <div className="settings-section">
                <h3 className="settings-section-title">Academic Level (Grade 9 – University)</h3>
                <div className="form-group">
                  <label htmlFor="prof-level">Current Grade / Level</label>
                  <select
                    id="prof-level"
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

                {academicLevel === 'university' && (
                  <>
                    <div className="form-group">
                      <label htmlFor="prof-uni-year">University Year</label>
                      <select
                        id="prof-uni-year"
                        value={universityYear}
                        onChange={(e) => setUniversityYear(e.target.value)}
                      >
                        {UNIVERSITY_YEARS.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="prof-uni-dept">Department</label>
                      <input
                        id="prof-uni-dept"
                        list="prof-dept-list"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. Computer Science"
                      />
                      <datalist id="prof-dept-list">
                        {UNIVERSITY_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept} />
                        ))}
                      </datalist>
                    </div>
                  </>
                )}

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="prof-default-view">Default Exam View on Login</label>
                  <select
                    id="prof-default-view"
                    value={defaultLevelFilter}
                    onChange={(e) => setDefaultLevelFilter(e.target.value)}
                  >
                    <option value="my_level">Focus on My Grade / Level</option>
                    <option value="all">Show All Levels (Grade 9 – University)</option>
                  </select>
                </div>
              </div>
              </div>
            )
          )}

          {activeTab === 'layout' && (
            <div className="settings-grid">
              <div className="settings-section">
                <h3 className="settings-section-title">Theme &amp; Video Background</h3>
                <div className="form-group">
                  <label>System Theme</label>
                  <div className="level-pills">
                    {themes.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`level-pill-btn ${theme === t.id ? 'active' : ''}`}
                        onClick={() => setTheme(t.id)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Animated Video Background</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Live moving waves &amp; glowing particles
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={videoBackground}
                    onChange={(e) => setVideoBackground(e.target.checked)}
                  />
                </label>
              </div>

              <div className="settings-section">
                <h3 className="settings-section-title">Change Section Placement &amp; Layout</h3>
                <div className="form-group">
                  <label htmlFor="lay-order">Dashboard Section Order (Place)</label>
                  <select
                    id="lay-order"
                    value={sectionOrder}
                    onChange={(e) => setSectionOrder(e.target.value)}
                  >
                    <option value="exams_first">Exams Top → Recent Results Below</option>
                    <option value="results_first">Recent Results Top → Exams Below</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="lay-cards">Exam Display Mode</label>
                  <select
                    id="lay-cards"
                    value={dashboardLayout}
                    onChange={(e) => setDashboardLayout(e.target.value)}
                  >
                    <option value="grid">Grid Cards View</option>
                    <option value="list">Compact List View</option>
                  </select>
                </div>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Show Quick Stats Cards</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Display score, attempts &amp; pass rate cards
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showStats}
                    onChange={(e) => setShowStats(e.target.checked)}
                  />
                </label>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Show Recent Submissions Table</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Display recent exam scores on dashboard
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showRecentSubmissions}
                    onChange={(e) => setShowRecentSubmissions(e.target.checked)}
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'exam' && (
            <div className="settings-grid">
              <div className="settings-section">
                <h3 className="settings-section-title">Study Goals &amp; Reading Size</h3>
                <div className="form-group">
                  <label htmlFor="ex-target">Target Score Goal ({targetScore}%)</label>
                  <input
                    id="ex-target"
                    type="range"
                    min="50"
                    max="100"
                    step="5"
                    value={targetScore}
                    onChange={(e) => setTargetScore(Number(e.target.value))}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ex-font">Exam Reading Font Size</label>
                  <select
                    id="ex-font"
                    value={examFontSize}
                    onChange={(e) => setExamFontSize(e.target.value)}
                  >
                    <option value="normal">Normal (Default)</option>
                    <option value="large">Large (Easy Reading)</option>
                    <option value="xlarge">Extra Large (Accessibility)</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="ex-autosave">Auto-Save Speed</label>
                  <select
                    id="ex-autosave"
                    value={autoSaveMs}
                    onChange={(e) => setAutoSaveMs(Number(e.target.value))}
                  >
                    <option value={1000}>Fast (Every 1 second)</option>
                    <option value={3000}>Balanced (Every 3 seconds)</option>
                    <option value={5000}>Battery Saver (Every 5 seconds)</option>
                  </select>
                </div>
              </div>

              <div className="settings-section">
                <h3 className="settings-section-title">Exam Safeguards &amp; Bookmarks</h3>
                <label className="setting-toggle-row">
                  <div>
                    <strong>Confirm Before Submitting Exam</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Prompt before final exam submission
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={confirmBeforeSubmit}
                    onChange={(e) => setConfirmBeforeSubmit(e.target.checked)}
                  />
                </label>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Timer Urgent Warnings &amp; Sound</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Alert under 2 minutes remaining
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={timerAlerts}
                    onChange={(e) => {
                      setTimerAlerts(e.target.checked);
                      setSoundAlerts(e.target.checked);
                    }}
                  />
                </label>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Keyboard Shortcuts (1–4)</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Select answers quickly using number keys
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={keyboardShortcuts}
                    onChange={(e) => setKeyboardShortcuts(e.target.checked)}
                  />
                </label>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Pin Bookmarked Exams First</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Keep saved exams at the top
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showSavedFirst}
                    onChange={(e) => setShowSavedFirst(e.target.checked)}
                  />
                </label>

                <label className="setting-toggle-row">
                  <div>
                    <strong>Result Notifications</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Show submission &amp; grade alerts
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={notificationsEnabled}
                    onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  />
                </label>

                {onClearBookmarks && (
                  <div style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={bookmarkCount === 0}
                      onClick={onClearBookmarks}
                    >
                      Clear Saved Bookmarks ({bookmarkCount})
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'profile' && isProfileEditing ? (
            <div className="card-actions" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
              <button type="button" className="btn btn-outline" onClick={handleCancelProfileEdit}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving || uploadingAvatar}>
                {saving ? 'Saving to Cloud...' : 'Save Profile'}
              </button>
            </div>
          ) : activeTab !== 'profile' ? (
            <div className="card-actions" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
              <button type="button" className="btn btn-outline" onClick={handleResetDefaults}>
                Reset Defaults
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving || uploadingAvatar}>
                {saving ? 'Saving to Cloud...' : 'Save All Settings'}
              </button>
            </div>
          ) : null}
        </form>
      )}
    </div>
  );
}
