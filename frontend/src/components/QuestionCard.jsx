export default function QuestionCard({ index, question, selectedOption, onSelect }) {
  return (
    <div className="question-card">
      <div className="question-header">
        <span className="question-number">Question {index + 1}</span>
        <span className="points-badge">
          {question.points || 1} {Number(question.points || 1) === 1 ? 'pt' : 'pts'}
        </span>
      </div>

      <p className="question-prompt">{question.prompt}</p>

      {question.imageUrl && (
        <div className="question-media">
          <img src={question.imageUrl} alt={`Question ${index + 1} diagram`} />
        </div>
      )}

      <div className="options-list">
        {(question.options || []).map((opt, optIdx) => {
          const isSelected = Number(selectedOption) === optIdx;
          return (
            <label
              key={optIdx}
              className={`option-item ${isSelected ? 'option-selected' : ''}`}
            >
              <input
                type="radio"
                name={`question-${question.questionId}`}
                checked={isSelected}
                onChange={() => onSelect(question.questionId, optIdx)}
              />
              <span>{opt}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
