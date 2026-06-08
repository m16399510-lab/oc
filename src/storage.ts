import type { AgeBand, Answers } from "./questions";

export interface AiSettings {
  apiBaseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface AnalysisResult {
  createdAt: string;
  soulAnalysis: string;
  highlights: string[];
  tensionPoints: string[];
  growthAdvice: string[];
  relationshipHints: string[];
  intimacyProfile?: string;
}

export interface TemplateState {
  fileName: string;
  content: string;
  draftMarkdown: string;
  templateFitNotes: string[];
  missingInfoSuggestions: string[];
}

export const defaultAiSettings: AiSettings = {
  apiBaseUrl: "https://api.yuyanjia.top/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  temperature: 1,
};

const SETTINGS_KEY = "ocSoul.settings.v1";
const ANSWERS_KEY = "ocSoul.answers.v1";
const ANALYSIS_KEY = "ocSoul.analysis.v1";
const TEMPLATE_KEY = "ocSoul.template.v1";
const AGE_KEY = "ocSoul.ageBand.v1";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadSettings(): AiSettings {
  const stored = readJson<Partial<AiSettings>>(SETTINGS_KEY, {});
  return {
    ...defaultAiSettings,
    ...stored,
    apiBaseUrl: typeof stored.apiBaseUrl === "string" && stored.apiBaseUrl.trim()
      ? stored.apiBaseUrl
      : defaultAiSettings.apiBaseUrl,
    apiKey: typeof stored.apiKey === "string" ? stored.apiKey : "",
    model: typeof stored.model === "string" && stored.model.trim() ? stored.model : defaultAiSettings.model,
    temperature: 1,
  };
}

export function saveSettings(settings: AiSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, temperature: 1 }));
}

export function loadAnswers(): Answers {
  return readJson<Answers>(ANSWERS_KEY, {});
}

export function saveAnswers(answers: Answers) {
  localStorage.setItem(ANSWERS_KEY, JSON.stringify(answers));
}

export function loadAgeBand(): AgeBand {
  const value = localStorage.getItem(AGE_KEY);
  if (value === "under16" || value === "sixteen" || value === "adult") return value;
  return "unknown";
}

export function saveAgeBand(ageBand: AgeBand) {
  localStorage.setItem(AGE_KEY, ageBand);
}

export function loadAnalysis(): AnalysisResult | null {
  return readJson<AnalysisResult | null>(ANALYSIS_KEY, null);
}

export function saveAnalysis(result: AnalysisResult) {
  localStorage.setItem(ANALYSIS_KEY, JSON.stringify(result));
}

export function clearAnalysis() {
  localStorage.removeItem(ANALYSIS_KEY);
}

export function loadTemplateState(): TemplateState | null {
  return readJson<TemplateState | null>(TEMPLATE_KEY, null);
}

export function saveTemplateState(template: TemplateState) {
  localStorage.setItem(TEMPLATE_KEY, JSON.stringify(template));
}

export function clearTemplateState() {
  localStorage.removeItem(TEMPLATE_KEY);
}

export function resetLocalWork() {
  localStorage.removeItem(ANSWERS_KEY);
  localStorage.removeItem(ANALYSIS_KEY);
  localStorage.removeItem(TEMPLATE_KEY);
}
