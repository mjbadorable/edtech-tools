/**
 * Canonical mapping from MasterSoft section program codes to official University of San Agustin
 * degree titles, derived from the university curriculum export.
 *
 * Uses ASCII punctuation only (`-`, no em-dashes) so strings render cleanly in jsPDF built-in fonts,
 * plain-text email summaries, and HTML select options alike.
 */
export const DEGREE_TITLES: Record<string, string> = {
  // College of Business
  bsa: 'Bachelor of Science in Accountancy',
  'bsba fm': 'Bachelor of Science in Business Administration Major in Financial Management',
  'bsba mm': 'Bachelor of Science in Business Administration Major in Marketing Management',
  bshm: 'Bachelor of Science in Hospitality Management',
  bsma: 'Bachelor of Science in Management Accounting',
  bstm: 'Bachelor of Science in Tourism Management',
  mpa: 'Master in Public Administration',
  mba: 'Master of Business Administration',

  // College of Criminal Justice
  bscrim: 'Bachelor of Science in Criminology',

  // College of Law
  jd: 'Juris Doctor',
  'sp law': 'Juris Doctor (Special Class)',

  // College of Liberal Arts, Sciences and Education
  'ab com': 'Bachelor of Arts in Communication',
  'ba com': 'Bachelor of Arts in Communication',
  'ab philo': 'Bachelor of Arts in Philosophy',
  'ba philo': 'Bachelor of Arts in Philosophy',
  'ab polsci': 'Bachelor of Arts in Political Science',
  'ba polsci': 'Bachelor of Arts in Political Science',
  bmme: 'Bachelor of Music in Music Education',
  'bmmp piano': 'Bachelor of Music in Music Performance (Piano)',
  'bmmp voice': 'Bachelor of Music in Music Performance (Voice)',
  'bs bio (med)': 'Bachelor of Science in Biology (Medical)',
  'bs bio (micro)': 'Bachelor of Science in Biology (Microbiology)',
  'bs chem': 'Bachelor of Science in Chemistry',
  bscs: 'Bachelor of Science in Computer Science',
  bsfs: 'Bachelor of Science in Foreign Service',
  bsit: 'Bachelor of Science in Information Technology',
  'bs it': 'Bachelor of Science in Information Technology',
  'bs psych': 'Bachelor of Science in Psychology',
  bcaed: 'Bachelor of Culture and Arts Education',
  beed: 'Bachelor of Elementary Education',
  blis: 'Bachelor of Library and Information Science',
  bsed: 'Bachelor of Secondary Education',
  'bsed eng': 'Bachelor of Secondary Education Major in English',
  'bsed fil': 'Bachelor of Secondary Education Major in Filipino',
  'bsed math': 'Bachelor of Secondary Education Major in Mathematics',
  'bsed ss': 'Bachelor of Secondary Education Major in Social Studies',
  'bsed socsci': 'Bachelor of Secondary Education Major in Social Studies',
  'bsned (ece)': 'Bachelor of Special Needs Education (Early Childhood Education)',
  phd: 'Doctor of Philosophy in Education',
  'phd in education - curriculum development': 'Doctor of Philosophy in Education (Curriculum Development)',
  'phd educ mgmt': 'Doctor of Philosophy in Education (Educational Management)',
  maed: 'Master of Arts in Education (Educational Management)',
  'maed english': 'Master of Arts in Education (English)',
  'maed mathematics': 'Master of Arts in Education (Mathematics)',
  'maed-social science': 'Master of Arts in Education (Social Science)',
  'maed sped': 'Master of Arts in Education (Special Education)',
  'ma guid & coun': 'Master of Arts in Guidance and Counseling',

  // College of Nursing, Nutrition and Dietetics
  bsn: 'Bachelor of Science in Nursing',
  bsnd: 'Bachelor of Science in Nutrition and Dietetics',

  // College of Pharmacy and Medical Technology
  mls: 'Bachelor of Science in Medical Laboratory Science',
  phar: 'Bachelor of Science in Pharmacy',

  // College of Technology
  bsarch: 'Bachelor of Science in Architecture',
  'bs che': 'Bachelor of Science in Chemical Engineering',
  bsce: 'Bachelor of Science in Civil Engineering',
  'ce special class': 'Bachelor of Science in Civil Engineering (Special Class)',
  'bs cpe': 'Bachelor of Science in Computer Engineering',
  'bs ece': 'Bachelor of Science in Electronics Engineering',
  bsid: 'Bachelor of Science in Interior Design',
  bsme: 'Bachelor of Science in Mechanical Engineering',
  bfa: 'Bachelor of Fine Arts',
  bla: 'Bachelor of Landscape Architecture',

  // Senior High School Main Campus
  abm: 'SHS - Accountancy, Business and Management',
  humss: 'SHS - Humanities and Social Sciences',
  stem: 'SHS - Science, Technology, Engineering and Mathematics',
};

const normalizeCode = (code: string) => code.trim().replace(/\s+/g, ' ');

/**
 * Resolves a MasterSoft program code (for example `BS CpE` or `Phar`) to its official degree title,
 * falling back to the trimmed raw code when no mapping is registered.
 */
export function resolveDegreeTitle(code: string): string {
  const clean = normalizeCode(code);
  if (!clean) return clean;
  const key = clean.toLowerCase();
  return DEGREE_TITLES[key] ?? DEGREE_TITLES[key.replace(/\s*-\s*/g, '-')] ?? clean;
}

/**
 * Formats a program code alongside its official degree title when mapped (e.g.
 * `BS CpE - Bachelor of Science in Computer Engineering`), or returns the raw code alone.
 */
export function formatProgramLabel(code: string): string {
  const clean = normalizeCode(code);
  const title = resolveDegreeTitle(clean);
  return title !== clean ? `${clean} - ${title}` : clean;
}
