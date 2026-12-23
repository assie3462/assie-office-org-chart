/**
 * Server-side AI Provider Layer for ［ assie ，Productions - Fukuoka ．］
 *
 * Priority order:
 *   1. GMO AI Gateway (OpenAI-compatible chat completions endpoint via server env)
 *   2. Gemini (via @google/genai callback when GEMINI_API_KEY is configured)
 *   3. Local Fallback (zero-cost deterministic response for Jennifer / Muse / Rain / others)
 *
 * Security invariants:
 * - Reads credentials ONLY from server-side process.env (never VITE_*, never exposed to client).
 * - Validates GMO_AI_GATEWAY_URL to require HTTPS and block loopback/private/link-local hosts.
 * - Never returns API keys, raw URLs, or Authorization headers in status objects or errors.
 */

export type AiProviderId = 'gmo-gateway' | 'gemini' | 'local-fallback';

export interface AiProviderStatus {
  gmoGatewayConfigured: boolean;
  geminiConfigured: boolean;
  activeProvider: AiProviderId;
  fallbackChain: AiProviderId[];
}

export interface AiAgentRequest {
  agentId: string;
  agentName?: string;
  agentTool?: string;
  taskPrompt: string;
  systemInstruction: string;
  requiresGate: string;
}

export interface AiAgentResponse {
  text: string;
  provider: AiProviderId;
  billing: 'external-gateway' | 'gemini-api' | 'no-external-api';
  fallbackUsed: boolean;
}

export interface AiProviderEnv {
  GMO_AI_GATEWAY_URL?: string;
  GMO_AI_GATEWAY_API_KEY?: string;
  GMO_AI_GATEWAY_MODEL?: string;
  GEMINI_API_KEY?: string;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    return true;
  }
  if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

/** Validates an external AI gateway endpoint URL (HTTPS only, public host only). */
export function validateGatewayUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getAiProviderStatus(env: AiProviderEnv = process.env): AiProviderStatus {
  const gmoGatewayConfigured = Boolean(
    validateGatewayUrl(env.GMO_AI_GATEWAY_URL) && env.GMO_AI_GATEWAY_API_KEY?.trim()
  );
  const geminiConfigured = Boolean(env.GEMINI_API_KEY?.trim());
  const fallbackChain: AiProviderId[] = [];
  if (gmoGatewayConfigured) fallbackChain.push('gmo-gateway');
  if (geminiConfigured) fallbackChain.push('gemini');
  fallbackChain.push('local-fallback');

  return {
    gmoGatewayConfigured,
    geminiConfigured,
    activeProvider: fallbackChain[0],
    fallbackChain,
  };
}

export function buildLocalAgentFallback(req: AiAgentRequest): string {
  const trimmedPrompt = req.taskPrompt.trim().slice(0, 600);
  const roleHeader = req.agentName
    ? `${req.agentName}${req.agentTool ? `（${req.agentTool}）` : ''}`
    : req.agentId;

  const guidanceByAgent: Record<string, string> = {
    jennifer:
      '【企画・調整プラン（ローカル整理モード）】\n1. 目的・期限・成果物・制約を確認\n2. 担当（Muse / Rain / Jenny / Chloe 等）へ作業を分解\n3. 未確認事項を列挙し、確認できていない事実は推測せず報告\n4. 技術変更は総司令Go、外部送信・課金は社長Goを経て実行',
    muse:
      '【技術実行プラン（ローカル整理モード）】\n1. 変更前のバックアップと対象範囲を確認\n2. 実装・ビルド・テストを検証環境で実施\n3. 秘密情報・権限ルールの影響を確認\n4. 本番反映・破壊的操作は総司令Go承認後のみ実行',
    rain:
      '【開発・テスト方針（ローカル整理モード）】\n1. 既存型定義とテスト構造に合わせて最小変更を設計\n2. 単体テスト・型チェック（tsc --noEmit）・ビルドを実行\n3. Git変更差分と秘密情報スキャンを確認\n4. main反映前に総司令Goを取得',
    neon:
      '【内部監査チェック（ローカル整理モード）】\n1. 役割境界・権限分離（閲覧/編集/管理）の確認\n2. 二段の鍵（総司令Go / 社長Go）の遵守確認\n3. APIキー・個人情報のマスキング・未コミット確認\n4. 証跡ログと未解決課題の記録確認',
  };

  const guidance =
    guidanceByAgent[req.agentId] ||
    `【${roleHeader} 作業メモ（ローカル整理モード）】\n指示を受け付けました。外部AIキー未設定のためローカルモードで方針を整理しています。確認・下書き範囲で進め、重要操作は承認ゲートを通してください。`;

  return [
    guidance,
    '',
    `■ 受け付けた指示:\n${trimmedPrompt}`,
    `■ 必要な承認ゲート: ${req.requiresGate}`,
    '※ 外部AI（GMO AI Gateway または Gemini）がサーバー環境変数で設定されると、自動で実AI応答へ切り替わります。',
  ].join('\n');
}

export async function runWithAiProviderLayer(
  req: AiAgentRequest,
  deps: {
    env?: AiProviderEnv;
    fetchFn?: typeof fetch;
    runGemini?: (req: AiAgentRequest) => Promise<string>;
    timeoutMs?: number;
  } = {}
): Promise<AiAgentResponse> {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.timeoutMs ?? 15_000;
  const gatewayUrl = validateGatewayUrl(env.GMO_AI_GATEWAY_URL);
  const gatewayKey = env.GMO_AI_GATEWAY_API_KEY?.trim();
  const gatewayModel = env.GMO_AI_GATEWAY_MODEL?.trim() || 'gpt-4o-mini';

  let fallbackUsed = false;

  // 1. GMO AI Gateway (OpenAI-compatible endpoint, server-side only)
  if (gatewayUrl && gatewayKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const endpoint = gatewayUrl.endsWith('/chat/completions')
        ? gatewayUrl
        : `${gatewayUrl}/v1/chat/completions`;
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gatewayKey}`,
        },
        body: JSON.stringify({
          model: gatewayModel,
          messages: [
            { role: 'system', content: req.systemInstruction },
            { role: 'user', content: req.taskPrompt },
          ],
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = data?.choices?.[0]?.message?.content?.trim();
        if (content) {
          return {
            text: content,
            provider: 'gmo-gateway',
            billing: 'external-gateway',
            fallbackUsed: false,
          };
        }
      }
      fallbackUsed = true;
    } catch {
      fallbackUsed = true;
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Gemini fallback (server-side GEMINI_API_KEY)
  if (env.GEMINI_API_KEY?.trim() && deps.runGemini) {
    try {
      const text = (await deps.runGemini(req)).trim();
      if (text) {
        return {
          text,
          provider: 'gemini',
          billing: 'gemini-api',
          fallbackUsed,
        };
      }
      fallbackUsed = true;
    } catch {
      fallbackUsed = true;
    }
  }

  // 3. Deterministic zero-cost Local Fallback
  return {
    text: buildLocalAgentFallback(req),
    provider: 'local-fallback',
    billing: 'no-external-api',
    fallbackUsed,
  };
}
