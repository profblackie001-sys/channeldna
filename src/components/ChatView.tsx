import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Square,
  Sparkles,
  Bookmark,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  FileCode2,
  Zap,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Target,
  Image as ImageIcon,
  Type,
  Scissors,
  Layers,
  HelpCircle,
  Dna,
  CheckCircle2,
  AlertCircle,
  Film,
  ArrowRight,
  Info,
  Lock,
  X,
  Wand2,
} from 'lucide-react';
import Markdown from 'react-markdown';
import {
  ChannelAnalysisResult,
  ChatMessage,
  SavedInsight,
  ChatEvidenceCitation,
} from '../types';
import { SavedInsightsModal } from './SavedInsightsModal';
import { BlueprintExportModal } from './BlueprintExportModal';
import { useSubscription } from '../context/SubscriptionContext';
import { authFetch } from '../utils/authFetch';

interface ChatViewProps {
  analysis: ChannelAnalysisResult;
  onNavigateToTab?: (tab: any) => void;
  onOpenMasterPrompt?: () => void;
}

const SUGGESTED_QUESTIONS = [
  {
    id: 'visual-style',
    label: 'Video Visual Style',
    prompt: 'What is the video visual style?',
    icon: <Film className="w-3.5 h-3.5 text-[#7DD3FC]" />,
  },
  {
    id: 'niche',
    label: 'Identify Niche & Audience',
    prompt: 'What niche and sub-niche is this channel really in, and who is its target audience?',
    icon: <Target className="w-3.5 h-3.5 text-[#9BA3E8]" />,
  },
  {
    id: 'pillars',
    label: 'Main Content Pillars',
    prompt: 'What are the main content pillars and recurring topic clusters for this channel?',
    icon: <Layers className="w-3.5 h-3.5 text-[#7DD3FC]" />,
  },
  {
    id: 'thumbnails',
    label: 'Thumbnail Design System',
    prompt: 'How are its thumbnails structured? What recurring visual templates and color patterns are observed?',
    icon: <ImageIcon className="w-3.5 h-3.5 text-[#F59E0B]" />,
  },
  {
    id: 'titles',
    label: 'Title Formulas & Syntax',
    prompt: 'What title patterns and psychological hook formulas appear most frequently across the video sample?',
    icon: <Type className="w-3.5 h-3.5 text-[#EC4899]" />,
  },
  {
    id: 'editing',
    label: 'Editing Cadence & Pacing',
    prompt: 'How is the editing done? What is the shot cut frequency, visual mix, and pacing style?',
    icon: <Scissors className="w-3.5 h-3.5 text-[#10B981]" />,
  },
  {
    id: 'structure',
    label: 'Video Structure & Hooks',
    prompt: 'What video structure does it repeatedly use from hook to call-to-action?',
    icon: <Film className="w-3.5 h-3.5 text-[#A855F7]" />,
  },
  {
    id: 'compare',
    label: 'Compare Video Outliers',
    prompt: 'Compare the videos in this sample and highlight what patterns distinguish the high-frequency formats.',
    icon: <Layers className="w-3.5 h-3.5 text-[#F43F5E]" />,
  },
  {
    id: 'reverse-engineer',
    label: 'Full 15-Point Breakdown',
    prompt: 'Reverse engineer this channel completely. Provide a comprehensive master breakdown across all observable vectors.',
    icon: <Dna className="w-3.5 h-3.5 text-[#9BA3E8]" />,
  },
];

const QUICK_COMMANDS = [
  { cmd: '/visual-style', label: 'Visual Style', prompt: 'What is the video visual style?' },
  { cmd: '/niche', label: 'Niche', prompt: 'Analyze this channel\'s primary niche, sub-niche, and target audience positioning.' },
  { cmd: '/content', label: 'Pillars', prompt: 'Break down the recurring content pillars and percentage distribution.' },
  { cmd: '/titles', label: 'Titles', prompt: 'Extract the core title syntax formulas and trigger words.' },
  { cmd: '/thumbnails', label: 'Thumbnails', prompt: 'Deconstruct the thumbnail composition, color hierarchy, and visual templates.' },
  { cmd: '/editing', label: 'Editing', prompt: 'Analyze the shot cut cadence, b-roll proportion, and motion styling.' },
  { cmd: '/structure', label: 'Structure', prompt: 'Map out the observable timeline arc from 0-30s hook to outro CTA.' },
  { cmd: '/compare', label: 'Compare', prompt: 'Provide a structured comparison table analyzing observable video formats.' },
  { cmd: '/reverse-engineer', label: 'Reverse Engineer', prompt: 'Perform a complete 15-point reverse engineering analysis of this channel.' },
];


/** Strip rigid template headings / leaked internal-rule mentions from display. */
function cleanAssistantText(text: string): string {
  if (!text) return text;
  return text
    .replace(/[^\n.!?]*\b(commandments?|system prompt|internal rules?)\b[^\n.!?]*[.!?]?/gi, '')
    .replace(/^#{0,3}\s*(ANSWER|EVIDENCE|OBSERVED PATTERN|INTERPRETATION|CONFIDENCE|EVIDENCE BASIS)\s*:?\s*$/gim, '')
    .replace(/^(ANSWER|EVIDENCE|OBSERVED PATTERN|INTERPRETATION)\s*:\s*/gim, '')
    .replace(/^.*\bconfidence\b[^\n]*\b100\s*%[^\n]*$/gim, '')
    .replace(/^\s*100\s*%[^\n]*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const ChatView: React.FC<ChatViewProps> = ({ analysis, onNavigateToTab, onOpenMasterPrompt }) => {
  const { isPaid, isPro, openPricingModal, recordChatTurnUsage } = useSubscription();
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem(`channeldna_chat_${analysis.channel.id}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    return [];
  });

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDeepAnalysis, setIsDeepAnalysis] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [savedInsightSuccessId, setSavedInsightSuccessId] = useState<string | null>(null);
  const [savedInsights, setSavedInsights] = useState<SavedInsight[]>([]);
  const [isInsightsModalOpen, setIsInsightsModalOpen] = useState(false);
  const [isBlueprintModalOpen, setIsBlueprintModalOpen] = useState(false);
  const [expandedEvidenceId, setExpandedEvidenceId] = useState<string | null>(null);
  const [showDnaInspector, setShowDnaInspector] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [aiEngine, setAiEngine] = useState<{ provider: string; model: string; openRouterConfigured: boolean } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load AI engine status and saved insights from server on mount
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/ai/status');
        if (res.ok) {
          const data = await res.json();
          setAiEngine({
            provider: data.provider || 'ChannelDNA AI',
            model: data.model || 'auto',
            openRouterConfigured: Boolean(data.openRouterConfigured),
          });
        }
      } catch (err) {
        console.error('Failed to query AI status', err);
      }
    };
    fetchStatus();

    const fetchInsights = async () => {
      try {
        const res = await authFetch(`/api/chat/insights/${analysis.channel.id}`);
        if (res.ok) {
          const data = await res.json();
          if (data.insights) {
            setSavedInsights(data.insights);
          }
        }
      } catch (err) {
        console.error('Failed to load saved insights', err);
      }
    };
    fetchInsights();
  }, [analysis.channel.id]);

  // Persist messages in localStorage
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem(`channeldna_chat_${analysis.channel.id}`, JSON.stringify(messages));
    }
  }, [messages, analysis.channel.id]);

  // Auto-scroll on new message chunks
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const handleSendMessage = async (promptToSend?: string) => {
    const text = (promptToSend || input).trim();
    if (!text || isStreaming) return;

    // Check for slash commands
    let finalQuery = text;
    const matchedCmd = QUICK_COMMANDS.find((c) => c.cmd === text.toLowerCase());
    if (matchedCmd) {
      finalQuery = matchedCmd.prompt;
    }

    const userMsgId = `usr_${Date.now()}`;
    const assistantMsgId = `ast_${Date.now()}`;

    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      isDeepAnalysis,
    };

    const initialAssistantMessage: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      isDeepAnalysis,
      isStreaming: true,
      retrievedVectors: [],
    };

    const newMessages = [...messages, userMessage, initialAssistantMessage];
    setMessages(newMessages);
    setInput('');
    setIsStreaming(true);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    abortControllerRef.current = new AbortController();

    try {
      const response = await authFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: finalQuery,
          conversationHistory: messages,
          analysis,
          isDeepAnalysis,
          stream: true,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (response.status === 402) {
        const errBody = await response.json().catch(() => ({}));
        openPricingModal('creator');
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content:
                    errBody.error ||
                    '⚠️ Daily or monthly AI Analyst chat limit reached. Upgrade your plan or try again tomorrow.',
                  isStreaming: false,
                }
              : m
          )
        );
        return;
      }

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      if (!response.body) {
        throw new Error('Readable stream not available');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedText = '';
      let detectedVectors: string[] = [];
      let responseProvider = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const rawChunk = decoder.decode(value, { stream: true });
        const lines = rawChunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.replace('data: ', '').trim();
            if (!dataStr) continue;

            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.type === 'metadata' && parsed.retrievedVectors) {
                detectedVectors = parsed.retrievedVectors;
                if (parsed.provider) responseProvider = parsed.provider;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          retrievedVectors: detectedVectors,
                          provider: parsed.provider,
                          model: parsed.model,
                        }
                      : m
                  )
                );
              } else if (parsed.type === 'chunk' && parsed.text) {
                streamedText += parsed.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: streamedText }
                      : m
                  )
                );
              } else if (parsed.type === 'done') {
                if (parsed.fullText) streamedText = parsed.fullText;
                if (parsed.provider) responseProvider = parsed.provider;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: streamedText,
                          isStreaming: false,
                          retrievedVectors: parsed.retrievedVectors || detectedVectors,
                          provider: parsed.provider || m.provider,
                          model: parsed.model || m.model,
                        }
                      : m
                  )
                );
              } else if (parsed.type === 'error') {
                throw new Error(parsed.error || 'Stream error occurred');
              }
            } catch (jsonErr) {
              // Ignore partial JSON chunks
            }
          }
        }
      }

      if (streamedText.length > 0 && responseProvider !== 'intent_router') {
        void recordChatTurnUsage();
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, isStreaming: false } : m
          )
        );
      } else {
        console.error('Chat error:', err);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content:
                    m.content ||
                    '⚠️ Unable to retrieve analyst response. Please verify server connection and try again.',
                  isStreaming: false,
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  };

  const handleCopyMessage = (msgId: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleSaveInsight = async (msg: ChatMessage) => {
    try {
      // Extract title and category from content if structured
      const categoryMatch = msg.retrievedVectors?.[0]?.toLowerCase() || 'general';
      const lines = msg.content.split('\n');
      let title = `Insight from ${analysis.channel.handle}`;
      if (lines.length > 0) {
        const firstCleanLine = lines[0].replace('ANSWER:', '').replace('##', '').trim();
        if (firstCleanLine.length > 5) {
          title = firstCleanLine.slice(0, 60);
        }
      }

      const res = await authFetch('/api/chat/save-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisId: analysis.channel.id,
          channelHandle: analysis.channel.handle,
          title,
          insight: msg.content,
          evidence: `Retrieved from ${analysis.channel.videoCount} analyzed videos sample`,
          confidence: 'High (Observed Pattern)',
          category: categoryMatch.includes('niche')
            ? 'niche'
            : categoryMatch.includes('thumbnail')
            ? 'thumbnails'
            : categoryMatch.includes('title')
            ? 'titles'
            : categoryMatch.includes('edit')
            ? 'editing'
            : 'general',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.insight) {
          setSavedInsights((prev) => [data.insight, ...prev]);
          setSavedInsightSuccessId(msg.id);
          setTimeout(() => setSavedInsightSuccessId(null), 2500);
        }
      }
    } catch (err) {
      console.error('Failed to save insight', err);
    }
  };

  const handleClearChat = () => {
    if (confirm('Clear this conversation history?')) {
      setMessages([]);
      localStorage.removeItem(`channeldna_chat_${analysis.channel.id}`);
    }
  };

  const handleDeleteInsight = (id: string) => {
    setSavedInsights((prev) => prev.filter((i) => i.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div id="channeldna-chat-container" className="relative flex-1 flex min-w-0 overflow-hidden bg-[#0E0E10]">
      {/* Center Conversation Workspace */}
      <div className="flex-1 min-w-0 flex flex-col h-[calc(100dvh-10rem)] md:h-[calc(100dvh-4rem)] overflow-hidden lg:border-r lg:border-white/[0.08]">
        {/* Chat Header */}
        <div className="px-3 sm:px-6 py-3 sm:py-3.5 bg-[#101012] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-[#9BA3E8] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xs sm:text-sm font-bold text-[#FAFAFA] truncate">
                  Channel Analyst
                </h1>
              </div>
              <p className="text-xs sm:text-xs text-[#A8A8B0] truncate">
                Ask about <span className="text-[#9BA3E8] font-mono">{analysis.channel.handle}</span> — based on {analysis.channel.videoCount} analyzed videos
              </p>
            </div>
          </div>

          {/* Action Bar Controls */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Deep Analysis Mode Switch */}
            <button
              id="btn-toggle-deep-analysis"
              onClick={() => {
                if (!isPaid && !isDeepAnalysis) {
                  openPricingModal('creator');
                  return;
                }
                setIsDeepAnalysis(!isDeepAnalysis);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                isDeepAnalysis
                  ? 'bg-[#5E6AD2] text-white border-[#5E6AD2]'
                  : 'bg-white/[0.04] text-[#A8A8B0] hover:text-[#FAFAFA] border-white/[0.08] hover:bg-white/[0.08]'
              }`}
              title="Deep Analysis queries all cross-vector metrics and correlates subtle packaging signals"
            >
              {isDeepAnalysis ? (
                <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              ) : !isPaid ? (
                <Lock className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-[#A8A8B0]" />
              )}
              <span>Deep Analysis</span>
              {!isPaid && (
                <span className="text-xs font-bold text-amber-400 bg-amber-400/10 px-1 rounded">CREATOR</span>
              )}
              {isDeepAnalysis && (
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              )}
            </button>

            {/* Saved Insights Button */}
            <button
              id="btn-open-saved-insights"
              onClick={() => setIsInsightsModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#FAFAFA] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Saved Insights</span>
              {savedInsights.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-xs font-mono bg-[#F59E0B] text-black font-bold">
                  {savedInsights.length}
                </span>
              )}
            </button>

            {/* Master AI Prompt Button */}
            {onOpenMasterPrompt && (
              <button
                type="button"
                onClick={onOpenMasterPrompt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors cursor-pointer"
                title="Copy ready-to-paste Master AI Prompt for ChatGPT or Claude"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>AI Prompt</span>
              </button>
            )}

            {/* Blueprint Export Button */}
            <button
              id="btn-open-blueprint-export"
              onClick={() => setIsBlueprintModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#FAFAFA] bg-white/[0.04] hover:bg-white/[0.08] text-[#9BA3E8] border border-white/[0.1] transition-colors cursor-pointer"
              title="Export structured channel blueprint"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>Export Blueprint</span>
            </button>

            {/* Clear Chat Button */}
            {messages.length > 0 && (
              <button
                onClick={handleClearChat}
                className="p-1.5 text-[#A8A8B0] hover:text-[#F43F5E] hover:bg-white/[0.04] rounded-lg transition-colors cursor-pointer"
                title="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            {/* Toggle Right Inspector */}
            <button
              onClick={() => setShowDnaInspector(!showDnaInspector)}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                showDnaInspector
                  ? 'bg-white/[0.08] text-[#FAFAFA] border-white/[0.12]'
                  : 'bg-white/[0.02] text-[#A8A8B0] border-white/[0.06]'
              }`}
              title="Toggle Channel DNA Live Inspector"
            >
              <Dna className="w-4 h-4 text-[#9BA3E8]" />
            </button>
          </div>
        </div>

        {/* Quick Command Action Pills */}
        <div className="px-3 sm:px-6 py-2 bg-[#0A0A0B]/80 border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto select-none scrollbar-none shrink-0">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#8F8F98] shrink-0 mr-1">
            Quick Vector:
          </span>
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd.cmd}
              onClick={() => handleSendMessage(cmd.prompt)}
              disabled={isStreaming}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-medium text-[#A8A8B0] hover:text-[#FAFAFA] bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] hover:border-white/[0.12] transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="text-[#9BA3E8]">{cmd.cmd}</span>
              <span>{cmd.label}</span>
            </button>
          ))}
        </div>

        {/* Message Stream Area */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
          {messages.length === 0 ? (
            /* Welcome / Zero State */
            <div className="max-w-2xl mx-auto py-4 sm:py-8 text-center space-y-5 sm:space-y-6 animate-fadeIn">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#5E6AD2]/20 to-[#4C58B8]/10 border border-white/[0.1] flex items-center justify-center text-[#9BA3E8] mx-auto">
                <Dna className="w-6 h-6 sm:w-7 sm:h-7" />
              </div>

              <div className="space-y-2">
                <h2 className="text-lg sm:text-xl font-bold text-[#FAFAFA] tracking-tight">
                  Ask me anything about <span className="text-[#9BA3E8]">{analysis.channel.name}</span>
                </h2>
                <p className="text-xs text-[#A8A8B0] max-w-lg mx-auto leading-relaxed">
                  Ask why this channel works, what to copy, or how its titles, thumbnails, pillars, and pacing fit together.
                </p>
              </div>

              {/* Safety & Grounding Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/20 text-xs font-mono text-[#10B981]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Answers use the analyzed videos — no private Studio data</span>
              </div>

              {/* Suggested Questions Grid */}
              <div className="text-left pt-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#8F8F98] mb-3 text-center">
                  Try asking
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q.id}
                      onClick={() => handleSendMessage(q.prompt)}
                      className="p-3 rounded-xl bg-[#141416] border border-white/[0.08] hover:border-white/[0.1] hover:bg-[#1F2937] transition-all text-left group cursor-pointer flex items-start gap-2.5 shadow-sm"
                    >
                      <div className="p-1.5 rounded-lg bg-white/[0.04] group-hover:bg-white/[0.04] transition-colors shrink-0 mt-0.5">
                        {q.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-[#FAFAFA] group-hover:text-[#9BA3E8] transition-colors flex items-center justify-between">
                          <span>{q.label}</span>
                          <ArrowRight className="w-3 h-3 text-[#8F8F98] group-hover:text-[#9BA3E8] group-hover:translate-x-0.5 transition-all opacity-0 group-hover:opacity-100" />
                        </div>
                        <p className="text-xs text-[#A8A8B0] line-clamp-2 mt-0.5 leading-relaxed">
                          {q.prompt}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Active Message List */
            messages.map((msg) => {
              const isAssistant = msg.role === 'assistant';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 sm:gap-3.5 ${
                    isAssistant ? 'justify-start' : 'justify-end'
                  } animate-fadeIn`}
                >
                  {isAssistant && (
                    <div className="hidden sm:flex w-8 h-8 rounded-xl bg-white/[0.04] border border-white/[0.1] items-center justify-center text-[#9BA3E8] shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[92%] sm:max-w-[85%] rounded-2xl p-3.5 sm:p-4.5 space-y-3 ${
                      isAssistant
                        ? 'bg-[#141416] border border-white/[0.1] text-[#FAFAFA]'
                        : 'bg-[#5E6AD2] text-white rounded-br-none shadow-md'
                    }`}
                  >
                    {/* Assistant Metadata / Badges Header */}
                    {isAssistant && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[#FAFAFA]">Strategy Analyst</span>
                          {msg.isDeepAnalysis && (
                            <span className="px-2 py-0.5 rounded text-xs font-mono uppercase bg-amber-500/15 text-amber-300 font-bold border border-amber-500/30 flex items-center gap-1">
                              <Zap className="w-2.5 h-2.5" />
                              Deep Mode
                            </span>
                          )}
                          {msg.retrievedVectors?.map((vec) => (
                            <span
                              key={vec}
                              className="px-2 py-0.5 rounded text-xs font-mono bg-white/[0.06] text-[#A8A8B0] border border-white/[0.08]"
                            >
                              {vec}
                            </span>
                          ))}
                        </div>

                        {/* Actions: Copy & Save Insight */}
                        {!msg.isStreaming && msg.content && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="p-1.5 text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.06] rounded-md transition-colors cursor-pointer"
                              title="Copy response"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="w-3.5 h-3.5 text-[#10B981]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => handleSaveInsight(msg)}
                              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                savedInsightSuccessId === msg.id
                                  ? 'bg-[#10B981]/20 text-[#10B981]'
                                  : 'text-[#A8A8B0] hover:text-[#F59E0B] hover:bg-white/[0.06]'
                              }`}
                              title="Save this analytical insight"
                            >
                              {savedInsightSuccessId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-[#10B981]" />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="w-3 h-3" />
                                  <span>Save Insight</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Markdown Formatted Body */}
                    <div className="text-xs leading-relaxed overflow-x-auto prose prose-invert max-w-none prose-p:my-1.5 prose-headings:my-2 prose-ul:my-1.5 prose-li:my-0.5 prose-table:my-2 prose-th:p-2 prose-td:p-2 prose-th:bg-[#101012] prose-td:border-white/[0.06] prose-th:border-white/[0.08]">
                      {msg.content ? (
                        <div className="markdown-body">
                          <Markdown>{isAssistant ? cleanAssistantText(msg.content) : msg.content}</Markdown>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 py-2 text-[#A8A8B0] font-mono text-xs">
                          <div className="w-2 h-2 rounded-full bg-[#5E6AD2] animate-ping" />
                          <span>Checking the analyzed videos...</span>
                        </div>
                      )}
                    </div>

                    {/* Grounded Evidence Drawer for this response */}
                    {isAssistant && !msg.isStreaming && (
                      <div className="pt-2 border-t border-white/[0.06]">
                        <button
                          onClick={() =>
                            setExpandedEvidenceId(
                              expandedEvidenceId === msg.id ? null : msg.id
                            )
                          }
                          className="w-full flex items-center justify-between text-xs font-mono text-[#A8A8B0] hover:text-[#FAFAFA] py-1 cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                            <span>Evidence from the {analysis.channel.videoCount} analyzed videos</span>
                          </span>
                          {expandedEvidenceId === msg.id ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {expandedEvidenceId === msg.id && (
                          <div className="mt-2 p-3 rounded-lg bg-[#0A0A0B] border border-white/[0.06] space-y-2 text-xs animate-fadeIn">
                            <div className="text-xs font-bold uppercase tracking-wider text-[#8F8F98]">
                              What the sample shows:
                            </div>
                            <div className="space-y-1.5">
                              {analysis.evidenceEngine.slice(0, 4).map((ev, i) => (
                                <div
                                  key={i}
                                  className="p-2 rounded bg-[#141416] border border-white/[0.04] text-[#D4D4D8]"
                                >
                                  <div className="flex items-center justify-between text-xs text-[#9BA3E8] font-mono mb-0.5">
                                    <span>{ev.finding}</span>
                                    <span>Confidence: {ev.confidence}%</span>
                                  </div>
                                  <div className="text-xs text-[#A8A8B0]">
                                    {ev.evidence.join(' • ')}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {!isAssistant && (
                    <div className="hidden sm:flex w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.12] items-center justify-center text-[#FAFAFA] shrink-0 mt-0.5 font-bold text-xs">
                      U
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={chatBottomRef} />
        </div>

        {/* Bottom Input Area */}
        <div className="p-3 sm:p-4 bg-[#101012] border-t border-white/[0.08] space-y-2 shrink-0">
          <div className="relative flex items-end gap-2 bg-[#141416] border border-white/[0.1] focus-within:border-[#5E6AD2] rounded-xl p-2 transition-all">
            <textarea
              ref={textareaRef}
              id="input-chat-query"
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about this channel (e.g., '/niche')..."
              className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-[#FAFAFA] placeholder-[#8F8F98] resize-none focus:outline-none px-2 py-1 max-h-28 overflow-y-auto"
            />

            {isStreaming ? (
              <button
                id="btn-stop-generation"
                onClick={handleStopGeneration}
                className="flex items-center gap-1.5 px-3 py-2.5 min-h-11 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                id="btn-send-chat"
                onClick={() => handleSendMessage()}
                disabled={!input.trim()}
                className="p-2.5 min-w-11 min-h-11 flex items-center justify-center bg-[#5E6AD2] hover:bg-[#4C58B8] disabled:opacity-30 disabled:hover:bg-[#5E6AD2] text-white rounded-lg transition-colors cursor-pointer shrink-0"
                title="Send query"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Grounding Footer */}
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-[#8F8F98] px-1">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#10B981] shrink-0" />
              Grounded in verified uploads, visuals & spoken transcripts
            </span>
            <span className="hidden sm:inline">Shift+Enter for newline</span>
          </div>
        </div>
      </div>

      {/* Right Column: Channel DNA & Grounded Evidence Live Inspector (Drawer on mobile/tablet, panel on lg+) */}
      {showDnaInspector && (
        <>
          <div
            onClick={() => setShowDnaInspector(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          />
          <div
            id="chat-dna-live-inspector"
            className="fixed inset-y-0 right-0 z-50 w-80 max-w-[88vw] lg:static lg:z-auto lg:w-80 lg:shadow-none shrink-0 bg-[#101012] flex flex-col lg:h-[calc(100dvh-4rem)] overflow-y-auto border-l border-white/[0.08] p-4 space-y-4 select-none"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Dna className="w-4 h-4 text-[#9BA3E8]" />
                <span className="text-xs font-bold text-[#FAFAFA]">Live Channel DNA</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded text-xs font-mono text-[#10B981] bg-[#10B981]/10 font-bold border border-[#10B981]/20">
                  {analysis.channelDNA.confidence.overall}% Match
                </span>
                <button
                  type="button"
                  onClick={() => setShowDnaInspector(false)}
                  className="lg:hidden p-1 text-[#A8A8B0] hover:text-white rounded-md hover:bg-white/[0.06] cursor-pointer"
                  aria-label="Close Live Channel DNA drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

          {/* Niche & Positioning Card */}
          <div className="p-3 rounded-xl bg-[#141416] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8F8F98]">Niche Matrix</span>
              <button
                onClick={() => handleSendMessage('Explain the exact positioning and audience of this channel in depth.')}
                className="text-xs text-[#9BA3E8] hover:underline cursor-pointer"
              >
                Ask AI
              </button>
            </div>
            <div className="text-xs font-bold text-[#FAFAFA]">{analysis.niche.primaryNiche}</div>
            <div className="text-xs text-[#D4D4D8] font-mono">Sub: {analysis.niche.subNiche}</div>
            <div className="p-2 rounded bg-[#0A0A0B] text-xs text-[#A8A8B0] leading-relaxed">
              <span className="text-[#9BA3E8] font-semibold">Target:</span> {analysis.niche.targetAudience}
            </div>
          </div>

          {/* Content Pillars Card */}
          <div className="p-3 rounded-xl bg-[#141416] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8F8F98]">Top Content Pillars</span>
              <button
                onClick={() => handleSendMessage('Break down the content pillars and what topics perform best.')}
                className="text-xs text-[#9BA3E8] hover:underline cursor-pointer"
              >
                Ask AI
              </button>
            </div>
            <div className="space-y-1.5">
              {analysis.contentPillars.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center justify-between text-xs">
                  <span className="text-[#D4D4D8] truncate pr-2">{p.name}</span>
                  <span className="font-mono text-[#9BA3E8] font-bold">{p.percentage}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Thumbnail Templates Card */}
          <div className="p-3 rounded-xl bg-[#141416] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8F8F98]">Thumbnail System</span>
              <button
                onClick={() => handleSendMessage('Deconstruct the thumbnail system and explain the main template design rules.')}
                className="text-xs text-[#9BA3E8] hover:underline cursor-pointer"
              >
                Ask AI
              </button>
            </div>
            <div className="text-xs text-[#D4D4D8]">
              <span className="text-[#A8A8B0]">Composition:</span> {analysis.thumbnailPatterns.composition}
            </div>
            <div className="text-xs text-[#D4D4D8]">
              <span className="text-[#A8A8B0]">Hierarchy:</span> {analysis.thumbnailPatterns.visualHierarchy}
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              {analysis.thumbnailPatterns.colorPatterns.slice(0, 3).map((c, i) => (
                <span
                  key={i}
                  className="px-1.5 py-0.5 rounded text-xs font-mono bg-[#0A0A0B] text-[#D4D4D8] border border-white/[0.06]"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>

          {/* Editing & Pacing Card */}
          <div className="p-3 rounded-xl bg-[#141416] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8F8F98]">Editing & Pacing</span>
              <button
                onClick={() => handleSendMessage('Analyze the editing pace, cut frequency, and viewer retention cues.')}
                className="text-xs text-[#9BA3E8] hover:underline cursor-pointer"
              >
                Ask AI
              </button>
            </div>
            <div className="text-xs text-[#D4D4D8] flex justify-between">
              <span className="text-[#A8A8B0]">Cadence:</span>
              <span className="font-mono text-[#10B981] font-bold">{analysis.pacing.overallCadence}</span>
            </div>
            <div className="text-xs text-[#D4D4D8] flex justify-between">
              <span className="text-[#A8A8B0]">Cut Frequency:</span>
              <span className="font-mono text-[#D4D4D8]">{analysis.editingPatterns.shotCutFrequency}</span>
            </div>
            <div className="text-xs text-[#D4D4D8] flex justify-between">
              <span className="text-[#A8A8B0]">B-Roll Mix:</span>
              <span className="font-mono text-[#9BA3E8]">~{analysis.editingPatterns.bRollPercent}%</span>
            </div>
          </div>

          {/* Grounded Evidence Items */}
          <div className="p-3 rounded-xl bg-[#141416] border border-white/[0.08] space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8F8F98]">Sample Grounding</span>
            <div className="space-y-1 text-xs text-[#A8A8B0] font-mono">
              <div>• Total Analyzed: {analysis.channel.videoCount} videos</div>
              <div>• Evidence Points: {analysis.evidenceEngine.length} verified</div>
              <div>• Title Syntaxes: {analysis.titlePatterns.recurringFormulas.length} formulas</div>
            </div>
          </div>
        </div>
        </>
      )}

      {/* Modals */}
      <SavedInsightsModal
        isOpen={isInsightsModalOpen}
        onClose={() => setIsInsightsModalOpen(false)}
        insights={savedInsights}
        onDeleteInsight={handleDeleteInsight}
        channelHandle={analysis.channel.handle}
      />

      <BlueprintExportModal
        isOpen={isBlueprintModalOpen}
        onClose={() => setIsBlueprintModalOpen(false)}
        analysis={analysis}
      />
    </div>
  );
};
