# EdTech Tools

Academic operations and quality-assurance tooling for institutional grade reporting and multi-system QA tracking.

## Language

### QA Tracking

**QA Workspace**:
The passcode-protected environment that holds all tracked QA Systems, their active selection, persistent records, categories, and lossless import/export snapshots.
_Avoid_: QA state, tracker client, store bag

**QA System**:
A software system undergoing quality assurance, tracked from Planning through Development, In QA, UAT, and Released.
_Avoid_: Project, app, tracker

**Milestone**:
A scheduled deliverable or meeting within a QA System's phase timeline, carrying a target date, responsible owner, completion status, and optional notes.
_Avoid_: Task, timeline row

**Test Case**:
A scripted verification check belonging to a QA System module, recording role scope, test type, steps, expected and actual outcomes, and execution status.
_Avoid_: Case row, QA item

**Defect**:
A logged bug or issue discovered against a QA System, tracked through Open, In Progress, Retest, and Closed with severity and separated QA and developer notes.
_Avoid_: Ticket, issue, bug row

**Meeting Minutes**:
A dated record of a QA or developer review meeting, with structured highlights, attendees, and an optional attached source document.
_Avoid_: MOM file, note

**Release Gate**:
One of the objective readiness checks (test pass rate, milestone completion, zero open critical/high defects, and UAT sign-off) that determines whether a QA System is ready for UAT.
_Avoid_: Readiness check, UAT rule
