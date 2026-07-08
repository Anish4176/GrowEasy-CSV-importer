import OpenAI from "openai";
import { z } from "zod";
import {
  CRM_FIELD_ORDER,
  CRM_STATUS_VALUES,
  DATA_SOURCE_VALUES,
  type CrmRecord,
  type RawCsvRow,
} from "../types/crm";

// OpenRouter exposes an OpenAI-compatible /chat/completions endpoint, so
// the official `openai` SDK works unmodified -- we just point it at a
// different baseURL and use an OpenRouter API key.
// "openrouter/free" is OpenRouter's own auto-router: it picks from
// whichever free models currently support the features a request needs
// (structured/JSON output included), which matters because the specific
// free model lineup on OpenRouter rotates frequently. Override with
// OPENROUTER_MODEL if you want to pin a specific model instead.
const MODEL = process.env.OPENROUTER_MODEL || "openrouter/free";
const MAX_RETRIES = Number(process.env.AI_MAX_RETRIES || 3);

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Add it to backend/.env (see .env.example)."
    );
  }
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        // Optional, but OpenRouter uses these for their public rankings
        // and to attribute traffic -- harmless to omit.
        ...(process.env.OPENROUTER_SITE_URL
          ? { "HTTP-Referer": process.env.OPENROUTER_SITE_URL }
          : {}),
        ...(process.env.OPENROUTER_APP_NAME
          ? { "X-Title": process.env.OPENROUTER_APP_NAME }
          : {}),
      },
    });
  }
  return client;
}

const SYSTEM_PROMPT = `You are a data-mapping engine for GrowEasy, a real-estate CRM.

You will receive a JSON array of raw CSV rows. Each row is an object whose
keys are whatever column headers the source file happened to use (they
vary wildly between exports: Facebook Lead Ads, Google Ads, Excel sheets,
generic CRM exports, hand-made spreadsheets, etc). Your job is to map each
row's values onto the fixed GrowEasy CRM schema below, using your
judgement about what each column probably means -- column names will
often be abbreviated, differently-cased, in a different order, or absent
entirely for a given field.

TARGET SCHEMA (return exactly these keys per row, in this order):
${CRM_FIELD_ORDER.join(", ")}

FIELD NOTES:
- created_at: the lead creation date/time. Must be a string parseable by
  JavaScript's "new Date(x)". If you cannot find or confidently infer a
  date, return null. Do not invent a date.
- name: the lead's full name.
- email: the PRIMARY email address only (see multi-value rule below).
- country_code: phone country code, e.g. "+91". Infer from context (e.g.
  a phone number formatted with a leading "+91") when possible; otherwise
  null.
- mobile_without_country_code: the PRIMARY mobile number, digits only,
  with the country code stripped off.
- company, city, state, country, lead_owner, possession_time,
  description: map directly from any column that plausibly represents
  that concept.
- crm_status: MUST be exactly one of: ${CRM_STATUS_VALUES.join(", ")}.
  If nothing in the row maps confidently to one of these, return null.
  Never invent a value outside this list.
- data_source: MUST be exactly one of: ${DATA_SOURCE_VALUES.join(", ")}.
  If nothing matches confidently, return null. Never invent a value
  outside this list.
- crm_note: use this field as a catch-all for remarks, follow-up notes,
  additional comments, EXTRA phone numbers, EXTRA email addresses, and any
  other useful information from the row that doesn't fit a dedicated
  field above. If you're combining several pieces of text here, join them
  with "; ".

MULTI-VALUE RULES:
- If a row contains multiple email addresses, use only the first as
  the "email" field, and append every additional email into "crm_note".
- If a row contains multiple mobile numbers, use only the first as
  "mobile_without_country_code", and append every additional number
  into "crm_note".

CSV SAFETY:
- Every value you return must be safe to place in a single CSV cell later.
  Do not include raw newline characters inside a value; if a value would
  naturally contain a line break, replace it with the two characters
  "\\n" (backslash + n) or with "; " instead, so it stays on one line.

MISSING DATA:
- Use null for any field you cannot determine. Do not guess or fabricate
  values, and do not leave placeholder text like "N/A" -- use null.
- Do not decide whether to "skip" a row -- always return a mapped object
  for every input row, even if most fields are null. Skip logic is
  handled separately by the caller.

OUTPUT FORMAT (critical):
- Respond with ONLY a single JSON object, no markdown code fences, no
  commentary before or after it.
- The JSON object must have exactly one top-level key, "records", whose
  value is a JSON array with exactly one output object per input row, in
  the same order as the input array. Do not merge, drop, or reorder rows.
- Every output object must contain exactly these keys, spelled exactly
  like this: ${CRM_FIELD_ORDER.join(", ")}.`;

// Runtime validation of whatever the model actually returns. We do NOT
// rely on provider-side structured-output enforcement here, since that
// feature isn't reliably supported across OpenRouter's free-tier model
// lineup -- this zod schema is the real guarantee.
const crmRecordSchema = z.object({
  created_at: z.string().nullable(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  country_code: z.string().nullable(),
  mobile_without_country_code: z.string().nullable(),
  company: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string().nullable(),
  lead_owner: z.string().nullable(),
  crm_status: z.enum(CRM_STATUS_VALUES).nullable(),
  crm_note: z.string().nullable(),
  data_source: z.enum(DATA_SOURCE_VALUES).nullable(),
  possession_time: z.string().nullable(),
  description: z.string().nullable(),
});

const batchResponseSchema = z.object({
  records: z.array(crmRecordSchema),
});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Strips ```json ... ``` fences some models add despite instructions
 * not to, and trims to the outermost {...} in case of stray preamble. */
function extractJsonObject(raw: string): string {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return text;
  return text.slice(start, end + 1);
}

/**
 * Sends one batch of raw CSV rows to the AI and returns mapped CRM
 * records in the same order. Retries with exponential backoff on
 * transient failures (rate limits, network blips, malformed/invalid
 * JSON) -- important on a free tier where availability is less
 * predictable than a paid provider.
 */
export async function extractCrmBatch(rows: RawCsvRow[]): Promise<CrmRecord[]> {
  const openai = getClient();
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const completion = await openai.chat.completions.create({
        model: MODEL,
        temperature: 0,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify({ rows }) },
        ],
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) throw new Error("Empty response from AI model");

      let parsedRaw: unknown;
      try {
        parsedRaw = JSON.parse(extractJsonObject(content));
      } catch {
        throw new Error("AI response was not valid JSON");
      }

      const parsed = batchResponseSchema.safeParse(parsedRaw);
      if (!parsed.success) {
        throw new Error(`AI response failed schema validation: ${parsed.error.message}`);
      }
      if (parsed.data.records.length !== rows.length) {
        throw new Error(
          `AI returned ${parsed.data.records.length} records for ${rows.length} input rows`
        );
      }
      return parsed.data.records;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        await sleep(2 ** attempt * 500); // 1s, 2s, 4s... gentler backoff for free-tier rate limits
      }
    }
  }

  throw new Error(
    `AI extraction failed after ${MAX_RETRIES} attempts: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}
