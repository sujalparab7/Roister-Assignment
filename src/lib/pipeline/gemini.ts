import { GoogleGenAI, Type } from "@google/genai";

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set");
  }
  return new GoogleGenAI({ apiKey });
}

function getModelCandidates(): string[] {
  const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const fallbacks = [
    primary,
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.7-flash",
    "gemini-3.5-flash",
    "gemini-4-hydrogen",
  ];
  return Array.from(new Set(fallbacks));
}

async function withModelFallback<T>(
  fn: (model: string) => Promise<T>
): Promise<T> {
  const models = getModelCandidates();
  let lastErr: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      return await fn(model);
    } catch (err) {
      lastErr = err;
      // Short backoff before trying the next model in the fallback chain
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw lastErr;
}

export async function generatePromptsFromIcp(icpText: string): Promise<{
  companyFitPrompt: string;
  titleFitPrompt: string;
}> {
  const ai = getClient();
  const response = await withModelFallback((model) =>
    ai.models.generateContent({
      model,
      contents: `You are an expert B2B outbound sales strategist. Given the following Ideal Customer Profile (ICP) document text, generate two clear, concise evaluation prompts:
1. companyFitPrompt: Instructions for evaluating whether a company matches the ICP (industry, employee count, location, business model, exclusions).
2. titleFitPrompt: Instructions for evaluating whether a lead's job title matches the target decision-makers/personas defined in the ICP (and exclusions).

ICP Document:
${icpText.slice(0, 15000)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            companyFitPrompt: { type: Type.STRING },
            titleFitPrompt: { type: Type.STRING },
          },
          required: ["companyFitPrompt", "titleFitPrompt"],
        },
      },
    })
  );

  const parsed = JSON.parse(response.text || "{}");
  return {
    companyFitPrompt: parsed.companyFitPrompt || "",
    titleFitPrompt: parsed.titleFitPrompt || "",
  };
}

export interface CompanyCandidate {
  id: string;
  name: string;
  domain: string;
  industry: string;
  employeeCount: string;
  location: string;
  description: string;
}

export interface FitResult {
  id: string;
  fit: "fit" | "no_fit";
  reason: string;
}

export async function scoreCompanyBatch(
  candidates: CompanyCandidate[],
  companyFitPrompt: string
): Promise<FitResult[]> {
  if (candidates.length === 0) return [];
  const ai = getClient();

  const response = await withModelFallback((model) =>
    ai.models.generateContent({
      model,
      contents: `Evaluate each company below against the Company-Fit criteria. Classify each as "fit" or "no_fit" with a brief 1-sentence reason.

Company-Fit Criteria:
${companyFitPrompt}

Companies to evaluate:
${JSON.stringify(candidates)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              fit: { type: Type.STRING, enum: ["fit", "no_fit"] },
              reason: { type: Type.STRING },
            },
            required: ["id", "fit", "reason"],
          },
        },
      },
    })
  );

  return JSON.parse(response.text || "[]") as FitResult[];
}

export interface TitleCandidate {
  id: string;
  title: string;
}

export async function scoreTitleBatch(
  candidates: TitleCandidate[],
  titleFitPrompt: string
): Promise<FitResult[]> {
  if (candidates.length === 0) return [];
  const ai = getClient();

  const response = await withModelFallback((model) =>
    ai.models.generateContent({
      model,
      contents: `Evaluate each job title below against the Title-Fit criteria. Classify each as "fit" or "no_fit" with a brief 1-sentence reason.

Title-Fit Criteria:
${titleFitPrompt}

Job Titles to evaluate:
${JSON.stringify(candidates)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              fit: { type: Type.STRING, enum: ["fit", "no_fit"] },
              reason: { type: Type.STRING },
            },
            required: ["id", "fit", "reason"],
          },
        },
      },
    })
  );

  return JSON.parse(response.text || "[]") as FitResult[];
}
