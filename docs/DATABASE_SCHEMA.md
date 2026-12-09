# SkillBridge AI — Database Schema Documentation

SkillBridge AI uses **MongoDB Atlas** via **Mongoose** across 19 collections.

## Entity Relationship Overview

```mermaid
erDiagram
    User ||--o{ Resume : uploads
    User ||--o{ SkillGapAnalysis : runs
    User ||--o{ CareerRoadmap : owns
    User ||--o{ ChatConversation : chats
    User ||--o{ StudentSkillProgress : tracks
    User ||--o{ CourseProgress : tracks
    User ||--o{ StudentProject : builds

    Sector ||--o{ Occupation : categorizes
    Sector ||--o{ Course : categorizes
    Occupation ||--o{ OccupationSkill : requires
    Skill ||--o{ OccupationSkill : mapped_to
    Course ||--o{ CourseSkill : teaches
    Skill ||--o{ CourseSkill : covered_by
    TrainingCentre }o--o{ Course : offers

    SkillGapAnalysis }o--|| Occupation : evaluates
    SkillGapAnalysis }o--|| Resume : uses
    CourseRecommendation }o--|| SkillGapAnalysis : recommends_for
    CareerRecommendation }o--|| SkillGapAnalysis : explains
    CareerRoadmap }o--|| SkillGapAnalysis : plans_from

    KnowledgeDocument ||--o{ KnowledgeChunk : splits_into
```

## Collections Summary

| Model | Key Fields & Relationships |
|---|---|
| `User` | `clerkId` (unique), `email` (unique), `name`, `role` (`student` \| `admin`), `accountStatus` (`active` \| `suspended`), `education` |
| `Resume` | `userId`, `fileName`, `mimeType`, `status`, `extractedText`, `parsedData` (skills, education, experience, projects) |
| `Sector` | `name`, `slug` (unique), `description`, `isActive` |
| `Skill` | `name`, `normalizedName` (unique), `category`, `synonyms[]`, `verificationStatus`, `sourceInformation` |
| `Occupation` | `title`, `slug` (unique), `sector`, `qpCode`, `qualificationCode`, `nsqfLevel`, `schemeAssociations[]`, `verificationStatus` |
| `OccupationSkill` | `occupationId` -> `Occupation`, `skillId` -> `Skill`, `importanceWeight`, `proficiencyExpectation`, `mandatory` |
| `Course` | `courseName`, `slug` (unique), `sector`, `nsqfLevel`, `duration`, `skillsCovered[]`, `externalPortalType`, `externalPortalUrl`, `externalLinkVerified` |
| `CourseSkill` | `courseId` -> `Course`, `skillId` -> `Skill`, `learningOutcome`, `coverageLevel` |
| `TrainingCentre` | `centreName`, `city`, `district`, `state`, `pinCode`, `latitude`, `longitude`, `availableCourses[]`, `availabilityStatus`, `verificationStatus` |
| `SkillGapAnalysis` | `userId`, `resumeId`, `occupationId`, `overallMatchScore`, `competencyResults[]` (immutable snapshot), `scoringMethod` |
| `CourseRecommendation` | `userId`, `analysisId`, `occupationId`, `missingSkills[]`, `recommendedCourses[]` |
| `CareerRecommendation` | `userId`, `analysisId`, `occupationId`, `recommendedCourses[]`, `recommendationReasons[]`, `recommendationScore` |
| `CareerRoadmap` | `userId`, `analysisId`, `occupationId`, `careerGoal`, `stages[]`, `estimatedDuration`, `status` |
| `KnowledgeDocument` | `title`, `category`, `sourceUrl`, `ingestionStatus`, `chunkCount`, `errorMessage` |
| `KnowledgeChunk` | `documentId` -> `KnowledgeDocument`, `content`, `embedding[]`, `pageNumber`, `category` |
| `ChatConversation` | `userId`, `title`, `messages[]` (`role`, `content`, `sourceReferences[]`, `timestamp`) |
| `StudentSkillProgress` | `userId`, `skillId`, `occupationId`, `proficiencyLevel`, `learningStatus`, `verificationStatus` |
| `CourseProgress` | `userId`, `courseId`, `status`, `progressPercentage`, `verificationStatus` |
| `StudentProject` | `userId`, `title`, `technologies[]`, `relatedSkills[]`, `githubUrl`, `liveUrl`, `status` |
| `ProgressActivity` / `Notification` / `ImportHistory` | Activity logs, deduplicated in-app reminders, and CSV/JSON/Excel import audit logs |
