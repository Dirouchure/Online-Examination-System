# Admin Dashboard Real-Project Specification

## 1. Purpose

Define a production-oriented admin control center for an examination system. This specification covers full user CRUD, exam and question management, student administration, and detailed results/analytics. It is based on the APIs and pages currently present in this repository.

## 2. Admin Responsibilities

The admin can:

- Manage the entire examination system.
- Create, view, update, activate/deactivate, and delete user accounts.
- Manage exams and their question banks.
- Review students and filter student records.
- Review attempts/results and analyze exam performance.
- Open exam analytics and leaderboards.
- View audit logs and system health.
- Manage profile and admin console settings.

## 3. Information Architecture

Recommended primary sections:

1. Dashboard Overview
2. Manage Users
3. Manage Students
4. Manage Exams
5. Manage Questions
6. Manage Results
7. Audit Logs
8. Profile
9. System Settings

Users and Students should be separate views, but share account-management components and data.

## 4. Dashboard Overview

Required cards:

- Total users
- Students
- Instructors
- Admins
- Total exams
- Published exams
- Draft exams
- Submitted attempts
- Pass rate
- Average score
- Storage usage/object count

Required panels:

- Exam count by academic level
- Recent audit activity
- Recent S3 objects
- System health
- Quick actions: create user, create exam, open results, open students

## 5. Full User CRUD

### 5.1 List

Fields:

- Name
- Email
- Role
- Academic level
- Status
- Last updated
- Actions

Required controls:

- Search by name/email
- Filter by role
- Filter by status
- Filter by academic level
- Sort/pagination
- Empty, loading, error, and no-result states

### 5.2 Create

Fields:

- Full name
- Email
- Password
- Role: student, instructor, admin
- Academic level for students

Behavior:

- Validate required fields and email format.
- Prevent duplicate emails.
- Confirm success and refresh overview/user data.
- Do not log or display passwords.

Current repository support:

- `POST /admin/users`
- Existing create-user UI

### 5.3 Read/Detail

The detail view should show account identity, role, academic attributes, status, timestamps, and account activity summary.

### 5.4 Update

Supported changes:

- Name
- Email, subject to uniqueness
- Role
- Academic level
- Account status if the backend supports it
- Optional password reset by a separate secure action

Current repository support:

- `PUT /admin/users/:userId`
- Existing role and academic-level updates

Prevent the signed-in admin from removing or deactivating their own account accidentally.

### 5.5 Delete

- Require a confirmation dialog.
- State what dependent data will be affected.
- Disable deleting the signed-in account.
- Refresh counts and lists.
- Show success/error feedback.

Current repository support:

- `DELETE /admin/users/:userId`
- Existing delete UI

## 6. Exam Management

Required operations:

- List and search exams
- Filter by status, academic level, subject, department, course, difficulty, and creator
- Create exam
- View exam details
- Update exam metadata/status
- Publish/unpublish
- Duplicate if supported
- Delete exam with confirmation

Current repository support:

- `GET /exams`
- `POST /exams`
- `GET /exams/:examId`
- `PUT /exams/:examId`
- `DELETE /exams/:examId`
- Existing Create/Edit Exam page

Exam detail fields should include title, description, subject, academic level, university attributes, duration, passing score, maximum attempts, access code requirement, status, creator, timestamps, and question count.

## 7. Question Management

Required operations:

- List questions by exam
- Add question
- Edit question
- Delete question with confirmation
- Reorder questions if the backend data model supports ordering
- Set points and required fields
- Import questions from S3
- Validate question data before save

Current repository support:

- `POST /exams/:examId/questions`
- `PUT /exams/:examId/questions/:questionId`
- `DELETE /exams/:examId/questions/:questionId`
- S3 import API
- Existing exam edit/question page

UI should prevent publication of an exam with no questions or invalid question configuration.

## 8. Student Management

The Student view should be a dedicated account view rather than a plain role filter.

Required features:

- Search by name, email, or student ID
- Filter by academic level
- Filter by university year
- Filter by department
- Filter by course
- Filter by account status
- Student detail panel/page
- Attempt summary
- Average score
- Pass/fail count
- Recent results
- Saved/bookmarked exams if exposed
- Edit student academic profile
- Deactivate/delete with safeguards

Current repository support:

- User list/update/delete APIs
- Student fields in user records
- Results APIs

If a backend endpoint for student-specific details does not exist, aggregate existing user and results data in the frontend or add a dedicated backend endpoint.

## 9. Results and Analytics

Required results list features:

- Search exam/student
- Filter academic level, exam, status, passed/failed
- Date range
- Sort by submitted date or percentage
- Pagination
- Export CSV if requested
- Open attempt detail

Required analytics:

- Attempts count
- Submission count
- Pass/fail count
- Pass rate
- Average, median, minimum, and maximum score
- Score distribution
- Completion time
- Per-question correctness
- Per-exam comparison
- Leaderboard

Current repository support:

- `GET /exams/:examId/analytics`
- `GET /exams/:examId/leaderboard`
- Existing attempts/results data

Analytics and result calculations should be consistent with backend values and should handle zero attempts safely.

## 10. User Feedback and Safety

Every mutation should have:

- Loading/disabled state
- Success confirmation
- Field/API error display
- Confirmation for destructive actions
- Refresh or optimistic state update
- Audit-log entry where supported

No delete action should silently remove the last required account or depend on a single browser confirmation.

## 11. Responsive and Accessibility Requirements

- Desktop: side navigation or organized tab groups
- Tablet/mobile: horizontal tab navigation or collapsible sections
- Keyboard-operable dialogs/actions
- Labels for form controls
- Visible focus states
- Confirmation dialog accessible text
- Tables use overflow or responsive representations
- Loading, empty, and error states

## 12. Implementation Gaps to Resolve

Before or during implementation:

- Confirm whether account status/activation is stored and supported by the backend.
- Confirm backend validation and authorization for all admin CRUD operations.
- Confirm whether reset-password is allowed.
- Confirm whether account delete cascades or only removes the user.
- Confirm whether question ordering is supported.
- Confirm whether a dedicated student-details endpoint is needed.
- Confirm analytics field names and aggregation semantics.
- Confirm result export requirements and data privacy.

## 13. Acceptance Criteria

### Users

- Admin can create, list, search, filter, update, and delete users.
- Self-delete and privilege escalation are prevented according to policy.
- Validation and API failures are clearly presented.

### Exams

- Admin can create/edit/publish/delete exams.
- Exam/question count and status remain consistent.
- Invalid/questionless exams cannot be published.

### Questions

- Admin can add/edit/delete/import questions for an exam.
- Question validation prevents invalid saved records.

### Students

- Admin can search/filter students and open a detail view.
- Student academic/profile details and result summaries are visible.

### Results

- Admin can search/filter results and open attempt details.
- Analytics and leaderboard calculations render for zero and non-zero attempts.

## 14. Recommended Implementation Sequence

1. Extract reusable admin data table, filters, dialogs, and feedback components.
2. Complete and harden user CRUD and authorization.
3. Complete exam and question management.
4. Add dedicated student list/detail views.
5. Enhance results list and attempt details.
6. Normalize analytics presentation.
7. Add audit-log filters and system-health details.
8. Run responsive, accessibility, API, and build validation.

## 15. Explicitly Not Assumed

This specification does not assume:

- Backend support for account status unless confirmed.
- Password reset via admin unless confirmed.
- Bulk delete/import unless explicitly requested.
- CSV export unless the backend/export format is confirmed.
- Automated test coverage already present.
