import { describe, it, expect } from 'vitest';
import {
  DEGREE_TITLES,
  formatProgramLabel,
  resolveDegreeTitle,
} from '../src/lib/grade-engine/degree-titles';

describe('resolveDegreeTitle', () => {
  it('maps MasterSoft section codes across all colleges to official degree titles', () => {
    expect(resolveDegreeTitle('BSA')).toBe('Bachelor of Science in Accountancy');
    expect(resolveDegreeTitle('BSBA FM')).toBe(
      'Bachelor of Science in Business Administration Major in Financial Management',
    );
    expect(resolveDegreeTitle('BSBA MM')).toBe(
      'Bachelor of Science in Business Administration Major in Marketing Management',
    );
    expect(resolveDegreeTitle('BSHM')).toBe('Bachelor of Science in Hospitality Management');
    expect(resolveDegreeTitle('BSMA')).toBe('Bachelor of Science in Management Accounting');
    expect(resolveDegreeTitle('BSTM')).toBe('Bachelor of Science in Tourism Management');
    expect(resolveDegreeTitle('MPA')).toBe('Master in Public Administration');
    expect(resolveDegreeTitle('MBA')).toBe('Master of Business Administration');
    expect(resolveDegreeTitle('BSCRIM')).toBe('Bachelor of Science in Criminology');
    expect(resolveDegreeTitle('JD')).toBe('Juris Doctor');
    expect(resolveDegreeTitle('BSN')).toBe('Bachelor of Science in Nursing');
    expect(resolveDegreeTitle('BSND')).toBe('Bachelor of Science in Nutrition and Dietetics');
    expect(resolveDegreeTitle('MLS')).toBe('Bachelor of Science in Medical Laboratory Science');
    expect(resolveDegreeTitle('PHAR')).toBe('Bachelor of Science in Pharmacy');
    expect(resolveDegreeTitle('BSArch')).toBe('Bachelor of Science in Architecture');
    expect(resolveDegreeTitle('BS Che')).toBe('Bachelor of Science in Chemical Engineering');
    expect(resolveDegreeTitle('BSCE')).toBe('Bachelor of Science in Civil Engineering');
    expect(resolveDegreeTitle('BS CpE')).toBe('Bachelor of Science in Computer Engineering');
    expect(resolveDegreeTitle('BS ECE')).toBe('Bachelor of Science in Electronics Engineering');
    expect(resolveDegreeTitle('BSID')).toBe('Bachelor of Science in Interior Design');
    expect(resolveDegreeTitle('BSME')).toBe('Bachelor of Science in Mechanical Engineering');
    expect(resolveDegreeTitle('BFA')).toBe('Bachelor of Fine Arts');
    expect(resolveDegreeTitle('BLA')).toBe('Bachelor of Landscape Architecture');
    expect(resolveDegreeTitle('BS Bio (med)')).toBe('Bachelor of Science in Biology (Medical)');
    expect(resolveDegreeTitle('BSNED (ECE)')).toBe(
      'Bachelor of Special Needs Education (Early Childhood Education)',
    );
  });

  it('normalizes casing and extra whitespace when resolving codes', () => {
    expect(resolveDegreeTitle('  bs   cpe  ')).toBe('Bachelor of Science in Computer Engineering');
    expect(resolveDegreeTitle('Phar')).toBe('Bachelor of Science in Pharmacy');
    expect(resolveDegreeTitle('BA PolSci')).toBe('Bachelor of Arts in Political Science');
    expect(resolveDegreeTitle('AB PolSCi')).toBe('Bachelor of Arts in Political Science');
    expect(resolveDegreeTitle('BSED SocSci')).toBe('Bachelor of Secondary Education Major in Social Studies');
    expect(resolveDegreeTitle('BSED SS')).toBe('Bachelor of Secondary Education Major in Social Studies');
    expect(resolveDegreeTitle('MAED-Social Science')).toBe('Master of Arts in Education (Social Science)');
  });

  it('falls back to the trimmed raw code when unknown', () => {
    expect(resolveDegreeTitle('  Special Class  ')).toBe('Special Class');
    expect(resolveDegreeTitle('UNKNOWN 101')).toBe('UNKNOWN 101');
  });

  it('contains canonical lowercase keys', () => {
    for (const key of Object.keys(DEGREE_TITLES)) {
      expect(key).toBe(key.toLowerCase());
    }
  });
});

describe('formatProgramLabel', () => {
  it('joins code and resolved degree title using an ASCII hyphen', () => {
    expect(formatProgramLabel('BS CpE')).toBe('BS CpE - Bachelor of Science in Computer Engineering');
  });

  it('returns the raw code alone when no mapping exists', () => {
    expect(formatProgramLabel('Special Class')).toBe('Special Class');
  });
});
