import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

const TEXT = "I am 58 with stage 4 colon cancer and live in Chicago, IL.";
const PROFILE = {
  age: 58, sex: null, location: "Chicago, IL", travel_miles: 50, preferred_phases: [],
  facts: [{ name: "stage", value: "Stage 4", source: "stated" }],
  conflicts: [], conditions: ["colon cancer"], terms: [],
};
const ranked = (n) => ({
  trial: { nct_id: `NCT0000000${n}`, title: `Trial ${n}`, status: "RECRUITING", phases: ["PHASE1", "PHASE2"] },
  nearest_site: { facility: "City Hospital", city: "Chicago" },
  distance_miles: 3.2, score: 50, reasons: ["Studies colon cancer"], unchecked: ["sex"],
  url: `https://clinicaltrials.gov/study/NCT0000000${n}`,
});
const shortlist = (trials, extra) => ({
  result: { trials, removed_by: {}, found_at_any_distance: null, ...extra }, tried: [],
});
const CHECK = {
  status: "RECRUITING", fit: "likely", summary: "A trial of a new drug.", questions: [], records: [],
  requirements: ["met", "unknown"].map((verdict) => ({
    plain: "Same wording", quote: "Adults", kind: "must_have", verdict, why: `It is ${verdict}`,
    fact: "stage", patient_fact: verdict === "met" ? "Stage 4" : null, inferred: false, settles: null,
  })),
};

const answer = (body, status = 200) => ({
  ok: status < 400, status, text: async () => (body === "" ? "" : JSON.stringify(body)),
});
const failure = (code, status) => answer({ code, message: "Details" }, status);
let handlers;
let calls;

async function wait(ms) {
  for (let t = 0; t < ms; t += 100) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
  }
}
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const checksMade = () => calls.filter((c) => c.path.endsWith("/check"));

async function readProfile() {
  render(<App />);
  fireEvent.change(screen.getByLabelText("Your situation"), { target: { value: TEXT } });
  click("Continue");
  await wait(100);
}
async function search() {
  await readProfile();
  click("Find matching trials");
  await wait(300);
}

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  handlers = {
    profile: () => answer({ profile: PROFILE, missing: [] }),
    shortlist: () => answer(shortlist([1, 2, 3, 4, 5, 6].map(ranked))),
    check: () => answer(CHECK),
  };
  vi.stubGlobal("fetch", async (path, options) => {
    calls.push({ path, body: JSON.parse(options.body) });
    return handlers[path.split("/").pop()](options);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("a corrected profile is searched, and the best five trials are checked", async () => {
  await readProfile();
  fireEvent.change(screen.getByLabelText("Stage"), { target: { value: "Stage 3" } });
  fireEvent.change(screen.getByLabelText("Biomarkers"), { target: { value: "KRAS G12C" } });
  click("Find matching trials");
  await wait(300);

  const sent = calls.find((c) => c.path === "/api/shortlist").body;
  expect(sent.facts.map((f) => f.value)).toEqual(["Stage 3", "KRAS G12C"]);
  expect(checksMade()).toHaveLength(5);
  expect(checksMade()[0].body).toEqual(sent);
  expect(screen.getByRole("status")).toHaveTextContent("5 of 6 trials checked");
  // The label comes from the backend, even with an unknown, and the unknown stays visible.
  expect(screen.getAllByText(/Likely fit/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/1 unknown/).length).toBeGreaterThan(0);
  expect(screen.getByRole("link", { name: "View on ClinicalTrials.gov" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Your question")).toBeNull();
});

test("a trial beyond the best five is checked on request", async () => {
  await search();
  click("Check this trial");
  await wait(200);
  expect(checksMade()[5].path).toBe("/api/trials/NCT00000006/check");
  expect(screen.getByRole("status")).toHaveTextContent("6 of 6 trials checked");
});

test("reaching the daily limit stops the queue and keeps finished checks", async () => {
  handlers.check = () => (checksMade().length === 1 ? answer(CHECK) : failure("allowance_used", 503));
  await search();
  expect(checksMade()).toHaveLength(2);
  expect(screen.getByRole("status")).toHaveTextContent("The free daily limit has been reached");
  expect(screen.getByRole("status")).toHaveTextContent("1 of 6 trials checked");
});

test("one trial that fails does not stop the others", async () => {
  handlers.check = () => (checksMade().length === 1 ? failure("unknown_trial", 404) : answer(CHECK));
  await search();
  expect(checksMade()).toHaveLength(5);
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});

test("Stop ends the checks, and Check the rest continues them", async () => {
  handlers.check = ({ signal }) =>
    checksMade().length === 2
      ? new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(new DOMException("Stopped", "AbortError")));
        })
      : answer(CHECK);
  await search();
  click("Stop");
  await wait(100);
  expect(screen.getByRole("status")).toHaveTextContent("Stopped. 1 of 6 trials checked");
  click("Check the rest");
  await wait(300);
  expect(screen.getByRole("status")).toHaveTextContent("5 of 6 trials checked");
});

test("finding nothing and being unable to search read differently", async () => {
  handlers.shortlist = () => answer(shortlist([], { removed_by: { distance: 4 }, found_at_any_distance: 9 }));
  await search();
  expect(screen.getByRole("alert")).toHaveTextContent("The search worked");
  expect(screen.getByRole("alert")).toHaveTextContent("At any distance there are 9");

  handlers.shortlist = () => failure("search_unavailable", 503);
  click("Edit details");
  click("Find matching trials");
  await wait(200);
  expect(screen.getByRole("alert")).toHaveTextContent("This does not mean there are no trials");
  handlers.shortlist = () => answer(shortlist([ranked(1)]));
  click("Try again");
  await wait(300);
  expect(screen.getByRole("status")).toHaveTextContent("1 of 1 trials checked");
});

test("a backend that is not running is explained, and the description is kept", async () => {
  handlers.profile = () => answer("", 500);
  await readProfile();
  expect(screen.getByRole("alert")).toHaveTextContent("The ClinicalScout backend is not running");
  expect(screen.getByLabelText("Your situation")).toHaveValue(TEXT);
});
