"use client";
import { FormEvent, useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
const welcome = "Bonjour Mohammed. Je suis JARVIS, votre assistant personnel. Comment puis-je vous aider ?";
declare global { interface Window { SpeechRecognition?: any; webkitSpeechRecognition?: any } }

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: welcome }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(true);
  const [notice, setNotice] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  function speak(text: string) {
    if (!voice || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    utterance.rate = 0.96;
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find(v => /fr/i.test(v.lang) && /male|homme|thomas|paul/i.test(v.name)) || voices.find(v => /fr/i.test(v.lang)) || null;
    window.speechSynthesis.speak(utterance);
  }

  async function send(text = input) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Message[] = [...messages, { role: "user", content: question }];
    setInput(""); setNotice(""); setMessages(next); setBusy(true);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Une erreur est survenue.");
      if (typeof data.reply !== "string" || !data.reply.trim()) throw new Error("Le serveur n’a renvoyé aucun texte exploitable.");
      const updated = [...next, { role: "assistant" as const, content: data.reply }];
      setMessages(updated); speak(data.reply);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Impossible de joindre JARVIS.");
    } finally { setBusy(false); }
  }

  function submit(e: FormEvent) { e.preventDefault(); void send(); }
  function listen() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setNotice("La reconnaissance vocale n’est pas prise en charge par ce navigateur. Utilise la dictée du clavier iPhone."); return; }
    const rec = new Recognition(); rec.lang = "fr-FR"; rec.interimResults = false;
    rec.onresult = (event: any) => { const text = event.results?.[0]?.[0]?.transcript; if (text) void send(text); };
    rec.onerror = () => setNotice("La reconnaissance vocale a échoué. Vérifie l’autorisation du microphone.");
    rec.start();
  }

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="logo">J</div><div><b>JARVIS</b><small>MATENGBEH INNOVATION</small></div></div>
      <div className="sideLabel">ESPACE PERSONNEL</div>
      <div className="active">◉　Nouvelle conversation</div>
      <div className="sideFoot"><i/> Système prêt à assister</div>
    </aside>
    <section className="workspace">
      <header><div><span className="eyebrow">ASSISTANT INTELLIGENT</span><h1>Bonjour, Mohammed.</h1><p>Que souhaitez-vous accomplir aujourd’hui ?</p></div><button className="voiceToggle" onClick={() => setVoice(!voice)}>{voice ? "🔊 Voix activée" : "🔇 Voix désactivée"}</button></header>
      <div className="chat">
        {messages.map((m, i) => <div className={`message ${m.role}`} key={i}><div className="avatar">{m.role === "assistant" ? "J" : "M"}</div><div className="bubble"><span className="speaker">{m.role === "assistant" ? "JARVIS" : "VOUS"}</span><p>{m.content}</p></div></div>)}
        {busy && <div className="message assistant"><div className="avatar">J</div><div className="bubble"><span className="speaker">JARVIS</span><p className="typing">JARVIS réfléchit…</p></div></div>}
        <div ref={bottom}/>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <form className="composer" onSubmit={submit}><button type="button" className="mic" onClick={listen} aria-label="Parler">🎙</button><input value={input} onChange={e => setInput(e.target.value)} placeholder="Écrivez votre message à JARVIS…" disabled={busy}/><button className="send" disabled={busy || !input.trim()} type="submit">Envoyer　↑</button></form>
      <footer>JARVIS peut faire des erreurs. Vérifiez les informations importantes.</footer>
    </section>
  </main>;
}