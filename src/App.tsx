import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eraser,
  ExternalLink,
  FileText,
  RotateCcw,
  Settings,
  Sparkles,
  Upload,
  WandSparkles,
} from "lucide-react";
import {
  answerText,
  computeScores,
  dimensionOrder,
  dimensions,
  getAgeModeLabel,
  getVisibleQuestions,
  isAnswered,
  questions,
  sectionProgress,
  topDimensions,
  type AgeBand,
  type Answers,
  type DimensionScores,
  type Question,
} from "./questions";
import {
  clearAnalysis,
  clearTemplateState,
  defaultAiSettings,
  loadAgeBand,
  loadAnalysis,
  loadAnswers,
  loadSettings,
  loadTemplateState,
  resetLocalWork,
  saveAgeBand,
  saveAnalysis,
  saveAnswers,
  saveSettings,
  saveTemplateState,
  type AiSettings,
  type AnalysisResult,
  type TemplateState,
} from "./storage";
import { fetchModels, generateAnalysis, generateDraft } from "./ai";

const firstQuestionId = questions[0]?.id || 1;
const apiGuideUrl = "https://guides.yuyanjia.top/guides/yuyanjia-api";

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function BackgroundCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const canvasEl: HTMLCanvasElement = canvas;
    const drawingCtx: CanvasRenderingContext2D = ctx;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let motes: Array<{ x: number; y: number; phase: number; size: number }> = [];
    let raf = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvasEl.width = Math.floor(width * dpr);
      canvasEl.height = Math.floor(height * dpr);
      canvasEl.style.width = `${width}px`;
      canvasEl.style.height = `${height}px`;
      drawingCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      motes = Array.from({ length: clamp(Math.floor((width * height) / 26000), 28, 76) }, (_, index) => ({
        x: Math.abs(Math.sin(index * 21.37) * width),
        y: Math.abs(Math.sin(index * 71.91) * height),
        phase: index * 0.73,
        size: 1 + (index % 4) * 0.35,
      }));
    }

    function draw(time = 0) {
      drawingCtx.clearRect(0, 0, width, height);
      drawingCtx.fillStyle = "#0b0907";
      drawingCtx.fillRect(0, 0, width, height);

      const grid = width < 720 ? 42 : 58;
      const drift = reduceMotion ? 0 : (time * 0.006) % grid;
      drawingCtx.strokeStyle = "rgba(215, 191, 143, 0.055)";
      drawingCtx.lineWidth = 1;
      for (let x = -grid; x < width + grid; x += grid) {
        drawingCtx.beginPath();
        drawingCtx.moveTo(x + drift, 0);
        drawingCtx.lineTo(x + drift, height);
        drawingCtx.stroke();
      }
      for (let y = -grid; y < height + grid; y += grid) {
        drawingCtx.beginPath();
        drawingCtx.moveTo(0, y + drift * 0.4);
        drawingCtx.lineTo(width, y + drift * 0.4);
        drawingCtx.stroke();
      }

      motes.forEach((mote, index) => {
        const x = mote.x + Math.cos(time * 0.001 + mote.phase) * 12;
        const y = mote.y + Math.sin(time * 0.0013 + mote.phase) * 10;
        drawingCtx.fillStyle = index % 5 === 0 ? "rgba(169, 215, 193, 0.65)" : "rgba(215, 191, 143, 0.52)";
        drawingCtx.fillRect(x - mote.size, y - mote.size, mote.size * 2, mote.size * 2);
      });

      const glow = drawingCtx.createRadialGradient(width * 0.74, height * 0.22, 10, width * 0.74, height * 0.22, Math.max(width, height) * 0.72);
      glow.addColorStop(0, "rgba(169, 215, 193, 0.13)");
      glow.addColorStop(0.45, "rgba(112, 72, 52, 0.08)");
      glow.addColorStop(1, "rgba(11, 9, 7, 0)");
      drawingCtx.fillStyle = glow;
      drawingCtx.fillRect(0, 0, width, height);

      if (!reduceMotion) raf = window.requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas className="soul-bg" ref={canvasRef} aria-hidden="true" />;
}

function RadarChart({ scores }: { scores: DimensionScores }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = "100%";
    canvas.style.height = "auto";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const center = size / 2;
    const radius = 170;
    const count = dimensionOrder.length;

    ctx.fillStyle = "rgba(12, 10, 8, 0.8)";
    ctx.fillRect(0, 0, size, size);

    for (let ring = 1; ring <= 5; ring += 1) {
      const r = (radius * ring) / 5;
      ctx.beginPath();
      dimensionOrder.forEach((_, index) => {
        const angle = -Math.PI / 2 + (Math.PI * 2 * index) / count;
        const x = center + Math.cos(angle) * r;
        const y = center + Math.sin(angle) * r;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = ring === 5 ? "rgba(215, 191, 143, 0.34)" : "rgba(215, 191, 143, 0.13)";
      ctx.stroke();
    }

    dimensionOrder.forEach((code, index) => {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / count;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.lineTo(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius);
      ctx.strokeStyle = "rgba(169, 215, 193, 0.16)";
      ctx.stroke();

      const labelRadius = radius + 38;
      const labelX = center + Math.cos(angle) * labelRadius;
      const labelY = center + Math.sin(angle) * labelRadius;
      ctx.fillStyle = "rgba(247, 237, 216, 0.86)";
      ctx.font = "700 13px Microsoft YaHei, sans-serif";
      ctx.textAlign = labelX < center - 20 ? "right" : labelX > center + 20 ? "left" : "center";
      ctx.textBaseline = "middle";
      ctx.fillText(dimensions[code].short, labelX, labelY);
    });

    const points = dimensionOrder.map((code, index) => {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / count;
      const value = scores[code] / 100;
      return {
        x: center + Math.cos(angle) * radius * value,
        y: center + Math.sin(angle) * radius * value,
      };
    });

    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    const fill = ctx.createRadialGradient(center, center, 20, center, center, radius);
    fill.addColorStop(0, "rgba(169, 215, 193, 0.42)");
    fill.addColorStop(1, "rgba(215, 191, 143, 0.18)");
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "rgba(169, 215, 193, 0.92)";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    points.forEach((point) => {
      ctx.fillStyle = "#a9d7c1";
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [scores]);

  return <canvas ref={canvasRef} className="radar-canvas" width={520} height={520} aria-label="OC 12维灵魂雷达图" />;
}

function SettingsPanel({
  settings,
  onSave,
}: {
  settings: AiSettings;
  onSave: (settings: AiSettings) => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [models, setModels] = useState<Array<{ id: string; owned_by?: string }>>([]);

  useEffect(() => setDraft({ ...settings, temperature: 1 }), [settings]);

  async function pullModels() {
    setBusy(true);
    setStatus("正在拉取模型列表...");
    try {
      const nextModels = await fetchModels({ ...draft, temperature: 1 });
      setModels(nextModels);
      if (!draft.model.trim() && nextModels[0]?.id) {
        setDraft({ ...draft, model: nextModels[0].id, temperature: 1 });
      }
      setStatus(nextModels.length ? `已拉取 ${nextModels.length} 个模型。` : "接口已连通，但模型列表为空。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "模型拉取失败。");
    } finally {
      setBusy(false);
    }
  }

  function saveDraft() {
    const next = { ...draft, temperature: 1 };
    onSave(next);
    setDraft(next);
    setStatus("设置已保存。");
    setOpen(false);
  }

  const apiConfigured = settings.apiBaseUrl.trim().length > 0
    && settings.apiKey.trim().length > 0
    && settings.model.trim().length > 0;

  return (
    <>
      <section className="api-trigger" aria-label="API 设置">
        <button
          type="button"
          className={apiConfigured ? "api-trigger-button configured" : "api-trigger-button attention"}
          onClick={() => setOpen(true)}
          aria-label={`打开 API 设置，${apiConfigured ? "已配置" : "尚未配置"}`}
        >
          <Settings size={17} />
          <span>API 设置</span>
          <i className="api-state-dot" aria-hidden="true" />
        </button>
        {status && !open && <p className="status-line">{status}</p>}
      </section>

      {open && createPortal(
        <div className="api-panel-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="api-panel" role="dialog" aria-modal="true" aria-label="API 设置面板" onClick={(event) => event.stopPropagation()}>
            <header className="api-panel-head">
              <div>
                <p className="section-label">API CONFIG</p>
                <h2>API 设置</h2>
                <a
                  className="api-guide-link"
                  href={apiGuideUrl}
                  target="_blank"
                  rel="noreferrer"
                  title="吃点好的，高质量“独角兽仗芯”（预言家API站指南）"
                >
                  API站教程 <ExternalLink size={14} />
                </a>
              </div>
              <button type="button" className="icon-action" onClick={() => setOpen(false)} aria-label="关闭 API 设置面板">
                ×
              </button>
            </header>

            <div className="api-form">
              <label>
                <span>Base URL</span>
                <input
                  value={draft.apiBaseUrl}
                  onChange={(event) => setDraft({ ...draft, apiBaseUrl: event.target.value, temperature: 1 })}
                  placeholder={defaultAiSettings.apiBaseUrl}
                />
              </label>
              <label>
                <span>API Key</span>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(event) => setDraft({ ...draft, apiKey: event.target.value, temperature: 1 })}
                  placeholder="sk-..."
                />
              </label>
              <label>
                <span>模型</span>
                <input
                  value={draft.model}
                  list="api-model-options"
                  onChange={(event) => setDraft({ ...draft, model: event.target.value, temperature: 1 })}
                  placeholder="gpt-4o-mini"
                />
                <datalist id="api-model-options">
                  {models.map((model) => <option key={model.id} value={model.id} />)}
                </datalist>
              </label>
              {models.length > 0 && (
                <div className="model-list" aria-label="已拉取模型列表">
                  {models.slice(0, 12).map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      className={draft.model === model.id ? "active" : ""}
                      onClick={() => setDraft({ ...draft, model: model.id, temperature: 1 })}
                    >
                      {model.id}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <footer className="api-panel-actions">
              <button type="button" className="ghost-action" onClick={pullModels} disabled={busy}>
                {busy ? "拉取中" : "拉取模型"}
              </button>
              <button type="button" className="primary-action small" onClick={saveDraft}>
                保存
              </button>
            </footer>
            {status && <p className="status-line">{status}</p>}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}

function AgeSelector({ ageBand, onChange }: { ageBand: AgeBand; onChange: (ageBand: AgeBand) => void }) {
  const options: Array<{ value: AgeBand; label: string; note: string }> = [
    { value: "unknown", label: "未确认", note: "跳过亲密章" },
    { value: "under16", label: "16岁以下", note: "只做普通关系" },
    { value: "sixteen", label: "16-17", note: "文学亲密分析" },
    { value: "adult", label: "18+", note: "成人档案" },
  ];

  return (
    <section className="side-block">
      <div className="block-heading">
        <Check size={17} />
        <span>角色年龄层</span>
      </div>
      <div className="age-grid">
        {options.map((item) => (
          <button
            key={item.value}
            type="button"
            className={ageBand === item.value ? "age-option active" : "age-option"}
            onClick={() => onChange(item.value)}
          >
            <strong>{item.label}</strong>
            <span>{item.note}</span>
          </button>
        ))}
      </div>
      <p className="side-note">{getAgeModeLabel(ageBand)}</p>
    </section>
  );
}

function AgeGate({
  ageBand,
  onChange,
  onStart,
}: {
  ageBand: AgeBand;
  onChange: (ageBand: AgeBand) => void;
  onStart: () => void;
}) {
  return (
    <section className="age-gate">
      <div className="age-gate-copy">
        <p className="section-label">开始前 · 年龄层确认</p>
        <h2>先确认角色年龄，再进入问卷。</h2>
        <p>这一步会决定亲密关系章节的显示范围，也会约束 AI 后续分析能写到什么尺度。</p>
      </div>
      <AgeSelector ageBand={ageBand} onChange={onChange} />
      <button type="button" className="primary-action age-start" onClick={onStart}>
        开始答题 <ArrowRight size={16} />
      </button>
    </section>
  );
}

function QuestionView({
  question,
  answer,
  index,
  total,
  onAnswer,
  onClear,
}: {
  question: Question;
  answer: unknown;
  index: number;
  total: number;
  onAnswer: (value: unknown) => void;
  onClear: () => void;
}) {
  const letter = (value: number) => String.fromCharCode(65 + value);
  const answered = isAnswered(question, answer as Answers[number]);
  const footer = (
    <div className="question-meta-row">
      <button type="button" className="clear-answer-button" onClick={onClear} disabled={!answered}>
        <Eraser size={15} /> 清空本题
      </button>
      <span className="question-position">{index + 1} / {total}</span>
    </div>
  );

  if (question.type === "text") {
    return (
      <article className="question-panel">
        <p className="section-label">Q{String(question.id).padStart(2, "0")} / {total} · {question.section}</p>
        <h1>{question.text}</h1>
        <textarea
          value={typeof answer === "string" ? answer : ""}
          onChange={(event) => onAnswer(event.target.value)}
          placeholder="写下第一反应，不需要像交论文。"
        />
        {footer}
      </article>
    );
  }

  return (
    <article className="question-panel">
      <p className="section-label">Q{String(question.id).padStart(2, "0")} / {total} · {question.section}</p>
      <h1>{question.text}</h1>
      <div className="options">
        {(question.options || []).map((item, optionIndex) => {
          const selected = question.type === "multi"
            ? Array.isArray(answer) && answer.includes(optionIndex)
            : answer === optionIndex;
          return (
            <button
              key={item.text}
              type="button"
              className={selected ? "option selected" : "option"}
              onClick={() => {
                if (question.type === "multi") {
                  const next = new Set(Array.isArray(answer) ? answer : []);
                  if (next.has(optionIndex)) next.delete(optionIndex);
                  else next.add(optionIndex);
                  onAnswer(Array.from(next).sort((a, b) => a - b));
                } else {
                  if (selected) onClear();
                  else onAnswer(optionIndex);
                }
              }}
            >
              <span className="option-letter">{letter(optionIndex)}</span>
              <span>{item.text}</span>
            </button>
          );
        })}
      </div>
      {footer}
    </article>
  );
}

function DimensionBars({ scores }: { scores: DimensionScores }) {
  return (
    <section className="dimension-list">
      {topDimensions(scores, 12).map((item) => (
        <div className="dimension-row" key={item.code}>
          <div>
            <strong>{item.label}</strong>
            <span>{item.value}</span>
          </div>
          <i><b style={{ width: `${item.value}%` }} /></i>
        </div>
      ))}
    </section>
  );
}

function AnalysisView({
  analysis,
  scores,
  onUnlockTemplate,
  onRegenerate,
  templateUnlocked,
  generating,
}: {
  analysis: AnalysisResult;
  scores: DimensionScores;
  onUnlockTemplate: () => void;
  onRegenerate: () => void;
  templateUnlocked: boolean;
  generating: boolean;
}) {
  const list = (title: string, items: string[]) => (
    <section className="report-section">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );

  return (
    <section className="analysis-grid" id="analysis">
      <article className="report-main">
        <p className="section-label">第一阶段 · 灵魂分析</p>
        <h2>雷达已经显影，下面是角色灵魂切片。</h2>
        <p className="analysis-copy">{analysis.soulAnalysis}</p>
        {analysis.intimacyProfile && (
          <div className="intimacy-note">
            <strong>亲密关系档案</strong>
            <p>{analysis.intimacyProfile}</p>
          </div>
        )}
        <div className="report-actions">
          <button type="button" className="ghost-action" onClick={onRegenerate} disabled={generating}>
            <RotateCcw size={16} /> 重新分析
          </button>
          <button type="button" className="primary-action" onClick={onUnlockTemplate} disabled={templateUnlocked}>
            <WandSparkles size={17} /> {templateUnlocked ? "第二阶段已解锁" : "确认分析，进入模板生成"}
          </button>
        </div>
      </article>
      <aside className="radar-panel">
        <p className="section-label">12维雷达图 · 本地计算</p>
        <RadarChart scores={scores} />
      </aside>
      {list("人设亮点建议", analysis.highlights)}
      {list("矛盾张力", analysis.tensionPoints)}
      {list("成长方向", analysis.growthAdvice)}
      {list("关系互动建议", analysis.relationshipHints)}
      <DimensionBars scores={scores} />
    </section>
  );
}

function TemplateGenerator({
  settings,
  answers,
  ageBand,
  scores,
  analysis,
  template,
  onTemplate,
}: {
  settings: AiSettings;
  answers: Answers;
  ageBand: AgeBand;
  scores: DimensionScores;
  analysis: AnalysisResult;
  template: TemplateState | null;
  onTemplate: (state: TemplateState | null) => void;
}) {
  const [fileName, setFileName] = useState(template?.fileName || "");
  const [content, setContent] = useState(template?.content || "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    setFileName(template?.fileName || "");
    setContent(template?.content || "");
  }, [template]);

  async function pickFile(file: File | null) {
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setStatus("只接受 txt 或 md 模板。");
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setContent(text);
    onTemplate({ fileName: file.name, content: text, draftMarkdown: "", templateFitNotes: [], missingInfoSuggestions: [] });
    setStatus("模板已载入。");
  }

  async function runDraft() {
    if (!content.trim()) {
      setStatus("请先上传或粘贴模板。");
      return;
    }
    setBusy(true);
    setStatus("正在把灵魂切片缝进模板...");
    try {
      const next = await generateDraft(settings, answers, ageBand, scores, analysis, fileName || "template.md", content);
      saveTemplateState(next);
      onTemplate(next);
      setStatus("档案草稿已生成。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "生成草稿失败。");
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft() {
    if (!template?.draftMarkdown) return;
    await navigator.clipboard.writeText(template.draftMarkdown);
    setStatus("草稿已复制。");
  }

  function downloadDraft() {
    if (!template?.draftMarkdown) return;
    const blob = new Blob([template.draftMarkdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName.replace(/\.(txt|md)$/i, "") || "oc-draft"}-草稿.md`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("已请求浏览器下载。");
  }

  return (
    <section className="template-workbench" id="template">
      <div className="template-head">
        <div>
          <p className="section-label">第二阶段 · 模板生成</p>
          <h2>上传模板，让角色档案按你的格式成稿。</h2>
        </div>
        <label className="upload-button">
          <Upload size={17} />
          <span>上传 txt/md</span>
          <input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(event) => pickFile(event.target.files?.[0] || null)} />
        </label>
      </div>
      <div className="template-grid">
        <label className="template-input">
          <span>模板预览</span>
          <textarea value={content} onChange={(event) => {
            setContent(event.target.value);
            onTemplate({ fileName: fileName || "手动模板.md", content: event.target.value, draftMarkdown: template?.draftMarkdown || "", templateFitNotes: template?.templateFitNotes || [], missingInfoSuggestions: template?.missingInfoSuggestions || [] });
          }} placeholder="# 角色档案&#10;&#10;姓名：&#10;核心设定：&#10;关系模式：" />
        </label>
        <article className="draft-output">
          <div className="draft-toolbar">
            <span>{fileName || "尚未选择模板"}</span>
            <div>
              <button type="button" className="icon-action" onClick={copyDraft} disabled={!template?.draftMarkdown} aria-label="复制草稿">
                <Copy size={16} />
              </button>
              <button type="button" className="icon-action" onClick={downloadDraft} disabled={!template?.draftMarkdown} aria-label="下载草稿">
                <Download size={16} />
              </button>
            </div>
          </div>
          <pre>{template?.draftMarkdown || "生成后，完整 OC 档案草稿会出现在这里。"}</pre>
        </article>
      </div>
      <div className="report-actions">
        <button type="button" className="primary-action" onClick={runDraft} disabled={busy}>
          <FileText size={17} /> {busy ? "正在生成" : "按模板生成档案草稿"}
        </button>
        <button type="button" className="ghost-action" onClick={() => {
          clearTemplateState();
          onTemplate(null);
          setContent("");
          setFileName("");
          setStatus("模板与草稿已清空。");
        }}>
          清空模板
        </button>
        {status && <span className="status-line">{status}</span>}
      </div>
      {template?.templateFitNotes?.length ? (
        <div className="note-grid">
          <section>
            <h3>模板适配说明</h3>
            <ul>{template.templateFitNotes.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
          <section>
            <h3>后续可补信息</h3>
            <ul>{template.missingInfoSuggestions.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        </div>
      ) : null}
    </section>
  );
}

export function App() {
  const [settings, setSettings] = useState<AiSettings>(() => loadSettings());
  const [answers, setAnswers] = useState<Answers>(() => loadAnswers());
  const [ageBand, setAgeBand] = useState<AgeBand>(() => loadAgeBand());
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(() => loadAnalysis());
  const [template, setTemplate] = useState<TemplateState | null>(() => loadTemplateState());
  const [currentQuestionId, setCurrentQuestionId] = useState(firstQuestionId);
  const [templateUnlocked, setTemplateUnlocked] = useState(false);
  const [ageGateDone, setAgeGateDone] = useState(() => {
    const storedAnswers = loadAnswers();
    return Boolean(loadAnalysis() || Object.keys(storedAnswers).length > 0 || loadAgeBand() !== "unknown");
  });
  const [generating, setGenerating] = useState(false);
  const [status, setStatus] = useState("");

  const visibleQuestions = useMemo(() => getVisibleQuestions(ageBand), [ageBand]);
  const scores = useMemo(() => computeScores(answers, ageBand), [answers, ageBand]);
  const answeredCount = visibleQuestions.filter((question) => isAnswered(question, answers[question.id])).length;
  const allAnswered = visibleQuestions.length > 0 && answeredCount === visibleQuestions.length;
  const currentIndex = Math.max(0, visibleQuestions.findIndex((question) => question.id === currentQuestionId));
  const currentQuestion = visibleQuestions[currentIndex] || visibleQuestions[0];
  const topSignals = topDimensions(scores, 4);

  useEffect(() => {
    if (!visibleQuestions.some((question) => question.id === currentQuestionId)) {
      setCurrentQuestionId(visibleQuestions[0]?.id || firstQuestionId);
    }
  }, [ageBand, currentQuestionId, visibleQuestions]);

  function invalidateOutputs() {
    if (analysis) {
      clearAnalysis();
      clearTemplateState();
      setAnalysis(null);
      setTemplate(null);
      setTemplateUnlocked(false);
      setStatus("答案已变化，旧分析已清空。");
    }
  }

  function updateAnswer(question: Question, value: unknown) {
    const next = { ...answers, [question.id]: value as Answers[number] };
    setAnswers(next);
    saveAnswers(next);
    invalidateOutputs();
  }

  function clearAnswer(question: Question) {
    const next = { ...answers };
    delete next[question.id];
    setAnswers(next);
    saveAnswers(next);
    invalidateOutputs();
  }

  function saveNextSettings(next: AiSettings) {
    setSettings(next);
    saveSettings(next);
  }

  function changeAge(next: AgeBand) {
    setAgeBand(next);
    saveAgeBand(next);
    invalidateOutputs();
  }

  function startQuestionnaire() {
    setAgeGateDone(true);
    setCurrentQuestionId(visibleQuestions[0]?.id || firstQuestionId);
    setStatus("");
  }

  async function runAnalysis() {
    if (!allAnswered) {
      setStatus(`还差 ${visibleQuestions.length - answeredCount} 题没有填写。`);
      return;
    }
    setGenerating(true);
    setStatus("正在生成第一阶段人设分析...");
    try {
      const result = await generateAnalysis(settings, answers, ageBand, scores);
      setAnalysis(result);
      saveAnalysis(result);
      clearTemplateState();
      setTemplate(null);
      setTemplateUnlocked(false);
      setStatus("第一阶段分析已生成。");
      requestAnimationFrame(() => document.getElementById("analysis")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "生成分析失败。");
    } finally {
      setGenerating(false);
    }
  }

  function resetAll() {
    resetLocalWork();
    setAnswers({});
    setAnalysis(null);
    setTemplate(null);
    setTemplateUnlocked(false);
    setAgeBand("unknown");
    saveAgeBand("unknown");
    setAgeGateDone(false);
    setCurrentQuestionId(visibleQuestions[0]?.id || firstQuestionId);
    setStatus("问卷、分析和草稿已清空。");
  }

  const progressPercent = visibleQuestions.length ? Math.round((answeredCount / visibleQuestions.length) * 100) : 0;

  return (
    <>
      <BackgroundCanvas />
      <div className="paper-grain" aria-hidden="true" />
      <header className="topbar">
        <a className="brand" href="#top" aria-label="OC灵魂诊断室首页">
          <span className="brand-mark">OC</span>
          <span>
            <strong>OC灵魂诊断室</strong>
            <small>Original Character Soul Diagnostic</small>
          </span>
        </a>
        <div className="topbar-tools">
          <SettingsPanel settings={settings} onSave={saveNextSettings} />
          <div className="phase-chip">
            <span>阶段一：分析</span>
            <i />
            <span className={templateUnlocked ? "active" : ""}>阶段二：成稿</span>
          </div>
        </div>
      </header>

      <main className="app-shell" id="top">
        <aside className="sidebar">
          <section className="intro-block">
            <p className="system-kicker">SOUL DOSSIER / LOCAL RADAR / AI DRAFT</p>
            <h1>把 OC 的灵魂先照出来。</h1>
            <p>雷达图由本地问卷计算，AI 只负责把这些刻度翻译成人设分析和创作建议。</p>
          </section>

          <section className="side-block progress-block">
            <div className="block-heading">
              <Sparkles size={17} />
              <span>填写进度</span>
            </div>
            <div className="progress-track"><i style={{ width: `${progressPercent}%` }} /></div>
            <p className="side-note">{answeredCount} / {visibleQuestions.length} 题已完成</p>
            <div className="section-list">
              {sectionProgress(answers, ageBand).map((item) => (
                <button
                  type="button"
                  key={item.sectionId}
                  onClick={() => {
                    const first = visibleQuestions.find((question) => question.sectionId === item.sectionId);
                    if (first) setCurrentQuestionId(first.id);
                  }}
                >
                  <span>{item.section}</span>
                  <strong>{item.answered}/{item.total}</strong>
                </button>
              ))}
            </div>
          </section>

          <section className="side-block signal-block">
            <div className="block-heading">
              <WandSparkles size={17} />
              <span>当前高位维度</span>
            </div>
            <div className="signal-list">
              {topSignals.map((item) => (
                <div key={item.code}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="workspace">
          {!ageGateDone ? (
            <AgeGate ageBand={ageBand} onChange={changeAge} onStart={startQuestionnaire} />
          ) : (
            <>
              <div className="workspace-head">
                <div>
                  <p className="section-label">第一阶段 · 问卷诊断</p>
                  <h2>先填写，再生成灵魂分析。</h2>
                </div>
                <div className="workspace-actions">
                  <button type="button" className="ghost-action" onClick={() => setAgeGateDone(false)}>
                    <Check size={16} /> {getAgeModeLabel(ageBand)}
                  </button>
                  <button type="button" className="ghost-action" onClick={resetAll}>
                    <RotateCcw size={16} /> 重置
                  </button>
                  <button type="button" className="primary-action" onClick={runAnalysis} disabled={generating || !allAnswered}>
                    <Sparkles size={17} /> {generating ? "生成中" : "生成雷达+人设分析"}
                  </button>
                </div>
              </div>

              {currentQuestion && (
                <>
                  <QuestionView
                    question={currentQuestion}
                    answer={answers[currentQuestion.id]}
                    index={currentIndex}
                    total={visibleQuestions.length}
                    onAnswer={(value) => updateAnswer(currentQuestion, value)}
                    onClear={() => clearAnswer(currentQuestion)}
                  />
                  <div className="question-controls">
                    <button
                      type="button"
                      className="ghost-action"
                      disabled={currentIndex === 0}
                      onClick={() => setCurrentQuestionId(visibleQuestions[currentIndex - 1]?.id || currentQuestion.id)}
                    >
                      <ArrowLeft size={16} /> 上一题
                    </button>
                    <div className="question-map" aria-label="题目索引">
                      {visibleQuestions.map((question) => (
                        <button
                          key={question.id}
                          type="button"
                          className={[
                            question.id === currentQuestion.id ? "active" : "",
                            isAnswered(question, answers[question.id]) ? "answered" : "",
                          ].join(" ")}
                          onClick={() => setCurrentQuestionId(question.id)}
                          aria-label={`第 ${question.id} 题`}
                        >
                          {question.id}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="primary-action small"
                      disabled={currentIndex >= visibleQuestions.length - 1}
                      onClick={() => setCurrentQuestionId(visibleQuestions[currentIndex + 1]?.id || currentQuestion.id)}
                    >
                      下一题 <ArrowRight size={16} />
                    </button>
                  </div>
                </>
              )}

              {status && <p className="global-status">{status}</p>}

              <section className="live-radar">
                <div>
                  <p className="section-label">实时雷达预览</p>
                  <h2>本地刻度会随答案变化。</h2>
                  <p>这张图不走 AI，像尺子一样固定在浏览器里。</p>
                </div>
                <RadarChart scores={scores} />
              </section>

              {analysis && (
                <AnalysisView
                  analysis={analysis}
                  scores={scores}
                  generating={generating}
                  templateUnlocked={templateUnlocked}
                  onRegenerate={runAnalysis}
                  onUnlockTemplate={() => {
                    setTemplateUnlocked(true);
                    requestAnimationFrame(() => document.getElementById("template")?.scrollIntoView({ behavior: "smooth", block: "start" }));
                  }}
                />
              )}

              {analysis && templateUnlocked && (
                <TemplateGenerator
                  settings={settings}
                  answers={answers}
                  ageBand={ageBand}
                  scores={scores}
                  analysis={analysis}
                  template={template}
                  onTemplate={(next) => {
                    setTemplate(next);
                    if (next) saveTemplateState(next);
                  }}
                />
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
