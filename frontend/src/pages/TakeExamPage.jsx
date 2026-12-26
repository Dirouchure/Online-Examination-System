import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { attemptsApi, uploadsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ExamTimer from '../components/ExamTimer';
import QuestionCard from '../components/QuestionCard';

export default function TakeExamPage() {
  const { examId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const autoSaveMs = Number(user?.preferences?.autoSaveMs) || 1200;

  const [exam, setExam] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [attachmentS3Key, setAttachmentS3Key] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [lastSavedText, setLastSavedText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [needsAccessCode, setNeedsAccessCode] = useState(false);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [error, setError] = useState('');

  const startedRef = useRef(false);
  const latestStateRef = useRef({ answers: {}, tabSwitchCount: 0, attachmentS3Key: '' });
  const submittedRef = useRef(false);

  useEffect(() => {
    latestStateRef.current = { answers, tabSwitchCount, attachmentS3Key };
  }, [answers, tabSwitchCount, attachmentS3Key]);

  const beginAttempt = useCallback(
    async (code = '') => {
      setLoading(true);
      setError('');
      try {
        const res = await attemptsApi.start(examId, code);
        setNeedsAccessCode(false);
        setExam(res.exam);
        setAttempt(res.attempt);
        setQuestions(res.questions || []);
        setAnswers(res.attempt.answers || {});
        setTabSwitchCount(res.attempt.tabSwitchCount || 0);
        setCurrentQuestionIndex(0);
      } catch (err) {
        const msg = err.message || 'Unable to start exam.';
        if (msg.toLowerCase().includes('access code')) {
          setNeedsAccessCode(true);
          if (code) setError(msg);
        } else {
          setError(msg);
        }
      } finally {
        setLoading(false);
      }
    },
    [examId]
  );

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    beginAttempt();
  }, [beginAttempt]);

  useEffect(() => {
    if (!attempt) return;

    function handleVisibility() {
      if (document.hidden) {
        setTabSwitchCount((prev) => prev + 1);
      }
    }

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [attempt]);

  async function saveProgressNow(currentAnswers, currentTabs) {
    if (!attempt || submittedRef.current) return;
    try {
      const res = await attemptsApi.saveProgress(attempt.attemptId, {
        answers: currentAnswers,
        tabSwitchCount: currentTabs,
      });
      setLastSavedText(`Saved at ${new Date(res.savedAt).toLocaleTimeString()}`);
    } catch {
      // Ignore transient auto-save failures; manual submit remains authoritative
    }
  }

  useEffect(() => {
    if (!attempt) return;
    const timer = setTimeout(() => {
      saveProgressNow(answers, tabSwitchCount);
    }, autoSaveMs);
    return () => clearTimeout(timer);
  }, [answers, tabSwitchCount, attempt, autoSaveMs]);

  function handleSelectOption(questionId, optionIndex) {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }

  useEffect(() => {
    if (!attempt || user?.preferences?.keyboardShortcuts === false || questions.length === 0) {
      return undefined;
    }

    function onKeyDown(e) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 4) {
        const nextUnanswered = questions.find((q) => answers[q.questionId] === undefined);
        const target = nextUnanswered || questions[0];
        if (target && target.options && target.options[num - 1] !== undefined) {
          handleSelectOption(target.questionId, num - 1);
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attempt, questions, answers, user?.preferences?.keyboardShortcuts]);

  async function handleAttachmentUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !attempt) return;
    setError('');
    setUploadingFile(true);
    try {
      const { s3Key } = await uploadsApi.uploadToS3(file, 'answer-sheet', attempt.attemptId);
      setAttachmentS3Key(s3Key);
    } catch (err) {
      setError(err.message || 'Failed to upload answer attachment to S3.');
    } finally {
      setUploadingFile(false);
    }
  }

  const submitCurrentAttempt = useCallback(async () => {
    if (!attempt || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError('');

    const snapshot = latestStateRef.current;
    try {
      await attemptsApi.submit(attempt.attemptId, {
        answers: snapshot.answers,
        tabSwitchCount: snapshot.tabSwitchCount,
        attachmentS3Key: snapshot.attachmentS3Key || undefined,
      });
      navigate(`/results/${attempt.attemptId}`, { replace: true });
    } catch (err) {
      submittedRef.current = false;
      setSubmitting(false);
      setError(err.message || 'Failed to submit exam.');
    }
  }, [attempt, navigate]);

  if (loading) {
    return (
      <div className="page-container">
        <p className="muted-text">Preparing your exam session...</p>
      </div>
    );
  }

  if (needsAccessCode && !attempt) {
    return (
      <div className="auth-wrapper">
        <div className="card">
          <span className="brand-badge">Protected Exam</span>
          <h1>Enter Access Code</h1>
          <p className="subtitle">This exam requires an instructor access code to start.</p>
          {error && <div className="alert-error">{error}</div>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              beginAttempt(accessCodeInput.trim());
            }}
          >
            <div className="form-group">
              <label htmlFor="take-access-code">Access Code</label>
              <input
                id="take-access-code"
                type="text"
                placeholder="Enter exam access code"
                value={accessCodeInput}
                onChange={(e) => setAccessCodeInput(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Unlock &amp; Start Exam
            </button>
          </form>
          <p className="auth-footer">
            <Link to="/student">Back to Dashboard</Link>
          </p>
        </div>
      </div>
    );
  }

  if (error && !attempt) {
    return (
      <div className="page-container">
        <div className="alert-error">{error}</div>
        <Link to="/student" className="btn btn-outline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const fontSize = user?.preferences?.examFontSize || 'normal';
  const confirmBeforeSubmit = user?.preferences?.confirmBeforeSubmit !== false;
  const timerAlerts = user?.preferences?.timerAlerts !== false;

  function handleManualSubmit() {
    if (confirmBeforeSubmit) {
      const ok = window.confirm(
        `Submit exam now? You answered ${answeredCount} of ${questions.length} questions.`
      );
      if (!ok) return;
    }
    submitCurrentAttempt();
  }

  return (
    <div className={`page-container exam-font-${fontSize}`}>
      <div className="exam-topbar">
        <div>
          <h2 style={{ margin: 0 }}>{exam?.title}</h2>
          <span className="muted-text">
            Answered {answeredCount} of {questions.length}
            {lastSavedText ? ` • ${lastSavedText}` : ''}
          </span>
        </div>

        <div className="card-actions">
          <ExamTimer
            expiresAt={attempt?.expiresAt}
            onExpire={submitCurrentAttempt}
            enableAlerts={timerAlerts}
          />
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => saveProgressNow(answers, tabSwitchCount)}
          >
            Save Progress
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting || uploadingFile}
            onClick={handleManualSubmit}
          >
            {submitting ? 'Submitting...' : 'Submit Exam'}
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {tabSwitchCount > 0 && (
        <div className="alert-warning">
          Proctoring notice: {tabSwitchCount} tab switch{tabSwitchCount > 1 ? 'es' : ''} recorded
          during this attempt.
        </div>
      )}

      {questions[currentQuestionIndex] && (
        <QuestionCard
          key={questions[currentQuestionIndex].questionId}
          index={currentQuestionIndex}
          question={questions[currentQuestionIndex]}
          selectedOption={answers[questions[currentQuestionIndex].questionId]}
          onSelect={handleSelectOption}
        />
      )}

      {questions.length > 0 && (
        <div className="exam-question-navigation" aria-label="Exam question navigation">
          <button
            type="button"
            className="btn btn-outline"
            disabled={currentQuestionIndex === 0}
            onClick={() => setCurrentQuestionIndex((index) => Math.max(0, index - 1))}
          >
            ← Previous
          </button>
          <span className="muted-text">
            Question {currentQuestionIndex + 1} of {questions.length}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            disabled={currentQuestionIndex === questions.length - 1}
            onClick={() =>
              setCurrentQuestionIndex((index) => Math.min(questions.length - 1, index + 1))
            }
          >
            Next →
          </button>
        </div>
      )}

      <div className="panel-card" style={{ marginTop: 20 }}>
        <h3 style={{ marginTop: 0 }}>Optional Answer Sheet / Work Upload (Amazon S3)</h3>
        <p className="muted-text" style={{ marginBottom: 12 }}>
          Upload supporting work (PDF or image) directly to S3 via Presigned URL before submitting.
        </p>
        <input
          type="file"
          accept=".pdf,image/*"
          onChange={handleAttachmentUpload}
          disabled={uploadingFile}
        />
        {uploadingFile && <p className="muted-text">Uploading to S3...</p>}
        {attachmentS3Key && (
          <div className="alert-success" style={{ marginTop: 12, marginBottom: 0 }}>
            Uploaded to S3: {attachmentS3Key}
          </div>
        )}
      </div>
    </div>
  );
}
