// Optional mongosh script. Use only after connecting to your SkillBoard database.
// Spring Data creates the same declared indexes automatically at startup.
// This does not delete or modify existing records.
db.users.createIndex({ email: 1 }, { unique: true, name: "email" });
db.refresh_tokens.createIndex({ userId: 1 }, { name: "userId" });
db.refresh_tokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "expiresAt" });
db.student_profiles.createIndex({ userId: 1 }, { unique: true, name: "userId" });
db.student_profiles.createIndex({ rollNumber: 1 }, { name: "rollNumber" });
db.student_profiles.createIndex({ branch: 1, section: 1, skillScore: -1 }, { name: "branch_section_score" });
