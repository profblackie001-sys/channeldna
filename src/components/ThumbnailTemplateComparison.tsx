import React, { useState } from 'react';
import { ThumbnailTemplateDetail, VideoItem } from '../types';
import { LayoutGrid, Image as ImageIcon, ArrowLeftRight, Check, Eye } from 'lucide-react';

interface ThumbnailTemplateComparisonProps {
  templates: ThumbnailTemplateDetail[];
  videos?: VideoItem[];
  onOpenEvidence?: (finding: string) => void;
}

export const ThumbnailTemplateComparison: React.FC<ThumbnailTemplateComparisonProps> = ({
  templates,
  videos = [],
  onOpenEvidence,
}) => {
  const [templateAId, setTemplateAId] = useState<string>(templates[0]?.id || 't0');
  const [templateBId, setTemplateBId] = useState<string>(templates[1]?.id || templates[0]?.id || 't0');
  const [selectedExampleTemplate, setSelectedExampleTemplate] = useState<ThumbnailTemplateDetail | null>(null);

  const templateA = templates.find((t) => t.id === templateAId) || templates[0];
  const templateB = templates.find((t) => t.id === templateBId) || templates[1] || templates[0];

  return (
    <div className="space-y-6">
      {/* 1. Individual Template Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 flex flex-col justify-between space-y-4 hover:border-white/[0.15] transition-all"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                  {tpl.name}
                </span>
                <span className="text-xs font-mono text-[#A8A8B0]">
                  Used: <strong className="text-white">{tpl.usedCount}</strong> / {tpl.totalVideos} videos ({tpl.percentage}%)
                </span>
              </div>

              {/* Layout breakdown */}
              <div className="space-y-2 text-xs pt-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#8F8F98] font-mono uppercase text-xs">Layout:</span>
                  <span className="text-[#D4D4D8] text-right font-medium">{tpl.layout.subjectPlacement} | {tpl.layout.textPlacement}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#8F8F98] font-mono uppercase text-xs">Text:</span>
                  <span className="text-[#D4D4D8] text-right font-medium">{tpl.layout.textAmount}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#8F8F98] font-mono uppercase text-xs">Background:</span>
                  <span className="text-[#D4D4D8] text-right font-medium">{tpl.layout.backgroundStyle}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#8F8F98] font-mono uppercase text-xs">Contrast:</span>
                  <span className="text-emerald-400 font-mono font-medium">{tpl.layout.contrast}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#8F8F98] font-mono uppercase text-xs">Visual Emphasis:</span>
                  <span className="text-[#D4D4D8] text-right font-medium">{tpl.layout.visualEmphasis}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
              <button
                onClick={() => setSelectedExampleTemplate(tpl)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-[#FAFAFA] border border-white/[0.06] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#9BA3E8]" />
                <span>View Examples</span>
              </button>

              <button
                onClick={() => onOpenEvidence?.(`Thumbnail template ${tpl.name} observed across ${tpl.usedCount} videos`)}
                className="text-xs text-[#A8A8B0] hover:text-[#9BA3E8] font-mono transition-colors cursor-pointer"
              >
                Evidence ({tpl.confidence}%)
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 2. Side-by-Side Template Comparison Matrix */}
      {templates.length >= 2 && (
        <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-[#9BA3E8]">
                <ArrowLeftRight className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#FAFAFA]">
                  Thumbnail Template Comparison Matrix
                </h3>
                <p className="text-xs text-[#A8A8B0]">
                  Direct side-by-side comparison of visual hierarchy, subject placement, and color relations.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto">
              <select
                value={templateAId}
                onChange={(e) => setTemplateAId(e.target.value)}
                className="bg-[#141416] border border-white/[0.1] rounded-lg px-2.5 py-1 text-xs text-[#FAFAFA]"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[#8F8F98] font-mono">VS</span>
              <select
                value={templateBId}
                onChange={(e) => setTemplateBId(e.target.value)}
                className="bg-[#141416] border border-white/[0.1] rounded-lg px-2.5 py-1 text-xs text-[#FAFAFA]"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-mono text-[#A8A8B0]">
                  <th className="py-2.5 px-3 w-1/4">Visual Dimension</th>
                  <th className="py-2.5 px-3 w-3/8 text-[#9BA3E8] font-bold">{templateA.name}</th>
                  <th className="py-2.5 px-3 w-3/8 text-amber-400 font-bold">{templateB.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Observed Frequency</td>
                  <td className="py-3 px-3 font-semibold text-[#FAFAFA]">{templateA.usedCount} / {templateA.totalVideos} videos ({templateA.percentage}%)</td>
                  <td className="py-3 px-3 font-semibold text-[#FAFAFA]">{templateB.usedCount} / {templateB.totalVideos} videos ({templateB.percentage}%)</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Subject Placement</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateA.layout.subjectPlacement}</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateB.layout.subjectPlacement}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Text Placement & Amount</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateA.layout.textPlacement} ({templateA.layout.textAmount})</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateB.layout.textPlacement} ({templateB.layout.textAmount})</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Background Styling</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateA.layout.backgroundStyle}</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateB.layout.backgroundStyle}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Contrast Level</td>
                  <td className="py-3 px-3 font-mono text-emerald-400">{templateA.layout.contrast}</td>
                  <td className="py-3 px-3 font-mono text-emerald-400">{templateB.layout.contrast}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Color Accents</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateA.layout.colorAccent}</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateB.layout.colorAccent}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Visual Emphasis</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateA.layout.visualEmphasis}</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateB.layout.visualEmphasis}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-mono text-[#8F8F98]">Associated Formats</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateA.associatedFormats?.join(', ') || 'Tutorials'}</td>
                  <td className="py-3 px-3 text-[#D4D4D8]">{templateB.associatedFormats?.join(', ') || 'Breakdowns'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Modal/Drawer: Examples of Selected Template */}
      {selectedExampleTemplate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#0E0E10] border border-white/[0.1] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div>
                <h4 className="text-base font-bold text-white">
                  {selectedExampleTemplate.name} — Observed Public Video References
                </h4>
                <p className="text-xs text-[#A8A8B0]">
                  Public sample video references utilizing this composition template.
                </p>
              </div>
              <button
                onClick={() => setSelectedExampleTemplate(null)}
                className="px-3 py-1 bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {selectedExampleTemplate.exampleTitles && selectedExampleTemplate.exampleTitles.length > 0 ? (
                selectedExampleTemplate.exampleTitles.map((title, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center text-[#9BA3E8] font-mono text-xs font-bold shrink-0">
                      {idx + 1}
                    </div>
                    <div className="truncate text-xs font-medium text-[#FAFAFA]">
                      "{title}"
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-xs text-[#A8A8B0] text-center">
                  Multiple public videos in dataset apply this thumbnail composition standard.
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-[#D4D4D8]">
              <strong>Analytical Guideline:</strong> Do not create pixel-for-pixel copies of thumbnails. Use the 2-zone compositional structure with your own original branding, typography, and photography.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
