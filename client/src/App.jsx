import { useEffect, useRef, useState } from "react";

async function api(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Server error. Try again.");
  return data;
}

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

function loadHistory() {
  try { return JSON.parse(localStorage.getItem("history")) || []; } catch { return []; }
}

const sample = {
  role: "MERN Stack Developer",
  level: "Fresher",
  type: "technical",
  count: 5,
  context: "Built a property rental platform using MongoDB, Express, React and Node.",
};

export default function App() {
  const [form, setForm] = useState({ role: "", level: "Fresher", type: "technical", count: 5, context: "" });
  const [resume, setResume] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [index, setIndex] = useState(0);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(false);
  const [history, setHistory] = useState(loadHistory);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then((d) => setDemo(d.demo)).catch(() => {});
  }, []);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function pickResume(e) {
    const file = e.target.files[0] || null;
    const bad = file && (!file.name.toLowerCase().endsWith(".pdf") || file.size > 3 * 1024 * 1024);
    setError(bad ? "Choose a PDF file under 3 MB." : "");
    if (bad) e.target.value = "";
    setResume(bad ? null : file);
  }

  async function start(values, file) {
    setError("");
    setBusy("Preparing your questions…");
    try {
      const body = file ? { ...values, resume: await toBase64(file) } : values;
      const data = await api("/api/questions", body);
      setForm(values);
      setQuestions(data.questions);
      setAnswers(data.questions.map(() => ""));
      setIndex(0);
    } catch (e) { setError(e.message); }
    setBusy("");
  }

  async function finish() {
    setError("");
    setBusy("Reviewing your answers…");
    try {
      const data = await api("/api/evaluate", {
        role: form.role,
        level: form.level,
        answers: questions.map((question, i) => ({ question, answer: answers[i] })),
      });
      const score = Math.round((data.items.reduce((s, i) => s + i.score, 0) / data.items.length) * 10);
      setReport({ ...data, score });
      const next = [{ role: form.role, score, date: new Date().toLocaleDateString("en-IN") }, ...history].slice(0, 5);
      setHistory(next);
      try { localStorage.setItem("history", JSON.stringify(next)); } catch { /* storage blocked */ }
    } catch (e) { setError(e.message); }
    setBusy("");
  }

  function reset() {
    setQuestions([]);
    setReport(null);
    setError("");
  }

  return (
    <div className="page">
      <header>
        <button className="logo" onClick={reset} disabled={!!busy}>Prep<span>Room</span></button>
        {demo && <span className="badge">Demo mode</span>}
      </header>

      {error && <div className="error" role="alert">{error}</div>}

      {busy ? (
        <div className="card center"><div className="spinner" /><p>{busy}</p></div>
      ) : report ? (
        <Report report={report} questions={questions} answers={answers} onReset={reset} />
      ) : questions.length ? (
        <Interview
          question={questions[index]}
          index={index}
          total={questions.length}
          value={answers[index]}
          onChange={(text) => setAnswers((a) => a.map((v, i) => (i === index ? text(v) : v)))}
          onBack={() => setIndex(index - 1)}
          onNext={() => (index === questions.length - 1 ? finish() : setIndex(index + 1))}
        />
      ) : (
        <>
          <section className="hero">
            <h1>Practise the interview before it counts.</h1>
            <p>Questions made for your role, then a scored report with better answers.</p>
          </section>
          <form className="card" onSubmit={(e) => { e.preventDefault(); start(form, resume); }}>
            <label>Job role
              <input required maxLength={80} value={form.role} onChange={set("role")} placeholder="e.g. Frontend Developer" />
            </label>
            <div className="row">
              <label>Experience
                <select value={form.level} onChange={set("level")}>
                  <option>Fresher</option><option>1-2 years</option><option>3+ years</option>
                </select>
              </label>
              <label>Round
                <select value={form.type} onChange={set("type")}>
                  <option value="technical">Technical</option><option value="HR">HR</option><option value="mixed">Mixed</option>
                </select>
              </label>
              <label>Questions
                <select value={form.count} onChange={set("count")}>
                  <option value={5}>5</option><option value={10}>10</option><option value={15}>15</option>
                </select>
              </label>
            </div>
            <label>Upload resume (PDF, optional)
              <input type="file" accept=".pdf,application/pdf" onChange={pickResume} />
              {resume && <span>Selected: {resume.name}</span>}
              {demo && <span> Demo mode does not read resumes. Add an API key.</span>}
            </label>
            <label>Job description or extra notes (optional)
              <textarea rows={4} maxLength={4000} value={form.context} onChange={set("context")} placeholder="Paste the job description to get questions that match it." />
            </label>
            <div className="actions">
              <button type="button" className="ghost" onClick={() => start(sample)}>Try a sample</button>
              <button type="submit">Start interview</button>
            </div>
          </form>
          {history.length > 0 && (
            <div className="card">
              <h2>Recent attempts</h2>
              {history.map((h, i) => (
                <div className="history" key={i}><span>{h.role}</span><span>{h.date}</span><strong>{h.score}%</strong></div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Interview({ question, index, total, value, onChange, onBack, onNext }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [micError, setMicError] = useState("");
  const recognition = useRef(null);
  const wanted = useRef(false); // true until the user (or an error) stops the mic
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

  // Stop the mic when the question changes so speech cannot land in the wrong answer.
  useEffect(() => () => {
    wanted.current = false;
    recognition.current?.abort();
    recognition.current = null;
    setListening(false);
    setInterim("");
    setMicError("");
  }, [index]);

  function toggleMic() {
    if (listening) {
      wanted.current = false;
      recognition.current?.stop();
      return;
    }
    const r = new Speech();
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let done = "";
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) done += text;
        else live += text;
      }
      setInterim(live);
      if (done) onChange((old) => `${old} ${done.trim()}`.trim().slice(0, 3000));
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wanted.current = false;
      const messages = {
        "not-allowed": "Mic is blocked. Allow it from the icon in the address bar.",
        "audio-capture": "No microphone found.",
        network: "Speech service not reachable. Use Google Chrome and check your internet.",
      };
      setMicError(messages[e.error] || `Mic error: ${e.error}`);
    };
    // Browsers end recognition after a pause, so restart it until the user stops.
    r.onend = () => {
      if (recognition.current !== r) return;
      setInterim("");
      if (wanted.current) {
        try { return r.start(); } catch { wanted.current = false; }
      }
      setListening(false);
    };
    recognition.current = r;
    wanted.current = true;
    setMicError("");
    r.start();
    setListening(true);
  }

  return (
    <div className="card">
      <div className="progress"><div style={{ width: `${((index + 1) / total) * 100}%` }} /></div>
      <p className="muted">Question {index + 1} of {total}</p>
      <h2>{question}</h2>
      <textarea rows={8} maxLength={3000} value={value} onChange={(e) => { const t = e.target.value; onChange(() => t); }} placeholder="Type your answer, or use the mic." />
      {listening && <p className="muted">🔴 Listening… {interim}</p>}
      {micError && <div className="error" role="alert">{micError}</div>}
      {!Speech && <p className="muted">Voice input is not supported in this browser. Try Google Chrome.</p>}
      <div className="actions">
        {index > 0 && <button className="ghost" onClick={onBack}>Back</button>}
        {Speech && <button className="ghost" onClick={toggleMic}>{listening ? "■ Stop mic" : "🎤 Speak"}</button>}
        <button onClick={onNext}>{index === total - 1 ? "Get my report" : "Next"}</button>
      </div>
    </div>
  );
}

function Report({ report, questions, answers, onReset }) {
  return (
    <>
      <div className="card center">
        <div className="score" style={{ "--p": report.score }}><span>{report.score}%</span></div>
        <p>{report.summary}</p>
      </div>
      <div className="row">
        {[["Strengths", report.strengths], ["Work on", report.improvements]].map(([title, items]) =>
          items.length > 0 && (
            <div className="card" key={title}><h2>{title}</h2><ul>{items.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
          )
        )}
      </div>
      {report.items.map((item, i) => (
        <details className="card" key={i}>
          <summary><span>{questions[i]}</span><strong>{item.score}/10</strong></summary>
          <p><b>Your answer:</b> {answers[i] || "Not answered"}</p>
          <p><b>Feedback:</b> {item.feedback}</p>
          {item.betterAnswer && <p><b>Better answer:</b> {item.betterAnswer}</p>}
        </details>
      ))}
      <div className="actions"><button onClick={onReset}>New interview</button></div>
    </>
  );
}