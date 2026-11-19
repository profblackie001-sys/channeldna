import React from 'react';
import {
  LayoutDashboard,
  Film,
  Target,
  LayoutGrid,
  Type,
  Image as ImageIcon,
  Scissors,
  GitCommit,
  Sparkles,
  Activity,
  TrendingUp,
  Layers,
  MessageSquare,
  FileCode2,
  Settings,
  ArrowLeft,
  ChevronRight,
  Dna,
} from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { WorkspaceTab } from '../types';

interface WorkspaceSidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onBackToDashboard: () => void;
  channelHandle?: string;
}

interface NavItem {
  id: WorkspaceTab;
  label: string;
  icon: React.ReactNode;
  isComingSoon?: boolean;
}

const navItems: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    id: 'dna',
    label: 'Channel DNA',
    icon: <Dna className="w-4 h-4" />,
  },
  {
    id: 'videos',
    label: 'Videos',
    icon: <Film className="w-4 h-4" />,
  },
  {
    id: 'niche',
    label: 'Niche Intelligence',
    icon: <Target className="w-4 h-4" />,
  },
  {
    id: 'content',
    label: 'Content Pillars',
    icon: <LayoutGrid className="w-4 h-4" />,
  },
  {
    id: 'titles',
    label: 'Title Syntax',
    icon: <Type className="w-4 h-4" />,
  },
  {
    id: 'thumbnails',
    label: 'Thumbnails',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    id: 'editing',
    label: 'Editing Cadence',
    icon: <Scissors className="w-4 h-4" />,
  },
  {
    id: 'structure',
    label: 'Video Structure',
    icon: <GitCommit className="w-4 h-4" />,
  },
  {
    id: 'pacing',
    label: 'Pacing & Flow',
    icon: <Activity className="w-4 h-4" />,
  },
  {
    id: 'performance',
    label: 'Performance',
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'comparison',
    label: 'Video Compare',
    icon: <Layers className="w-4 h-4" />,
  },
  {
    id: 'chat',
    label: 'AI Analyst Chat',
    icon: <MessageSquare className="w-4 h-4" />,
  },
  {
    id: 'blueprint',
    label: 'Channel Blueprint',
    icon: <Sparkles className="w-4 h-4 text-amber-300" />,
  },
];

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeTab,
  onSelectTab,
  onBackToDashboard,
  channelHandle = '@channel',
}) => {
  return (
    <>
      {/* Mobile Compact Horizontal Analysis Bar (< md) */}
      <div className="md:hidden sticky top-[108px] z-30 bg-[#0D111A]/95 backdrop-blur-md border-b border-white/[0.08] px-3 py-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <button
          onClick={onBackToDashboard}
          className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] bg-white/[0.04] rounded-lg border border-white/[0.06] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
        <div className="h-4 w-px bg-white/[0.08] shrink-0" />
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#6366F1]/15 text-[#818CF8] font-semibold border border-[#6366F1]/30'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC] bg-white/[0.02]'
              }`}
            >
              <span className={isActive ? 'text-[#818CF8]' : 'text-[#64748B]'}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Left Sidebar (>= md) */}
      <aside
        id="workspace-left-sidebar"
        className="hidden md:flex w-64 shrink-0 bg-[#0D111A] border-r border-white/[0.08] flex-col justify-between h-[calc(100vh-4rem)] sticky top-16 select-none"
      >
        {/* Top Header & Back Navigation */}
        <div className="p-4 border-b border-white/[0.08]">
          {/* Brand Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <YouTubePlayIcon size="sm" />
              <span className="text-base font-bold tracking-tight text-[#F8FAFC]">
                Channel<span className="text-[#6366F1]">DNA</span>
              </span>
            </div>
          </div>

          {/* Back to all analyses */}
          <button
            id="btn-back-dashboard"
            onClick={onBackToDashboard}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Analyses</span>
          </button>
        </div>

        {/* Navigation List */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Analysis Vectors
          </div>

          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`sidebar-nav-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#6366F1]/10 text-[#6366F1] font-semibold border border-[#6366F1]/20 shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`${
                      isActive ? 'text-[#6366F1]' : 'text-[#64748B]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>

                {item.isComingSoon && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-tight bg-white/[0.04] text-[#64748B] border border-white/[0.06]">
                    Soon
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Status */}
        <div className="p-3 border-t border-white/[0.08] bg-[#080B12]/40">
          <div className="px-3 py-2 text-xs flex items-center justify-between text-[#94A3B8]">
            <span className="font-mono text-[11px]">Channel: {channelHandle}</span>
            <span className="flex items-center gap-1 text-[11px] text-[#10B981] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
              Live
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
