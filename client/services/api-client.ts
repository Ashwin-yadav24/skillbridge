/**
 * SkillBridge AI — API Client
 *
 * Thin wrapper around fetch that:
 *  - Prefixes the base API URL
 *  - Attaches the Clerk session token as Bearer
 *  - Returns typed JSON responses
 *  - Throws ApiError for non-2xx responses
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

async function request<T>(
  path: string,
  token: string | null,
  options: RequestOptions = {}
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
  const url = `${baseUrl}${path}`;

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> ?? {}),
  };

  const res = await fetch(url, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(res.status, (data as { message?: string }).message ?? res.statusText);
  }

  return data as T;
}

// ── Typed user shape returned by the API ──────────────────────────────────

export interface ApiUser {
  _id: string;
  clerkId: string;
  name: string;
  email: string;
  profileImage?: string;
  role: "student" | "admin";
  education: {
    qualification?: string;
    institution?: string;
    graduationYear?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface UpdateUserPayload {
  name?: string;
  education?: {
    qualification?: string;
    institution?: string;
    graduationYear?: number;
  };
}

// ── User endpoints ─────────────────────────────────────────────────────────

// ── Resume types ──────────────────────────────────────────────────────────

export interface ApiSkill {
  name: string;
  category: string;
  evidence: string;
}

export interface ApiEducation {
  qualification: string;
  institution: string;
  fieldOfStudy: string;
  graduationYear: number | null;
}

export interface ApiExperience {
  organization: string;
  designation: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
}

export interface ApiProject {
  name: string;
  description: string;
  technologies: string[];
  achievements: string[];
}

export interface ApiCertification {
  name: string;
  issuer: string;
  issueDate: string | null;
}

export interface ApiExtractedData {
  skills: ApiSkill[];
  education: ApiEducation[];
  experience: ApiExperience[];
  projects: ApiProject[];
  certifications: ApiCertification[];
}

export interface ApiResume {
  _id: string;
  userId: string;
  originalFileName: string;
  fileType: "pdf" | "docx";
  fileSize: number;
  status: "uploaded" | "processing" | "completed" | "failed";
  extractedData: ApiExtractedData | null;
  processingError: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Resume API helpers ────────────────────────────────────────────────────

export const resumesApi = {
  /** POST /api/resumes — upload a resume file */
  upload: async (token: string, file: File): Promise<{ success: boolean; data: ApiResume }> => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
    const formData = new FormData();
    formData.append("resume", file);

    const res = await fetch(`${baseUrl}/api/resumes`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    const data = await res.json().catch(() => ({})) as { success: boolean; data: ApiResume; message?: string };
    if (!res.ok) throw new ApiError(res.status, data.message ?? res.statusText);
    return data;
  },

  /** GET /api/resumes — list user's resumes */
  list: (token: string) =>
    request<{ success: boolean; data: ApiResume[] }>("/api/resumes", token),

  /** GET /api/resumes/:id */
  getById: (token: string, id: string) =>
    request<{ success: boolean; data: ApiResume }>(`/api/resumes/${id}`, token),

  /** DELETE /api/resumes/:id */
  delete: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/resumes/${id}`, token, {
      method: "DELETE",
    }),

  /** POST /api/resumes/:id/reprocess */
  reprocess: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/resumes/${id}/reprocess`, token, {
      method: "POST",
    }),
};

// ── Occupation types ───────────────────────────────────────────────────────

export interface ApiSector {
  _id: string;
  name: string;
  slug: string;
}

export interface ApiSchemeAssociation {
  schemeName: string;
  schemeCode?: string;
  evidenceUrl?: string;
  verified: boolean;
}

export interface ApiOccupationSource {
  name: string;
  url?: string;
  identifier?: string;
  importedAt?: string;
  verifiedAt?: string;
}

export interface ApiOccupation {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  sector: ApiSector | string;
  subSector?: string;
  qualificationCode?: string;
  qpCode?: string;
  qualificationTitle?: string;
  nsqfLevel?: number;
  qualificationCriteria?: string;
  minimumEducation?: string;
  relatedCourses: string[];
  schemeAssociations: ApiSchemeAssociation[];
  sourceInformation: ApiOccupationSource;
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  externalPortalName?: string;
  externalPortalUrl?: string;
  externalPortalType?: ExternalPortalType;
  externalSearchUrl?: string;
  externalLinkVerified?: boolean;
  externalLinkLastVerifiedAt?: string;
  resolvedPortal?: ResolvedOfficialPortal;
  lastVerifiedAt?: string;
  isActive: boolean;
  competencyCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiOccupationSkill {
  _id: string;
  occupationId: string;
  skillId: {
    _id: string;
    name: string;
    category: string;
    description?: string;
    normalizedName: string;
  };
  competencyDescription?: string;
  importanceWeight: number;
  proficiencyExpectation: "beginner" | "intermediate" | "advanced" | "expert";
  mandatory: boolean;
  sourceReference?: string;
}

export interface ApiPagination {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface OccupationListResponse {
  success: boolean;
  data: ApiOccupation[];
  pagination: ApiPagination;
}

// ── Occupation API helpers ─────────────────────────────────────────────────

export const occupationsApi = {
  /** GET /api/occupations — list with optional filters */
  list: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<OccupationListResponse>(`/api/occupations${qs}`, null);
  },

  /** GET /api/occupations/sectors — available sectors */
  getSectors: () =>
    request<{ success: boolean; data: ApiSector[] }>("/api/occupations/sectors", null),

  /** GET /api/occupations/:id — single occupation */
  getById: (id: string) =>
    request<{ success: boolean; data: ApiOccupation }>(`/api/occupations/${id}`, null),

  /** GET /api/occupations/:id/skills — competencies */
  getSkills: (id: string) =>
    request<{ success: boolean; data: ApiOccupationSkill[] }>(
      `/api/occupations/${id}/skills`,
      null
    ),
};

// ── Admin occupation API helpers ───────────────────────────────────────────

export const adminOccupationsApi = {
  list: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<OccupationListResponse>(`/api/admin/occupations${qs}`, token);
  },

  create: (token: string, body: Partial<ApiOccupation>) =>
    request<{ success: boolean; data: ApiOccupation }>("/api/admin/occupations", token, {
      method: "POST",
      body,
    }),

  update: (token: string, id: string, body: Partial<ApiOccupation>) =>
    request<{ success: boolean; data: ApiOccupation }>(
      `/api/admin/occupations/${id}`,
      token,
      { method: "PATCH", body }
    ),

  deactivate: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(
      `/api/admin/occupations/${id}`,
      token,
      { method: "DELETE" }
    ),

  import: async (
    token: string,
    file: File,
    preview = false
  ): Promise<{ success: boolean; dryRun: boolean; data: unknown }> => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
    const formData = new FormData();
    formData.append("file", file);
    const url = `${baseUrl}/api/admin/occupations/import${preview ? "?preview=true" : ""}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json().catch(() => ({})) as {
      success: boolean;
      dryRun: boolean;
      data: unknown;
      message?: string;
    };
    if (!res.ok) throw new ApiError(res.status, data.message ?? res.statusText);
    return data;
  },

  getImportHistory: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{ success: boolean; data: unknown[]; pagination: ApiPagination }>(
      `/api/admin/import-history${qs}`,
      token
    );
  },

  listSkills: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{ success: boolean; data: unknown[]; pagination: ApiPagination }>(
      `/api/admin/occupations/skills${qs}`,
      token
    );
  },

  mapSkill: (
    token: string,
    occupationId: string,
    body: {
      skillId: string;
      mandatory?: boolean;
      proficiencyExpectation?: string;
      importanceWeight?: number;
      competencyDescription?: string;
    }
  ) =>
    request<{ success: boolean; data: unknown }>(
      `/api/admin/occupations/${occupationId}/skills`,
      token,
      { method: "POST", body }
    ),
};

export interface ApiCompetencyResult {
  skillId: string;
  skillName: string;
  skillCategory: string;
  requiredCompetency: string;
  importanceWeight: number;
  mandatory: boolean;
  proficiencyExpectation: string;
  matchStatus: "MATCHED" | "PARTIAL" | "MISSING";
  matchValue: number;
  matchedResumeSkill: string | null;
  resumeEvidence: string | null;
  matchingMethod: "exact" | "synonym" | "partial_token" | "none";
  explanation: string;
}

export interface ApiSkillGapAnalysis {
  _id: string;
  userId: string;
  resumeId: string;
  occupationId: string;
  analysisStatus: "completed" | "failed";
  overallMatchScore: number;
  totalCompetencies: number;
  matchedCount: number;
  partialCount: number;
  missingCount: number;
  totalWeight: number;
  weightedScoreSum: number;
  competencyResults?: ApiCompetencyResult[];
  groupedCompetencies?: {
    matched: ApiCompetencyResult[];
    partial: ApiCompetencyResult[];
    missing: ApiCompetencyResult[];
  };
  confirmedSkillsSnapshot?: ApiSkill[];
  occupationSnapshot: {
    title: string;
    slug: string;
    sectorName: string;
    qpCode?: string;
    qualificationCode?: string;
    qualificationTitle?: string;
    nsqfLevel?: number;
    verificationStatus: string;
    sourceName?: string;
  };
  resumeSnapshot: {
    originalFileName: string;
    fileType: string;
  };
  scoringMethod: string;
  scoringExplanation: string;
  analyzedAt: string;
  createdAt: string;
  updatedAt: string;
}

export const analysisApi = {
  /** POST /api/analysis — run deterministic skill-gap analysis */
  create: (
    token: string,
    payload: {
      resumeId: string;
      occupationId: string;
      confirmedSkills?: ApiSkill[];
    }
  ) =>
    request<{ success: boolean; data: ApiSkillGapAnalysis }>("/api/analysis", token, {
      method: "POST",
      body: payload,
    }),

  /** GET /api/analysis — list authenticated user's analysis history */
  list: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{
      success: boolean;
      data: ApiSkillGapAnalysis[];
      pagination: ApiPagination;
    }>(`/api/analysis${qs}`, token);
  },

  /** GET /api/analysis/:id/report — fetch full historical report snapshot */
  getReport: (token: string, id: string) =>
    request<{ success: boolean; data: ApiSkillGapAnalysis }>(
      `/api/analysis/${id}/report`,
      token
    ),

  /** DELETE /api/analysis/:id — delete an analysis */
  delete: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/analysis/${id}`, token, {
      method: "DELETE",
    }),
};

// ── Phase 7: Course, Centre & Recommendation types ─────────────────────────

import type {
  ExternalPortalType,
  OfficialPortalConfig,
  ResolvedOfficialPortal,
} from "@/lib/official-portals";

export interface ApiCourse {
  _id: string;
  courseName: string;
  slug: string;
  description?: string;
  courseCode?: string;
  qualificationCode?: string;
  qpCode?: string;
  sector: ApiSector | string;
  nsqfLevel?: number;
  duration?: number;
  durationUnit: "hours" | "days" | "weeks" | "months";
  learningOutcomes: string[];
  skillsCovered: string[];
  eligibility?: string;
  certificationInformation?: string;
  schemeAssociations: ApiSchemeAssociation[];
  providerInformation?: { name: string; website?: string; accreditationId?: string };
  sourceInformation: ApiOccupationSource & { lastSyncedAt?: string };
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  externalPortalName?: string;
  externalPortalUrl?: string;
  externalPortalType?: ExternalPortalType;
  externalSearchUrl?: string;
  externalLinkVerified?: boolean;
  externalLinkLastVerifiedAt?: string;
  resolvedPortal?: ResolvedOfficialPortal;
  lastVerifiedAt?: string;
  lastUpdatedAt?: string;
  isActive: boolean;
  mappedSkills?: Array<{
    _id: string;
    skillId: { _id: string; name: string; category: string; normalizedName: string };
    learningOutcome?: string;
    coverageLevel: string;
  }>;
}

export interface ApiTrainingCentre {
  _id: string;
  centreName: string;
  centreCode?: string;
  description?: string;
  address?: string;
  city: string;
  district?: string;
  state: string;
  pinCode?: string;
  latitude?: number;
  longitude?: number;
  contactInformation?: {
    phone?: string;
    email?: string;
    website?: string;
    verified: boolean;
  };
  affiliatedSchemes: Array<{ schemeName: string; schemeCode?: string; verified: boolean }>;
  availableCourses: Array<ApiCourse | string>;
  availabilityStatus: "unknown" | "verified_open" | "verified_closed" | "demo";
  sourceInformation: ApiOccupationSource & { lastSyncedAt?: string };
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  externalPortalName?: string;
  externalPortalUrl?: string;
  externalPortalType?: ExternalPortalType;
  externalSearchUrl?: string;
  externalLinkVerified?: boolean;
  externalLinkLastVerifiedAt?: string;
  resolvedPortal?: ResolvedOfficialPortal;
  lastVerifiedAt?: string;
  lastUpdatedAt?: string;
  isActive: boolean;
}

export interface ApiRecommendedCourseItem {
  courseId: string;
  courseName: string;
  slug: string;
  sectorName: string;
  nsqfLevel?: number;
  duration?: number;
  durationUnit?: string;
  verificationStatus: string;
  pmkvyAssociated: boolean;
  relevanceScore: number;
  coveredMissingSkills: string[];
  coveredPartialSkills: string[];
  explanation: string;
}

export interface ApiCourseRecommendation {
  _id: string;
  userId: string;
  analysisId: string;
  occupationId: string;
  occupationTitle: string;
  missingSkills: string[];
  partialSkills: string[];
  recommendedCourses: ApiRecommendedCourseItem[];
  recommendationMethod: string;
  generatedAt: string;
}

export const coursesApi = {
  list: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{ success: boolean; data: ApiCourse[]; pagination: ApiPagination }>(
      `/api/courses${qs}`,
      null
    );
  },
  getSectors: () =>
    request<{ success: boolean; data: ApiSector[] }>("/api/courses/sectors", null),
  getPortals: () =>
    request<{ success: boolean; data: OfficialPortalConfig[] }>("/api/courses/portals", null),
  getById: (id: string) =>
    request<{ success: boolean; data: ApiCourse }>(`/api/courses/${id}`, null),
  getCentres: (id: string) =>
    request<{ success: boolean; data: ApiTrainingCentre[] }>(
      `/api/courses/${id}/centres`,
      null
    ),
};

export const centresApi = {
  list: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{
      success: boolean;
      data: ApiTrainingCentre[];
      pagination: ApiPagination;
    }>(`/api/centres${qs}`, null);
  },
  getById: (id: string) =>
    request<{ success: boolean; data: ApiTrainingCentre }>(`/api/centres/${id}`, null),
  getCourses: (id: string) =>
    request<{ success: boolean; data: ApiCourse[] }>(`/api/centres/${id}/courses`, null),
};

export const recommendationsApi = {
  generateForAnalysis: (token: string, analysisId: string, limit = 10) =>
    request<{ success: boolean; data: ApiCourseRecommendation }>(
      "/api/recommendations/courses",
      token,
      { method: "POST", body: { analysisId, limit } }
    ),
  list: (token: string) =>
    request<{ success: boolean; data: ApiCourseRecommendation[] }>(
      "/api/recommendations/courses",
      token
    ),
  getById: (token: string, id: string) =>
    request<{ success: boolean; data: ApiCourseRecommendation }>(
      `/api/recommendations/courses/${id}`,
      token
    ),
};

export const adminCoursesApi = {
  list: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{ success: boolean; data: ApiCourse[]; pagination: ApiPagination }>(
      `/api/admin/courses${qs}`,
      token
    );
  },
  create: (token: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiCourse }>("/api/admin/courses", token, {
      method: "POST",
      body,
    }),
  update: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiCourse }>(`/api/admin/courses/${id}`, token, {
      method: "PATCH",
      body,
    }),
  updatePortalLink: (
    token: string,
    id: string,
    body: {
      externalPortalType: ExternalPortalType;
      externalPortalName?: string;
      externalPortalUrl?: string;
      externalSearchUrl?: string;
      externalLinkVerified: boolean;
    }
  ) =>
    request<{ success: boolean; data: ApiCourse }>(`/api/admin/courses/${id}/portal`, token, {
      method: "PATCH",
      body,
    }),
  deactivate: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/admin/courses/${id}`, token, {
      method: "DELETE",
    }),
  import: async (token: string, file: File, preview = false) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(
      `${baseUrl}/api/admin/courses/import${preview ? "?preview=true" : ""}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, (data as { message?: string }).message ?? res.statusText);
    return data as { success: boolean; dryRun: boolean; data: unknown };
  },
};

export const adminCentresApi = {
  list: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{
      success: boolean;
      data: ApiTrainingCentre[];
      pagination: ApiPagination;
    }>(`/api/admin/centres${qs}`, token);
  },
  create: (token: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiTrainingCentre }>("/api/admin/centres", token, {
      method: "POST",
      body,
    }),
  update: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiTrainingCentre }>(
      `/api/admin/centres/${id}`,
      token,
      { method: "PATCH", body }
    ),
  deactivate: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/admin/centres/${id}`, token, {
      method: "DELETE",
    }),
  import: async (token: string, file: File, preview = false) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(
      `${baseUrl}/api/admin/centres/import${preview ? "?preview=true" : ""}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, (data as { message?: string }).message ?? res.statusText);
    return data as { success: boolean; dryRun: boolean; data: unknown };
  },
};

// ── Phase 8: Career Recommendation & Roadmap types ─────────────────────────

export interface ApiCareerRecommendedCourse {
  courseId: string;
  courseName: string;
  slug: string;
  sectorName: string;
  verificationStatus: string;
  sourceName: string;
  pmkvyAssociated: boolean;
  recommendationScore: number;
  skillsCovered: string[];
  skillsNotCovered: string[];
  reason: string;
  centreReferences: Array<{
    centreId: string;
    centreName: string;
    city: string;
    state: string;
  }>;
}

export interface ApiCareerRecommendation {
  _id: string;
  userId: string;
  analysisId: string;
  occupationId: string;
  occupationTitle: string;
  recommendedCourses: ApiCareerRecommendedCourse[];
  recommendedSkills: string[];
  recommendationReasons: string[];
  aiGuidanceSummary?: string;
  aiExplanationStatus: "generated" | "fallback";
  recommendationScore: number;
  scoringMethod: string;
  generatedAt: string;
}

export interface ApiRoadmapStage {
  _id: string;
  stageNumber: number;
  title: string;
  description: string;
  skills: string[];
  recommendedCourses: Array<{
    courseId: string;
    courseName: string;
    verificationStatus: string;
  }>;
  practicalTasks: Array<{ title: string; completed: boolean }>;
  milestones: string[];
  estimatedDuration: string;
  completionStatus: "pending" | "in_progress" | "completed";
}

export interface ApiCareerRoadmap {
  _id: string;
  userId: string;
  analysisId: string;
  occupationId: string;
  occupationTitle: string;
  careerGoal: string;
  currentMatchScore: number;
  stages: ApiRoadmapStage[];
  estimatedDuration: string;
  durationDisclaimer: string;
  completionCriteria: string;
  status: "active" | "completed" | "archived";
  generatedBy: "gemini+deterministic" | "deterministic-fallback";
  createdAt: string;
  updatedAt: string;
}

export const careerRecommendationsApi = {
  generate: (token: string, payload: { analysisId?: string; limit?: number } = {}) =>
    request<{ success: boolean; data: ApiCareerRecommendation }>(
      "/api/recommendations/career",
      token,
      { method: "POST", body: payload }
    ),
  list: (token: string) =>
    request<{ success: boolean; data: ApiCareerRecommendation[] }>(
      "/api/recommendations/career",
      token
    ),
  getById: (token: string, id: string) =>
    request<{ success: boolean; data: ApiCareerRecommendation }>(
      `/api/recommendations/career/${id}`,
      token
    ),
};

export const roadmapsApi = {
  generate: (token: string, payload: { analysisId?: string; careerGoal?: string } = {}) =>
    request<{ success: boolean; data: ApiCareerRoadmap }>("/api/roadmaps/generate", token, {
      method: "POST",
      body: payload,
    }),
  list: (token: string) =>
    request<{ success: boolean; data: ApiCareerRoadmap[] }>("/api/roadmaps", token),
  getById: (token: string, id: string) =>
    request<{ success: boolean; data: ApiCareerRoadmap }>(`/api/roadmaps/${id}`, token),
  updateStage: (
    token: string,
    roadmapId: string,
    stageId: string,
    body: {
      completionStatus?: "pending" | "in_progress" | "completed";
      taskIndex?: number;
      taskCompleted?: boolean;
    }
  ) =>
    request<{ success: boolean; data: ApiCareerRoadmap }>(
      `/api/roadmaps/${roadmapId}/stages/${stageId}`,
      token,
      { method: "PATCH", body }
    ),
  updateStatus: (
    token: string,
    roadmapId: string,
    status: "active" | "completed" | "archived"
  ) =>
    request<{ success: boolean; data: ApiCareerRoadmap }>(
      `/api/roadmaps/${roadmapId}/status`,
      token,
      { method: "PATCH", body: { status } }
    ),
  delete: (token: string, roadmapId: string) =>
    request<{ success: boolean; message: string }>(`/api/roadmaps/${roadmapId}`, token, {
      method: "DELETE",
    }),
};

// ── Phase 9: Semantic Search & AI Assistant types ──────────────────────────

export interface ApiSourceReference {
  title: string;
  url?: string;
  category: string;
  verificationStatus: string;
  referenceId?: string;
}

export interface ApiChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  sourceReferences: ApiSourceReference[];
  metadata?: {
    retrievalMethod?: string;
    chunksUsed?: number;
    grounded?: boolean;
    aiStatus?: "generated" | "fallback" | "insufficient_evidence";
  };
}

export interface ApiChatConversation {
  _id: string;
  userId: string;
  title: string;
  messages: ApiChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ApiSemanticHit {
  chunkId: string;
  documentId: string;
  sourceTitle: string;
  sourceUrl?: string;
  officialIdentifier?: string;
  category: string;
  verificationStatus: string;
  referenceId?: string;
  referenceModel?: string;
  sectorName?: string;
  nsqfLevel?: number;
  qualificationCode?: string;
  content: string;
  relevanceScore: number;
  retrievalMethod: "vector_cosine" | "keyword_fallback";
}

export const assistantApi = {
  chat: (token: string, payload: { conversationId?: string; message: string }) =>
    request<{
      success: boolean;
      data: {
        conversationId: string;
        title: string;
        reply: ApiChatMessage;
        conversation: ApiChatConversation;
      };
    }>("/api/assistant/chat", token, { method: "POST", body: payload }),

  listConversations: (token: string) =>
    request<{
      success: boolean;
      data: Array<{ _id: string; title: string; createdAt: string; updatedAt: string }>;
      pagination: ApiPagination;
    }>("/api/assistant/conversations", token),

  getConversation: (token: string, id: string) =>
    request<{ success: boolean; data: ApiChatConversation }>(
      `/api/assistant/conversations/${id}`,
      token
    ),

  renameConversation: (token: string, id: string, title: string) =>
    request<{ success: boolean; data: ApiChatConversation }>(
      `/api/assistant/conversations/${id}`,
      token,
      { method: "PATCH", body: { title } }
    ),

  deleteConversation: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(
      `/api/assistant/conversations/${id}`,
      token,
      { method: "DELETE" }
    ),
};

export const semanticSearchApi = {
  search: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<{
      success: boolean;
      retrievalMethod: string;
      data: ApiSemanticHit[];
    }>(`/api/search?${qs}`, null);
  },
  searchOccupations: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<{
      success: boolean;
      retrievalMethod: string;
      data: ApiSemanticHit[];
    }>(`/api/search/occupations?${qs}`, null);
  },
  searchCourses: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<{
      success: boolean;
      retrievalMethod: string;
      data: ApiSemanticHit[];
    }>(`/api/search/courses?${qs}`, null);
  },
};

// ── Phase 10: Progress, Projects & Notifications types ─────────────────────

export interface ApiStudentSkillProgress {
  _id: string;
  userId: string;
  skillName: string;
  normalizedSkillName: string;
  occupationId?: { _id: string; title: string; slug: string } | string | null;
  proficiencyLevel: "Beginner" | "Intermediate" | "Advanced";
  previousProficiencyLevel?: "Beginner" | "Intermediate" | "Advanced";
  learningStatus: "Not Started" | "Learning" | "Practiced" | "Completed";
  evidenceReferences: string[];
  verificationStatus: "student_reported" | "verified";
  createdAt: string;
  updatedAt: string;
}

export interface ApiCourseProgress {
  _id: string;
  userId: string;
  courseId: {
    _id: string;
    courseName: string;
    slug: string;
    skillsCovered: string[];
    duration?: number;
    durationUnit?: string;
    verificationStatus: string;
  };
  status: "saved" | "in_progress" | "completed";
  progressPercentage: number;
  startedAt?: string;
  completedAt?: string;
  completionEvidence?: { note?: string; certificateUrl?: string };
  verificationStatus: "student_reported" | "verified";
  createdAt: string;
  updatedAt: string;
}

export interface ApiStudentProject {
  _id: string;
  userId: string;
  title: string;
  description?: string;
  technologies: string[];
  relatedSkills: string[];
  githubUrl?: string;
  liveUrl?: string;
  status: "planned" | "in_progress" | "completed";
  startDate?: string;
  completionDate?: string;
  evidence?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiProgressActivity {
  _id: string;
  activityType: string;
  title: string;
  description?: string;
  createdAt: string;
}

export interface ApiAnalysisComparison {
  occupationId: string;
  occupationTitle: string;
  previousAnalysisId: string | null;
  currentAnalysisId: string;
  previousScore: number | null;
  currentScore: number;
  scoreDifference: number | null;
  newlyMatchedSkills: string[];
  improvedSkills: string[];
  unchangedSkills: string[];
  stillMissingSkills: string[];
  scoringMethodChanged: boolean;
  catalogueCompetenciesChanged: boolean;
  history: Array<{
    analysisId: string;
    score: number;
    matchedCount: number;
    partialCount: number;
    missingCount: number;
    analyzedAt: string;
  }>;
}

export interface ApiProgressOverview {
  summary: {
    overallLearningProgressPct: number;
    totalSkillsTracked: number;
    skillsCompletedOrPracticed: number;
    totalCoursesTracked: number;
    coursesCompleted: number;
    totalProjects: number;
    projectsCompleted: number;
    roadmapCompletionPct: number;
    currentSkillMatchScore: number | null;
    previousSkillMatchScore: number | null;
    latestOccupationId: string | null;
    latestOccupationTitle: string | null;
  };
  analytics: {
    scoreHistory: Array<{ date: string; score: number; occupation: string }>;
    skillStatusBreakdown: Array<{ status: string; count: number }>;
  };
  upcomingMilestones: Array<{
    roadmapId: string;
    occupationTitle: string;
    stageTitle: string;
    milestone: string;
    status: string;
  }>;
  recentActivities: ApiProgressActivity[];
}

export interface ApiNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export const progressApi = {
  getOverview: (token: string) =>
    request<{ success: boolean; data: ApiProgressOverview }>(
      "/api/progress/overview",
      token
    ),
  getActivity: (token: string) =>
    request<{ success: boolean; data: ApiProgressActivity[] }>(
      "/api/progress/activity",
      token
    ),

  listSkills: (token: string) =>
    request<{ success: boolean; data: ApiStudentSkillProgress[] }>(
      "/api/progress/skills",
      token
    ),
  createSkill: (
    token: string,
    body: {
      skillName: string;
      occupationId?: string;
      proficiencyLevel?: string;
      learningStatus?: string;
      evidenceReferences?: string[];
    }
  ) =>
    request<{ success: boolean; data: ApiStudentSkillProgress }>(
      "/api/progress/skills",
      token,
      { method: "POST", body }
    ),
  updateSkill: (
    token: string,
    id: string,
    body: {
      proficiencyLevel?: string;
      learningStatus?: string;
      evidenceReferences?: string[];
    }
  ) =>
    request<{ success: boolean; data: ApiStudentSkillProgress }>(
      `/api/progress/skills/${id}`,
      token,
      { method: "PATCH", body }
    ),
  deleteSkill: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(
      `/api/progress/skills/${id}`,
      token,
      { method: "DELETE" }
    ),

  listCourses: (token: string) =>
    request<{ success: boolean; data: ApiCourseProgress[] }>(
      "/api/progress/courses",
      token
    ),
  createCourse: (
    token: string,
    body: {
      courseId: string;
      status?: string;
      progressPercentage?: number;
      completionEvidence?: { note?: string; certificateUrl?: string };
    }
  ) =>
    request<{ success: boolean; data: ApiCourseProgress }>(
      "/api/progress/courses",
      token,
      { method: "POST", body }
    ),
  updateCourse: (
    token: string,
    id: string,
    body: {
      status?: string;
      progressPercentage?: number;
      completionEvidence?: { note?: string; certificateUrl?: string };
    }
  ) =>
    request<{ success: boolean; data: ApiCourseProgress }>(
      `/api/progress/courses/${id}`,
      token,
      { method: "PATCH", body }
    ),

  reassess: (token: string, occupationId: string) =>
    request<{
      success: boolean;
      data: {
        analysis: ApiSkillGapAnalysis;
        comparison: ApiAnalysisComparison | null;
      };
    }>("/api/progress/reassess", token, {
      method: "POST",
      body: { occupationId },
    }),

  getComparison: (token: string, occupationId: string) =>
    request<{ success: boolean; data: ApiAnalysisComparison | null }>(
      `/api/progress/comparison/${occupationId}`,
      token
    ),
};

export const projectsApi = {
  list: (token: string) =>
    request<{ success: boolean; data: ApiStudentProject[] }>("/api/projects", token),
  create: (token: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiStudentProject }>("/api/projects", token, {
      method: "POST",
      body,
    }),
  update: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiStudentProject }>(
      `/api/projects/${id}`,
      token,
      { method: "PATCH", body }
    ),
  delete: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/projects/${id}`, token, {
      method: "DELETE",
    }),
};

export const notificationsApi = {
  list: (token: string) =>
    request<{ success: boolean; unreadCount: number; data: ApiNotification[] }>(
      "/api/notifications",
      token
    ),
  markRead: (token: string, id: string) =>
    request<{ success: boolean; data: ApiNotification }>(
      `/api/notifications/${id}/read`,
      token,
      { method: "PATCH" }
    ),
  markAllRead: (token: string) =>
    request<{ success: boolean; message: string }>(
      "/api/notifications/read-all",
      token,
      { method: "PATCH" }
    ),
};

export const usersApi = {
  /** GET /api/users/me — fetch the signed-in user's profile */
  getMe: (token: string) =>
    request<{ success: boolean; data: ApiUser }>("/api/users/me", token),

  /** PATCH /api/users/me — update permitted profile fields */
  updateMe: (token: string, payload: UpdateUserPayload) =>
    request<{ success: boolean; data: ApiUser }>("/api/users/me", token, {
      method: "PATCH",
      body: payload,
    }),
};

// ── Phase 11: Admin Management Types & APIs ───────────────────────────────

export interface ApiAdminOverview {
  counts: {
    totalStudents: number;
    suspendedStudents: number;
    totalOccupations: number;
    totalSkills: number;
    totalCourses: number;
    totalCentres: number;
    totalAnalyses: number;
    totalRoadmaps: number;
    totalKnowledgeDocs: number;
    totalKnowledgeChunks: number;
  };
  recentImports: Array<{
    _id: string;
    targetType: string;
    fileName?: string;
    sourceName?: string;
    totalRecords: number;
    insertedCount: number;
    updatedCount: number;
    failedCount: number;
    dryRun: boolean;
    createdAt: string;
  }>;
  recentActivities: Array<{
    _id: string;
    activityType: string;
    title: string;
    description?: string;
    createdAt: string;
  }>;
}

export interface ApiAdminStudent {
  _id: string;
  name: string;
  email: string;
  accountStatus: "active" | "suspended";
  education?: { qualification?: string; institution?: string; graduationYear?: number };
  createdAt: string;
  activitySummary: { analysesCount: number; roadmapsCount: number };
}

export interface ApiAdminSkill {
  _id: string;
  name: string;
  normalizedName: string;
  category: string;
  description?: string;
  synonyms: string[];
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  sourceInformation?: { name?: string };
}

export interface ApiKnowledgeDocument {
  _id: string;
  title: string;
  sourceUrl?: string;
  officialIdentifier?: string;
  category: string;
  verificationStatus: string;
  ingestionStatus: string;
  chunkCount: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export const adminOverviewApi = {
  getOverview: (token: string) =>
    request<{ success: boolean; data: ApiAdminOverview }>("/api/admin/overview", token),
};

export const adminStudentsApi = {
  list: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{ success: boolean; data: ApiAdminStudent[]; pagination: ApiPagination }>(
      `/api/admin/students${qs}`,
      token
    );
  },
  updateStatus: (token: string, id: string, accountStatus: "active" | "suspended") =>
    request<{ success: boolean; data: { _id: string; accountStatus: string } }>(
      `/api/admin/students/${id}/status`,
      token,
      { method: "PATCH", body: { accountStatus } }
    ),
};

export const adminSkillsApi = {
  list: (token: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{ success: boolean; data: ApiAdminSkill[]; pagination: ApiPagination }>(
      `/api/admin/skills${qs}`,
      token
    );
  },
  create: (token: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiAdminSkill }>("/api/admin/skills", token, {
      method: "POST",
      body,
    }),
  update: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiAdminSkill }>(`/api/admin/skills/${id}`, token, {
      method: "PATCH",
      body,
    }),
  delete: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/admin/skills/${id}`, token, {
      method: "DELETE",
    }),
};

export const adminKnowledgeApi = {
  list: (token: string) =>
    request<{ success: boolean; data: ApiKnowledgeDocument[] }>("/api/admin/knowledge", token),
  ingest: async (token: string, formData: FormData) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
    const res = await fetch(`${baseUrl}/api/admin/knowledge/ingest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, (data as { message?: string }).message ?? res.statusText);
    return data as { success: boolean; data: ApiKnowledgeDocument };
  },
  reindex: (token: string, id: string) =>
    request<{ success: boolean; data: ApiKnowledgeDocument }>(
      `/api/admin/knowledge/${id}/reindex`,
      token,
      { method: "POST" }
    ),
  delete: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(`/api/admin/knowledge/${id}`, token, {
      method: "DELETE",
    }),
};

// ── Verified Official Opportunities ─────────────────────────────────────────

export interface ApiOfficialOpportunity {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  occupationId?: { _id: string; title: string; qpCode?: string; nsqfLevel?: number } | string;
  occupationTitle?: string;
  sector: string;
  qualificationId?: string;
  requiredSkills: string[];
  nsqfLevel?: number;
  duration?: string;
  eligibility?: string;
  enrolmentStatus: "open" | "closed" | "upcoming" | "unknown";
  applicationDeadline?: string;
  trainingProvider?: string;
  officialSource: string;
  officialUrl: string;
  sourceType: "direct_opportunity" | "portal_discovery";
  pmkvyAssociated: boolean;
  verificationStatus: "verified" | "pending" | "expired" | "unverified";
  lastVerifiedAt: string;
  isActive: boolean;
}

export const officialOpportunitiesApi = {
  list: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{
      success: boolean;
      data: ApiOfficialOpportunity[];
      sectors: string[];
      pagination: ApiPagination;
    }>(`/api/opportunities${qs}`, null);
  },
  listOpen: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request<{
      success: boolean;
      data: ApiOfficialOpportunity[];
      pagination: ApiPagination;
    }>(`/api/opportunities/open${qs}`, null);
  },
  getById: (id: string) =>
    request<{ success: boolean; data: ApiOfficialOpportunity }>(
      `/api/opportunities/${id}`,
      null
    ),
};

export const adminOpportunitiesApi = {
  create: (token: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiOfficialOpportunity }>(
      "/api/admin/opportunities",
      token,
      { method: "POST", body }
    ),
  update: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ success: boolean; data: ApiOfficialOpportunity }>(
      `/api/admin/opportunities/${id}`,
      token,
      { method: "PATCH", body }
    ),
  deactivate: (token: string, id: string) =>
    request<{ success: boolean; message: string }>(
      `/api/admin/opportunities/${id}`,
      token,
      { method: "DELETE" }
    ),
};

// ── Website Guide Assistant (Floating Chatbot + Voice Assistant) ───────────

export interface ApiWebsiteGuideStatus {
  ready: boolean;
  aiConfigured: boolean;
  knowledgeBasePages: number;
}

export interface ApiWebsiteGuideResponse {
  answer: string;
  suggestedActions: Array<{ label: string; route: string }>;
  relatedPages: Array<{ title: string; route: string }>;
  mode: "gemini" | "fallback";
  conversationId: string;
}

export const websiteAssistantApi = {
  status: () =>
    request<{ success: boolean; data: ApiWebsiteGuideStatus }>(
      "/api/website-assistant/status",
      null
    ),
  chat: (
    payload: {
      message: string;
      currentPage: string;
      conversationId?: string;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
    },
    token?: string | null
  ) =>
    request<{ success: boolean; data: ApiWebsiteGuideResponse }>(
      "/api/website-assistant/chat",
      token ?? null,
      { method: "POST", body: payload }
    ),
};

// ── Feedback Submission (Resend Direct Email Notification) ─────────────────

export type FeedbackCategory =
  | "General Feedback"
  | "Bug Report"
  | "Feature Request"
  | "Career Guidance"
  | "UI / UX";

export interface FeedbackSubmitPayload {
  name: string;
  email: string;
  category: FeedbackCategory;
  rating: number;
  message: string;
  website?: string;
}

export const feedbackApi = {
  submit: (payload: FeedbackSubmitPayload, token?: string | null) =>
    request<{
      success: boolean;
      message: string;
      data?: { id: string; emailStatus: "sent" | "failed" };
    }>("/api/feedback", token ?? null, { method: "POST", body: payload }),
};
