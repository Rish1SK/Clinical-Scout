import ResultsScreen from "./ResultsScreen";
import { sampleAnswers, samplePatient, sampleTrials } from "./sampleCase";
import useSampleRun from "./useSampleRun";

function SampleResults({ onExit }) {
  const { run, start, stop, check } = useSampleRun(sampleTrials);
  if (!run) return null;
  return (
    <ResultsScreen
      run={{ ...run, trials: sampleTrials }}
      stop={stop}
      check={check}
      restart={start}
      restartLabel="Replay"
      onExit={onExit}
      patient={samplePatient}
      answers={sampleAnswers}
      note="Sample case. The patient and every trial are invented, and nothing here is medical advice."
    />
  );
}

export default SampleResults;
