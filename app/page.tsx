"use client";
import { useState } from "react";

export default function Home() {
  const [token, setToken] = useState("");
  const [f, setF] = useState({ email: "", password: "", diet: "veg", allergens: "", city: "Bengaluru", address: "", budget: "500" });
  const [history, setHistory] = useState<{ role: string; content: string }[]>([]);
  const [pending, setPending] = useState<any>(null);
  const [cart, setCart] = useState<any>(null);
  const [trace, setTrace] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const post = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) throw new Error(typeof data.error === "string" ? data.error : JSON.stringify(data.error));
    return data;
  };
  async function auth(kind: "signup" | "login") {
    setError("");
    const body = kind === "login" ? f : { ...f, allergens: f.allergens.split(",").map((s) => s.trim()).filter(Boolean),
      budget: Number(f.budget), address: f.address || undefined };
    try { setToken((await post(`/api/auth/${kind}`, body)).token); } catch (e) { setError((e as Error).message); }
  }
  async function send(message = text) {
    if (!message.trim() || busy) return;
    const h = [...history, { role: "user", content: message }];
    setHistory(h); setText(""); setBusy(true); setError("");
    try {
      const d = await post("/api/genie", { history: h, pending });
      setHistory([...h, { role: "assistant", content: d.reply }]);
      setPending(d.pending); setCart(d.cart); setTrace(d.trace);
      speechSynthesis.speak(new SpeechSynthesisUtterance(d.reply));
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  function listen() {
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) return setError("Voice input is not supported in this browser");
    const rec = new SR(); rec.lang = "en-IN";
    rec.onresult = (e: any) => setText(e.results[0][0].transcript); // user reviews it, then sends
    rec.start();
  }

  if (!token) return (
    <main style={{ display: "grid", gap: 8, maxWidth: 360 }}>
      <h1>Twiggy Genie</h1>
      {Object.keys(f).map((k) => (
        <label key={k}>{k === "allergens" ? "allergens (dairy, gluten, soy, peanut, tree_nut, egg, shellfish)" : k}
          <input style={{ width: "100%" }} type={k === "password" ? "password" : "text"} value={(f as any)[k]}
            onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        </label>))}
      <small>diet: veg, jain, eggetarian or nonveg. Login needs only email and password.</small>
      <button onClick={() => auth("signup")}>Sign up</button>
      <button onClick={() => auth("login")}>Log in</button>
      <p style={{ color: "crimson" }}>{error}</p>
    </main>);

  return (
    <main style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
      <section style={{ flex: "2 1 320px" }}>
        <h1>Twiggy Genie</h1>
        {history.map((m, i) => <p key={i} style={{ whiteSpace: "pre-wrap" }}><b>{m.role === "user" ? "You" : "Genie"}:</b> {m.content}</p>)}
        {busy && <p>Working…</p>}
        <p style={{ color: "crimson" }}>{error}</p>
        <input style={{ width: "60%" }} value={text} placeholder="spicy veg under ₹300, no peanuts"
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
        <button onClick={() => send()} disabled={busy}>Send</button>
        <button onClick={listen}>Speak</button>
        {pending && <button onClick={() => send("yes")} disabled={busy}>Yes, place it</button>}
        {trace.map((t, i) => <details key={i}><summary>{t.tool}{t.error ? " (failed)" : ""}</summary>
          <pre style={{ overflowX: "auto" }}>{JSON.stringify({ args: t.args, result: t.result }, null, 2)}</pre></details>)}
      </section>
      <aside style={{ flex: "1 1 220px" }}>
        <h2>Cart</h2>
        {cart?.items?.length ? cart.items.map((i: any) => <p key={i.dish_id}>{i.qty} × {i.name}: ₹{i.price * i.qty}</p>) : <p>Empty</p>}
        <b>Total: ₹{cart?.total ?? 0}</b>
      </aside>
    </main>);
}
