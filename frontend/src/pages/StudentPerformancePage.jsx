import { useEffect, useState } from 'react';
import { adminApi, attemptsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function StudentPerformancePage() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const resultsPromise = attemptsApi.listResults();
    const usersPromise = user?.role === 'admin' ? adminApi.listUsers() : Promise.resolve({ users: [] });
    Promise.all([usersPromise, resultsPromise])
      .then(([usersResult, resultsResult]) => {
        const submitted = (resultsResult.results || []).filter((result) => result.status === 'submitted');
        setResults(submitted);
        if (user?.role === 'admin') {
          setStudents((usersResult.users || []).filter((account) => account.role === 'student'));
        } else {
          const studentMap = new Map();
          submitted.forEach((result) => {
            if (result.userId) {
              studentMap.set(result.userId, {
                userId: result.userId,
                name: result.studentName || result.userName || result.userId,
                email: result.studentEmail || result.userEmail || '—',
              });
            }
          });
          setStudents(Array.from(studentMap.values()));
        }
      })
      .catch((err) => setError(err.message || 'Could not load student performance.'))
      .finally(() => setLoading(false));
  }, [user?.role]);

  const rows = students.map((student) => {
    const studentResults = results.filter(
      (result) => result.status === 'submitted' && result.userId === student.userId
    );
    const average = studentResults.length
      ? Math.round(
          studentResults.reduce((sum, result) => sum + Number(result.percentage || 0), 0) /
            studentResults.length
        )
      : 0;
    return { student, attempts: studentResults.length, average };
  });

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Student Performance</h1>
          <p className="muted-text">Summary of submitted attempts and average scores.</p>
        </div>
      </div>
      {error && <div className="alert-error">{error}</div>}
      {loading ? (
        <p className="muted-text">Loading performance data...</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Email</th>
                <th>Submitted Attempts</th>
                <th>Average Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ student, attempts, average }) => (
                <tr key={student.userId}>
                  <td><strong>{student.name}</strong></td>
                  <td>{student.email}</td>
                  <td>{attempts}</td>
                  <td>{average}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="muted-text" style={{ padding: 16 }}>No students found.</p>}
        </div>
      )}
    </div>
  );
}
