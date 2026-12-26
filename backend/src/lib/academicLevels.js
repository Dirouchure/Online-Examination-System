const ACADEMIC_LEVELS = [
  { id: 'grade_9', label: 'Grade 9' },
  { id: 'grade_10', label: 'Grade 10' },
  { id: 'grade_11', label: 'Grade 11' },
  { id: 'grade_12', label: 'Grade 12' },
  { id: 'university', label: 'University' },
];

const VALID_LEVEL_IDS = ACADEMIC_LEVELS.map((lvl) => lvl.id);

function isValidAcademicLevel(value) {
  return VALID_LEVEL_IDS.includes(String(value || '').trim().toLowerCase());
}

function normalizeAcademicLevel(value, fallback = 'university') {
  const normalized = String(value || '').trim().toLowerCase();
  return VALID_LEVEL_IDS.includes(normalized) ? normalized : fallback;
}

module.exports = {
  ACADEMIC_LEVELS,
  VALID_LEVEL_IDS,
  isValidAcademicLevel,
  normalizeAcademicLevel,
};
