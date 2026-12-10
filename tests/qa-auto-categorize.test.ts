import { describe, expect, it } from 'vitest';
import { proposeCategories, type AutoCategorizeData } from '../src/lib/qa-tracker/autoCategorize';
import type { QaBug, QaCategory, QaMeeting, QaMilestone, QaTestCase } from '../src/lib/qa-tracker/types';

const tc = (id: string, code: string, module: string, extra: Partial<QaTestCase> = {}): QaTestCase => ({
  id, systemId: 's', code, module, testType: 'FUNC', roleScope: '', scenario: 'Do thing', expectedResult: 'Works',
  actualResult: '', bugTicket: '', testedBy: '', dateTested: '', status: 'Pending', notes: '', updatedAt: 1, ...extra,
});
const bug = (id: string, title: string, testCaseCode = ''): QaBug => ({
  id, systemId: 's', title, severity: 'Medium', status: 'Open', testCaseCode, stepsToReproduce: '',
  actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1,
});
const meeting = (id: string, title: string, summary = ''): QaMeeting => ({
  id, systemId: 's', title, meetingDate: '2026-12-01', attendees: '', summary, createdAt: 1, updatedAt: 1,
});
const milestone = (id: string, title: string): QaMilestone => ({
  id, systemId: 's', title, phase: 'Phase 1', targetDate: '', status: 'Not Started', owner: '', notes: '',
  sortOrder: 1, updatedAt: 1,
});
const empty: AutoCategorizeData = { testCases: [], bugs: [], meetings: [], milestones: [] };
const category = (id: string, name: string, scope: QaCategory['scope']): QaCategory => ({
  id, systemId: 's', scope, name, color: '#2563eb', createdAt: 1,
});

describe('proposeCategories', () => {
  it('groups test cases by module, largest group first', () => {
    const data = { ...empty, testCases: [tc('1', 'A-01', 'Login Page'), tc('2', 'A-02', 'login page'), tc('3', 'B-01', 'Reports')] };
    expect(proposeCategories('testCases', data, [])).toEqual([
      { name: 'Login Page', existingId: undefined, itemIds: ['1', '2'] },
      { name: 'Reports', existingId: undefined, itemIds: ['3'] },
    ]);
  });

  it('files bugs under their linked test case module, else by keyword theme', () => {
    const data = {
      ...empty,
      testCases: [tc('t1', 'ADM-001-01', 'Login Page')],
      bugs: [bug('b1', 'Button misaligned', 'ADM-001'), bug('b2', 'Page is slow to load'), bug('b3', 'Typo')],
    };
    const result = proposeCategories('bugs', data, []);
    expect(result.find((p) => p.name === 'Login Page')?.itemIds).toEqual(['b1']);
    expect(result.find((p) => p.name === 'Performance')?.itemIds).toEqual(['b2']);
    expect(result.flatMap((p) => p.itemIds)).not.toContain('b3');
  });

  it('themes minutes and milestones from their text', () => {
    const data = {
      ...empty,
      meetings: [meeting('m1', 'UAT walkthrough with registrar'), meeting('m2', 'Faculty training session')],
      milestones: [milestone('ms1', 'Go-live on production server')],
    };
    const meetings = proposeCategories('meetings', data, []);
    expect(meetings.find((p) => p.name === 'UAT')?.itemIds).toEqual(['m1']);
    expect(meetings.find((p) => p.name === 'Training')?.itemIds).toEqual(['m2']);
    expect(proposeCategories('milestones', data, [])[0]).toMatchObject({ name: 'Deployment', itemIds: ['ms1'] });
  });

  it('reuses existing categories and skips items already tagged', () => {
    const data = {
      ...empty,
      testCases: [tc('1', 'A-01', 'reports', { categoryIds: ['c1'] }), tc('2', 'A-02', 'Reports')],
    };
    expect(proposeCategories('testCases', data, [category('c1', 'Reports', 'testCases')])).toEqual([
      { name: 'Reports', existingId: 'c1', itemIds: ['2'] },
    ]);
  });

  it('does not propose more new categories than the tab has room for', () => {
    const existing = Array.from({ length: 29 }, (_, i) => category(`c${i}`, `Cat ${i}`, 'testCases'));
    const data = { ...empty, testCases: [tc('1', 'A', 'Alpha'), tc('2', 'B', 'Beta'), tc('3', 'C', 'Beta')] };
    expect(proposeCategories('testCases', data, existing).map((p) => p.name)).toEqual(['Beta']);
  });
});
