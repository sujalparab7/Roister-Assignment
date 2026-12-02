import { NextRequest } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { campaigns, leads } from "@/db/schema";

function escapeCsv(val: string | null | undefined): string {
  return `"${String(val ?? "").replace(/"/g, '""')}"`;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: campaignId } = await context.params;
  const db = getDb();

  const [campaign] = await db
    .select({ name: campaigns.name })
    .from(campaigns)
    .where(eq(campaigns.id, campaignId));

  const fileName = `${(campaign?.name || "campaign")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}-qualified-leads.csv`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const header = [
          "Email",
          "First Name",
          "Last Name",
          "Company",
          "Company Domain",
          "Job Title",
          "Company Fit",
          "Title Fit",
        ].join(",");
        controller.enqueue(encoder.encode(header + "\n"));

        const batchSize = 2000;
        let offset = 0;

        while (true) {
          const rows = await db
            .select({
              email: leads.email,
              cleanedFirstName: leads.cleanedFirstName,
              lastName: leads.lastName,
              cleanedCompanyName: leads.cleanedCompanyName,
              companyDomain: leads.companyDomain,
              jobTitle: leads.jobTitle,
              companyFit: leads.companyFit,
              titleFit: leads.titleFit,
            })
            .from(leads)
            .where(
              and(eq(leads.campaignId, campaignId), eq(leads.isQualified, true))
            )
            .orderBy(asc(leads.id))
            .limit(batchSize)
            .offset(offset);

          if (rows.length === 0) break;

          const chunk = rows
            .map((r) =>
              [
                escapeCsv(r.email),
                escapeCsv(r.cleanedFirstName),
                escapeCsv(r.lastName),
                escapeCsv(r.cleanedCompanyName),
                escapeCsv(r.companyDomain),
                escapeCsv(r.jobTitle),
                escapeCsv(r.companyFit),
                escapeCsv(r.titleFit),
              ].join(",")
            )
            .join("\n");

          controller.enqueue(encoder.encode(chunk + "\n"));
          offset += rows.length;
          if (rows.length < batchSize) break;
        }

        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
