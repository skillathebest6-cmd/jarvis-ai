import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const { audio, mimeType } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "La clé Gemini est absente." }, { status: 503 });
    if (typeof audio !== "string" || audio.length < 100) return NextResponse.json({ error: "Enregistrement audio manquant." }, { status: 400 });
    const allowedMime = ["audio/webm", "audio/mp4", "audio/mpeg", "audio/wav", "audio/ogg", "audio/3gpp"];
    const safeMime = typeof mimeType === "string" && allowedMime.some((type) => mimeType.toLowerCase().startsWith(type)) ? mimeType.split(";")[0] : "audio/mp4";
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: "Transcribe exactly the spoken words in this audio. The speaker may speak French or English. Detect the language automatically. Return only the transcription, without translation, commentary, or quotation marks." },
          { inlineData: { mimeType: safeMime, data: audio } }
        ] }],
        generationConfig: { temperature: 0, maxOutputTokens: 1000 }
      })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Erreur de transcription Gemini." }, { status: response.status });
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
    if (!text) return NextResponse.json({ error: "Aucune parole reconnue dans l'enregistrement." }, { status: 502 });
    return NextResponse.json({ text });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur de transcription." }, { status: 500 }); }
}