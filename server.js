import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(__dirname, "public");
const port = Number(process.env.PORT || 5177);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

const demoRoute = {
  title: "离岛历史与自然一日探索",
  summary: "一条适合学生预算、兼顾香港渔村文化与自然风景的轻松路线。",
  weather: "多云，体感舒适，适合户外步行；建议带水和轻便外套。",
  tags: ["香港离岛", "历史", "自然", "学生预算", "多云友好"],
  timeline: [
    {
      time: "上午",
      place: "大澳渔村",
      reason: "从棚屋、水上生活和渔村街巷开始，理解香港离岛的历史肌理。",
      transport: "中环出发，渡轮/巴士换乘；建议预留交通时间。",
      culture: "大澳被称为香港渔村文化的代表，棚屋展现了传统水上社区的生活方式。"
    },
    {
      time: "中午",
      place: "昂坪与宝莲禅寺",
      reason: "适合在午间放慢节奏，结合宗教建筑、山景和素食体验。",
      transport: "由大澳转巴士前往昂坪。",
      culture: "天坛大佛与宝莲禅寺是香港宗教文化与旅游地标的结合。"
    },
    {
      time: "下午",
      place: "长洲东湾与北帝庙",
      reason: "骑行、海边散步和传统庙宇结合，适合拍照与轻运动。",
      transport: "回到码头后转船前往长洲，路线以步行和骑行为主。",
      culture: "长洲太平清醮是香港重要的非物质文化活动之一。"
    },
    {
      time: "晚上",
      place: "中环码头返程",
      reason: "以维港夜色结束一天路线，方便学生安全返程。",
      transport: "乘渡轮返回中环，建议提前查看末班船时间。",
      culture: "从离岛宁静回到维港城市景观，形成传统与现代的对照。"
    }
  ],
  cardNote: "BayRoute 根据兴趣、时间与天气生成路线，帮助青少年用自己的方式理解城市。",
  fallback: true
};

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function parseBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function buildPrompt(input) {
  return `
你是 BayRoute，一个面向香港和粤港澳大湾区青少年的 AI 城市探索路线规划器。
请根据用户输入生成一条安全、合理、有文化内容、适合学生展示的路线。

用户输入：
- 城市/区域：${input.region || "香港离岛"}
- 游玩时间：${input.duration || "一天"}
- 兴趣偏好：${(input.interests || []).join("、") || "历史、自然、拍照"}
- 出发地点：${input.start || "中环"}
- 出行风格：${input.style || "轻松但有内容"}
- 天气：${input.weather || "多云"}
- 特殊需求：${input.needs || "学生预算，不要太贵"}

请只返回 JSON，不要 markdown。格式：
{
  "title": "路线标题",
  "summary": "一句话总结",
  "weather": "天气分析和出行建议",
  "tags": ["标签1", "标签2"],
  "timeline": [
    {"time":"上午","place":"地点","reason":"推荐理由","transport":"交通建议","culture":"文化/科技知识点"},
    {"time":"中午","place":"地点","reason":"推荐理由","transport":"交通建议","culture":"文化/科技知识点"},
    {"time":"下午","place":"地点","reason":"推荐理由","transport":"交通建议","culture":"文化/科技知识点"},
    {"time":"晚上","place":"地点","reason":"推荐理由","transport":"交通建议","culture":"文化/科技知识点"}
  ],
  "cardNote": "适合路线卡片的一句话"
}
`;
}

function extractJson(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object returned");
  return JSON.parse(match[0]);
}

async function generateWithDeepSeek(input) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) return { ...demoRoute, fallback: true };

  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [
        {
          role: "system",
          content: "你擅长为青少年规划香港和粤港澳大湾区城市探索路线，输出严格 JSON。"
        },
        { role: "user", content: buildPrompt(input) }
      ],
      temperature: 0.8
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`DeepSeek API error ${response.status}: ${detail.slice(0, 200)}`);
  }

  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content || "";
  return { ...extractJson(content), fallback: false };
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(publicDir, safePath);
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/generate-route") {
      const input = await parseBody(req);
      const route = await generateWithDeepSeek(input);
      sendJson(res, 200, route);
      return;
    }
    await serveStatic(req, res);
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { error: "生成路线时出现问题，已建议使用示例路线。", detail: error.message });
  }
});

server.listen(port, () => {
  console.log(`BayRoute running at http://localhost:${port}`);
});
