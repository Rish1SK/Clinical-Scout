import { useEffect, useRef, useState } from "react";
import { explain, readProfile } from "./api";
import ProfileForm from "./ProfileForm";
import LiveResults from "./results/LiveResults";
import SampleResults from "./results/SampleResults";
import "./App.css";

const EXAMPLE =
  "Describe an invented situation in plain language. For example: I am a 54-year-old woman with stage 3 non-small cell lung cancer with an EGFR mutation. I live in Chicago, IL and can travel up to 50 miles.";

// Screens: describe, profile, live and sample.
function App() {
  const [screen, setScreen] = useState("describe");
  const [text, setText] = useState("");
  const [profile, setProfile] = useState(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(null);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);

  const read = async (e) => {
    e.preventDefault();
    request.current = new AbortController();
    setReading(true);
    setError(null);
    try {
      const reply = await readProfile(text.trim(), request.current.signal);
      setProfile(reply.profile);
      setScreen("profile");
    } catch (problem) {
      if (problem.name !== "AbortError") setError(explain(problem));
    } finally {
      setReading(false);
    }
  };

  if (screen === "sample") return <SampleResults onExit={() => setScreen("describe")} />;
  if (screen === "live") {
    return (
      <LiveResults
        profile={profile}
        onEdit={() => setScreen("profile")}
        onExit={() => setScreen("describe")}
      />
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>ClinicalScout</h1>
        <p>Find clinical trials worth discussing with your doctor</p>
      </header>
      <main className="app-main">
        {screen === "profile" ? (
          <ProfileForm
            profile={profile}
            onBack={() => setScreen("describe")}
            onSearch={(confirmed) => {
              setProfile(confirmed);
              setScreen("live");
            }}
          />
        ) : (
          <form className="describe" onSubmit={read}>
            <p className="notice">
              This is a demo. Please use invented details, not a real person's. Nothing here is medical
              advice.
            </p>
            <label htmlFor="description">Your situation</label>
            <textarea
              id="description"
              rows={7}
              minLength={20}
              maxLength={6000}
              required
              placeholder={EXAMPLE}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={reading}
            />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button type="button" className="quiet" onClick={() => setScreen("sample")} disabled={reading}>
                Open the sample case
              </button>
              <button type="submit" className="main-button" disabled={reading || text.trim().length < 20}>
                {reading ? "Reading your description" : "Continue"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export default App;
