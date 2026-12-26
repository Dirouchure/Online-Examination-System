export default function LeaderboardPanel({ data, onClose }) {
  if (!data) return null;

  return (
    <div className="panel-card" style={{ marginBottom: 28 }}>
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0 }}>Leaderboard: {data.examTitle}</h2>
          <p className="muted-text">Top submitted scores ranked by percentage and speed.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
          Close
        </button>
      </div>

      {!data.leaderboard || data.leaderboard.length === 0 ? (
        <p className="muted-text">No submitted attempts for this exam yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>Score</th>
                <th>Percentage</th>
                <th>Duration</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {data.leaderboard.map((row) => (
                <tr key={row.attemptId}>
                  <td>
                    <strong>#{row.rank}</strong>
                  </td>
                  <td>{row.studentName}</td>
                  <td>
                    {row.earnedPoints}/{row.maxPoints}
                  </td>
                  <td>{row.percentage}%</td>
                  <td>{row.durationSeconds}s</td>
                  <td>
                    <span className={`status-badge ${row.passed ? 'status-passed' : 'status-failed'}`}>
                      {row.passed ? 'Passed' : 'Failed'}
                    </span>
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
