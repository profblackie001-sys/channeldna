/**
 * Provider rewire checks (no real keys / no network):
 * task routing order, OpenRouter pinned model resolution,
 * xKiro candidate cap, error-reason scrubbing.
 * Run: bun scripts/provider-routing-test.ts
 */
import { providerOrderForTask, providerErrorReason } from '../server/ai/resilientProvider';
import { resolveOpenRouterModel, OpenRouterProvider } from '../server/ai/openrouter';
import { XKiroProvider, XKIRO_MAX_CANDIDATE_MODELS } from '../server/ai/xkiroProvider';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
}

check('text chain xkiro>openrouter>gemini',
  providerOrderForTask('text').join(',') === 'xkiro,openrouter,gemini');
check('vision chain gemini>openrouter>xkiro',
  providerOrderForTask('vision').join(',') === 'gemini,openrouter,xkiro');
check('forced provider first, rest in task order (text)',
  providerOrderForTask('text', 'gemini').join(',') === 'gemini,xkiro,openrouter');
check('forced provider first, rest in task order (vision)',
  providerOrderForTask('vision', 'xkiro').join(',') === 'xkiro,gemini,openrouter');

check('openrouter unset -> pinned mistral-large',
  resolveOpenRouterModel(undefined) === 'mistralai/mistral-large');
check('openrouter/free -> pinned mistral-large',
  resolveOpenRouterModel('openrouter/free') === 'mistralai/mistral-large');
check('some-model:free -> pinned mistral-large',
  resolveOpenRouterModel('meta-llama/llama-3.3-70b-instruct:free') === 'mistralai/mistral-large');
check('explicit paid model kept',
  resolveOpenRouterModel('anthropic/claude-sonnet-4') === 'anthropic/claude-sonnet-4');
check('provider defaultModel pinned when env free/unset',
  new OpenRouterProvider('dummy', 'openrouter/free').defaultModel === 'mistralai/mistral-large');

// xKiro candidate cap: private method, exercised via bracket access.
const xk = new XKiroProvider('dummy');
const candidates = (xk as any).getCandidateModels('mistralai/mistral-large-2512') as string[];
check('xkiro candidates capped at 2', candidates.length === XKIRO_MAX_CANDIDATE_MODELS);
check('xkiro requested model first', candidates[0] === 'mistralai/mistral-large-2512');

const reason = providerErrorReason(new Error('401 Bearer sk-abcdef1234567890 invalid api key ' + 'x'.repeat(400)));
check('error reason scrubs bearer/key', !reason.includes('sk-abcdef') && reason.includes('[redacted]'));
check('error reason truncated <=300', reason.length <= 300);

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
