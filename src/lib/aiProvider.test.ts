import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAiProviderStatus,
  runWithAiProviderLayer,
  validateGatewayUrl,
  type AiAgentRequest,
} from './aiProvider';

const SAMPLE_REQ: AiAgentRequest = {
  agentId: 'jennifer',
  agentName: 'Jennifer',
  agentTool: 'GPT',
  taskPrompt: '統合計画を整理して',
  systemInstruction: 'You are Jennifer.',
  requiresGate: '総司令Go（構成・計画承認）',
};

test('validateGatewayUrl accepts public HTTPS URLs and blocks HTTP, credentials, and private/loopback hosts', () => {
  assert.equal(
    validateGatewayUrl('https://gateway.example.com/'),
    'https://gateway.example.com'
  );
  assert.equal(
    validateGatewayUrl('https://ai.gmo.example.jp/api'),
    'https://ai.gmo.example.jp/api'
  );
  assert.equal(validateGatewayUrl('http://gateway.example.com'), null);
  assert.equal(validateGatewayUrl('https://user:pass@gateway.example.com'), null);
  assert.equal(validateGatewayUrl('https://localhost:8080'), null);
  assert.equal(validateGatewayUrl('https://127.0.0.1/v1'), null);
  assert.equal(validateGatewayUrl('https://169.254.169.254/latest'), null);
  assert.equal(validateGatewayUrl('https://10.0.0.5/v1'), null);
  assert.equal(validateGatewayUrl('https://192.168.1.10/v1'), null);
  assert.equal(validateGatewayUrl(''), null);
});

test('getAiProviderStatus exposes booleans only and reflects priority order', () => {
  const localOnly = getAiProviderStatus({});
  assert.equal(localOnly.activeProvider, 'local-fallback');
  assert.deepEqual(localOnly.fallbackChain, ['local-fallback']);

  const withGemini = getAiProviderStatus({ GEMINI_API_KEY: 'test-key' });
  assert.equal(withGemini.activeProvider, 'gemini');
  assert.deepEqual(withGemini.fallbackChain, ['gemini', 'local-fallback']);

  const withAll = getAiProviderStatus({
    GMO_AI_GATEWAY_URL: 'https://gateway.example.com',
    GMO_AI_GATEWAY_API_KEY: 'secret-token',
    GEMINI_API_KEY: 'gem-key',
  });
  assert.equal(withAll.activeProvider, 'gmo-gateway');
  assert.deepEqual(withAll.fallbackChain, ['gmo-gateway', 'gemini', 'local-fallback']);
  assert.equal(JSON.stringify(withAll).includes('secret-token'), false);
  assert.equal(JSON.stringify(withAll).includes('gateway.example.com'), false);
});

test('runWithAiProviderLayer prioritizes GMO AI Gateway and falls back cleanly to Gemini then Local', async () => {
  const gwResult = await runWithAiProviderLayer(SAMPLE_REQ, {
    env: {
      GMO_AI_GATEWAY_URL: 'https://gateway.example.com',
      GMO_AI_GATEWAY_API_KEY: 'dummy-gw-key',
      GMO_AI_GATEWAY_MODEL: 'test-model',
    },
    fetchFn: (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'GW応答OK' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch,
  });
  assert.equal(gwResult.provider, 'gmo-gateway');
  assert.equal(gwResult.text, 'GW応答OK');
  assert.equal(gwResult.fallbackUsed, false);

  const geminiFallback = await runWithAiProviderLayer(SAMPLE_REQ, {
    env: {
      GMO_AI_GATEWAY_URL: 'https://gateway.example.com',
      GMO_AI_GATEWAY_API_KEY: 'dummy-gw-key',
      GEMINI_API_KEY: 'dummy-gem-key',
    },
    fetchFn: (async () => new Response('fail', { status: 502 })) as typeof fetch,
    runGemini: async () => 'Gemini代替応答OK',
  });
  assert.equal(geminiFallback.provider, 'gemini');
  assert.equal(geminiFallback.text, 'Gemini代替応答OK');
  assert.equal(geminiFallback.fallbackUsed, true);

  const localFallback = await runWithAiProviderLayer(
    { ...SAMPLE_REQ, agentId: 'rain', agentName: 'Rain' },
    {
      env: {},
    }
  );
  assert.equal(localFallback.provider, 'local-fallback');
  assert.equal(localFallback.billing, 'no-external-api');
  assert.ok(localFallback.text.includes('開発・テスト方針'));
});
