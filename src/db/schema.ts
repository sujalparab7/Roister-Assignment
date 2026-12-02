import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const campaigns = pgTable("campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  status: text("status").notNull().default("draft"), // draft | processing | paused | completed | failed
  currentStage: text("current_stage").notNull().default("import"), // import | clean | company_fit | title_fit | finalize
  progressPct: integer("progress_pct").notNull().default(0),

  csvFileName: text("csv_file_name").notNull().default(""),
  csvRowCount: integer("csv_row_count").notNull().default(0),
  icpFileName: text("icp_file_name").notNull().default(""),
  icpText: text("icp_text").notNull().default(""),
  companyFitPrompt: text("company_fit_prompt").notNull().default(""),
  titleFitPrompt: text("title_fit_prompt").notNull().default(""),

  // Reporting counters
  totalImported: integer("total_imported").notNull().default(0),
  droppedBlankEmail: integer("dropped_blank_email").notNull().default(0),
  droppedMalformedEmail: integer("dropped_malformed_email").notNull().default(0),
  droppedDuplicateEmail: integer("dropped_duplicate_email").notNull().default(0),
  afterCleaning: integer("after_cleaning").notNull().default(0),
  companiesScored: integer("companies_scored").notNull().default(0),
  companyFit: integer("company_fit").notNull().default(0),
  companyNoFit: integer("company_no_fit").notNull().default(0),
  titlesScored: integer("titles_scored").notNull().default(0),
  titleFit: integer("title_fit").notNull().default(0),
  titleNoFit: integer("title_no_fit").notNull().default(0),
  droppedPersonalEmail: integer("dropped_personal_email").notNull().default(0),
  droppedDomainMismatch: integer("dropped_domain_mismatch").notNull().default(0),
  finalQualified: integer("final_qualified").notNull().default(0),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    companyKey: text("company_key").notNull(), // normalized domain or name key
    normalizedDomain: text("normalized_domain").notNull().default(""),
    name: text("name").notNull().default(""),
    cleanedName: text("cleaned_name").notNull().default(""),
    industry: text("industry").notNull().default(""),
    employeeCount: text("employee_count").notNull().default(""),
    location: text("location").notNull().default(""),
    description: text("description").notNull().default(""),
    fitStatus: text("fit_status").notNull().default("pending"), // pending | fit | no_fit
    fitReason: text("fit_reason").notNull().default(""),
  },
  (table) => [
    uniqueIndex("companies_campaign_key_idx").on(
      table.campaignId,
      table.companyKey
    ),
    index("companies_campaign_status_idx").on(
      table.campaignId,
      table.fitStatus
    ),
  ]
);

export const titleDecisions = pgTable(
  "title_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    normalizedTitle: text("normalized_title").notNull(),
    rawTitle: text("raw_title").notNull().default(""),
    fitStatus: text("fit_status").notNull().default("pending"), // pending | fit | no_fit
    fitReason: text("fit_reason").notNull().default(""),
  },
  (table) => [
    uniqueIndex("titles_campaign_norm_idx").on(
      table.campaignId,
      table.normalizedTitle
    ),
    index("titles_campaign_status_idx").on(table.campaignId, table.fitStatus),
  ]
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    companyId: uuid("company_id").references(() => companies.id, {
      onDelete: "set null",
    }),
    companyKey: text("company_key").notNull().default(""),
    email: text("email").notNull(),
    firstName: text("first_name").notNull().default(""),
    cleanedFirstName: text("cleaned_first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    jobTitle: text("job_title").notNull().default(""),
    normalizedTitle: text("normalized_title").notNull().default(""),
    rawCompanyName: text("raw_company_name").notNull().default(""),
    cleanedCompanyName: text("cleaned_company_name").notNull().default(""),
    companyDomain: text("company_domain").notNull().default(""),
    companyFit: text("company_fit").notNull().default("pending"), // pending | fit | no_fit
    titleFit: text("title_fit").notNull().default("pending"), // pending | fit | no_fit
    postChecksDone: boolean("post_checks_done").notNull().default(false),
    dropReason: text("drop_reason"),
    isQualified: boolean("is_qualified").notNull().default(false),
    rawData: jsonb("raw_data").$type<Record<string, string>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("leads_campaign_email_idx").on(table.campaignId, table.email),
    index("leads_campaign_qualified_idx").on(
      table.campaignId,
      table.isQualified
    ),
    index("leads_campaign_company_key_idx").on(
      table.campaignId,
      table.companyKey
    ),
    index("leads_campaign_norm_title_idx").on(
      table.campaignId,
      table.normalizedTitle
    ),
  ]
);

export const importErrors = pgTable(
  "import_errors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    rowNumber: integer("row_number").notNull(),
    rawRow: text("raw_row").notNull(),
    errorMessage: text("error_message").notNull(),
  },
  (table) => [index("import_errors_campaign_idx").on(table.campaignId)]
);
