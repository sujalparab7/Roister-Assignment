export const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "ymail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "protonmail.com",
  "proton.me",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailFormat(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function normalizeDomain(input: string): string {
  if (!input) return "";
  let d = input.trim().toLowerCase();
  d = d.replace(/^https?:\/\//, "");
  d = d.split("/")[0].split("?")[0].split("#")[0];
  d = d.replace(/^www\./, "");
  d = d.replace(/:\d+$/, "");
  return d;
}

export function getEmailDomain(email: string): string {
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 ? parts[1] : "";
}

/**
 * Extracts the primary brand/second-level label from a domain,
 * handling multi-part public suffixes like .co.uk, .com.au, etc.
 */
function getDomainBrandLabel(domain: string): string {
  const parts = domain.split(".").filter(Boolean);
  if (parts.length <= 1) return domain;
  const twoPartTlds = new Set(["co", "com", "org", "net", "edu", "gov", "ac"]);
  if (
    parts.length >= 3 &&
    twoPartTlds.has(parts[parts.length - 2]) &&
    parts[parts.length - 1].length === 2
  ) {
    return parts[parts.length - 3];
  }
  return parts[parts.length - 2];
}

export function isPersonalEmailDropped(
  emailDomain: string,
  companyDomain: string
): boolean {
  if (!PERSONAL_EMAIL_DOMAINS.has(emailDomain)) return false;
  // Exception: company domain is the same as the email provider
  if (companyDomain && companyDomain === emailDomain) return false;
  return true;
}

export function isDomainMatch(
  emailDomain: string,
  companyDomain: string
): boolean {
  if (!companyDomain) return true; // No company domain to compare against
  if (!emailDomain) return false;
  if (emailDomain === companyDomain) return true;
  if (
    emailDomain.endsWith(`.${companyDomain}`) ||
    companyDomain.endsWith(`.${emailDomain}`)
  ) {
    return true;
  }
  // Allow reasonable domain variations including different TLDs (e.g. acme.io vs acme.com)
  const emailBrand = getDomainBrandLabel(emailDomain);
  const companyBrand = getDomainBrandLabel(companyDomain);
  return Boolean(emailBrand && companyBrand && emailBrand === companyBrand);
}

const PREFIX_REGEX =
  /^(?:dr|prof|professor|mr|mrs|ms|miss|sir)\.?(?=\s|$)/i;
const EMOJI_AND_SYMBOLS_REGEX =
  /[\p{Emoji_Presentation}\p{Extended_Pictographic}\u200d\ufe0f]/gu;
const NON_NAME_SYMBOLS_REGEX = /[^\p{L}\p{N}\s'-]/gu;

export function cleanFirstName(raw: string): string {
  if (!raw) return "";
  let cleaned = raw.trim();
  let strippedSomething = false;

  // Strip emojis and symbols
  const withoutEmoji = cleaned.replace(EMOJI_AND_SYMBOLS_REGEX, "");
  if (withoutEmoji !== cleaned) {
    strippedSomething = true;
    cleaned = withoutEmoji;
  }
  const withoutSymbols = cleaned.replace(NON_NAME_SYMBOLS_REGEX, "");
  if (withoutSymbols !== cleaned) {
    strippedSomething = true;
    cleaned = withoutSymbols;
  }

  cleaned = cleaned.replace(/\s+/g, " ").trim();

  // Strip title prefixes repeatedly if needed (e.g. "Dr. Prof. Jane")
  while (PREFIX_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(PREFIX_REGEX, "").trim();
    strippedSomething = true;
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (strippedSomething && words.length > 1) {
    return words[0];
  }
  return words.join(" ");
}

const COMPANY_SUFFIXES = [
  "pte\\.?\\s*ltd\\.?",
  "co\\.?\\s*ltd\\.?",
  "pty\\.?\\s*ltd\\.?",
  "private\\s+limited",
  "limited",
  "ltd\\.?",
  "inc\\.?",
  "incorporated",
  "llp\\.?",
  "llc\\.?",
  "l\\.l\\.c\\.?",
  "corp\\.?",
  "corporation",
  "plc\\.?",
  "gmbh",
  "s\\.a\\.?",
  "b\\.v\\.?",
  "ag",
  "co\\.?",
];

const SUFFIX_REGEX = new RegExp(
  `(?:,\\s*|\\s+)(?:${COMPANY_SUFFIXES.join("|")})\\s*$`,
  "i"
);

export function cleanCompanyName(raw: string): string {
  if (!raw) return "";
  let name = raw.trim();

  // Handle patterns like "TFWW, Inc (TForce Worldwide)" -> "TForce Worldwide"
  const parenMatch = name.match(/^[^()]+\(([^()]{3,})\)\s*$/);
  if (parenMatch) {
    const inner = parenMatch[1].trim();
    const beforeParen = name.slice(0, name.indexOf("(")).trim();
    if (SUFFIX_REGEX.test(beforeParen) || beforeParen.length <= 12) {
      name = inner;
    }
  }

  // Strip extra headlines (e.g. "Forceget Supply Chain Logistics - Powered by AI")
  name = name.replace(/\s+[-–—|:]\s+.+$/, "").trim();

  // Strip trailing suffixes (iteratively in case of stacked suffixes)
  let prev = "";
  while (prev !== name) {
    prev = name;
    name = name.replace(SUFFIX_REGEX, "").trim();
  }

  // Strip trailing commas/periods left behind
  name = name.replace(/[,.\s]+$/, "").trim();
  return name;
}

export function normalizeTitle(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface ExtractedLeadFields {
  email: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  companyName: string;
  companyDomain: string;
  industry: string;
  employeeCount: string;
  location: string;
  description: string;
}

function pickField(
  row: Record<string, string>,
  candidates: string[]
): string {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const exact = keys.find((k) => k.toLowerCase().trim() === candidate);
    if (exact && row[exact]?.trim()) return row[exact].trim();
  }
  for (const candidate of candidates) {
    const partial = keys.find((k) =>
      k.toLowerCase().trim().includes(candidate)
    );
    if (partial && row[partial]?.trim()) return row[partial].trim();
  }
  return "";
}

export function extractLeadFields(
  row: Record<string, string>
): ExtractedLeadFields {
  const email = pickField(row, ["email", "email address", "work email", "e-mail"]).toLowerCase();
  const firstName = pickField(row, ["first name", "first_name", "firstname", "fname"]);
  const lastName = pickField(row, ["last name", "last_name", "lastname", "lname"]);
  const jobTitle = pickField(row, ["job title", "job_title", "title", "role", "position"]);
  const companyName = pickField(row, [
    "company name",
    "company_name",
    "company",
    "organization",
    "organization_name",
    "account",
  ]);
  const rawDomain = pickField(row, [
    "company domain",
    "company_domain",
    "domain",
    "website",
    "company website",
    "url",
  ]);
  const industry = pickField(row, ["industry", "sector"]);
  const employeeCount = pickField(row, [
    "employee count",
    "employee_count",
    "employees",
    "# employees",
    "company size",
    "headcount",
  ]);
  const location = pickField(row, [
    // Prefer company-level geography when the CSV also includes contact location.
    "company country",
    "company location",
    "company headquarters",
    "company hq",
    "headquarters",
    "hq",
    "location",
    "country",
    "city",
  ]);
  const description = pickField(row, [
    "description",
    "company description",
    "company_description",
    "about",
    "summary",
  ]);

  return {
    email,
    firstName,
    lastName,
    jobTitle,
    companyName,
    companyDomain: normalizeDomain(rawDomain),
    industry,
    employeeCount,
    location,
    description,
  };
}
