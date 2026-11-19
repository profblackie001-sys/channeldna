import React, { useState, useEffect } from 'react';
import {
  Terminal,
  Cpu,
  Key,
  Copy,
  Check,
  Code2,
  ExternalLink,
  Shield,
  Activity,
  Layers,
  Sparkles,
  Bot,
  FileCode,
  RefreshCw,
  Plus,
  Trash2,
  Lock,
  ChevronRight,
  Database,
  Eye,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import { authFetch } from '../utils/authFetch';

interface ApiKeyItem {
  keyId: string;
  keyPrefix: string;
  name: string;
  scope: string;
  createdAt: string;
  lastUsedAt?: string;
  rateLimitPerMinute: number;
  isActive: boolean;
}

interface McpToolInfo {
  name: string;
  description: string;
  inputSchema: any;
}

export const McpApiView: React.FC = () => {
  const { isPro, openPricingModal } = useSubscription();
  const [activeTab, setActiveTab] = useState<'mcp' | 'rest' | 'keys' | 'playground'>('mcp');
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [tools, setTools] = useState<McpToolInfo[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Playground state
  const [selectedTool, setSelectedTool] = useState<string>('tubereverse_get_cached_dna');
  const [playgroundPayload, setPlaygroundPayload] = useState<string>(
    JSON.stringify({ channelHandle: '@veritasium' }, null, 2)
  );
  const [playgroundOutput, setPlaygroundOutput] = useState<string>('');
  const [isRunningTool, setIsRunningTool] = useState(false);

  useEffect(() => {
    fetchKeys();
    fetchMcpInfo();
  }, []);

  const fetchKeys = async () => {
    try {
      const res = await authFetch('/api/v1/keys');
      if (res.ok) {
        const data = await res.json();
        setKeys(data.keys || []);
      }
    } catch (e) {
      console.error('Failed to load keys', e);
    }
  };

  const fetchMcpInfo = async () => {
    try {
      const res = await fetch('/api/v1/mcp/tools');
      if (res.ok) {
        const data = await res.json();
        setTools(data.tools || []);
      }
    } catch (e) {
      console.error('Failed to load MCP info', e);
    }
  };

  const handleGenerateKey = async () => {
    if (!newKeyName.trim()) return;
    setIsGenerating(true);
    try {
      const res = await authFetch('/api/v1/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setCreatedRawKey(data.apiKey);
        setNewKeyName('');
        fetchKeys();
      }
    } catch (e) {
      console.error('Failed to generate key', e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteKey = async (keyId: string) => {
    try {
      await authFetch(`/api/v1/keys/${keyId}`, { method: 'DELETE' });
      fetchKeys();
    } catch (e) {
      console.error('Failed to delete key', e);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(id);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleRunPlayground = async () => {
    setIsRunningTool(true);
    setPlaygroundOutput('Sending JSON-RPC 2.0 request to TubeReverse MCP Gateway...');
    try {
      let parsedArgs = {};
      try {
        parsedArgs = JSON.parse(playgroundPayload);
      } catch (e) {
        setPlaygroundOutput('Error: Invalid JSON payload in tool arguments.');
        setIsRunningTool(false);
        return;
      }

      const res = await authFetch('/api/v1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'test_' + Date.now(),
          method: 'tools/call',
          params: {
            name: selectedTool,
            arguments: parsedArgs,
          },
        }),
      });

      const data = await res.json();
      setPlaygroundOutput(JSON.stringify(data, null, 2));
    } catch (e: any) {
      setPlaygroundOutput(`Request error: ${e.message || String(e)}`);
    } finally {
      setIsRunningTool(false);
    }
  };

  const claudeDesktopConfig = JSON.stringify(
    {
      mcpServers: {
        tubereverse: {
          command: "npx",
          args: ["-y", "mcp-remote", `${window.location.origin}/api/v1/mcp/sse`],
          env: {
            TUBEREVERSE_API_KEY: keys[0]?.keyPrefix ? "YOUR_TUBEREVERSE_API_KEY" : "tr_live_...",
          },
        },
      },
    },
    null,
    2
  );

  const curlExample = `curl -X POST ${window.location.origin}/api/v1/mcp \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "tubereverse_analyze_channel",
      "arguments": {
        "url": "https://youtube.com/@veritasium",
        "videoCount": 25
      }
    }
  }'`;

  return (
    <div id="mcp-api-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#111827] via-[#0F172A] to-[#1E1B4B] border border-white/[0.08] rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-[#6366F1]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6366F1]/10 border border-[#6366F1]/20 text-[#818CF8] text-xs font-semibold uppercase tracking-wider">
              <Bot className="w-3.5 h-3.5" />
              <span>Model Context Protocol & Developer API</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
              TubeReverse <span className="text-[#6366F1]">API & MCP</span> Integration Layer
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Connect TubeReverse's YouTube reverse engineering engine to external AI assistants (Claude Desktop, Cursor, Custom Agents) via MCP JSON-RPC 2.0 or secure REST endpoints.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] text-xs font-semibold rounded-xl border border-white/[0.08] transition-colors"
            >
              <FileCode className="w-4 h-4 text-[#38BDF8]" />
              <span>OpenAPI 3.1 Spec</span>
              <ExternalLink className="w-3 h-3 text-[#64748B]" />
            </a>
            <div className="flex items-center gap-2 px-3 py-2 bg-[#10B981]/10 border border-[#10B981]/20 rounded-xl text-xs font-semibold text-[#10B981]">
              <span>MCP Protocol v2024-11-05</span>
            </div>
          </div>
        </div>
      </div>

      {/* Pro Callout Banner if Free Tier */}
      {!isPro && (
        <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#6366F1]/15 via-[#8B5CF6]/15 to-transparent border border-[#6366F1]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-[#6366F1]/20 text-[#818CF8] shrink-0">
              <Zap className="w-6 h-6 text-amber-400 fill-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-white">
                  Unlock Model Context Protocol &amp; Production REST API
                </h4>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded">
                  Pro Tier
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Connect ChannelDNA into Claude Desktop, Cursor, and custom AI agents with higher API and automation limits.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openPricingModal('pro')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#4F46E5] hover:to-[#7C3AED] text-white shadow-md hover:shadow-[0_0_15px_rgba(99,102,241,0.4)] transition-all shrink-0 cursor-pointer flex items-center justify-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Upgrade to Pro ($14.99/mo)</span>
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('mcp')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'mcp'
              ? 'bg-[#6366F1] text-white shadow-lg shadow-[#6366F1]/20'
              : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>MCP Setup (Claude / Cursor)</span>
        </button>

        <button
          onClick={() => setActiveTab('playground')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'playground'
              ? 'bg-[#6366F1] text-white shadow-lg shadow-[#6366F1]/20'
              : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>MCP Tool Playground</span>
        </button>

        <button
          onClick={() => setActiveTab('rest')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'rest'
              ? 'bg-[#6366F1] text-white shadow-lg shadow-[#6366F1]/20'
              : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>REST Endpoints</span>
        </button>

        <button
          onClick={() => setActiveTab('keys')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'keys'
              ? 'bg-[#6366F1] text-white shadow-lg shadow-[#6366F1]/20'
              : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
          }`}
        >
          <Key className="w-4 h-4" />
          <span>API Keys & Security</span>
          {keys.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] bg-white/10 rounded-full">{keys.length}</span>
          )}
        </button>
      </div>

      {/* TAB CONTENT: MCP Setup */}
      {activeTab === 'mcp' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Claude Desktop Config Card */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-[#6366F1]/10 text-[#818CF8]">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#F8FAFC]">Claude Desktop Configuration</h3>
                    <p className="text-xs text-[#94A3B8]">Add to ~/Library/Application Support/Claude/claude_desktop_config.json</p>
                  </div>
                </div>
                <button
                  onClick={() => handleCopy(claudeDesktopConfig, 'claude_config')}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1E293B] hover:bg-[#334155] text-xs text-[#F8FAFC] rounded-lg transition-colors cursor-pointer"
                >
                  {copiedField === 'claude_config' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                      <span>Copy Config</span>
                    </>
                  )}
                </button>
              </div>

              <div className="bg-[#0B0F19] rounded-xl p-4 border border-white/[0.06] font-mono text-xs text-[#38BDF8] overflow-x-auto">
                <pre>{claudeDesktopConfig}</pre>
              </div>

              <div className="flex items-start gap-2 text-xs text-[#94A3B8]">
                <Shield className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  The MCP server runs over standard JSON-RPC 2.0 (<code>/api/v1/mcp</code>) or Server-Sent Events (<code>/api/v1/mcp/sse</code>), enabling AI agents to query ChannelDNA directly.
                </span>
              </div>
            </div>

            {/* Architecture Flow Card */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#10B981]/10 text-[#10B981]">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F8FAFC]">Integration Architecture</h3>
                  <p className="text-xs text-[#94A3B8]">End-to-end request lifecycle</p>
                </div>
              </div>

              <div className="space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0B0F19] border border-white/[0.06] text-[#F8FAFC]">
                  <span className="text-[#818CF8]">1. EXTERNAL AI</span>
                  <span className="text-[#64748B]">Claude Desktop, Cursor, Custom LLM</span>
                </div>
                <div className="text-center text-[#64748B] text-sm">↓ JSON-RPC 2.0 Tool Call</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0B0F19] border border-white/[0.06] text-[#F8FAFC]">
                  <span className="text-[#38BDF8]">2. MCP GATEWAY</span>
                  <span className="text-[#64748B]">/api/v1/mcp & /api/v1/mcp/sse</span>
                </div>
                <div className="text-center text-[#64748B] text-sm">↓ Authenticated Request</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0B0F19] border border-white/[0.06] text-[#F8FAFC]">
                  <span className="text-[#10B981]">3. TUBEREVERSE ENGINE</span>
                  <span className="text-[#64748B]">Niche, Title Formulas, Visual Vision</span>
                </div>
                <div className="text-center text-[#64748B] text-sm">↓ Multimodal / Chat Prompting</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0B0F19] border border-white/[0.06] text-[#F8FAFC]">
                  <span className="text-[#F59E0B]">4. OPENROUTER AI</span>
                  <span className="text-[#64748B]">google/gemini-2.0-flash-001</span>
                </div>
              </div>
            </div>
          </div>

          {/* Available MCP Tools List */}
          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#F8FAFC]">Available MCP Tools ({tools.length})</h3>
                <p className="text-xs text-[#94A3B8]">These tools are exposed automatically to compatible AI clients</p>
              </div>
              <button
                onClick={fetchMcpInfo}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1E293B] hover:bg-[#334155] text-xs text-[#F8FAFC] rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>Refresh Tools</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tools.map((tool) => (
                <div
                  key={tool.name}
                  className="bg-[#0B0F19] border border-white/[0.06] rounded-xl p-4 space-y-2 hover:border-[#6366F1]/40 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-[#6366F1]" />
                    <span className="text-xs font-mono font-bold text-[#F8FAFC]">{tool.name}</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-3">
                    {tool.description}
                  </p>
                  <div className="pt-2 border-t border-white/[0.04] flex items-center justify-between text-[11px] text-[#64748B]">
                    <span>Args: {Object.keys(tool.inputSchema?.properties || {}).join(', ')}</span>
                    <button
                      onClick={() => {
                        setSelectedTool(tool.name);
                        setActiveTab('playground');
                      }}
                      className="text-[#818CF8] hover:underline"
                    >
                      Test →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: MCP Tool Playground */}
      {activeTab === 'playground' && (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Interactive MCP JSON-RPC 2.0 Playground</h3>
            <p className="text-xs text-[#94A3B8]">Test calling TubeReverse tools directly as an AI agent would execute them</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Input Payload */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">Select Tool</label>
                <select
                  value={selectedTool}
                  onChange={(e) => {
                    setSelectedTool(e.target.value);
                    if (e.target.value === 'tubereverse_analyze_channel') {
                      setPlaygroundPayload(JSON.stringify({ url: 'https://youtube.com/@veritasium', videoCount: 25 }, null, 2));
                    } else if (e.target.value === 'tubereverse_generate_blueprint') {
                      setPlaygroundPayload(JSON.stringify({ channelHandle: '@veritasium' }, null, 2));
                    } else if (e.target.value === 'tubereverse_consult_analyst_chat') {
                      setPlaygroundPayload(JSON.stringify({ channelHandle: '@veritasium', question: 'What is Veritasium’s primary hook technique?' }, null, 2));
                    } else {
                      setPlaygroundPayload(JSON.stringify({ channelHandle: '@veritasium' }, null, 2));
                    }
                  }}
                  className="w-full px-3.5 py-2 bg-[#0B0F19] border border-white/[0.08] rounded-xl text-xs text-[#F8FAFC] font-mono focus:outline-none focus:border-[#6366F1]"
                >
                  {tools.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">Tool Arguments (JSON)</label>
                <textarea
                  rows={8}
                  value={playgroundPayload}
                  onChange={(e) => setPlaygroundPayload(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0B0F19] border border-white/[0.08] rounded-xl text-xs text-[#38BDF8] font-mono focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              <button
                onClick={handleRunPlayground}
                disabled={isRunningTool}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-[#F8FAFC] text-xs font-bold rounded-xl shadow-lg transition-all cursor-pointer"
              >
                {isRunningTool ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Executing MCP Tool...</span>
                  </>
                ) : (
                  <>
                    <Terminal className="w-4 h-4" />
                    <span>Execute JSON-RPC 2.0 Call</span>
                  </>
                )}
              </button>
            </div>

            {/* Right: Output */}
            <div className="space-y-2 flex flex-col">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#94A3B8]">MCP Response Output</label>
                {playgroundOutput && (
                  <button
                    onClick={() => handleCopy(playgroundOutput, 'playground_output')}
                    className="text-xs text-[#818CF8] hover:underline"
                  >
                    {copiedField === 'playground_output' ? 'Copied' : 'Copy Result'}
                  </button>
                )}
              </div>
              <div className="flex-1 bg-[#0B0F19] border border-white/[0.08] rounded-xl p-4 font-mono text-xs text-[#10B981] overflow-auto max-h-[360px]">
                <pre>{playgroundOutput || '// Output will appear here after execution.'}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: REST Endpoints */}
      {activeTab === 'rest' && (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Direct REST API (v1)</h3>
            <p className="text-xs text-[#94A3B8]">Standard HTTP REST endpoints for backend services and custom software integrations</p>
          </div>

          <div className="space-y-4">
            {/* cURL Example */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#94A3B8]">cURL Example</span>
                <button
                  onClick={() => handleCopy(curlExample, 'curl_ex')}
                  className="text-xs text-[#818CF8] hover:underline"
                >
                  {copiedField === 'curl_ex' ? 'Copied' : 'Copy cURL'}
                </button>
              </div>
              <div className="bg-[#0B0F19] border border-white/[0.08] rounded-xl p-4 font-mono text-xs text-[#38BDF8] overflow-x-auto">
                <pre>{curlExample}</pre>
              </div>
            </div>

            {/* REST Route Directory */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 bg-[#0B0F19] border border-white/[0.06] rounded-xl space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#10B981]/20 text-[#10B981] rounded">POST</span>
                  <span className="text-xs font-mono text-[#F8FAFC]">/api/v1/channels/analyze</span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">Analyze full channel and extract complete ChannelDNA.</p>
              </div>

              <div className="p-3.5 bg-[#0B0F19] border border-white/[0.06] rounded-xl space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#38BDF8]/20 text-[#38BDF8] rounded">GET</span>
                  <span className="text-xs font-mono text-[#F8FAFC]">/api/v1/channels/:handle</span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">Fetch cached reverse engineering intelligence.</p>
              </div>

              <div className="p-3.5 bg-[#0B0F19] border border-white/[0.06] rounded-xl space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#10B981]/20 text-[#10B981] rounded">POST</span>
                  <span className="text-xs font-mono text-[#F8FAFC]">/api/v1/blueprints/generate</span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">Synthesize actionable Master Channel Blueprint.</p>
              </div>

              <div className="p-3.5 bg-[#0B0F19] border border-white/[0.06] rounded-xl space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#10B981]/20 text-[#10B981] rounded">POST</span>
                  <span className="text-xs font-mono text-[#F8FAFC]">/api/v1/visual-evidence/analyze</span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">Run multimodal vision analysis on 1-5 video frames.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: API Keys & Security */}
      {activeTab === 'keys' && (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[#F8FAFC]">API Keys & Access Management</h3>
              <p className="text-xs text-[#94A3B8]">Manage authentication tokens for MCP servers and external scripts</p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Key label (e.g. Claude Desktop)"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                className="px-3 py-1.5 bg-[#0B0F19] border border-white/[0.08] rounded-xl text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
              />
              <button
                onClick={handleGenerateKey}
                disabled={isGenerating || !newKeyName.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-[#F8FAFC] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Key</span>
              </button>
            </div>
          </div>

          {/* Newly created raw key callout */}
          {createdRawKey && (
            <div className="p-4 bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#10B981]">New API Key Generated</span>
                <span className="text-[10px] text-[#94A3B8]">Will not be displayed again</span>
              </div>
              <div className="flex items-center justify-between bg-[#0B0F19] p-2.5 rounded-lg border border-white/[0.06]">
                <code className="text-xs text-[#38BDF8] font-mono">{createdRawKey}</code>
                <button
                  onClick={() => handleCopy(createdRawKey, 'new_key')}
                  className="px-2.5 py-1 text-xs bg-[#1E293B] hover:bg-[#334155] rounded text-[#F8FAFC]"
                >
                  {copiedField === 'new_key' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {/* Key Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[#64748B]">
                  <th className="pb-3 font-semibold">Key Name</th>
                  <th className="pb-3 font-semibold">Prefix</th>
                  <th className="pb-3 font-semibold">Scope</th>
                  <th className="pb-3 font-semibold">Rate Limit</th>
                  <th className="pb-3 font-semibold">Created</th>
                  <th className="pb-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {keys.map((k) => (
                  <tr key={k.keyId} className="text-[#94A3B8] hover:bg-white/[0.02]">
                    <td className="py-3 font-semibold text-[#F8FAFC]">{k.name}</td>
                    <td className="py-3 font-mono text-[#38BDF8]">{k.keyPrefix}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 bg-[#6366F1]/10 text-[#818CF8] rounded-full text-[10px] font-semibold">
                        {k.scope}
                      </span>
                    </td>
                    <td className="py-3">{k.rateLimitPerMinute} req/min</td>
                    <td className="py-3">{new Date(k.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => handleDeleteKey(k.keyId)}
                        className="p-1.5 text-[#EF4444] hover:bg-[#EF4444]/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete key"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
