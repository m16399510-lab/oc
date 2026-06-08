import http from "node:http";
import { createServer as createViteServer } from "vite";
import { handleApiRequest } from "./api.mjs";

const host = "127.0.0.1";
const port = Number(process.env.PORT || 5174);

const vite = await createViteServer({
  server: { middlewareMode: true, host, port },
  appType: "spa",
});

const server = http.createServer(async (req, res) => {
  if (await handleApiRequest(req, res)) return;
  vite.middlewares(req, res, () => {
    res.statusCode = 404;
    res.end("Not found");
  });
});

server.listen(port, host, () => {
  console.log(`OC灵魂诊断室正在运行：http://${host}:${port}`);
});
