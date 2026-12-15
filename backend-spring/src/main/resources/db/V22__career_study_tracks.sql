-- CareerBridge study tracks (lessons and exams are delivered in the app by the Career assistant). Safe to re-run.
INSERT IGNORE INTO `course` (`id`, `title`, `description`, `category`, `difficulty`, `duration`, `provider`, `isFree`, `url`, `targetRoles`, `tags`, `createdAt`, `updatedAt`) VALUES
('cb-track-qa-refresher', 'Software Testing (QA) Refresher',
 'Restart your testing career: test design, writing test cases, bug reports, test types, Agile testing and basic SQL for testers. Short lessons, practice quizzes and a final exam inside CareerBridge.',
 'Software Testing', 'BEGINNER', '4 weeks', 'CareerBridge Study Track', 1, NULL,
 'QA Tester, Software Tester, Test Engineer, QA Analyst',
 'software testing, qa, test cases, test design, bug reporting, regression testing, agile testing, sql', NOW(3), NOW(3)),
('cb-track-qa-automation', 'Test Automation & API Testing Basics',
 'Next step after manual testing: automation concepts, Selenium basics, API testing with Postman, and how automation fits in CI. Lessons, quizzes and an exam inside CareerBridge.',
 'Software Testing', 'INTERMEDIATE', '4 weeks', 'CareerBridge Study Track', 1, NULL,
 'QA Tester, Automation Tester, Test Engineer, QA Analyst',
 'test automation, selenium, api testing, postman, automation, ci, qa', NOW(3), NOW(3));
