/**
 * SkillBridge AI — Skill Normalization Service
 *
 * Normalizes skill names into a consistent comparable format while
 * preserving original skill names and preventing false merges
 * (e.g., "Java" and "JavaScript" must NEVER merge).
 */

/**
 * Controlled alias table: maps known variants/abbreviations to a canonical key.
 * Keys must already be normalized via `normalizeSkillName`.
 */
export const SKILL_SYNONYMS: Record<string, string> = {
  // Spreadsheets
  "ms excel": "microsoft excel",
  "microsoft excel": "microsoft excel",
  excel: "microsoft excel",
  "excel / google sheets": "microsoft excel",
  "excel / spreadsheets": "microsoft excel",
  "google sheets": "microsoft excel",

  // Programming languages (Java and JavaScript strictly separate)
  js: "javascript",
  javascript: "javascript",
  ecmascript: "javascript",
  es6: "javascript",
  ts: "typescript",
  typescript: "typescript",
  java: "java",
  py: "python",
  python: "python",
  "python programming": "python",
  "python for data analysis": "python",

  // Frontend
  html: "html5",
  html5: "html5",
  css: "css3",
  css3: "css3",
  react: "react.js",
  reactjs: "react.js",
  "react.js": "react.js",

  // Backend & APIs
  node: "node.js",
  nodejs: "node.js",
  "node.js": "node.js",
  "rest api": "restful apis",
  "rest apis": "restful apis",
  "restful api": "restful apis",
  "restful apis": "restful apis",

  // Databases
  mongo: "mongodb",
  mongodb: "mongodb",
  postgres: "postgresql",
  postgresql: "postgresql",
  mysql: "mysql",
  sql: "sql",

  // Version control & DevOps
  git: "git",
  "git version control": "git",
  github: "git",
  docker: "docker",
  aws: "amazon web services",
  "amazon web services": "amazon web services",

  // Retail / Healthcare / Safety
  pos: "point of sale",
  "pos operations": "point of sale",
  "point of sale": "point of sale",
  "point-of-sale": "point of sale",
  "5s": "workplace safety 5s",
  "workplace safety 5s": "workplace safety 5s",
  "workplace safety (5s)": "workplace safety 5s",
};

/**
 * Distinct skills that must never be partial-matched against each other
 * even though one name is a substring of another.
 */
const PROTECTED_DISTINCT_SKILLS: ReadonlyArray<[string, string]> = [
  ["java", "javascript"],
  ["c", "c++"],
  ["c", "c#"],
  ["sql", "nosql"],
  ["react", "react native"],
];

/**
 * Normalize raw skill text:
 * - Lowercase & trim
 * - Normalize whitespace
 * - Strip outer punctuation while preserving +, #, . inside names (e.g., c++, c#, node.js)
 */
export function normalizeSkillName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[(),:;!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolve a normalized skill name through the controlled alias dictionary
 * and optional database synonyms.
 */
export function resolveCanonicalSkill(
  raw: string,
  extraSynonyms: string[] = []
): { original: string; normalized: string; canonical: string } {
  const normalized = normalizeSkillName(raw);
  if (SKILL_SYNONYMS[normalized]) {
    return {
      original: raw,
      normalized,
      canonical: SKILL_SYNONYMS[normalized],
    };
  }

  for (const syn of extraSynonyms) {
    const normSyn = normalizeSkillName(syn);
    if (normSyn === normalized && SKILL_SYNONYMS[normSyn]) {
      return {
        original: raw,
        normalized,
        canonical: SKILL_SYNONYMS[normSyn],
      };
    }
  }

  return {
    original: raw,
    normalized,
    canonical: normalized,
  };
}

/**
 * Split composite skill labels (e.g., "HTML5 & CSS3", "JavaScript / TypeScript")
 * into sub-components so partial matching can recognize partial coverage.
 */
export function splitCompositeSkill(raw: string): string[] {
  const parts = raw
    .split(/\s*(?:\/|&|,|\band\b)\s*/i)
    .map((p) => normalizeSkillName(p))
    .filter((p) => p.length > 0);

  return parts.length > 1 ? parts : [];
}

/**
 * Returns true if comparing `a` and `b` would violate a protected distinction
 * (e.g. "java" vs "javascript").
 */
export function isProtectedDistinctPair(a: string, b: string): boolean {
  const na = normalizeSkillName(a);
  const nb = normalizeSkillName(b);
  return PROTECTED_DISTINCT_SKILLS.some(
    ([x, y]) => (na === x && nb === y) || (na === y && nb === x)
  );
}
