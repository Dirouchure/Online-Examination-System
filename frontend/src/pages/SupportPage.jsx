export default function SupportPage() {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Help &amp; Support</h1>
          <p className="muted-text">Find help for CloudExam accounts, exams, results, and technical issues.</p>
        </div>
      </div>
      <div className="settings-grid">
        <div className="panel-card">
          <h2 className="section-title">Common Topics</h2>
          <p><strong>Can’t sign in?</strong> Verify your email/password and contact an administrator if access is locked.</p>
          <p><strong>Exam not starting?</strong> Confirm that it has questions and that attempt limits have not been reached.</p>
          <p style={{ marginBottom: 0 }}><strong>Result issue?</strong> Open My Results and review the submitted attempt details.</p>
        </div>
        <div className="panel-card">
          <h2 className="section-title">Contact Support</h2>
          <p>For project deployment or account support, contact the system administrator.</p>
          <p style={{ marginBottom: 0 }}><strong>Include:</strong> your name, role, account email, date/time, and a description of the issue.</p>
        </div>
      </div>
    </div>
  );
}
