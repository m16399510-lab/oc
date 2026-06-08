import { processChatRequest, readJsonBody, sendJson } from "../server/api.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "AI 聊天接口只接受 POST 请求。" });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await processChatRequest(body);
    sendJson(res, result.status, result.data);
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : "AI 代理发生未知错误。" });
  }
}
