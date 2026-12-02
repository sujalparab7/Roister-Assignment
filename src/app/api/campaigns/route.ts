import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { extractText } from "unpdf";
import { getDb } from "@/db";
import { campaigns } from "@/db/schema";
import { generatePromptsFromIcp } from "@/lib/pipeline/gemini";
import { mapDbCampaign } from "@/lib/pipeline/mapper";

export async function GET() {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(campaigns)
      .orderBy(desc(campaigns.createdAt));
    return NextResponse.json({ campaigns: rows.map(mapDbCampaign) });
  } catch (error) {
    console.error("GET /api/campaigns error:", error);
    return NextResponse.json(
      { error: "Failed to load campaigns" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const csvFileName = String(formData.get("csvFileName") || "").trim();
    const csvRowCount = Number(formData.get("csvRowCount") || 0);
    const icpFile = formData.get("icpFile") as File | null;

    if (!name) {
      return NextResponse.json(
        { error: "Campaign name is required" },
        { status: 400 }
      );
    }

    let icpFileName = "";
    let icpText = "";
    let companyFitPrompt =
      "Evaluate whether the company matches the Ideal Customer Profile based on industry, employee count, location, and description.";
    let titleFitPrompt =
      "Evaluate whether the lead's job title matches the target decision-makers defined in the Ideal Customer Profile.";

    if (icpFile && icpFile.size > 0) {
      icpFileName = icpFile.name;
      const arrayBuffer = await icpFile.arrayBuffer();
      const { text } = await extractText(new Uint8Array(arrayBuffer), {
        mergePages: true,
      });
      icpText = Array.isArray(text) ? text.join("\n") : String(text || "");

      if (icpText.trim()) {
        const generated = await generatePromptsFromIcp(icpText);
        if (generated.companyFitPrompt) {
          companyFitPrompt = generated.companyFitPrompt;
        }
        if (generated.titleFitPrompt) {
          titleFitPrompt = generated.titleFitPrompt;
        }
      }
    }

    const db = getDb();
    const [created] = await db
      .insert(campaigns)
      .values({
        name,
        status: "processing",
        currentStage: "import",
        progressPct: 5,
        csvFileName,
        csvRowCount,
        icpFileName,
        icpText,
        companyFitPrompt,
        titleFitPrompt,
      })
      .returning();

    return NextResponse.json({ campaign: mapDbCampaign(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/campaigns error:", error);
    return NextResponse.json(
      { error: "Failed to create campaign" },
      { status: 500 }
    );
  }
}
