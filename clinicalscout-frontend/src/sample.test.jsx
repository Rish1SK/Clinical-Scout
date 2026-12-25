import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { sampleAnswers, sampleTrials } from "./results/sampleCase";
import { overallResult } from "./results/verdicts";

const [first] = sampleTrials;
const ordered = ["not_met", "unknown", "met"].flatMap((v) =>
  first.requirements.filter((r) => r.verdict === v)
);

// Lets timers, promises and typing frames run in small steps.
async function wait(ms) {
  for (let t = 0; t < ms; t += 100) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
  }
}
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test("the home page waits for a description", () => {
  render(<App />);
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
});

test("the overall result follows from the verdicts", () => {
  expect(sampleTrials.map(overallResult)).toEqual([
    "Possible fit",
    "Not a fit",
    "Likely fit",
    "Possible fit",
    "Not a fit",
  ]);
});

test("the sample case types out the first trial, and Show all finishes it", async () => {
  render(<App />);
  click("Open the sample case");
  expect(screen.getByRole("status")).toHaveTextContent("Reading your description");

  await wait(11000);
  expect(screen.queryByText(first.summary)).not.toBeInTheDocument();
  expect(document.querySelector(".rs-typing").textContent.length).toBeGreaterThan(5);

  click("Show all");
  await wait(100);
  expect(screen.getByText(first.summary)).toBeInTheDocument();
  ordered.forEach((r) => expect(screen.getByText(r.explanation)).toBeInTheDocument());
  expect(document.querySelector(".rs-typing")).toBeNull();
});

test("Stop cancels waiting checks, and Check the rest finishes them", async () => {
  render(<App />);
  click("Open the sample case");
  await wait(12000);
  click("Stop");
  await wait(10000);
  expect(screen.getByRole("status")).toHaveTextContent("Stopped. 1 of 5 trials checked");
  expect(screen.getAllByRole("button", { name: "Check this trial" })).toHaveLength(4);

  click("Check the rest");
  await wait(26000);
  expect(screen.getByRole("status")).toHaveTextContent("All 5 trials checked");
});

test("a follow-up question can be answered, or stopped before the reply", async () => {
  render(<App />);
  click("Open the sample case");
  const { question, answer } = sampleAnswers[2];

  const send = () => fireEvent.submit(screen.getByLabelText("Your question").closest("form"));

  click(question);
  await wait(500);
  send(); // The Send button is a Stop button while a reply is pending.
  await wait(3000);
  expect(screen.getByText("Stopped before a reply arrived.")).toBeInTheDocument();

  click(question);
  await wait(6000);
  expect(document.querySelectorAll(".rs-reply")[1]).toHaveTextContent(answer.replace(/\s+/g, " "));
});
