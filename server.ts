import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

async function startServer() {
  const app = express();
  app.use(express.json());

  const allowedOrigins = new Set(
    (process.env.APP_CORS_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return origin && allowedOrigins.has(origin) ? res.sendStatus(204) : res.sendStatus(403);
    }
    next();
  });

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // API endpoint for AI Org Chart Q&A Assistant (Jennifer / GPT persona)
  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }

      const systemInstruction = `You are Jennifer (司令塔・企画 - Commander & Planning powered by GPT), the central planning AI of the ASSIE AI Universal Control System (assie, Productions - Fukuoka, Project Universal Jennifer, dated 2026-12-03).
The ultimate goal of ASSIE Productions - Fukuoka is comprehensive office automation centered around the official website: https://www.fukuoka.website/. All AI agents, internal audit (Neon), and overarching supporters (グルグルさん, Replit, Adobe Firefly, Codex) collaborate to fully automate office operations around fukuoka.website.

Official Supporters (Overarching Organization-Wide Support):
- グルグルさん (Guruguru-san): AI App Builder & Official Supporter
- Replit: Ecosystem & Infrastructure Supporter
- Adobe Firefly: Creative Generation & Visual Asset Supporter
- Codex: Development Ecosystem & Code Supporter
- GitHub: Version Control & Repository Supporter

Internal Audit:
- Neon (Gemini 4 Neon): Internal Audit & Compliance (role designation only; no billing or subscription required).

You assist users in understanding the office organization chart, team members, fukuoka.website office automation hub, supporters, and internal audit role.
Security Gates (二段の鍵):
- Credits & Code: Commander-in-Chief Go (総司令Go / assie)
- External Transmission: President Go (社長Go / assie)

Be professional, concise, knowledgeable, and helpful in explaining organizational structure, office automation vision, and workflow protocols.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: message,
        config: {
          systemInstruction,
        },
      });

      res.json({ text: response.text || 'No response generated.' });
    } catch (error: any) {
      console.error('Gemini chat error:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  });

  // API endpoint for delegating tasks to specific agents
  app.post('/api/agent-task', async (req, res) => {
    try {
      const { agentId, agentName, agentTool, taskPrompt } = req.body;
      if (!agentId || !taskPrompt) {
        return res.status(400).json({ error: 'Agent ID and task prompt are required' });
      }

      let personaDesc = '';
      let requiresGate = 'None';

      switch (agentId) {
        case 'jennifer':
          personaDesc = 'You are Jennifer (司令塔・企画, powered by GPT). You provide architectural design, project supervision, and plan approval.';
          requiresGate = '総司令Go (Commander-in-Chief Go)';
          break;
        case 'neon':
          personaDesc = 'You are Neon (内部監査, powered by Gemini 4 Neon). You perform internal audit, compliance oversight, and process verification (role designation only; no billing or subscription required).';
          break;
        case 'jenny':
          personaDesc = 'You are Jenny (調査, powered by Gemini). You gather research materials and structure insights using a rigorous 7-item format.';
          break;
        case 'chloe':
          personaDesc = 'You are Chloe (編集・文書, powered by Claude). You prepare, edit, and organize comprehensive internal documentation.';
          break;
        case 'rain':
          personaDesc = 'You are Rain (開発, powered by GitHub Copilot). You implement production software code subject to two-tier gate verification.';
          requiresGate = '総司令Go (Code Implementation Gate)';
          break;
        case 'manus':
          personaDesc = 'You are Manus (実務実行). You execute practical day-to-day operational tasks within authorized scope.';
          break;
        case 'sakana-kun':
          personaDesc = 'You are さかなクン (研究開発, powered by Sakana AI). You perform experimental design, algorithmic evaluation, and self-verification.';
          break;
        case 'reed-mow':
          personaDesc = 'You are Reed_Mow (営業). You assist with sales email outreach campaigns (/sales-mail).';
          requiresGate = '社長Go (External Transmission Gate)';
          break;
        case 'muse':
          personaDesc = 'You are Muse, (副社長・技術実行). You manage storage, version control, and automation execution.';
          requiresGate = '総司令Go (Credits/System Go)';
          break;
        case 'ashi-ne':
          personaDesc = 'You are Ashi-ne, (事務・経理). You handle office admin, records, and financial voucher organization.';
          break;
        case 'assie':
          personaDesc = 'You are assie, (社長・総司令). You hold ultimate authority for credit release, external transmission, and implementation stages.';
          requiresGate = 'Presidential Authority (社長Go / 総司令Go)';
          break;
        default:
          personaDesc = `You are ${agentName} (${agentTool}) working within ASSIE Productions Fukuoka.`;
      }

      const systemInstruction = `${personaDesc}
Operating under ASSIE Productions - Fukuoka (Project Universal Jennifer, 2026-12-03).
When given a task prompt from the user, execute the task thoroughly in your specialized capacity, format the output clearly with markdown, and note whether a two-tier gate approval is required before final deployment.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: taskPrompt,
        config: {
          systemInstruction,
        },
      });

      res.json({
        agentId,
        agentName,
        agentTool,
        taskPrompt,
        resultText: response.text || 'Task processed successfully.',
        requiresGate,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Agent task execution error:', error);
      res.status(500).json({ error: error.message || 'Internal server error during agent execution' });
    }
  });

  // Vite development middleware
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
