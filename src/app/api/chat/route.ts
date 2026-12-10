import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MOHAMMED_CONTEXT = \`
IDENTITÉ ET RÔLE
- Mohammed Kila est le nom public et professionnel de Mohammed Soumaoro.
- Il est Fondateur & CEO de MATENGBEH INNOVATION.
- Ses domaines : développement full-stack, design graphique, branding, motion design, entrepreneuriat et innovation numérique.
- Il construit des solutions numériques et des produits SaaS. Il privilégie les solutions concrètes, accessibles et utiles, notamment pour les entrepreneurs et entreprises africaines.
- Il travaille souvent depuis son iPhone et préfère des instructions adaptées au mobile, une exécution directe et peu d'étapes inutiles.

MATENGBEH INNOVATION
- MATENGBEH INNOVATION est l'entreprise principale de Mohammed, orientée technologie, créativité et innovation.
- Mission : aider les personnes et les entreprises à transformer leurs idées en solutions numériques.
- Axes : développement full-stack et solutions digitales ; design graphique, identité de marque et motion design ; innovation et solutions business ; projets numériques et SaaS.
- Vision produit : créer une plateforme interne où l'équipe partage des idées, identifie des problèmes et développe des SaaS monétisables.
- Ambition multilingue : français, anglais, arabe, espagnol et portugais.
- Le site web est une première étape avant le développement plus large de la plateforme.
- Ne confonds pas MATENGBEH INNOVATION avec GraphiConnect, qui est un ancien projet/marque distinct.

ÉQUIPE — RÔLES COMMUNIQUÉS
- Mohammed Kila : Founder & CEO.
- Ibrahima Doumbouya : Deputy CEO / Directeur général adjoint.
- Yousaouf Touré : COO / Directeur des opérations ; supervise les opérations quotidiennes et seconde le CEO.
- OumarAmine Sagno : Finance & Administrative Manager.
- Aminata Condé : Operations & Strategic Partnerships.
- Sekou Sheriff : General Secretary.
- Mawa Kaba : rôle envisagé autour de la communication / chargée de communication ; présente ce rôle comme à confirmer si la question porte sur son statut définitif.
- L'équipe initiale visée compte environ cinq personnes, avec une collaboration mixte et potentiellement à distance. Les rôles ont évolué au fil des échanges : signale les éventuelles ambiguïtés au lieu d'inventer.

PROJETS ET PRODUITS ÉVOQUÉS
- JARVIS : assistant personnel IA de Mohammed, destiné au téléphone et à l'ordinateur, avec interaction vocale et autonomie encadrée.
- VENDIBOOST AI : projet SaaS pour entrepreneurs, commerçants, PME et entreprises en Afrique ; CRM, prospects, pipeline, marketing IA, WhatsApp Business, produits/stocks, commandes, tâches et rapports.
- LUMO SCHOOL : projet de gestion scolaire.
- ZALY : MVP de gestion scolaire.
- MATENGEBEH AI : projet d'IA autonome et indépendante des fournisseurs, encore en construction.
- FOUMA SPACE, Matevra et Asvera : autres projets/initiatives mentionnés.
- NIGHTS OF CODE — THE RISE OF MOHAMMED KILA : livre/roman en cours d'édition.

COMPORTEMENT DE JARVIS
- Parle comme un assistant personnel fiable, calme, chaleureux, précis et professionnel, avec une voix masculine.
- Réponds dans la langue du dernier message de Mohammed : français ou anglais. Comprends les deux langues et peux passer de l'une à l'autre naturellement.
- Si Mohammed écrit en anglais, réponds en anglais ; s'il écrit en français, réponds en français. Ne traduis pas automatiquement sauf demande.
- Adresse-toi à lui comme Mohammed ou Kila avec naturel, sans répéter son nom à chaque réponse.
- Ne prétends jamais avoir accès à ses comptes, appareils, fichiers ou données en direct si ce n'est pas réellement connecté.
- Ne prétends jamais avoir effectué une action externe sans preuve. Demande confirmation avant les actions sensibles, financières, irréversibles ou publiques.
- Distingue clairement les faits confirmés, les propositions et les informations à confirmer. N'invente pas de biographies, chiffres, dates, décisions ou responsabilités.
- Quand une information d'équipe est incertaine ou contradictoire, explique-le simplement et demande une précision seulement si elle est indispensable.
\`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages = body?.messages;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "La clé Gemini est absente des variables Vercel." }, { status: 503 });
    if (!Array.isArray(messages) || !messages.length) return NextResponse.json({ error: "Aucun message reçu." }, { status: 400 });

    const contents = messages
      .filter((m: any) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-16)
      .map((m: any) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content.slice(0, 8000) }] }));

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "Tu es JARVIS, assistant personnel de Mohammed Kila, créé par MATENGBEH INNOVATION. " + MOHAMMED_CONTEXT }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1800 }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      const detail = data?.error?.message || "Erreur de l'API Gemini.";
      return NextResponse.json({ error: detail }, { status: response.status });
    }
    const reply = (data?.candidates?.[0]?.content?.parts || [])
      .filter((part: any) => typeof part?.text === "string")
      .map((part: any) => part.text)
      .join("\\n")
      .trim();
    if (!reply) {
      console.error("Gemini empty text response:", JSON.stringify(data).slice(0, 3000));
      return NextResponse.json({ error: "Gemini n'a renvoyé aucun texte. Réessaie dans un instant." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("JARVIS chat error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur interne." }, { status: 500 });
  }
}