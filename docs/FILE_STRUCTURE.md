# Complete source file structure

```text
SkillBoard/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   └── .gitkeep
│   ├── workflows/
│   │   ├── .gitkeep
│   │   └── README.md
│   └── pull_request_template.md
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   │   └── com/
│   │   │   │       └── skillboard/
│   │   │   │           ├── academic/
│   │   │   │           │   ├── AcademicYear.java
│   │   │   │           │   ├── AcademicYearController.java
│   │   │   │           │   ├── AcademicYearRepository.java
│   │   │   │           │   └── AcademicYearService.java
│   │   │   │           ├── activity/
│   │   │   │           │   ├── ActivityController.java
│   │   │   │           │   ├── ActivityService.java
│   │   │   │           │   ├── ConsistencyService.java
│   │   │   │           │   ├── DailyActivity.java
│   │   │   │           │   ├── DailyActivityRepository.java
│   │   │   │           │   └── StreakCalculator.java
│   │   │   │           ├── admin/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── AdminBootstrap.java
│   │   │   │           │   ├── AdminController.java
│   │   │   │           │   ├── AdminDashboardService.java
│   │   │   │           │   ├── AdminService.java
│   │   │   │           │   ├── BulkImportService.java
│   │   │   │           │   ├── HODManagementService.java
│   │   │   │           │   └── StudentManagementService.java
│   │   │   │           ├── analytics/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── AnalyticsController.java
│   │   │   │           │   ├── CollegeAnalyticsService.java
│   │   │   │           │   ├── DepartmentAnalyticsService.java
│   │   │   │           │   ├── PerformanceTrendService.java
│   │   │   │           │   └── StudentAnalyticsService.java
│   │   │   │           ├── audit/
│   │   │   │           │   ├── AuditController.java
│   │   │   │           │   ├── AuditLog.java
│   │   │   │           │   ├── AuditLogRepository.java
│   │   │   │           │   └── AuditService.java
│   │   │   │           ├── auth/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   ├── AuthResponse.java
│   │   │   │           │   │   ├── ChangePasswordRequest.java
│   │   │   │           │   │   ├── ForgotPasswordRequest.java
│   │   │   │           │   │   ├── LoginRequest.java
│   │   │   │           │   │   ├── RefreshTokenRequest.java
│   │   │   │           │   │   ├── RegisterRequest.java
│   │   │   │           │   │   ├── ResetPasswordRequest.java
│   │   │   │           │   │   └── UserResponse.java
│   │   │   │           │   ├── AuthController.java
│   │   │   │           │   ├── AuthErrorHandler.java
│   │   │   │           │   ├── AuthException.java
│   │   │   │           │   ├── AuthRateLimiter.java
│   │   │   │           │   ├── AuthService.java
│   │   │   │           │   ├── RefreshToken.java
│   │   │   │           │   ├── RefreshTokenRepository.java
│   │   │   │           │   ├── VerificationToken.java
│   │   │   │           │   └── VerificationTokenRepository.java
│   │   │   │           ├── college/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── College.java
│   │   │   │           │   ├── CollegeController.java
│   │   │   │           │   ├── CollegeRepository.java
│   │   │   │           │   └── CollegeService.java
│   │   │   │           ├── common/
│   │   │   │           │   ├── exception/
│   │   │   │           │   │   ├── DuplicateResourceException.java
│   │   │   │           │   │   ├── GlobalExceptionHandler.java
│   │   │   │           │   │   ├── PlatformSyncException.java
│   │   │   │           │   │   ├── ResourceNotFoundException.java
│   │   │   │           │   │   └── ValidationException.java
│   │   │   │           │   ├── response/
│   │   │   │           │   │   ├── ApiResponse.java
│   │   │   │           │   │   └── PageResponse.java
│   │   │   │           │   └── util/
│   │   │   │           │       ├── DateUtils.java
│   │   │   │           │       └── ValidationUtils.java
│   │   │   │           ├── comparison/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   ├── ComparisonRequest.java
│   │   │   │           │   │   ├── ComparisonResponse.java
│   │   │   │           │   │   └── MetricComparison.java
│   │   │   │           │   ├── ComparisonController.java
│   │   │   │           │   ├── ComparisonService.java
│   │   │   │           │   ├── ConsistencyComparisonService.java
│   │   │   │           │   ├── ContestComparisonService.java
│   │   │   │           │   ├── GitHubComparisonService.java
│   │   │   │           │   └── PlatformComparisonService.java
│   │   │   │           ├── config/
│   │   │   │           │   ├── AsyncConfig.java
│   │   │   │           │   ├── CorsConfig.java
│   │   │   │           │   ├── HttpClientConfig.java
│   │   │   │           │   ├── MongoConfig.java
│   │   │   │           │   ├── SchedulerConfig.java
│   │   │   │           │   ├── SecurityConfig.java
│   │   │   │           │   └── SwaggerConfig.java
│   │   │   │           ├── contest/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── Contest.java
│   │   │   │           │   ├── ContestController.java
│   │   │   │           │   ├── ContestParticipation.java
│   │   │   │           │   ├── ContestRankingService.java
│   │   │   │           │   ├── ContestRepository.java
│   │   │   │           │   ├── ContestResult.java
│   │   │   │           │   ├── ContestResultRepository.java
│   │   │   │           │   ├── ContestScheduler.java
│   │   │   │           │   ├── ContestService.java
│   │   │   │           │   ├── ContestSyncService.java
│   │   │   │           │   └── ParticipationRepository.java
│   │   │   │           ├── department/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── Department.java
│   │   │   │           │   ├── DepartmentController.java
│   │   │   │           │   ├── DepartmentRepository.java
│   │   │   │           │   └── DepartmentService.java
│   │   │   │           ├── health/
│   │   │   │           │   ├── DatabaseHealthService.java
│   │   │   │           │   └── HealthController.java
│   │   │   │           ├── hod/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── HOD.java
│   │   │   │           │   ├── HODController.java
│   │   │   │           │   ├── HODDashboardService.java
│   │   │   │           │   ├── HODRepository.java
│   │   │   │           │   └── HODService.java
│   │   │   │           ├── integration/
│   │   │   │           │   ├── codechef/
│   │   │   │           │   │   ├── dto/
│   │   │   │           │   │   │   └── .gitkeep
│   │   │   │           │   │   ├── CodeChefAdapter.java
│   │   │   │           │   │   ├── CodeChefClient.java
│   │   │   │           │   │   └── CodeChefParser.java
│   │   │   │           │   ├── codeforces/
│   │   │   │           │   │   ├── dto/
│   │   │   │           │   │   │   └── .gitkeep
│   │   │   │           │   │   ├── CodeforcesAdapter.java
│   │   │   │           │   │   ├── CodeforcesClient.java
│   │   │   │           │   │   └── CodeforcesParser.java
│   │   │   │           │   ├── core/
│   │   │   │           │   │   ├── NormalizedActivity.java
│   │   │   │           │   │   ├── NormalizedContest.java
│   │   │   │           │   │   ├── NormalizedProfile.java
│   │   │   │           │   │   ├── PlatformAdapter.java
│   │   │   │           │   │   ├── PlatformAdapterFactory.java
│   │   │   │           │   │   ├── RateLimiter.java
│   │   │   │           │   │   └── RetryPolicy.java
│   │   │   │           │   ├── gfg/
│   │   │   │           │   │   ├── dto/
│   │   │   │           │   │   │   └── .gitkeep
│   │   │   │           │   │   ├── GFGAdapter.java
│   │   │   │           │   │   ├── GFGClient.java
│   │   │   │           │   │   └── GFGParser.java
│   │   │   │           │   ├── github/
│   │   │   │           │   │   ├── dto/
│   │   │   │           │   │   │   └── .gitkeep
│   │   │   │           │   │   ├── GitHubAdapter.java
│   │   │   │           │   │   ├── GitHubClient.java
│   │   │   │           │   │   └── GitHubParser.java
│   │   │   │           │   ├── hackerrank/
│   │   │   │           │   │   ├── dto/
│   │   │   │           │   │   │   └── .gitkeep
│   │   │   │           │   │   ├── HackerRankAdapter.java
│   │   │   │           │   │   ├── HackerRankClient.java
│   │   │   │           │   │   └── HackerRankParser.java
│   │   │   │           │   └── leetcode/
│   │   │   │           │       ├── dto/
│   │   │   │           │       │   └── .gitkeep
│   │   │   │           │       ├── LeetCodeAdapter.java
│   │   │   │           │       ├── LeetCodeClient.java
│   │   │   │           │       └── LeetCodeParser.java
│   │   │   │           ├── notification/
│   │   │   │           │   ├── EmailService.java
│   │   │   │           │   ├── Notification.java
│   │   │   │           │   ├── NotificationController.java
│   │   │   │           │   ├── NotificationPreference.java
│   │   │   │           │   ├── NotificationPreferenceRepository.java
│   │   │   │           │   ├── NotificationRepository.java
│   │   │   │           │   ├── NotificationService.java
│   │   │   │           │   └── NotificationType.java
│   │   │   │           ├── platform/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── PlatformAccount.java
│   │   │   │           │   ├── PlatformAccountRepository.java
│   │   │   │           │   ├── PlatformAccountService.java
│   │   │   │           │   ├── PlatformController.java
│   │   │   │           │   ├── PlatformSnapshot.java
│   │   │   │           │   ├── PlatformSnapshotRepository.java
│   │   │   │           │   ├── PlatformStatistics.java
│   │   │   │           │   ├── PlatformStatsRepository.java
│   │   │   │           │   ├── PlatformType.java
│   │   │   │           │   └── PlatformVerificationService.java
│   │   │   │           ├── ranking/
│   │   │   │           │   ├── configuration/
│   │   │   │           │   │   ├── RankingWeights.java
│   │   │   │           │   │   └── RankingWeightsRepository.java
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── engine/
│   │   │   │           │   │   ├── ConsistencyScoreCalculator.java
│   │   │   │           │   │   ├── ContestScoreCalculator.java
│   │   │   │           │   │   ├── GitHubScoreCalculator.java
│   │   │   │           │   │   ├── ProblemScoreCalculator.java
│   │   │   │           │   │   ├── RatingScoreCalculator.java
│   │   │   │           │   │   ├── ScoreNormalizer.java
│   │   │   │           │   │   ├── SkillScoreEngine.java
│   │   │   │           │   │   └── TieBreaker.java
│   │   │   │           │   ├── Ranking.java
│   │   │   │           │   ├── RankingController.java
│   │   │   │           │   ├── RankingHistory.java
│   │   │   │           │   ├── RankingHistoryRepository.java
│   │   │   │           │   ├── RankingRepository.java
│   │   │   │           │   ├── RankingScheduler.java
│   │   │   │           │   ├── RankingScope.java
│   │   │   │           │   ├── RankingService.java
│   │   │   │           │   ├── SkillScore.java
│   │   │   │           │   └── SkillScoreRepository.java
│   │   │   │           ├── report/
│   │   │   │           │   ├── CSVReportGenerator.java
│   │   │   │           │   ├── ExcelReportGenerator.java
│   │   │   │           │   ├── PDFReportGenerator.java
│   │   │   │           │   ├── ReportController.java
│   │   │   │           │   └── ReportService.java
│   │   │   │           ├── section/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── Section.java
│   │   │   │           │   ├── SectionController.java
│   │   │   │           │   ├── SectionRepository.java
│   │   │   │           │   └── SectionService.java
│   │   │   │           ├── security/
│   │   │   │           │   ├── AccessControlService.java
│   │   │   │           │   ├── AccessDeniedHandler.java
│   │   │   │           │   ├── AuthenticationEntryPoint.java
│   │   │   │           │   ├── CustomUserDetailsService.java
│   │   │   │           │   ├── JwtAuthenticationFilter.java
│   │   │   │           │   ├── JwtService.java
│   │   │   │           │   └── RequestGuardFilter.java
│   │   │   │           ├── student/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   ├── StudentDashboardResponse.java
│   │   │   │           │   │   ├── StudentProfileResponse.java
│   │   │   │           │   │   ├── StudentRequest.java
│   │   │   │           │   │   └── StudentResponse.java
│   │   │   │           │   ├── Student.java
│   │   │   │           │   ├── StudentController.java
│   │   │   │           │   ├── StudentDashboardService.java
│   │   │   │           │   ├── StudentMapper.java
│   │   │   │           │   ├── StudentRepository.java
│   │   │   │           │   └── StudentService.java
│   │   │   │           ├── sync/
│   │   │   │           │   ├── DataSyncService.java
│   │   │   │           │   ├── SyncController.java
│   │   │   │           │   ├── SyncJob.java
│   │   │   │           │   ├── SyncJobRepository.java
│   │   │   │           │   ├── SyncLog.java
│   │   │   │           │   ├── SyncLogRepository.java
│   │   │   │           │   ├── SyncRetryService.java
│   │   │   │           │   ├── SyncScheduler.java
│   │   │   │           │   └── SyncStatus.java
│   │   │   │           ├── user/
│   │   │   │           │   ├── dto/
│   │   │   │           │   │   └── .gitkeep
│   │   │   │           │   ├── Role.java
│   │   │   │           │   ├── User.java
│   │   │   │           │   ├── UserController.java
│   │   │   │           │   ├── UserRepository.java
│   │   │   │           │   ├── UserService.java
│   │   │   │           │   └── UserStatus.java
│   │   │   │           └── SkillBoardApplication.java
│   │   │   └── resources/
│   │   │       ├── templates/
│   │   │       │   └── email/
│   │   │       │       ├── contest-reminder.html
│   │   │       │       ├── password-reset.html
│   │   │       │       └── verification.html
│   │   │       ├── application-dev.yml
│   │   │       ├── application-prod.yml
│   │   │       └── application.yml
│   │   └── test/
│   │       ├── java/
│   │       │   └── com/
│   │       │       └── skillboard/
│   │       │           ├── admin/
│   │       │           │   └── .gitkeep
│   │       │           ├── analytics/
│   │       │           │   └── .gitkeep
│   │       │           ├── auth/
│   │       │           │   ├── .gitkeep
│   │       │           │   └── AuthServiceTest.java
│   │       │           ├── comparison/
│   │       │           │   └── .gitkeep
│   │       │           ├── contest/
│   │       │           │   └── .gitkeep
│   │       │           ├── health/
│   │       │           │   └── HealthControllerTest.java
│   │       │           ├── hod/
│   │       │           │   └── .gitkeep
│   │       │           ├── integration/
│   │       │           │   └── .gitkeep
│   │       │           ├── ranking/
│   │       │           │   └── .gitkeep
│   │       │           ├── security/
│   │       │           │   ├── .gitkeep
│   │       │           │   ├── JwtServiceTest.java
│   │       │           │   └── RoleAccessTest.java
│   │       │           ├── student/
│   │       │           │   └── .gitkeep
│   │       │           └── sync/
│   │       │               └── .gitkeep
│   │       └── resources/
│   │           ├── fixtures/
│   │           │   └── .gitkeep
│   │           ├── mockito-extensions/
│   │           │   └── org.mockito.plugins.MockMaker
│   │           └── application-test.yml
│   ├── .env.example
│   └── pom.xml
├── database/
│   ├── diagrams/
│   │   ├── .gitkeep
│   │   └── collection-relationships.md
│   ├── indexes/
│   │   ├── .gitkeep
│   │   └── create-indexes.js
│   ├── migrations/
│   │   ├── .gitkeep
│   │   └── README.md
│   ├── schemas/
│   │   ├── .gitkeep
│   │   ├── colleges.schema.json
│   │   ├── contests.schema.json
│   │   ├── departments.schema.json
│   │   ├── hods.schema.json
│   │   ├── platform-accounts.schema.json
│   │   ├── platform-statistics.schema.json
│   │   ├── rankings.schema.json
│   │   ├── refresh-tokens.schema.json
│   │   ├── sections.schema.json
│   │   ├── students.schema.json
│   │   └── users.schema.json
│   ├── scripts/
│   │   ├── .gitkeep
│   │   ├── initialize-database.js
│   │   ├── seed-database.js
│   │   └── validate-database.js
│   ├── seeds/
│   │   ├── .gitkeep
│   │   ├── colleges.json
│   │   ├── demo-hods.json
│   │   ├── demo-students.json
│   │   ├── departments.json
│   │   ├── ranking-weights.json
│   │   └── sections.json
│   └── README.md
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── AUTHENTICATION.md
│   ├── CONTEST_MANAGEMENT.md
│   ├── DATA_SYNC_STRATEGY.md
│   ├── DATABASE_DESIGN.md
│   ├── DEPLOYMENT_GUIDE.md
│   ├── DEVELOPMENT_ROADMAP.md
│   ├── FILE_STRUCTURE.md
│   ├── HEAD_TO_HEAD.md
│   ├── PHASE_01_SETUP.md
│   ├── PHASE_01_TEST_RESULTS.md
│   ├── PHASE_02_SETUP.md
│   ├── PHASE_02_TEST_RESULTS.md
│   ├── PLATFORM_INTEGRATIONS.md
│   ├── PRIVACY_POLICY.md
│   ├── PROJECT_OVERVIEW.md
│   ├── RANKING_ALGORITHM.md
│   ├── REQUIREMENTS.md
│   ├── ROLE_PERMISSIONS.md
│   ├── SECURITY.md
│   ├── SKILLSCORE_FORMULA.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── TESTING_GUIDE.md
│   └── UI_UX_GUIDELINES.md
├── frontend/
│   ├── public/
│   │   └── platforms/
│   │       └── .gitkeep
│   ├── src/
│   │   ├── assets/
│   │   │   ├── fonts/
│   │   │   │   └── .gitkeep
│   │   │   ├── icons/
│   │   │   │   └── .gitkeep
│   │   │   └── images/
│   │   │       └── .gitkeep
│   │   ├── components/
│   │   │   ├── charts/
│   │   │   │   ├── ActivityHeatmap.jsx
│   │   │   │   ├── BarChart.jsx
│   │   │   │   ├── DonutChart.jsx
│   │   │   │   ├── LineChart.jsx
│   │   │   │   ├── RadarChart.jsx
│   │   │   │   └── RatingGraph.jsx
│   │   │   ├── common/
│   │   │   │   ├── ConfirmDialog.jsx
│   │   │   │   ├── EmptyState.jsx
│   │   │   │   ├── ErrorBoundary.jsx
│   │   │   │   ├── ErrorState.jsx
│   │   │   │   ├── FilterBar.jsx
│   │   │   │   ├── Loader.jsx
│   │   │   │   ├── RoleDashboard.jsx
│   │   │   │   ├── SearchBar.jsx
│   │   │   │   ├── Skeleton.jsx
│   │   │   │   └── ThemeToggle.jsx
│   │   │   ├── navigation/
│   │   │   │   ├── Breadcrumbs.jsx
│   │   │   │   ├── MobileNavbar.jsx
│   │   │   │   ├── Navbar.jsx
│   │   │   │   ├── Sidebar.jsx
│   │   │   │   └── UserMenu.jsx
│   │   │   └── ui/
│   │   │       ├── Avatar.jsx
│   │   │       ├── Badge.jsx
│   │   │       ├── Button.jsx
│   │   │       ├── Card.jsx
│   │   │       ├── DataTable.jsx
│   │   │       ├── Input.jsx
│   │   │       ├── Modal.jsx
│   │   │       ├── Pagination.jsx
│   │   │       ├── Select.jsx
│   │   │       ├── Tabs.jsx
│   │   │       └── Tooltip.jsx
│   │   ├── constants/
│   │   │   ├── config.js
│   │   │   ├── navigation.js
│   │   │   ├── platforms.js
│   │   │   └── roles.js
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── ThemeContext.jsx
│   │   ├── features/
│   │   │   ├── admin/
│   │   │   │   ├── components/
│   │   │   │   │   ├── CollegeStats.jsx
│   │   │   │   │   ├── DepartmentOverview.jsx
│   │   │   │   │   ├── HODManagementTable.jsx
│   │   │   │   │   ├── ImportPreview.jsx
│   │   │   │   │   ├── RankingWeightEditor.jsx
│   │   │   │   │   ├── StudentManagementTable.jsx
│   │   │   │   │   └── SyncMonitor.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   ├── AcademicYears.jsx
│   │   │   │   │   ├── AdminDashboard.jsx
│   │   │   │   │   ├── AdminSettings.jsx
│   │   │   │   │   ├── AuditLogs.jsx
│   │   │   │   │   ├── BulkImportStudents.jsx
│   │   │   │   │   ├── CollegeAnalytics.jsx
│   │   │   │   │   ├── DataSyncManagement.jsx
│   │   │   │   │   ├── ManageDepartments.jsx
│   │   │   │   │   ├── ManageHODs.jsx
│   │   │   │   │   ├── ManageSections.jsx
│   │   │   │   │   ├── ManageStudents.jsx
│   │   │   │   │   ├── PlatformManagement.jsx
│   │   │   │   │   ├── RankingConfiguration.jsx
│   │   │   │   │   ├── Reports.jsx
│   │   │   │   │   └── SystemHealth.jsx
│   │   │   │   └── admin.api.js
│   │   │   ├── analytics/
│   │   │   │   ├── components/
│   │   │   │   │   ├── ConsistencyAnalysis.jsx
│   │   │   │   │   ├── MonthlyActivity.jsx
│   │   │   │   │   ├── PerformanceTrends.jsx
│   │   │   │   │   ├── PlatformDistribution.jsx
│   │   │   │   │   ├── ProgressGraph.jsx
│   │   │   │   │   ├── RatingHistory.jsx
│   │   │   │   │   └── WeeklyActivity.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   └── Analytics.jsx
│   │   │   │   └── analytics.api.js
│   │   │   ├── auth/
│   │   │   │   ├── components/
│   │   │   │   │   ├── LoginForm.jsx
│   │   │   │   │   └── RegisterForm.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   ├── AccountSettings.jsx
│   │   │   │   │   ├── ForgotPassword.jsx
│   │   │   │   │   ├── Login.jsx
│   │   │   │   │   ├── Register.jsx
│   │   │   │   │   ├── ResetPassword.jsx
│   │   │   │   │   └── VerifyEmail.jsx
│   │   │   │   ├── auth.api.js
│   │   │   │   └── auth.validation.js
│   │   │   ├── contests/
│   │   │   │   ├── components/
│   │   │   │   │   ├── ContestCalendar.jsx
│   │   │   │   │   ├── ContestCard.jsx
│   │   │   │   │   ├── ContestCountdown.jsx
│   │   │   │   │   ├── ContestParticipants.jsx
│   │   │   │   │   ├── ContestResults.jsx
│   │   │   │   │   ├── ParticipationStats.jsx
│   │   │   │   │   └── RatingChanges.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   ├── CompletedContests.jsx
│   │   │   │   │   ├── ContestDetails.jsx
│   │   │   │   │   ├── Contests.jsx
│   │   │   │   │   ├── MyContests.jsx
│   │   │   │   │   └── UpcomingContests.jsx
│   │   │   │   └── contests.api.js
│   │   │   ├── head-to-head/
│   │   │   │   ├── components/
│   │   │   │   │   ├── CodeChefComparison.jsx
│   │   │   │   │   ├── CodeforcesComparison.jsx
│   │   │   │   │   ├── ComparisonHeader.jsx
│   │   │   │   │   ├── ComparisonSummary.jsx
│   │   │   │   │   ├── ConsistencyComparison.jsx
│   │   │   │   │   ├── ContestComparison.jsx
│   │   │   │   │   ├── GitHubComparison.jsx
│   │   │   │   │   ├── LeetCodeComparison.jsx
│   │   │   │   │   ├── OverallComparison.jsx
│   │   │   │   │   ├── PlatformComparison.jsx
│   │   │   │   │   ├── RatingComparison.jsx
│   │   │   │   │   └── StudentSelector.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   └── HeadToHead.jsx
│   │   │   │   └── comparison.api.js
│   │   │   ├── hod/
│   │   │   │   ├── components/
│   │   │   │   │   ├── DepartmentStats.jsx
│   │   │   │   │   ├── InactiveStudents.jsx
│   │   │   │   │   ├── ReportExporter.jsx
│   │   │   │   │   ├── SectionComparison.jsx
│   │   │   │   │   ├── StudentPerformanceTable.jsx
│   │   │   │   │   └── TopPerformers.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   ├── ContestParticipation.jsx
│   │   │   │   │   ├── DepartmentAnalytics.jsx
│   │   │   │   │   ├── DepartmentLeaderboard.jsx
│   │   │   │   │   ├── DepartmentReports.jsx
│   │   │   │   │   ├── DepartmentStudents.jsx
│   │   │   │   │   ├── HODDashboard.jsx
│   │   │   │   │   ├── HODSettings.jsx
│   │   │   │   │   ├── Sections.jsx
│   │   │   │   │   └── StudentDetails.jsx
│   │   │   │   └── hod.api.js
│   │   │   ├── leaderboard/
│   │   │   │   ├── components/
│   │   │   │   │   ├── BranchLeaderboard.jsx
│   │   │   │   │   ├── CollegeLeaderboard.jsx
│   │   │   │   │   ├── ContestLeaderboard.jsx
│   │   │   │   │   ├── PlatformLeaderboard.jsx
│   │   │   │   │   ├── RankingFilters.jsx
│   │   │   │   │   ├── RankingTable.jsx
│   │   │   │   │   ├── RankMovement.jsx
│   │   │   │   │   ├── SectionLeaderboard.jsx
│   │   │   │   │   └── TopThreePodium.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   └── Leaderboard.jsx
│   │   │   │   └── leaderboard.api.js
│   │   │   ├── notifications/
│   │   │   │   ├── components/
│   │   │   │   │   ├── NotificationBell.jsx
│   │   │   │   │   ├── NotificationItem.jsx
│   │   │   │   │   └── NotificationPreferences.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   └── Notifications.jsx
│   │   │   │   └── notifications.api.js
│   │   │   ├── platforms/
│   │   │   │   ├── components/
│   │   │   │   │   ├── ConnectAccount.jsx
│   │   │   │   │   ├── PlatformCard.jsx
│   │   │   │   │   ├── PlatformStatistics.jsx
│   │   │   │   │   ├── ProblemDistribution.jsx
│   │   │   │   │   ├── SubmissionHistory.jsx
│   │   │   │   │   ├── SyncButton.jsx
│   │   │   │   │   ├── SyncStatus.jsx
│   │   │   │   │   └── VerifyAccount.jsx
│   │   │   │   ├── pages/
│   │   │   │   │   ├── CodeChef.jsx
│   │   │   │   │   ├── Codeforces.jsx
│   │   │   │   │   ├── CodingPlatforms.jsx
│   │   │   │   │   ├── GeeksforGeeks.jsx
│   │   │   │   │   ├── GitHub.jsx
│   │   │   │   │   ├── HackerRank.jsx
│   │   │   │   │   └── LeetCode.jsx
│   │   │   │   └── platforms.api.js
│   │   │   └── student/
│   │   │       ├── components/
│   │   │       │   ├── CodingActivity.jsx
│   │   │       │   ├── OverviewCards.jsx
│   │   │       │   ├── ProfileHeader.jsx
│   │   │       │   ├── RankSummary.jsx
│   │   │       │   ├── RecentContests.jsx
│   │   │       │   ├── SkillScoreCard.jsx
│   │   │       │   └── StreakCard.jsx
│   │   │       ├── pages/
│   │   │       │   ├── Dashboard.jsx
│   │   │       │   ├── EditProfile.jsx
│   │   │       │   ├── Profile.jsx
│   │   │       │   └── Settings.jsx
│   │   │       └── student.api.js
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   ├── useDebounce.js
│   │   │   ├── useMediaQuery.js
│   │   │   ├── usePagination.js
│   │   │   └── useTheme.js
│   │   ├── layouts/
│   │   │   ├── AdminLayout.jsx
│   │   │   ├── AuthLayout.jsx
│   │   │   ├── HODLayout.jsx
│   │   │   ├── PublicLayout.jsx
│   │   │   └── StudentLayout.jsx
│   │   ├── pages/
│   │   │   ├── AboutPage.jsx
│   │   │   ├── LandingPage.jsx
│   │   │   ├── NotFound.jsx
│   │   │   ├── PrivacyPolicy.jsx
│   │   │   ├── SystemStatus.jsx
│   │   │   ├── TermsPage.jsx
│   │   │   └── Unauthorized.jsx
│   │   ├── routes/
│   │   │   ├── AdminRoutes.jsx
│   │   │   ├── AppRoutes.jsx
│   │   │   ├── HODRoutes.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── PublicRoutes.jsx
│   │   │   ├── RoleBasedRoute.jsx
│   │   │   └── StudentRoutes.jsx
│   │   ├── services/
│   │   │   ├── apiClient.js
│   │   │   ├── queryClient.js
│   │   │   └── session.service.js
│   │   ├── styles/
│   │   │   ├── animations.css
│   │   │   ├── global.css
│   │   │   └── theme.css
│   │   ├── utils/
│   │   │   ├── errorHandler.js
│   │   │   ├── formatDate.js
│   │   │   ├── formatNumber.js
│   │   │   ├── permissions.js
│   │   │   └── validators.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── tests/
│   │   ├── .gitkeep
│   │   ├── apiClient.test.js
│   │   └── auth.test.js
│   ├── .env.example
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── vite.config.js
├── scripts/
│   ├── build-project.ps1
│   ├── run-tests.ps1
│   ├── seed-database.ps1
│   ├── setup.ps1
│   ├── start-backend.ps1
│   ├── start-frontend.ps1
│   ├── start-project.ps1
│   └── stop-project.ps1
├── tests/
│   ├── e2e/
│   │   ├── admin-dashboard.spec.js
│   │   ├── authentication.spec.js
│   │   ├── coding-platforms.spec.js
│   │   ├── contests.spec.js
│   │   ├── head-to-head.spec.js
│   │   ├── hod-dashboard.spec.js
│   │   ├── leaderboard.spec.js
│   │   ├── permissions.spec.js
│   │   └── student-dashboard.spec.js
│   ├── fixtures/
│   │   ├── contests.json
│   │   ├── platform-data.json
│   │   └── students.json
│   └── performance/
│       ├── dashboard-load.js
│       ├── data-sync-load.js
│       └── leaderboard-load.js
├── .env.example
├── .gitignore
├── CHANGELOG.md
└── README.md
```
