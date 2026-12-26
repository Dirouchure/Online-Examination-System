export const ACADEMIC_LEVELS = [
  { id: 'grade_9', label: 'Grade 9' },
  { id: 'grade_10', label: 'Grade 10' },
  { id: 'grade_11', label: 'Grade 11' },
  { id: 'grade_12', label: 'Grade 12' },
  { id: 'university', label: 'University' },
];

export const UNIVERSITY_YEARS = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6', 'Year 7'];

export const UNIVERSITY_DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Information Technology',
  'Electrical Engineering',
  'Business Administration',
];

export const DIFFICULTY_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function getLevelLabel(levelId) {
  const match = ACADEMIC_LEVELS.find((l) => l.id === levelId);
  return match ? match.label : 'University';
}
