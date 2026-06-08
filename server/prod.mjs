import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleApiRequest } from "./api.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../dist");
const host = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT || 4174);

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const server = http.createServer(async (req, res) => {
  try {
    if (await handleApiRequest(req, res)) return;
    await serveStatic(req, res);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end(error instanceof Error ? error.message : "服务器发生未知错误。");
  }
});

async function serveStatic(req, res) {
  const url = new URL(req.url || "/", "http://localhost");
  const requestedPath = decodeURIComponent(url.pathname) === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const targetPath = path.resolve(distDir, `.${requestedPath}`);

  if (!targetPath.startsWith(`${distDir}${path.sep}`) && targetPath !== distDir) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }

  const filePath = (await exists(targetPath)) ? targetPath : path.resolve(distDir, "index.html");
  const ext = path.extname(filePath);
  const isAsset = filePath.includes(`${path.sep}assets${path.sep}`);
  const cacheControl = isAsset ? "public, max-age=31536000, immutable" : "no-store";
  const content = await fs.readFile(filePath);

  res.writeHead(200, {
    "Content-Type": mimeTypes[ext] || "application/octet-stream",
    "Cache-Control": cacheControl,
  });
  res.end(content);
}

async function exists(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

server.listen(port, host, () => {
  console.log(`OC灵魂诊断室生产服务已启动：http://${host}:${port}`);
});
