export default function AboutSystemPage() {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>About CloudExam</h1>
          <p className="muted-text">Cloud-based examination and academic assessment platform.</p>
        </div>
      </div>
      <div className="two-col-layout">
        <div className="panel-card">
          <h2 className="section-title">Platform</h2>
          <p><strong>Application:</strong> CloudExam</p>
          <p><strong>Purpose:</strong> Manage exams, questions, attempts, results, and academic performance.</p>
          <p style={{ marginBottom: 0 }}><strong>Roles:</strong> Student, Instructor, and Administrator.</p>
        </div>
        <div className="panel-card">
          <h2 className="section-title">Technology</h2>
          <p><strong>Frontend:</strong> React and Vite</p>
          <p><strong>Backend:</strong> Node.js API</p>
          <p style={{ marginBottom: 0 }}><strong>Cloud Services:</strong> DynamoDB and Amazon S3</p>
        </div>
      </div>
    </div>
  );
}
