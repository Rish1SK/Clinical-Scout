import ResultsScreen from "./ResultsScreen";
import { describeProfile } from "./liveCase";
import useLiveRun from "./useLiveRun";

function LiveResults({ profile, onEdit, onExit }) {
  const { run, start, stop, check } = useLiveRun(profile);
  return (
    <ResultsScreen
      run={run}
      stop={stop}
      check={check}
      restart={start}
      onEdit={onEdit}
      onExit={onExit}
      patient={describeProfile(profile)}
      note="Real trials from ClinicalTrials.gov, checked by AI, which can be wrong. This is not medical advice. Discuss it with a doctor."
    />
  );
}

export default LiveResults;
