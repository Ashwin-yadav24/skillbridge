/**
 * SkillBridge AI — Grounded Website Knowledge Base
 *
 * Documents ONLY actual implemented routes, limits, and workflows in SkillBridge AI.
 * Kept strictly separate from official PMKVY government policy.
 */

export interface WebsitePageDoc {
  route: string;
  title: string;
  category: "public" | "student" | "admin";
  purpose: string;
  whatYouCanDo: string[];
  howToUse: string[];
  requiredInfo: string;
  nextStep: string;
  keywords: string[];
}

export const WEBSITE_KNOWLEDGE_BASE: WebsitePageDoc[] = [
  {
    route: "/",
    title: "Home Page",
    category: "public",
    purpose: "Introduces SkillBridge AI's resume parsing, deterministic skill-gap analysis, course discovery, and official portal redirection.",
    whatYouCanDo: [
      "Explore features, how-it-works steps, and FAQ",
      "Toggle light/dark mode",
      "Sign in or create an account via Google, GitHub, or email",
    ],
    howToUse: [
      "Click 'Explore Opportunities' to browse skilling programmes",
      "Click 'Analyze My Resume' or 'Sign In' to start your personalized workflow",
    ],
    requiredInfo: "No account required to view the home page.",
    nextStep: "Sign up or sign in, then upload your resume.",
    keywords: ["home", "skillbridge", "what is", "start", "tour", "landing"],
  },
  {
    route: "/sign-in",
    title: "Sign In",
    category: "public",
    purpose: "Authenticate into SkillBridge AI via Clerk.",
    whatYouCanDo: [
      "Sign in with Google OAuth, GitHub OAuth, or Email + Password",
      "Reset a forgotten password via 'Forgot password?'",
    ],
    howToUse: [
      "Choose Google, GitHub, or enter your email and password",
      "After sign-in, you are redirected to the main page",
    ],
    requiredInfo: "Registered email/password or Google/GitHub account.",
    nextStep: "Open Dashboard or My Resume.",
    keywords: ["sign in", "login", "account", "oauth", "google", "github"],
  },
  {
    route: "/sign-up",
    title: "Sign Up",
    category: "public",
    purpose: "Create a new SkillBridge AI student account via Clerk.",
    whatYouCanDo: [
      "Register with Google, GitHub, or Email + Password (with 6-digit email verification code)",
      "View the new-user Welcome tour on completion",
    ],
    howToUse: [
      "Choose Google/GitHub or fill in your name, email, and password (min 8 chars)",
      "Enter the 6-digit email verification code if registering with email",
    ],
    requiredInfo: "Full name, valid email address, and password (8+ characters).",
    nextStep: "Follow the welcome tour to upload your resume.",
    keywords: ["sign up", "register", "create account", "new user"],
  },
  {
    route: "/forgot-password",
    title: "Forgot & Reset Password",
    category: "public",
    purpose: "Reset your SkillBridge AI password securely using Clerk email verification codes.",
    whatYouCanDo: [
      "Request a password reset code to your registered email",
      "Resend code after a 60-second cooldown",
      "Set a new password of at least 8 characters",
    ],
    howToUse: [
      "Enter your email and click 'Send Reset Code'",
      "Enter the code from your inbox, then set and confirm your new password",
    ],
    requiredInfo: "Registered email address and verification code.",
    nextStep: "Continue to the main page or sign in with your new password.",
    keywords: ["forgot password", "reset password", "code", "password"],
  },
  {
    route: "/dashboard",
    title: "Student Dashboard",
    category: "student",
    purpose: "Central hub showing your latest skill-match score, roadmap progress, recent recommendations, and upcoming milestones.",
    whatYouCanDo: [
      "Check your current skill-gap score and roadmap completion",
      "Jump to Resume Upload, Skill Analysis, Courses, Roadmap, or Progress",
    ],
    howToUse: ["Review your summary cards and click any recommended next action."],
    requiredInfo: "Signed-in student account.",
    nextStep: "Upload a resume if you have not yet run a skill-gap analysis.",
    keywords: ["dashboard", "overview", "home", "summary"],
  },
  {
    route: "/resume",
    title: "My Resume",
    category: "student",
    purpose: "Upload your resume privately so Google Gemini can extract skills, education, experience, and projects.",
    whatYouCanDo: [
      "Upload PDF (.pdf) or Word (.docx) resumes up to 5 MB",
      "View extracted skills, education, experience, and projects",
      "Reprocess failed extractions or delete a resume",
    ],
    howToUse: [
      "Drag and drop or click 'Browse Files' to select a PDF or DOCX file (max 5 MB)",
      "Wait for status to become 'Completed', then review your extracted skills",
    ],
    requiredInfo: "A PDF or DOCX file under 5 MB. Files are stored privately and never shared publicly.",
    nextStep: "Go to Skill Analysis (/skill-analysis) to compare your skills against an occupation.",
    keywords: ["resume", "upload", "pdf", "docx", "5 mb", "extract", "parse"],
  },
  {
    route: "/opportunities",
    title: "Explore Skill Opportunities",
    category: "student",
    purpose: "Discover verified official government skilling programmes (including PMKVY 4.0 pathways) and occupational competency frameworks.",
    whatYouCanDo: [
      "Search and filter Verified Official Opportunities by sector, occupation, NSQF level, PMKVY association, and enrolment status",
      "Sort by Recently Verified or Alphabetical order",
      "Open official government portals (Skill India Digital Hub, KaushalVerse, NSDC) in a new tab",
      "Switch to the 'Occupation Pathways' tab to inspect required skills and weights",
    ],
    howToUse: [
      "Use the search bar and filters (e.g., PMKVY-Associated Only)",
      "Click 'Check Availability' or 'Visit Official Portal' to verify live batches on the official government site",
    ],
    requiredInfo: "No extra input required; enrolment status 'Check availability on official portal' means live batch availability must be checked on SIDH.",
    nextStep: "Select an occupation in Skill Analysis or open an official portal link.",
    keywords: ["opportunities", "pmkvy", "sidh", "kaushalverse", "nsdc", "occupation", "enrolment"],
  },
  {
    route: "/skill-analysis",
    title: "Skill Gap Analysis",
    category: "student",
    purpose: "Deterministically compare your confirmed resume skills against an occupation's required competencies.",
    whatYouCanDo: [
      "Select a parsed resume and review/confirm extracted skills",
      "Choose a target occupation from the catalogue",
      "Generate a weighted match score (Matched = 1.0, Partial = 0.5, Missing = 0.0)",
      "View historical analysis snapshots that stay unchanged even if the catalogue updates",
    ],
    howToUse: [
      "1. Select a completed resume",
      "2. Review your resume-identified skills (remember: a resume mention is not certified proficiency)",
      "3. Pick a target occupation and click 'Generate Analysis'",
    ],
    requiredInfo: "At least one completed resume and a selected occupation.",
    nextStep: "Open Recommended Courses (/courses) or Career Roadmap (/roadmap) to close missing skills.",
    keywords: ["skill analysis", "skill gap", "match score", "matched", "partial", "missing", "weight"],
  },
  {
    route: "/courses",
    title: "Recommended Courses",
    category: "student",
    purpose: "Browse courses and generate deterministic course recommendations ranked by how many missing/partial skills they cover.",
    whatYouCanDo: [
      "Search and filter courses by sector, NSQF level, and PMKVY verification",
      "Generate deterministic recommendations from a saved Skill Analysis",
      "Distinguish DEMO DATA courses from verified official records",
      "Click 'Visit Official Portal' to check live availability on SIDH, KaushalVerse, or NSDC",
    ],
    howToUse: [
      "Select a saved Skill Analysis at the top and click 'Recommend Courses'",
      "Click 'View Details' for learning outcomes or 'Visit Official Portal' for official enrolment info",
    ],
    requiredInfo: "A saved Skill-Gap Analysis for personalized ranking (browsing works without one).",
    nextStep: "Track started/completed courses in My Progress (/progress/courses).",
    keywords: ["courses", "recommend", "training", "demo", "official portal", "nsqf"],
  },
  {
    route: "/centres",
    title: "Training Centres",
    category: "student",
    purpose: "Discover training centres by state, district, city, PIN code, and linked courses.",
    whatYouCanDo: [
      "Filter centres by location and course",
      "View directions when verified coordinates exist",
      "Jump to Skill India Digital Hub when verified address/contact/availability is unavailable in SkillBridge AI",
    ],
    howToUse: ["Enter city/state/PIN filters and click Details or Official Portal."],
    requiredInfo: "Optional location filters.",
    nextStep: "Confirm active batch schedules directly on Skill India Digital Hub.",
    keywords: ["centres", "training centre", "location", "pin code", "map", "directions"],
  },
  {
    route: "/roadmap",
    title: "Career Roadmap",
    category: "student",
    purpose: "Generate a personalized multi-stage learning roadmap based on your skill-gap analysis and track stage completion.",
    whatYouCanDo: [
      "Generate a roadmap with stages, skills to learn, recommended courses, practical tasks, and milestones",
      "Note: timelines shown are estimates, not official PMKVY durations",
      "Mark stages and tasks as completed",
    ],
    howToUse: [
      "Select a saved Skill Analysis and click 'Generate Roadmap'",
      "Check off stages/tasks as you progress",
    ],
    requiredInfo: "A saved Skill-Gap Analysis.",
    nextStep: "Log practical projects in /projects and reassess your skill gap in /progress.",
    keywords: ["roadmap", "stages", "milestones", "timeline", "career plan"],
  },
  {
    route: "/assistant",
    title: "AI Career Assistant (RAG)",
    category: "student",
    purpose: "Ask career, skill-gap, course, and qualification questions grounded in your personal SkillBridge data and ingested knowledge documents.",
    whatYouCanDo: [
      "Ask natural-language questions about your skill gaps, roadmap, or courses",
      "Inspect source citations under answers",
      "Manage, rename, or delete conversation threads",
    ],
    howToUse: ["Click a starter question or type your own question and press Send."],
    requiredInfo: "Signed-in student account.",
    nextStep: "Follow suggested learning actions in Courses or Roadmap.",
    keywords: ["career assistant", "rag", "citations", "chat", "ask"],
  },
  {
    route: "/progress",
    title: "Learning Progress & Reassessment",
    category: "student",
    purpose: "Track skills (/progress/skills), courses (/progress/courses), practical projects (/projects), and reassess your skill-gap score over time.",
    whatYouCanDo: [
      "Update student-reported skill proficiency and learning status (kept separate from certified qualifications)",
      "Track course progress percentages and completion evidence",
      "Log practical projects with GitHub/live URLs",
      "Reassess your skill-gap score and compare previous vs. current results",
    ],
    howToUse: [
      "Update skills, courses, or projects in their respective tabs",
      "Run 'Reassess Skill Gap' to generate a new snapshot and score comparison",
    ],
    requiredInfo: "Signed-in student account.",
    nextStep: "Compare your updated match score against your baseline analysis.",
    keywords: ["progress", "reassess", "projects", "skills", "tracking", "score"],
  },
  {
    route: "/profile",
    title: "Profile Settings",
    category: "student",
    purpose: "Manage your display name and education details.",
    whatYouCanDo: ["Update permitted profile fields (name, qualification, institution, graduation year)."],
    howToUse: ["Edit your details and click Save."],
    requiredInfo: "Signed-in account.",
    nextStep: "Return to Dashboard.",
    keywords: ["profile", "settings", "education", "account"],
  },
  {
    route: "/admin",
    title: "Admin Console",
    category: "admin",
    purpose: "Role-restricted management console for platform overview, students, occupations, skills, courses, training centres, and RAG knowledge documents.",
    whatYouCanDo: [
      "View real MongoDB aggregation counts and recent imports (/admin)",
      "Manage student account status (/admin/students) without exposing private resumes",
      "Curate occupations (/admin/occupations), skills/synonyms (/admin/skills), courses & verified portal links (/admin/courses), centres (/admin/centres), and RAG documents (/admin/knowledge)",
      "Preview and import CSV/JSON/Excel datasets with duplicate & invalid-row reporting",
    ],
    howToUse: ["Requires an account with MongoDB role 'admin'."],
    requiredInfo: "Authenticated admin account.",
    nextStep: "Keep catalogue verification statuses and official portal links up to date.",
    keywords: ["admin", "import", "csv", "json", "knowledge", "verify", "students"],
  },
];

export function retrieveWebsiteContext(
  currentPage: string,
  query: string
): WebsitePageDoc[] {
  const cleanPage = currentPage.split("?")[0] || "/";
  const qLower = query.toLowerCase();
  const terms = qLower
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((t) => t.length >= 2);

  const scored = WEBSITE_KNOWLEDGE_BASE.map((doc) => {
    let score = 0;

    // Strong boost for exact or prefix match on currentPage
    if (cleanPage === doc.route) {
      score += 10;
    } else if (doc.route !== "/" && cleanPage.startsWith(doc.route)) {
      score += 7;
    }

    const haystack = [
      doc.title,
      doc.route,
      doc.purpose,
      ...doc.whatYouCanDo,
      ...doc.howToUse,
      ...doc.keywords,
    ]
      .join(" ")
      .toLowerCase();

    for (const term of terms) {
      if (doc.keywords.some((k) => k.includes(term))) score += 3;
      else if (haystack.includes(term)) score += 1;
    }

    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map((s) => s.doc);
}
