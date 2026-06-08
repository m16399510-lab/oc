import { processModelsRequest, readJsonBody, sendJson } from "../server/api.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "模型列表接口只接受 POST 请求。" });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await processModelsRequest(body);
    sendJson(res, result.status, result.data);
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : "获取模型列表时发生未知错误。" });
  }
}
