"use client";
import { FormEvent, useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string; audioUrl?: string };
type SpeechStatus = "idle" | "recording" | "transcribing";
const welcome = "Bonjour Mohammed. Je suis JARVIS. Je connais ton parcours, MATENGBEH INNOVATION et les projets de ton équipe. Tu peux me parler en français ou en anglais.";
function base64FromBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
export default function Home() {
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: welcome }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(true);
  const [notice, setNotice] = useState("");
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>("idle");
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);
  useEffect(() => () => { stream.current?.getTracks().forEach(t => t.stop()); if (audioRef.current) audioRef.current.pause(); }, []);

  async function speak(text: string, index: number) {
    if (!voice) return;
    setNotice("");
    setSpeakingIndex(index);
    try {
      const response = await fetch("/api/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const data = await response.json();
      if (!response.ok || !data.audio) throw new Error(data.error || "Synthèse vocale indisponible.");
      const bytes = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: data.mimeType || "audio/wav" }));
      setMessages(prev => prev.map((m, i) => i === index ? { ...m, audioUrl: url } : m));
      if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = url; await audioRef.current.play(); }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "La voix n'a pas pu être générée. Tu peux réessayer.");
    } finally { setSpeakingIndex(null); }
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
      if (typeof data.reply !== "string" || !data.reply.trim()) throw new Error("JARVIS n'a reçu aucune réponse textuelle.");
      const answerIndex = next.length;
      setMessages([...next, { role: "assistant", content: data.reply }]);
      if (voice) void speak(data.reply, answerIndex);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Impossible de joindre JARVIS."); }
    finally { setBusy(false); }
  }

  async function startRecording() {
    setNotice("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Ce navigateur ne permet pas l'enregistrement vocal. Sur iPhone, ouvre JARVIS dans Safari et autorise le microphone.");
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      stream.current = media;
      const mime = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(t => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      recorder.current = rec; chunks.current = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data); };
      rec.onerror = () => { setNotice("L'enregistrement a échoué. Vérifie l'autorisation du microphone."); setSpeechStatus("idle"); };
      rec.onstop = async () => {
        media.getTracks().forEach(t => t.stop()); stream.current = null; setSpeechStatus("transcribing");
        try {
          const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/mp4" });
          if (blob.size < 1000) throw new Error("Je n'ai presque rien entendu. Maintiens le micro pendant que tu parles, puis réessaie.");
          const audio = await base64FromBlob(blob);
          const response = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audio, mimeType: blob.type }) });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Transcription impossible.");
          if (data.text?.trim()) await send(data.text);
          else throw new Error("Je n'ai pas compris l'enregistrement. Réessaie plus près du microphone.");
        } catch (e) { setNotice(e instanceof Error ? e.message : "Erreur de transcription."); }
        finally { setSpeechStatus("idle"); }
      };
      rec.start(); setSpeechStatus("recording");
    } catch (e) {
      setNotice(e instanceof Error && e.name === "NotAllowedError" ? "Accès au microphone refusé. Dans les réglages Safari de l'iPhone, autorise le microphone pour ce site." : "Impossible d'accéder au microphone. Vérifie qu'aucune autre application ne l'utilise.");
    }
  }
  function stopRecording() { if (recorder.current?.state === "recording") recorder.current.stop(); }
  function submit(e: FormEvent) { e.preventDefault(); void send(); }

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="logo">J</div><div><b>JARVIS</b><small>MATENGBEH INNOVATION</small></div></div>
      <div className="sideLabel">ESPACE PERSONNEL</div><div className="active">◉　Nouvelle conversation</div>
      <div className="sideFoot"><i/> Assistant bilingue prêt</div>
    </aside>
    <section className="workspace">
      <header><div><span className="eyebrow">MATENGBEH INNOVATION / AI</span><h1>JARVIS<span className="online"> ●</span></h1><p>Your intelligence, at your voice.</p></div><button className="voiceToggle" onClick={() => setVoice(!voice)}>{voice ? "🔊 Voix activée" : "🔇 Voix désactivée"}</button></header>
      <div className="chat">
        {messages.map((m, i) => <div className={\`message \${m.role}\`} key={i}><div className="avatar">{m.role === "assistant" ? "J" : "MK"}</div><div className="bubble"><span className="speaker">{m.role === "assistant" ? "JARVIS" : "VOUS"}</span><p>{m.content}</p>{m.role === "assistant" && i > 0 && <button className="playVoice" onClick={() => m.audioUrl && audioRef.current ? (audioRef.current.src = m.audioUrl, void audioRef.current.play()) : void speak(m.content, i)}>{speakingIndex === i ? "Préparation de la voix…" : m.audioUrl ? "▶ Réécouter" : "🔊 Écouter la réponse"}</button>}</div></div>)}
        {busy && <div className="message assistant"><div className="avatar">J</div><div className="bubble"><span className="speaker">JARVIS</span><p className="typing">JARVIS réfléchit…</p></div></div>}
        <div ref={bottom}/>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <form className="composer" onSubmit={submit}>
        <button type="button" className={\`mic \${speechStatus === "recording" ? "recording" : ""}\`} onClick={speechStatus === "recording" ? stopRecording : startRecording} disabled={speechStatus === "transcribing" || busy} aria-label="Enregistrer un message vocal">{speechStatus === "recording" ? "■" : speechStatus === "transcribing" ? "…" : "🎙"}</button>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder={speechStatus === "recording" ? "J'écoute… appuie sur ■ pour terminer" : speechStatus === "transcribing" ? "Transcription en cours…" : "Écrivez ou parlez à JARVIS…"} disabled={busy || speechStatus !== "idle"}/>
        <button className="send" disabled={busy || speechStatus !== "idle" || !input.trim()} type="submit">↑</button>
      </form>
      <footer>Français · English　•　Voix IA　•　Connexion sécurisée</footer>
      <audio ref={audioRef} onEnded={() => setSpeakingIndex(null)} hidden />
    </section>
  </main>;
}