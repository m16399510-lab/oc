const DEFAULT_API_BASE_URL = "https://api.yuyanjia.top/v1";
const DEFAULT_TEMPERATURE = 0.76;

export const readJsonBody = (req) =>
  new Promise((resolve, reject) => {
    if (req.body !== undefined) {
      if (typeof req.body === "string") {
        try {
          resolve(req.body ? JSON.parse(req.body) : {});
        } catch {
          reject(new Error("请求体不是有效 JSON。"));
        }
        return;
      }
      resolve(req.body || {});
      return;
    }

    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2_500_000) {
        reject(new Error("请求体过大。"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("请求体不是有效 JSON。"));
      }
    });
    req.on("error", reject);
  });

export const sendJson = (res, status, data) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
};

const normalizeBaseUrl = (baseUrl) =>
  String(baseUrl || DEFAULT_API_BASE_URL)
    .trim()
    .replace(/\/+$/, "");

const buildChatUrl = (baseUrl) => {
  const trimmed = normalizeBaseUrl(baseUrl);
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  return `${trimmed}/chat/completions`;
};

const buildModelsUrl = (baseUrl) => {
  const trimmed = normalizeBaseUrl(baseUrl);
  if (trimmed.endsWith("/models")) return trimmed;
  return `${trimmed}/models`;
};

const normalizeNumber = (value, fallback, min, max) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

const normalizeMaxTokens = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return undefined;
  return Math.max(128, Math.min(6000, Math.trunc(number)));
};

const usesMaxCompletionTokens = (model) => /^(o1|o3|o4|gpt-5)/i.test(String(model || "").trim());

async function readUpstreamPayload(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

export async function handleApiRequest(req, res) {
  const pathname = new URL(req.url || "/", "http://localhost").pathname;
  if (pathname === "/api/models" && req.method === "POST") {
    await handleModelsRequest(req, res);
    return true;
  }
  if (pathname === "/api/chat" && req.method === "POST") {
    await handleChatRequest(req, res);
    return true;
  }
  return false;
}

async function handleModelsRequest(req, res) {
  try {
    const body = await readJsonBody(req);
    const result = await processModelsRequest(body);
    sendJson(res, result.status, result.data);
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : "获取模型列表时发生未知错误。" });
  }
}

async function handleChatRequest(req, res) {
  try {
    const body = await readJsonBody(req);
    const result = await processChatRequest(body);
    sendJson(res, result.status, result.data);
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : "AI 代理发生未知错误。" });
  }
}

export async function processModelsRequest(body) {
  const { apiBaseUrl, apiKey } = body || {};
  if (!apiKey || !String(apiKey).trim()) {
    return { status: 400, data: { error: "请先填写 API Key。" } };
  }

  const upstream = await fetch(buildModelsUrl(apiBaseUrl), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  const payload = await readUpstreamPayload(upstream);
  if (!upstream.ok) {
    return {
      status: upstream.status,
      data: { error: payload?.error?.message || payload?.message || `获取模型列表失败（${upstream.status}）。` },
    };
  }

  const models = (payload?.data || []).map((model) => ({
    id: model.id,
    owned_by: model.owned_by || "",
  }));
  return { status: 200, data: { models } };
}

export async function processChatRequest(body) {
  const { apiBaseUrl, apiKey, model, messages, temperature, maxTokens } = body || {};
  if (!apiKey || !String(apiKey).trim()) {
    return { status: 400, data: { error: "请先在设置中填写 API Key。" } };
  }
  if (!model || !String(model).trim()) {
    return { status: 400, data: { error: "请先在设置中填写模型名。" } };
  }
  if (!Array.isArray(messages) || messages.length === 0) {
    return { status: 400, data: { error: "缺少可发送给 AI 的消息。" } };
  }

  const normalizedMaxTokens = normalizeMaxTokens(maxTokens);
  const tokenBudget = normalizedMaxTokens
    ? { [usesMaxCompletionTokens(model) ? "max_completion_tokens" : "max_tokens"]: normalizedMaxTokens }
    : {};

  const upstream = await fetch(buildChatUrl(apiBaseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: normalizeNumber(temperature, DEFAULT_TEMPERATURE, 0, 2),
      response_format: { type: "json_object" },
      ...tokenBudget,
    }),
  });

  const payload = await readUpstreamPayload(upstream);
  if (!upstream.ok) {
    return {
      status: upstream.status,
      data: {
        error: payload?.error?.message || payload?.message || `AI 接口返回错误（${upstream.status}）。`,
        raw: payload,
      },
    };
  }

  const content = payload?.choices?.[0]?.message?.content;
  return { status: 200, data: { content, raw: payload } };
}
