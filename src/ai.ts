import { answerText, dimensions, getAgeModeLabel, getVisibleQuestions, summarizeAnswers, topDimensions, type AgeBand, type Answers, type DimensionScores } from "./questions";
import type { AiSettings, AnalysisResult, TemplateState } from "./storage";

interface ChatResponse {
  content?: unknown;
  error?: string;
}

function assertSettings(settings: AiSettings) {
  if (!settings.apiKey.trim()) throw new Error("请先在 API 设置里填写 Key。");
  if (!settings.model.trim()) throw new Error("请先在 API 设置里填写模型名。");
}

function parseJsonContent<T>(content: unknown, fallback: T): T {
  if (typeof content === "object" && content !== null) return content as T;
  const text = String(content || "").trim();
  const clean = text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(clean) as T;
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    return fallback;
  }
}

function stringArray(value: unknown, fallback: string[]) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 8);
  }
  const text = String(value || "").trim();
  return text ? [text] : fallback;
}

function normalizeAnalysis(value: Partial<AnalysisResult>): AnalysisResult {
  return {
    createdAt: new Date().toISOString(),
    soulAnalysis: String(value.soulAnalysis || "").trim() || "这份灵魂切片还没有完全显影，请重新生成一次分析。",
    highlights: stringArray(value.highlights, ["保留一个最鲜明的反差点，让角色一出场就有记忆钩子。"]),
    tensionPoints: stringArray(value.tensionPoints, ["把角色想要的东西和最害怕的东西放在同一条关系线上。"]),
    growthAdvice: stringArray(value.growthAdvice, ["让角色在关键关系中做一次与旧模式相反的选择。"]),
    relationshipHints: stringArray(value.relationshipHints, ["先确定谁能让TA失控，再决定TA为什么愿意靠近。"]),
    intimacyProfile: String(value.intimacyProfile || "").trim(),
  };
}

async function callChat(settings: AiSettings, messages: Array<{ role: "system" | "user"; content: string }>, maxTokens: number) {
  assertSettings(settings);
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apiBaseUrl: settings.apiBaseUrl,
      apiKey: settings.apiKey,
      model: settings.model,
      temperature: settings.temperature,
      maxTokens,
      messages,
    }),
  });
  const data = (await response.json().catch(() => null)) as ChatResponse | null;
  if (!response.ok) throw new Error(data?.error || "AI 调用失败。");
  return data?.content;
}

export async function fetchModels(settings: AiSettings) {
  assertSettings(settings);
  const response = await fetch("/api/models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ apiBaseUrl: settings.apiBaseUrl, apiKey: settings.apiKey }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "模型列表获取失败。");
  return (data?.models || []) as Array<{ id: string; owned_by?: string }>;
}

export async function generateAnalysis(settings: AiSettings, answers: Answers, ageBand: AgeBand, scores: DimensionScores) {
  const visibleQuestions = getVisibleQuestions(ageBand);
  const answered = summarizeAnswers(answers, ageBand);
  const scorePayload = Object.fromEntries(
    Object.entries(scores).map(([code, value]) => [dimensions[code as keyof typeof dimensions].label, value]),
  );
  const topPayload = topDimensions(scores, 5).map((item) => `${item.label} ${item.value}`);
  const explicitAnswers = ageBand === "adult"
    ? visibleQuestions
      .filter((question) => question.sectionId === 8)
      .map((question) => ({ question: question.text, answer: answerText(question, answers[question.id]) }))
      .filter((item) => item.answer)
    : [];

  const system = `你是“OC灵魂诊断室”的文学角色分析师。只输出 JSON，不要 Markdown，不要代码块。
输出格式：
{
  "soulAnalysis": "350到650字，写角色灵魂底色、核心缺口、伪装反差和叙事价值",
  "highlights": ["4到6条人设亮点建议"],
  "tensionPoints": ["3到5条矛盾张力"],
  "growthAdvice": ["3到5条成长线建议"],
  "relationshipHints": ["3到5条关系互动建议"],
  "intimacyProfile": "按年龄分级写：16-17只写非露骨亲密关系/依恋/边界；18+可写成人档案层面的欲望表达、边界、权力张力和事后状态，但不要写露骨场景"
}
规则：
- 雷达图分数已经由本地程序计算，你不能更改、重算或质疑分数。
- 这是原创角色创作辅助，不要写现实诊断、医学判断或心理治疗建议。
- 不要输出露骨性描写，不要描写具体性器官或具体性行为过程。
- 若年龄模式不是 18+，不要写性爱行为档案，只写亲密关系、依恋、边界和文学张力。
- 文风要像给创作者看的角色拆解，清楚、具体、有可写性。`;

  const payload = {
    ageMode: getAgeModeLabel(ageBand),
    radarScores: scorePayload,
    topRadarSignals: topPayload,
    answeredQuestions: answered,
    adultOnlyAnswersFor18Plus: explicitAnswers,
  };

  const content = await callChat(settings, [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(payload) },
  ], 2400);

  return normalizeAnalysis(parseJsonContent<Partial<AnalysisResult>>(content, {}));
}

export async function generateDraft(
  settings: AiSettings,
  answers: Answers,
  ageBand: AgeBand,
  scores: DimensionScores,
  analysis: AnalysisResult,
  templateFileName: string,
  templateContent: string,
): Promise<TemplateState> {
  const system = `你是“OC灵魂诊断室”的角色档案起草助手。只输出 JSON，不要 Markdown 代码块。
输出格式：
{
  "draftMarkdown": "严格参照用户模板格式写成的完整 OC 档案草稿",
  "templateFitNotes": ["2到5条说明：哪些模板栏目已被填充，哪些地方做了合理补全"],
  "missingInfoSuggestions": ["2到5条建议：用户后续可以补哪些信息"]
}
规则：
- 模板是用户指定格式，尽量保留标题层级、栏目顺序、符号风格和空行节奏。
- 可以根据问卷与第一阶段分析合理补全，但不要自称 AI，不要解释生成过程。
- 雷达图分数只能作为参考，不要在草稿里乱造新的分数。
- 16-17 岁角色只允许写非露骨亲密关系、依恋、界限和文学张力。
- 18+ 角色可写成人档案层面的亲密/性爱行为模式，但不要写露骨场景、具体性器官或具体性行为过程。
- 低于 16 岁或未确认年龄时，不写成人亲密内容。`;

  const payload = {
    ageMode: getAgeModeLabel(ageBand),
    radarScores: Object.fromEntries(Object.entries(scores).map(([code, value]) => [dimensions[code as keyof typeof dimensions].label, value])),
    soulAnalysis: analysis,
    answeredQuestions: summarizeAnswers(answers, ageBand),
    templateFileName,
    templateContent: templateContent.slice(0, 18000),
  };

  const content = await callChat(settings, [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(payload) },
  ], 4200);
  const parsed = parseJsonContent<Partial<TemplateState>>(content, {});
  return {
    fileName: templateFileName,
    content: templateContent,
    draftMarkdown: String(parsed.draftMarkdown || "").trim() || "草稿生成失败，请重新生成。",
    templateFitNotes: stringArray(parsed.templateFitNotes, ["已按模板结构生成角色档案。"]),
    missingInfoSuggestions: stringArray(parsed.missingInfoSuggestions, ["可以补充世界观、角色年龄、关键关系和出场场景。"]),
  };
}
