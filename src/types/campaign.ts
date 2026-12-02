export type CampaignStatus =
  | "draft"
  | "processing"
  | "paused"
  | "completed"
  | "failed";

export type PipelineStage =
  | "import"
  | "clean"
  | "company_fit"
  | "title_fit"
  | "finalize";

export type FitDecision = "fit" | "no_fit" | "pending";

export interface CampaignStats {
  totalImported: number;
  droppedBlankEmail: number;
  droppedMalformedEmail: number;
  droppedDuplicateEmail: number;
  afterCleaning: number;
  companiesScored: number;
  companyFit: number;
  companyNoFit: number;
  titlesScored: number;
  titleFit: number;
  titleNoFit: number;
  droppedPersonalEmail: number;
  droppedDomainMismatch: number;
  finalQualified: number;
}

export interface Campaign {
  id: string;
  name: string;
  status: CampaignStatus;
  currentStage: PipelineStage;
  progressPct: number;
  createdAt: string;
  csvFileName: string;
  csvRowCount: number;
  icpFileName: string;
  companyFitPrompt: string;
  titleFitPrompt: string;
  stats: CampaignStats;
}

export interface Lead {
  id: string;
  campaignId: string;
  email: string;
  firstName: string;
  cleanedFirstName: string;
  lastName: string;
  companyName: string;
  cleanedCompanyName: string;
  companyDomain: string;
  jobTitle: string;
  companyFit: FitDecision;
  titleFit: FitDecision;
  dropReason: string | null;
  isQualified: boolean;
}

export interface ImportErrorRow {
  id: string;
  rowNumber: number;
  rawRow: string;
  errorMessage: string;
}
