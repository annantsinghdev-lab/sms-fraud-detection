import { NextResponse } from "next/server"
import { supabase } from "@/lib/supabase"
import type { UserFeedbackPayload } from "@/lib/types"

// Configure function timeout for Vercel
export const maxDuration = 30

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<UserFeedbackPayload>
  if (typeof body.correct !== "boolean" || typeof body.analysis?.input?.text !== "string") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 })
  }

  console.log("Feedback received:", {
    correct: body.correct,
    note: body.note ?? "",
    overall: body.analysis.overall,
    agents: Object.fromEntries(Object.entries(body.analysis.agents ?? {}).map(([k, v]) => [k, { score: v.score, classification: v.classification, mismatchExplanation: v.mismatchExplanation }])),
    inputPreview: body.analysis.input.text.slice(0, 120),
    originalLanguage: body.analysis.input.originalLanguage,
    translatedPreview: body.analysis.input.translatedText?.slice(0, 120),
  })

  const { input, overall, ml } = body.analysis
  const { error } = await supabase.from("feedback").insert({
    correct: body.correct,
    note: body.note ?? "",
    text_preview: input.text.slice(0, 200),
    detection_method: input.detectionMethod,
    risk: overall?.risk,
    ml_prediction: ml?.prediction ?? null,
  })
  if (error) {
    console.error("Supabase feedback insert error:", error)
  }

  return NextResponse.json({ ok: true, saved: !error })
}
