import React from 'react';
import {
  Target,
  LayoutGrid,
  Type,
  Image as ImageIcon,
  Film,
  GitCommit,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';

interface FeatureCardProps {
  id: string;
  category: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  tag: string;
  accentColor?: string;
}

const features: FeatureCardProps[] = [
  {
    id: 'feature-niche',
    category: 'CARD 01',
    title: 'NICHE',
    description: 'Discover what niche a channel actually occupies.',
    icon: <Target className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Category DNA',
    accentColor: '#5E6AD2',
  },
  {
    id: 'feature-content',
    category: 'CARD 02',
    title: 'CONTENT',
    description: 'Find recurring topics and content pillars.',
    icon: <LayoutGrid className="w-5 h-5 text-[#10B981]" />,
    tag: 'Topic Clustering',
    accentColor: '#10B981',
  },
  {
    id: 'feature-titles',
    category: 'CARD 03',
    title: 'TITLES',
    description: 'Identify recurring title structures and patterns.',
    icon: <Type className="w-5 h-5 text-[#F59E0B]" />,
    tag: 'Formula & Hook',
    accentColor: '#F59E0B',
  },
  {
    id: 'feature-thumbnails',
    category: 'CARD 04',
    title: 'THUMBNAILS',
    description: 'Detect recurring thumbnail layouts and visual patterns.',
    icon: <ImageIcon className="w-5 h-5 text-[#F43F5E]" />,
    tag: 'Visual Psychology',
    accentColor: '#F43F5E',
  },
  {
    id: 'feature-editing',
    category: 'CARD 05',
    title: 'EDITING',
    description: 'Understand observable editing and pacing patterns.',
    icon: <Film className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Pacing & Cuts',
    accentColor: '#5E6AD2',
  },
  {
    id: 'feature-structure',
    category: 'CARD 06',
    title: 'STRUCTURE',
    description: 'See how videos are structured from hook to conclusion.',
    icon: <GitCommit className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Retention Arc',
    accentColor: '#9BA3E8',
  },
];

export const FeaturePreviewCards: React.FC = () => {
  return (
    <section id="feature-preview-section" className="w-full mt-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
              <Sparkles className="w-3 h-3" />
              Observable Pattern Vectors
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            Reverse-Engineering Matrix
          </h2>
          <p className="text-sm text-[#A8A8B0] mt-1">
            Core analytical modules engineered to decode public creator blueprints.
          </p>
        </div>
        <div className="text-xs font-mono text-[#8F8F98] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse"></span>
          6 Analytical Dimensions
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {features.map((feature) => (
          <div
            key={feature.id}
            id={feature.id}
            className="feature-card-immersive group relative bg-[#141416] hover:bg-[#1B1B1E] rounded-xl p-6 border border-white/[0.08] flex flex-col justify-between"
          >
            <div>
              {/* Header inside card */}
              <div className="flex items-center justify-between mb-4">
                <div className="p-2.5 rounded-lg bg-[#101012] border border-white/[0.08] group-hover:scale-105 transition-transform duration-200">
                  {feature.icon}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono tracking-wider text-[#8F8F98]">
                    {feature.category}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-white/[0.04] text-[#A8A8B0] border border-white/[0.06]">
                    {feature.tag}
                  </span>
                </div>
              </div>

              {/* Title & Description */}
              <h3 className="text-xs font-bold tracking-wider text-[#9BA3E8] uppercase mb-2">
                {feature.title}
              </h3>
              <p className="text-sm text-[#A8A8B0] leading-relaxed">
                {feature.description}
              </p>
            </div>

            {/* Bottom Status / Indicator */}
            <div className="mt-6 pt-4 border-t border-white/[0.05] flex items-center justify-between text-xs text-[#8F8F98]">
              <span className="font-mono text-xs tracking-tight">Observable Pattern Model</span>
              <span className="text-[#A8A8B0] group-hover:text-white flex items-center gap-1 text-xs font-medium transition-colors">
                Intelligence Preview
                <ArrowUpRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100 transition-opacity" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
