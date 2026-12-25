import React from 'react';
import {
  Target,
  LayoutGrid,
  Type,
  Image as ImageIcon,
  Film,
  GitCommit,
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
    description: 'The niche, sub-niche and audience a channel actually serves — not just its category label.',
    icon: <Target className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Category DNA',
    accentColor: '#5E6AD2',
  },
  {
    id: 'feature-content',
    category: 'CARD 02',
    title: 'CONTENT',
    description: 'Recurring topics grouped into pillars, with each pillar’s share of uploads and example videos.',
    icon: <LayoutGrid className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Topic Clustering',
    accentColor: '#10B981',
  },
  {
    id: 'feature-titles',
    category: 'CARD 03',
    title: 'TITLES',
    description: 'Title formulas, hooks and syntax patterns counted across the sampled videos.',
    icon: <Type className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Formula & Hook',
    accentColor: '#F59E0B',
  },
  {
    id: 'feature-thumbnails',
    category: 'CARD 04',
    title: 'THUMBNAILS',
    description: 'Thumbnail layout families, text rules and colour patterns seen across outliers.',
    icon: <ImageIcon className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Visual Psychology',
    accentColor: '#F43F5E',
  },
  {
    id: 'feature-editing',
    category: 'CARD 05',
    title: 'EDITING',
    description: 'Visual medium, cut cadence and pacing observed from frames and storyboards.',
    icon: <Film className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Pacing & Cuts',
    accentColor: '#5E6AD2',
  },
  {
    id: 'feature-structure',
    category: 'CARD 06',
    title: 'STRUCTURE',
    description: 'Hook-to-payoff structure scaled to the channel’s real typical duration.',
    icon: <GitCommit className="w-5 h-5 text-[#9BA3E8]" />,
    tag: 'Retention Arc',
    accentColor: '#9BA3E8',
  },
];

export const FeaturePreviewCards: React.FC = () => {
  return (
    <section id="feature-preview-section" className="w-full mt-14">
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
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-white/[0.04] text-[#A8A8B0] border border-white/[0.06]">
                  {feature.tag}
                </span>
              </div>

              {/* Title & Description */}
              <h3 className="text-sm font-bold tracking-wider text-[#FAFAFA] uppercase mb-2">
                {feature.title}
              </h3>
              <p className="text-sm text-[#A8A8B0] leading-relaxed">
                {feature.description}
              </p>
            </div>

          </div>
        ))}
      </div>
    </section>
  );
};
