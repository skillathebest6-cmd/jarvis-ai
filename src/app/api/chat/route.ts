import { NextResponse } from "next/server";

export const runtime = "nodejs";

function extractText(data: any): string {
  const parts: string[] = [];
  const addContent = (content: any) => {
    if (typeof content === "string") parts.push(content);
    else if (Array.isArray(content)) for (const item of content) {
      if (typeof item?.text === "string") parts.push(item.text);
      else if (typeof item?.content === "string") parts.push(item.content);
    }
  };
  if (Array.isArray(data?.steps)) {
    for (const step of data.steps) {
      if (step?.type === "model_output" || step?.type === "message" || step?.role === "assistant") addContent(step.content);
    }
  }
  if (!parts.length && Array.isArray(data?.outputs)) {
    for (const output of data.outputs) addContent(output?.content ?? output);
  }
  if (!parts.length && typeof data?.output_text === "string") parts.push(data.output_text);
  if (!parts.length && typeof data?.text === "string") parts.push(data.text);
  return parts.join("\n").trim();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages = body?.messages;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "La clé Gemini GEMINI_API_KEY est absente des variables d’environnement Vercel." }, { status: 503 });
    if (!Array.isArray(messages) || !messages.length) return NextResponse.json({ error: "Aucun message reçu." }, { status: 400 });

    const input = messages
      .filter((m: any) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-20)
      .map((m: any) => `${m.role === "assistant" ? "JARVIS" : "Utilisateur"}: ${m.content.slice(0, 8000)}`)
      .join("\n\n");

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        system_instruction: "Tu es JARVIS, assistant personnel de Mohammed Kila, créé par MATENGBEH INNOVATION. Réponds en français par défaut, avec un ton masculin, calme, précis, professionnel et naturel. Aide à réfléchir, coder, planifier et organiser. Sois honnête sur tes capacités et n'affirme jamais avoir effectué une action externe sans l'avoir réellement faite. Demande une confirmation explicite avant toute action sensible.",
        input,
        store: false,
        generation_config: { temperature: 0.65, max_output_tokens: 1200 }
      })
    });

    const raw = await response.text();
    let data: any;
    try { data = JSON.parse(raw); } catch { data = { raw }; }
    if (!response.ok) {
      const detail = data?.error?.message || data?.message || `Erreur Google (${response.status})`;
      return NextResponse.json({ error: detail }, { status: response.status });
    }

    const reply = extractText(data);
    if (!reply) {
      console.error("Gemini returned no extractable text", JSON.stringify(data).slice(0, 5000));
      return NextResponse.json({ error: "Gemini a répondu, mais aucun texte n’a été trouvé dans la réponse. Vérifie la structure de la réponse dans les journaux Vercel." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("JARVIS chat error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur interne du serveur." }, { status: 500 });
  }
}