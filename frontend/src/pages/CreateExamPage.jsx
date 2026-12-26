import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { examsApi, questionsApi, uploadsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_LEVELS,
  DIFFICULTY_LEVELS,
  UNIVERSITY_DEPARTMENTS,
  UNIVERSITY_YEARS,
} from '../constants/academicLevels';

const EMPTY_QUESTION = {
  questionId: null,
  prompt: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  points: 1,
  imageS3Key: '',
};

export default function CreateExamPage() {
  const { examId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isEditMode = Boolean(examId);
  const backPath = user?.role === 'admin' ? '/admin' : '/instructor';

  const [examForm, setExamForm] = useState({
    title: '',
    description: '',
    academicLevel: 'grade_9',
    subject: '',
    difficulty: 'Intermediate',
    universityYear: 'Year 1',
    department: 'Computer Science',
    course: '',
    durationMinutes: 15,
    passingScore: 50,
    maxAttempts: 0,
    accessCode: '',
    status: 'published',
  });
  const [questions, setQuestions] = useState([]);
  const [qForm, setQForm] = useState(EMPTY_QUESTION);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [importingJson, setImportingJson] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [loading, setLoading] = useState(isEditMode);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadExamDetails() {
    if (!examId) return;
    setLoading(true);
    try {
      const data = await examsApi.get(examId);
      setExamForm({
        title: data.exam.title || '',
        description: data.exam.description || '',
        academicLevel: data.exam.academicLevel || 'university',
        subject: data.exam.subject || '',
        difficulty: data.exam.difficulty || 'Intermediate',
        universityYear: data.exam.universityYear || 'Year 1',
        department: data.exam.department || 'Computer Science',
        course: data.exam.course || '',
        durationMinutes: data.exam.durationMinutes || 15,
        passingScore: data.exam.passingScore ?? 50,
        maxAttempts: data.exam.maxAttempts ?? 0,
        accessCode: data.exam.accessCode || '',
        status: data.exam.status || 'published',
      });
      setQuestions(data.questions || []);
    } catch (err) {
      setError(err.message || 'Failed to load exam.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadExamDetails();
  }, [examId]);

  async function handleExamSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSavingExam(true);

    try {
      const payload = {
        ...examForm,
        durationMinutes: Number(examForm.durationMinutes),
        passingScore: Number(examForm.passingScore),
        maxAttempts: Number(examForm.maxAttempts),
        accessCode: examForm.accessCode.trim() || null,
        universityYear: examForm.academicLevel === 'university' ? examForm.universityYear : null,
        department: examForm.academicLevel === 'university' ? examForm.department : null,
        course: examForm.academicLevel === 'university' ? examForm.course.trim() : null,
      };

      if (isEditMode) {
        await examsApi.update(examId, payload);
        setMessage('Exam settings saved.');
      } else {
        const res = await examsApi.create(payload);
        navigate(`/instructor/exams/${res.exam.examId}`, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Could not save exam.');
    } finally {
      setSavingExam(false);
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !examId) return;
    setError('');
    setUploadingImage(true);
    try {
      const { s3Key } = await uploadsApi.uploadToS3(file, 'question-media', examId);
      setQForm((prev) => ({ ...prev, imageS3Key: s3Key }));
      setMessage('Image uploaded to Amazon S3.');
    } catch (err) {
      setError(err.message || 'Failed to upload image to S3.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleBulkImport(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !examId) return;
    setError('');
    setMessage('');
    setImportingJson(true);
    try {
      const { s3Key } = await uploadsApi.uploadToS3(file, 'question-import', examId);
      const res = await questionsApi.importFromS3(examId, s3Key);
      setMessage(`Imported ${res.importedCount} questions via Amazon S3.`);
      await loadExamDetails();
    } catch (err) {
      setError(err.message || 'Bulk JSON import failed.');
    } finally {
      setImportingJson(false);
      e.target.value = '';
    }
  }

  function updateOptionText(idx, value) {
    setQForm((prev) => {
      const next = [...prev.options];
      next[idx] = value;
      return { ...prev, options: next };
    });
  }

  function addOptionRow() {
    setQForm((prev) => ({ ...prev, options: [...prev.options, ''] }));
  }

  function removeOptionRow(idx) {
    setQForm((prev) => {
      if (prev.options.length <= 2) return prev;
      const next = prev.options.filter((_, i) => i !== idx);
      const nextCorrect =
        prev.correctOptionIndex >= next.length ? 0 : prev.correctOptionIndex;
      return { ...prev, options: next, correctOptionIndex: nextCorrect };
    });
  }

  async function handleQuestionSubmit(e) {
    e.preventDefault();
    if (!examId) return;
    setError('');
    setMessage('');

    const cleanedOptions = qForm.options.map((o) => o.trim()).filter(Boolean);
    if (cleanedOptions.length < 2) {
      setError('Please provide at least 2 non-empty answer options.');
      return;
    }

    setSavingQuestion(true);
    try {
      const payload = {
        prompt: qForm.prompt.trim(),
        options: cleanedOptions,
        correctOptionIndex: Number(qForm.correctOptionIndex),
        points: Number(qForm.points || 1),
        imageS3Key: qForm.imageS3Key || undefined,
      };

      if (qForm.questionId) {
        await questionsApi.update(examId, qForm.questionId, payload);
        setMessage('Question updated.');
      } else {
        await questionsApi.add(examId, payload);
        setMessage('Question added to exam.');
      }

      setQForm(EMPTY_QUESTION);
      await loadExamDetails();
    } catch (err) {
      setError(err.message || 'Failed to save question.');
    } finally {
      setSavingQuestion(false);
    }
  }

  function startEditQuestion(q) {
    setQForm({
      questionId: q.questionId,
      prompt: q.prompt,
      options: q.options && q.options.length >= 2 ? [...q.options] : ['', ''],
      correctOptionIndex: q.correctOptionIndex ?? 0,
      points: q.points ?? 1,
      imageS3Key: q.imageS3Key || '',
    });
    setMessage('');
    setError('');
  }

  async function handleDeleteQuestion(questionId) {
    if (!window.confirm('Delete this question?')) return;
    setError('');
    try {
      await questionsApi.remove(examId, questionId);
      setQuestions((prev) => prev.filter((q) => q.questionId !== questionId));
      if (qForm.questionId === questionId) {
        setQForm(EMPTY_QUESTION);
      }
    } catch (err) {
      setError(err.message || 'Failed to delete question.');
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <p className="muted-text">Loading exam editor...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Manage Exam & Questions' : 'Create New Exam'}</h1>
          <p className="muted-text">
            {isEditMode
              ? 'Update exam settings and manage questions with optional S3 media.'
              : 'Set up your exam details first, then add questions.'}
          </p>
        </div>
        <Link to={backPath} className="btn btn-outline">
          Back to Dashboard
        </Link>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      <div className={isEditMode ? 'two-col-layout' : ''}>
        <div className="panel-card" style={!isEditMode ? { maxWidth: 640 } : undefined}>
          <h2 className="section-title">Exam Settings</h2>
          <form onSubmit={handleExamSubmit}>
            <div className="form-group">
              <label htmlFor="exam-title">Title</label>
              <input
                id="exam-title"
                type="text"
                value={examForm.title}
                onChange={(e) => setExamForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. AWS Serverless Computing Midterm"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="exam-desc">Description</label>
              <textarea
                id="exam-desc"
                rows={3}
                value={examForm.description}
                onChange={(e) => setExamForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Topics covered and instructions for students"
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="exam-level">Grade / Level</label>
                <select
                  id="exam-level"
                  value={examForm.academicLevel}
                  onChange={(e) => setExamForm((p) => ({ ...p, academicLevel: e.target.value }))}
                >
                  {ACADEMIC_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="exam-subject">Subject</label>
                <input
                  id="exam-subject"
                  type="text"
                  value={examForm.subject}
                  onChange={(e) => setExamForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="e.g. Mathematics, Physics, Cloud Computing"
                />
              </div>

              <div className="form-group">
                <label htmlFor="exam-difficulty">Difficulty</label>
                <select
                  id="exam-difficulty"
                  value={examForm.difficulty}
                  onChange={(e) => setExamForm((p) => ({ ...p, difficulty: e.target.value }))}
                >
                  {DIFFICULTY_LEVELS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {examForm.academicLevel === 'university' && (
                <>
                  <div className="form-group">
                    <label htmlFor="exam-uni-year">University Year</label>
                    <select
                      id="exam-uni-year"
                      value={examForm.universityYear}
                      onChange={(e) =>
                        setExamForm((p) => ({ ...p, universityYear: e.target.value }))
                      }
                    >
                      {UNIVERSITY_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="exam-uni-dept">Department</label>
                    <input
                      id="exam-uni-dept"
                      list="uni-dept-options"
                      value={examForm.department}
                      onChange={(e) => setExamForm((p) => ({ ...p, department: e.target.value }))}
                      placeholder="e.g. Computer Science"
                    />
                    <datalist id="uni-dept-options">
                      {UNIVERSITY_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept} />
                      ))}
                    </datalist>
                  </div>

                  <div className="form-group">
                    <label htmlFor="exam-uni-course">Course Code &amp; Name</label>
                    <input
                      id="exam-uni-course"
                      type="text"
                      value={examForm.course}
                      onChange={(e) => setExamForm((p) => ({ ...p, course: e.target.value }))}
                      placeholder="e.g. CS301 - Cloud Computing"
                    />
                  </div>
                </>
              )}

              <div className="form-group">
                <label htmlFor="exam-duration">Duration (minutes)</label>
                <input
                  id="exam-duration"
                  type="number"
                  min="1"
                  value={examForm.durationMinutes}
                  onChange={(e) => setExamForm((p) => ({ ...p, durationMinutes: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="exam-passing">Passing Score (%)</label>
                <input
                  id="exam-passing"
                  type="number"
                  min="0"
                  max="100"
                  value={examForm.passingScore}
                  onChange={(e) => setExamForm((p) => ({ ...p, passingScore: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="exam-attempts">Max Attempts (0 = unlimited)</label>
                <input
                  id="exam-attempts"
                  type="number"
                  min="0"
                  value={examForm.maxAttempts}
                  onChange={(e) => setExamForm((p) => ({ ...p, maxAttempts: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label htmlFor="exam-status">Status</label>
                <select
                  id="exam-status"
                  value={examForm.status}
                  onChange={(e) => setExamForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="exam-code">Access Code (optional)</label>
                <input
                  id="exam-code"
                  type="text"
                  value={examForm.accessCode}
                  onChange={(e) => setExamForm((p) => ({ ...p, accessCode: e.target.value }))}
                  placeholder="Leave empty for open access"
                />
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={savingExam}>
              {savingExam
                ? 'Saving...'
                : isEditMode
                  ? 'Save Exam Settings'
                  : 'Create Exam & Add Questions'}
            </button>
          </form>

          {isEditMode && (
            <div className="demo-box">
              <p>Bulk Question Import (S3 JSON)</p>
              <label
                htmlFor="bulk-import-json"
                className="muted-text"
                style={{ display: 'block', marginBottom: 8 }}
              >
                Upload a <code>.json</code> array of questions to S3 to auto-import into DynamoDB.
              </label>
              <input
                id="bulk-import-json"
                type="file"
                accept=".json,application/json"
                onChange={handleBulkImport}
                disabled={importingJson}
              />
              {importingJson && (
                <p className="muted-text" style={{ marginTop: 8 }}>
                  Uploading to S3 and importing questions...
                </p>
              )}
            </div>
          )}
        </div>

        {isEditMode && (
          <div>
            <div className="panel-card" style={{ marginBottom: 20 }}>
              <div className="page-header" style={{ marginBottom: 12 }}>
                <h2 className="section-title" style={{ margin: 0 }}>
                  {qForm.questionId ? 'Edit Question' : 'Add Question'}
                </h2>
                {qForm.questionId && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setQForm(EMPTY_QUESTION)}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleQuestionSubmit}>
                <div className="form-group">
                  <label htmlFor="q-prompt">Question Prompt</label>
                  <textarea
                    id="q-prompt"
                    rows={2}
                    value={qForm.prompt}
                    onChange={(e) => setQForm((p) => ({ ...p, prompt: e.target.value }))}
                    placeholder="Enter the question text..."
                    required
                  />
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="q-points">Points</label>
                    <input
                      id="q-points"
                      type="number"
                      min="1"
                      value={qForm.points}
                      onChange={(e) => setQForm((p) => ({ ...p, points: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="q-image">Optional Diagram / Image (S3)</label>
                    <input
                      id="q-image"
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                    />
                    {uploadingImage && <small className="muted-text">Uploading to S3...</small>}
                    {qForm.imageS3Key && (
                      <small className="muted-text">Attached S3 key: {qForm.imageS3Key}</small>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label>Answer Options (select the radio button for the correct answer)</label>
                  {qForm.options.map((opt, idx) => (
                    <div key={idx} className="option-editor-row">
                      <input
                        type="radio"
                        name="correct-option"
                        checked={Number(qForm.correctOptionIndex) === idx}
                        onChange={() => setQForm((p) => ({ ...p, correctOptionIndex: idx }))}
                        style={{ width: 'auto' }}
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => updateOptionText(idx, e.target.value)}
                        placeholder={`Option ${idx + 1}`}
                      />
                      {qForm.options.length > 2 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => removeOptionRow(idx)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" className="btn btn-outline btn-sm" onClick={addOptionRow}>
                    + Add Option
                  </button>
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={savingQuestion || uploadingImage}
                >
                  {savingQuestion
                    ? 'Saving Question...'
                    : qForm.questionId
                      ? 'Update Question'
                      : 'Add Question'}
                </button>
              </form>
            </div>

            <h2 className="section-title">Questions ({questions.length})</h2>
            {questions.length === 0 ? (
              <div className="panel-card">
                <p className="muted-text">No questions added yet.</p>
              </div>
            ) : (
              questions.map((q, idx) => (
                <div key={q.questionId} className="question-card">
                  <div className="question-header">
                    <span className="question-number">
                      Question {idx + 1} ({q.points ?? 1} pts)
                    </span>
                    <div className="card-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => startEditQuestion(q)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteQuestion(q.questionId)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="question-prompt">{q.prompt}</p>
                  {q.imageUrl && (
                    <div className="question-media">
                      <img src={q.imageUrl} alt={`Question ${idx + 1}`} />
                    </div>
                  )}
                  <div className="options-list">
                    {(q.options || []).map((opt, optIdx) => (
                      <div
                        key={optIdx}
                        className={`option-item ${
                          optIdx === q.correctOptionIndex ? 'option-correct' : ''
                        }`}
                      >
                        <span>
                          {opt} {optIdx === q.correctOptionIndex ? '(Correct)' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
