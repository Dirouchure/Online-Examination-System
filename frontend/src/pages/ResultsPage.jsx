import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { attemptsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ResultsPage() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const isInstructor = user?.role === 'instructor';

  const [detail, setDetail] = useState(null);
  const [results, setResults] = useState([]);
  const [examFilter, setExamFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');

    if (attemptId) {
      attemptsApi
        .getResultDetail(attemptId)
        .then((res) => setDetail(res.result))
        .catch((err) => setError(err.message || 'Failed to load result details.'))
        .finally(() => setLoading(false));
    } else {
      attemptsApi
        .listResults()
        .then((res) => setResults(res.results || []))
        .catch((err) => setError(err.message || 'Failed to load results.'))
        .finally(() => setLoading(false));
    }
  }, [attemptId]);

  if (loading) {
    return (
      <div className="page-container">
        <p className="muted-text">Loading results...</p>
      </div>
    );
  }

  if (attemptId) {
    return (
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1>Exam Result Breakdown</h1>
            <p className="muted-text">{detail?.examTitle}</p>
          </div>
          <Link to="/results" className="btn btn-outline">
            All Results
          </Link>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {detail && (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Score</div>
                <div className="stat-value">
                  {detail.earnedPoints ?? detail.score} / {detail.maxPoints ?? detail.totalQuestions}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Percentage</div>
                <div className="stat-value">{detail.percentage ?? 0}%</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Outcome</div>
                <div className="stat-value">
                  <span
                    className={`status-badge ${detail.passed ? 'status-passed' : 'status-failed'}`}
                    style={{ fontSize: 16, padding: '6px 14px' }}
                  >
                    {detail.passed ? 'Passed' : 'Failed'}
                  </span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Tab Switches</div>
                <div className="stat-value">{detail.tabSwitchCount || 0}</div>
              </div>
            </div>

            <div className="card-actions" style={{ marginBottom: 24 }}>
              {detail.reportUrl && (
                <a
                  href={detail.reportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                >
                  Download S3 JSON Report
                </a>
              )}
              {detail.attachmentUrl && (
                <a
                  href={detail.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline"
                >
                  View Uploaded Answer Sheet (S3)
                </a>
              )}
            </div>

            <h2 className="section-title">Question Review</h2>
            {(detail.breakdown || []).map((item, idx) => (
              <div key={item.questionId} className="question-card">
                <div className="question-header">
                  <span className="question-number">Question {idx + 1}</span>
                  <span className={`status-badge ${item.isCorrect ? 'status-passed' : 'status-failed'}`}>
                    {item.isCorrect ? 'Correct' : 'Incorrect'}
                  </span>
                </div>
                <p className="question-prompt">{item.prompt}</p>
                <div className="options-list">
                  {(item.options || []).map((opt, optIdx) => {
                    const isCorrect = optIdx === item.correctOptionIndex;
                    const isSelected = optIdx === item.selectedOptionIndex;
                    let cls = 'option-item';
                    if (isCorrect) cls += ' option-correct';
                    else if (isSelected && !isCorrect) cls += ' option-wrong';

                    return (
                      <div key={optIdx} className={cls}>
                        <span>
                          {opt}
                          {isCorrect ? ' — Correct Answer' : ''}
                          {isSelected && !isCorrect ? ' — Your Answer' : ''}
                          {isSelected && isCorrect ? ' (Your Answer)' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    );
  }

  const examOptions = Array.from(
    new Map(results.map((r) => [r.examId, r.examTitle])).entries()
  );
  const filteredResults = examFilter
    ? results.filter((r) => r.examId === examFilter)
    : results;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>{isInstructor ? 'Student Results' : 'My Exam Results'}</h1>
          <p className="muted-text">
            Auto-graded results stored in DynamoDB with downloadable reports in Amazon S3.
          </p>
        </div>

        {examOptions.length > 1 && (
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="">All Exams</option>
            {examOptions.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}

      {filteredResults.length === 0 ? (
        <div className="panel-card">
          <p className="muted-text">No exam attempts found yet.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Exam</th>
                {isInstructor && <th>Student</th>}
                <th>Score</th>
                <th>Percentage</th>
                <th>Status</th>
                <th>Tab Switches</th>
                <th>S3 Report</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredResults.map((r) => (
                <tr key={r.attemptId}>
                  <td>{r.examTitle}</td>
                  {isInstructor && (
                    <td>
                      {r.studentName}
                      <div className="muted-text" style={{ fontSize: 12 }}>
                        {r.studentEmail}
                      </div>
                    </td>
                  )}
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
                  <td>{r.tabSwitchCount || 0}</td>
                  <td>
                    {r.reportUrl ? (
                      <a href={r.reportUrl} target="_blank" rel="noreferrer" className="nav-link">
                        JSON Report
                      </a>
                    ) : (
                      '—'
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
    </div>
  );
}
