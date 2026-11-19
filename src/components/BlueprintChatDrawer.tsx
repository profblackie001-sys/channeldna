import React, { useState, useRef, useEffect } from 'react';
import { ChannelBlueprint, BlueprintChatMessage } from '../types';
import { Sparkles, Send, Bot, User, ShieldCheck, ArrowRight, CornerDownLeft, Loader2, X } from 'lucide-react';
import { authFetch } from '../utils/authFetch';

interface BlueprintChatDrawerProps {
  blueprint: ChannelBlueprint;
  isOpen: boolean;
  onClose: () => void;
  onNavigateToSection?: (sectionKey: string) => void;
}

export const BlueprintChatDrawer: React.FC<BlueprintChatDrawerProps> = ({
  blueprint,
  isOpen,
  onClose,
  onNavigateToSection,
}) => {
  const [messages, setMessages] = useState<BlueprintChatMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      content: `Hello! I am your dedicated **Blueprint Intelligence Assistant** for **${blueprint.channelName}** (${blueprint.channelHandle}).\n\nI have fully indexed this reverse-engineering blueprint across all 21 analytical dimensions. Ask me any strategic or tactical questions about the channel's title syntax, thumbnail rules, editing recipe, or original content adaptations!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      citedSections: ['Channel Overview'],
    },
  ]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const quickPrompts = [
    'Explain this blueprint.',
    'What is the most important pattern?',
    'Which content pillar appears strongest?',
    'Which thumbnail template is most common?',
    'How does the editing change during hooks?',
    'Show me the evidence for this conclusion.',
  ];

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || isLoading) return;

    const userMsg: BlueprintChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputMessage('');
    setIsLoading(true);

    try {
      const res = await authFetch(`/api/blueprint/${blueprint.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          conversationHistory: messages,
          blueprint,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to query blueprint assistant');
      }

      const data = await res.json();
      const assistantMsg: BlueprintChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: data.text || 'I have reviewed the blueprint data for this query.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citedSections: data.citedSections || ['Channel Overview'],
        evidence: data.evidence || [],
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errorMsg: BlueprintChatMessage = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        content: `I encountered an issue querying the blueprint: ${err.message}. Please try again.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/70 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-xl bg-[#080B12] border-l border-white/[0.1] h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between bg-[#0B0F19]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1]">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Blueprint AI Analyst</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#6366F1]/20 text-[#6366F1] font-bold border border-[#6366F1]/30">
                  Grounded
                </span>
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Conversational assistant for {blueprint.channelName}'s reverse-engineering blueprint
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Prompts Bar */}
        <div className="px-5 py-3 border-b border-white/[0.06] bg-[#0B0F19]/50 overflow-x-auto whitespace-nowrap scrollbar-none flex gap-2">
          {quickPrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(prompt)}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] text-xs text-[#CBD5E1] transition-all shrink-0 cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Messages Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isUser
                      ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                      : 'bg-[#6366F1]/20 border border-[#6366F1]/40 text-[#6366F1]'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl p-4 space-y-2 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#6366F1] text-white rounded-tr-sm font-medium'
                      : 'bg-[#0F172A] text-[#F8FAFC] border border-white/[0.08] rounded-tl-sm'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.citedSections && msg.citedSections.length > 0 && !isUser && (
                    <div className="pt-2 border-t border-white/[0.06] flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono text-[#64748B]">Cited Sections:</span>
                      {msg.citedSections.map((sec, sIdx) => (
                        <span
                          key={sIdx}
                          onClick={() => onNavigateToSection?.(sec.toLowerCase())}
                          className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] text-[#6366F1] hover:bg-[#6366F1]/20 cursor-pointer transition-colors"
                        >
                          {sec}
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    className={`text-[10px] font-mono ${
                      isUser ? 'text-white/70 text-right' : 'text-[#64748B]'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#6366F1]/20 border border-[#6366F1]/40 flex items-center justify-center text-[#6366F1]">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div className="p-3.5 rounded-2xl bg-[#0F172A] border border-white/[0.08] text-xs text-[#94A3B8] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                <span>Evaluating blueprint evidence vectors...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-[#0B0F19] border-t border-white/[0.08]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2 bg-[#111827] border border-white/[0.1] rounded-2xl p-1.5 focus-within:border-[#6366F1] transition-all"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask anything about this blueprint..."
              className="flex-1 bg-transparent px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || isLoading}
              className="px-4 py-2 bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Ask</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
