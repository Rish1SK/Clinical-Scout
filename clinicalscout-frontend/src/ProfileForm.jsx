import { useState } from "react";
import { FACT_LABELS, factLabel } from "./facts";

const CORE = ["condition", "stage", "biomarkers", "prior_treatments"];

let lastId = 0;
const row = (name, value = "", inferred = false) => {
  lastId += 1;
  return { id: lastId, name, value, inferred };
};

function startingRows(facts) {
  const rows = facts.map((fact) => row(fact.name, fact.value, fact.source === "inferred"));
  const known = new Set(facts.map((fact) => fact.name));
  // Blank rows ask for the facts that matter most and were not mentioned.
  return [...rows, ...CORE.filter((name) => !known.has(name)).map((name) => row(name))];
}

// Shows what Agent 1 understood, so the patient can correct it before anything is searched.
function ProfileForm({ profile, onSearch, onBack }) {
  const [age, setAge] = useState(profile.age ?? "");
  const [sex, setSex] = useState(profile.sex ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [miles, setMiles] = useState(profile.travel_miles);
  const [searchFor, setSearchFor] = useState(profile.conditions.join(", "));
  const [rows, setRows] = useState(() => startingRows(profile.facts));
  const [conflicts, setConflicts] = useState(profile.conflicts);

  const change = (id, changes) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, ...changes } : r)));

  const submit = (e) => {
    e.preventDefault();
    const conditions = searchFor.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);
    onSearch({
      ...profile,
      age: age === "" ? null : Number(age),
      sex: sex || null,
      location: location.trim(),
      travel_miles: Number(miles),
      conditions,
      conflicts,
      facts: rows
        .filter((r) => r.value.trim())
        .map((r) => ({ name: r.name, value: r.value.trim(), source: "stated" })),
    });
  };

  return (
    <form className="profile" onSubmit={submit}>
      <h2>Check what we understood</h2>
      <p>Correct anything that is wrong. Trials are checked against exactly these details.</p>

      {conflicts.map((conflict) => (
        <div key={`${conflict.name}-${conflict.first}`} className="notice">
          <p>
            <b>{factLabel(conflict.name)}:</b> you said both “{conflict.first}” and “{conflict.second}”.
            Keep the right one below. Until this is settled, trials treat it as unknown.
          </p>
          <button
            type="button"
            className="quiet"
            onClick={() => setConflicts((list) => list.filter((c) => c !== conflict))}
          >
            It is settled
          </button>
        </div>
      ))}

      <div className="fields">
        <label>
          Age
          <input type="number" min="0" max="120" value={age} onChange={(e) => setAge(e.target.value)} />
        </label>
        <label>
          Sex
          <select value={sex} onChange={(e) => setSex(e.target.value)}>
            <option value="">Not given</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
          </select>
        </label>
        <label>
          ZIP code, or city and state
          <input
            required
            minLength={2}
            maxLength={100}
            placeholder="Chicago, IL"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>
        <label>
          Miles you can travel
          <input type="number" required min="1" max="3000" value={miles} onChange={(e) => setMiles(e.target.value)} />
        </label>
      </div>
      <label>
        Search for (separate names with commas)
        <input required value={searchFor} onChange={(e) => setSearchFor(e.target.value)} />
      </label>

      <h3>Your details</h3>
      {rows.map((r) => (
        <div key={r.id} className="fact">
          <select aria-label="Kind of detail" value={r.name} onChange={(e) => change(r.id, { name: e.target.value })}>
            {Object.entries(FACT_LABELS).map(([name, label]) => (
              <option key={name} value={name}>
                {label}
              </option>
            ))}
          </select>
          <input
            aria-label={factLabel(r.name)}
            maxLength={300}
            placeholder="Not mentioned"
            value={r.value}
            onChange={(e) => change(r.id, { value: e.target.value, inferred: false })}
          />
          <button
            type="button"
            className="quiet"
            aria-label={`Remove ${factLabel(r.name)}`}
            onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))}
          >
            Remove
          </button>
          {r.inferred && <p>We worked this out from your description. Please check it.</p>}
        </div>
      ))}
      <button type="button" className="quiet" onClick={() => setRows((list) => [...list, row("other")])}>
        Add a detail
      </button>

      <div className="actions">
        <button type="button" className="quiet" onClick={onBack}>
          Back
        </button>
        <button type="submit" className="main-button">
          Find matching trials
        </button>
      </div>
    </form>
  );
}

export default ProfileForm;
