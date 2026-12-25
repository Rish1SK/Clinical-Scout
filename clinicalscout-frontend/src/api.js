// Every call to the backend. A failure throws an ApiError with a code the screens can explain.
export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function post(path, body, signal) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("backend_unreachable", "The ClinicalScout backend is not running.");
  }
  const text = await response.text();
  // Without a backend, the development server answers with an empty error page.
  if (!text) throw new ApiError("backend_unreachable", "The ClinicalScout backend is not running.");
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON, so it is handled as an unexpected answer below.
  }
  if (response.ok && data) return data;
  if (data?.code) throw new ApiError(data.code, data.message);
  if (response.status === 422) {
    throw new ApiError("invalid", "Some details could not be used. Please check them and try again.");
  }
  throw new ApiError("server_error", "Something went wrong in the backend. Its window shows the details.");
}

export const readProfile = (text, signal) => post("/profile", { text }, signal);
export const findTrials = (profile, signal) => post("/shortlist", profile, signal);
export const checkTrial = (nctId, profile, signal) => post(`/trials/${nctId}/check`, profile, signal);

const EXPLANATIONS = {
  backend_unreachable: "The ClinicalScout backend is not running. Start it, then try again.",
  allowance_used: "The free daily limit has been reached. Please try again later.",
  model_unavailable: "The AI model is not available right now.",
  search_unavailable: "ClinicalTrials.gov cannot be searched right now. This does not mean there are no trials.",
};

export function explain(error) {
  const text = EXPLANATIONS[error.code] ?? error.message;
  // The backend's own words help here, for example when the Groq key is missing.
  return error.code === "model_unavailable" ? `${text} ${error.message}.` : text;
}
