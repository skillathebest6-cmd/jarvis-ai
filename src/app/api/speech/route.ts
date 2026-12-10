import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "La clé Gemini est absente." }, { status: 503 });
    if (typeof text !== "string" || !text.trim()) return NextResponse.json({ error: "Aucun texte à lire." }, { status: 400 });
    const transcript = text.trim().slice(0, 3500);
    const prompt = "Read the following transcript aloud exactly as written. Use a warm, natural, confident male assistant voice, with clear articulation, relaxed conversational pacing, subtle expression, and a calm professional presence. Detect the language automatically and pronounce it naturally. Do not translate or add words. Transcript:\\n" + transcript;
    const models = ["gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];
    let lastError = "Le service vocal est indisponible.";
    for (const model of models) {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } } } }
        })
      });
      const data = await response.json();
      if (!response.ok) { lastError = data?.error?.message || "Erreur de synthèse vocale."; if (response.status === 404 || response.status === 400) continue; return NextResponse.json({ error: lastError }, { status: response.status }); }
      const part = data?.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data || p?.inline_data?.data);
      const audio = part?.inlineData?.data || part?.inline_data?.data;
      const mimeType = part?.inlineData?.mimeType || part?.inline_data?.mime_type || "audio/wav";
      if (audio) return NextResponse.json({ audio, mimeType });
      lastError = "Gemini n'a renvoyé aucun fichier audio.";
    }
    return NextResponse.json({ error: lastError }, { status: 502 });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur vocale." }, { status: 500 }); }
}