import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
  Sparkles,
  RefreshCw,
  X,
  Eye,
  Trash2,
  ChevronRight,
  ShieldCheck,
  Film,
  Camera,
  Type,
  Maximize2,
  Sliders,
  Clock,
  VolumeX,
} from 'lucide-react';
import {
  VisualAnalysisResult,
  UploadedScreenshotFile,
  ChannelAnalysisResult,
  VisualObservationItem,
  VisualInferenceItem,
  VisualUnknownItem,
  FrameBreakdownItem,
} from '../types';
import { authFetch } from '../utils/authFetch';

interface VisualEvidenceSectionProps {
  channelHandle?: string;
  videoId?: string;
  videoTitle?: string;
  analysis?: ChannelAnalysisResult | null;
  onVisualAnalysisUpdated?: (result: VisualAnalysisResult) => void;
}

export const VisualEvidenceSection: React.FC<VisualEvidenceSectionProps> = ({
  channelHandle = '@creator',
  videoId = 'video_primary',
  videoTitle = 'Primary Representative Video',
  analysis,
  onVisualAnalysisUpdated,
}) => {
  const [selectedFiles, setSelectedFiles] = useState<UploadedScreenshotFile[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [visualResult, setVisualResult] = useState<VisualAnalysisResult | null>(null);
  const [activeFrameIndex, setActiveFrameIndex] = useState<number>(1);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'OBSERVATION' | 'INFERENCE' | 'UNKNOWN'>('ALL');
  const [viewMode, setViewMode] = useState<'updated' | 'baseline'>('updated');
  const [isGuidanceOpen, setIsGuidanceOpen] = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageKey = `vis_evidence_${channelHandle.toLowerCase()}_${videoId}`;

  // Load persisted visual evidence on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as VisualAnalysisResult;
        if (parsed && parsed.status === 'analyzed') {
          setVisualResult(parsed);
        }
      } else {
        // Try fetching from server cache
        authFetch(`/api/visual-evidence/${encodeURIComponent(channelHandle.replace('@', ''))}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.current) {
              setVisualResult(data.current);
            }
          })
          .catch(() => {});
      }
    } catch (e) {
      console.warn('Could not load visual evidence from storage:', e);
    }
  }, [channelHandle, videoId]);

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    processNewFiles(Array.from(files));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processNewFiles(Array.from(files));
    }
  };

  // Process and validate files
  const processNewFiles = (newFilesList: File[]) => {
    setValidationErrors([]);
    setUploadError(null);

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    const errors: string[] = [];

    const totalCount = selectedFiles.length + newFilesList.length;
    if (totalCount > 5) {
      errors.push(`You can upload a maximum of 5 screenshots (currently selecting ${totalCount}).`);
      setValidationErrors(errors);
      return;
    }

    const validNewFiles: File[] = [];

    newFilesList.forEach((file) => {
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        errors.push(`"${file.name}" is not a supported format. Please use JPG, PNG, WEBP, or GIF.`);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        errors.push(`"${file.name}" exceeds 10MB individual file size limit.`);
        return;
      }
      if (file.size === 0) {
        errors.push(`"${file.name}" is empty or corrupted.`);
        return;
      }
      validNewFiles.push(file);
    });

    if (errors.length > 0) {
      setValidationErrors(errors);
      if (validNewFiles.length === 0) return;
    }

    // Convert to base64
    validNewFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        if (!base64) return;

        setSelectedFiles((prev) => {
          if (prev.length >= 5) return prev;
          const newFile: UploadedScreenshotFile = {
            id: `frame_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            name: file.name,
            type: file.type,
            size: file.size,
            base64,
            previewUrl: base64,
          };
          return [...prev, newFile];
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveFile = (id: string) => {
    setSelectedFiles((prev) => prev.filter((f) => f.id !== id));
    setValidationErrors([]);
  };

  // Submit files to Vision Analysis API
  const handleAnalyzeVisualEvidence = async () => {
    if (selectedFiles.length === 0) {
      setValidationErrors(['Please select at least 1 screenshot before analyzing.']);
      return;
    }

    if (selectedFiles.length > 5) {
      setValidationErrors(['Maximum 5 screenshots allowed. Please remove extra files.']);
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setValidationErrors([]);

    try {
      const payload = {
        files: selectedFiles.map((f) => ({
          id: f.id,
          name: f.name,
          type: f.type,
          size: f.size,
          base64: f.base64,
        })),
        channelHandle,
        videoId,
        videoTitle: analysis?.videos?.[0]?.title || videoTitle,
      };

      const response = await authFetch('/api/visual-evidence/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server returned ${response.status}`);
      }

      const data = await response.json();
      if (data.result) {
        setVisualResult(data.result);
        setActiveFrameIndex(1);
        setViewMode('updated');

        // Persist
        try {
          localStorage.setItem(storageKey, JSON.stringify(data.result));
        } catch (e) {
          console.warn('Could not persist visual analysis to localStorage:', e);
        }

        if (onVisualAnalysisUpdated) {
          onVisualAnalysisUpdated(data.result);
        }
      }
    } catch (err: any) {
      console.error('Visual evidence analysis failed:', err);
      setUploadError(err?.message || 'Failed to complete vision analysis. Please check your screenshots.');
    } finally {
      setIsUploading(false);
    }
  };

  // Clear visual evidence
  const handleResetVisualEvidence = () => {
    setVisualResult(null);
    setSelectedFiles([]);
    setValidationErrors([]);
    setUploadError(null);
    try {
      localStorage.removeItem(storageKey);
      authFetch(`/api/visual-evidence/${encodeURIComponent(channelHandle.replace('@', ''))}`, {
        method: 'DELETE',
      }).catch(() => {});
    } catch (e) {}
  };

  // Automatic visual evidence from the analysis pipeline: storyboard
  // in-video frames first, thumbnail frames as fallback. Screenshots are
  // only an optional extra, never required.
  const autoEditing = analysis?.editingPatterns;
  const autoMethod = autoEditing?.inspectionMethod;
  const autoVisionDone =
    autoMethod === 'gemini-native-video' ||
    autoMethod === 'storyboard-frames-vision' ||
    autoMethod === 'thumbnail-frames-vision';
  const autoMethodLabel =
    autoMethod === 'gemini-native-video'
      ? 'Automatic video inspection'
      : autoMethod === 'storyboard-frames-vision'
        ? 'Automatic in-video frame inspection (storyboard frames)'
        : autoMethod === 'thumbnail-frames-vision'
          ? 'Automatic thumbnail inspection (in-video frames unavailable)'
          : 'No automatic frame inspection for this analysis';
  const autoFormatSpecific = autoVisionDone
    ? Object.entries(autoEditing?.formatSpecific || {}).filter(([, v]) => v && String(v).trim())
    : [];
  const humanizeKey = (key: string) =>
    key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

  const uploadPanel = (
    <div className="space-y-6 pt-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#A8A8B0] leading-relaxed">
          Optional: add 1–5 of your own screenshots if you want ChannelDNA to inspect specific
          moments (typography, framing, lighting) more closely. This is not required.
        </p>
        <button
          onClick={() => setIsGuidanceOpen(!isGuidanceOpen)}
          className="px-3 py-1.5 rounded-xl text-xs font-mono bg-[#101012] text-[#A8A8B0] hover:text-[#FAFAFA] border border-white/[0.08] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#9BA3E8]" />
          <span>{isGuidanceOpen ? 'Hide Tips' : 'Screenshot Tips'}</span>
        </button>
      </div>
        {/* Screenshot Guidance Box */}
        {isGuidanceOpen && (
          <div className="bg-[#101012] border border-white/[0.1] rounded-xl p-4 space-y-3 animate-fadeIn">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FAFAFA]">
              <Camera className="w-4 h-4 text-[#9BA3E8]" />
              <span>Recommended Screenshot Moments (1–5 Frames):</span>
            </div>
            <p className="text-xs text-[#A8A8B0]">
              For the best analysis, choose screenshots from different moments of the video:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              <div className="p-2.5 rounded-lg bg-[#141416] border border-white/[0.04] text-xs">
                <span className="font-bold text-[#FAFAFA] block mb-0.5">1. Opening shot</span>
                <span className="text-xs text-[#8F8F98]">Hook framing, visual hook stakes</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141416] border border-white/[0.04] text-xs">
                <span className="font-bold text-[#FAFAFA] block mb-0.5">2. Normal / middle section</span>
                <span className="text-xs text-[#8F8F98]">Baseline lighting, background layout</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141416] border border-white/[0.04] text-xs">
                <span className="font-bold text-[#FAFAFA] block mb-0.5">3. Talking-head section</span>
                <span className="text-xs text-[#8F8F98]">Subject placement, camera focal length</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141416] border border-white/[0.04] text-xs">
                <span className="font-bold text-[#FAFAFA] block mb-0.5">4. B-roll section</span>
                <span className="text-xs text-[#8F8F98]">Demonstration footage, overlays</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#141416] border border-white/[0.04] text-xs">
                <span className="font-bold text-[#FAFAFA] block mb-0.5">5. Graphics / caption section</span>
                <span className="text-xs text-[#8F8F98]">Typography styling, lower thirds, UI</span>
              </div>
            </div>
          </div>
        )}

        {/* Validation & Upload Error Alerts */}
        {validationErrors.length > 0 && (
          <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>Upload Validation Error:</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 pl-1 text-xs text-red-300">
              {validationErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {uploadError && (
          <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Drag and Drop Zone */}
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-white/15 hover:border-white/[0.1] bg-[#101012]/80 hover:bg-[#101012] rounded-2xl p-8 text-center transition-all cursor-pointer space-y-3 group"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
            className="hidden"
            onChange={handleFileSelect}
          />

          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] group-hover:bg-white/[0.04] border border-white/[0.1] flex items-center justify-center mx-auto text-[#9BA3E8] transition-all">
            <Upload className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <p className="text-sm font-bold text-[#FAFAFA]">
              Upload screenshots from the video
            </p>
            <p className="text-xs text-[#A8A8B0]">
              Drag & drop 1–5 frames here, or <span className="text-[#9BA3E8] font-semibold underline">browse files</span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs font-mono text-[#8F8F98] pt-2">
            <span>JPG, PNG, WEBP, GIF</span>
            <span>•</span>
            <span>1 to 5 screenshots</span>
            <span>•</span>
            <span>Max 10MB per image</span>
          </div>
        </div>

        {/* Selected Screenshots Preview Gallery */}
        {selectedFiles.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-[#A8A8B0]">
                Selected Frames ({selectedFiles.length}/5):
              </span>
              <span className="text-xs font-mono text-[#8F8F98]">
                Ready to analyze with multimodal vision
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {selectedFiles.map((file, idx) => (
                <div
                  key={file.id}
                  className="relative group bg-[#101012] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-video bg-black/40 overflow-hidden">
                    <img
                      src={file.previewUrl}
                      alt={file.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-xs font-mono text-white">
                      Frame #{idx + 1}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveFile(file.id);
                      }}
                      className="absolute top-1.5 right-1.5 p-1 rounded bg-red-950/80 hover:bg-red-800 text-white transition-all cursor-pointer opacity-80 hover:opacity-100"
                      title="Remove frame"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="p-2 text-xs font-mono text-[#A8A8B0] truncate">
                    {file.name} ({(file.size / 1024).toFixed(0)}KB)
                  </div>
                </div>
              ))}

              {selectedFiles.length < 5 && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="border border-dashed border-white/10 hover:border-white/20 bg-[#101012]/40 hover:bg-[#101012] rounded-xl aspect-video flex flex-col items-center justify-center gap-1 text-[#8F8F98] hover:text-[#A8A8B0] transition-all cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span className="text-xs font-mono">+ Add Frame ({5 - selectedFiles.length} left)</span>
                </button>
              )}
            </div>

            {/* Submit Analysis Action */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-white/[0.06]">
              <button
                onClick={() => setSelectedFiles([])}
                disabled={isUploading}
                className="px-3.5 py-2 rounded-xl text-xs font-mono text-[#8F8F98] hover:text-[#FAFAFA] transition-colors cursor-pointer"
              >
                Clear Selection
              </button>

              <button
                onClick={handleAnalyzeVisualEvidence}
                disabled={isUploading || selectedFiles.length === 0}
                className="w-full sm:w-auto px-6 py-2.5 bg-[#5E6AD2] hover:bg-[#4C58B8] disabled:opacity-50 text-white text-xs font-bold font-mono rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isUploading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Analyzing {selectedFiles.length} Frames with Vision...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Visual Evidence ({selectedFiles.length} Frames)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
    </div>
  );

  const currentFrameBreakdown: FrameBreakdownItem | undefined =
    visualResult?.frameBreakdowns?.find((f) => f.frameIndex === activeFrameIndex) ||
    visualResult?.frameBreakdowns?.[0];

  return (
    <div id="visual-evidence-root" className="space-y-6">
      {/* 1. STATE: NO UPLOADED SCREENSHOTS — automatic evidence first */}
      {!visualResult && (
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-mono font-bold uppercase border flex items-center gap-1.5 ${autoVisionDone ? 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20' : 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20'}`}>
                {autoVisionDone ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                {autoVisionDone ? 'Visual evidence collected automatically' : 'Automatic frames unavailable'}
              </span>
              <span className="text-xs font-mono text-[#8F8F98]">{autoMethodLabel}</span>
            </div>
            <h3 className="text-base font-bold text-[#FAFAFA]">
              {autoVisionDone ? 'No screenshots needed' : 'Visual style estimated without frames'}
            </h3>
            <p className="text-xs text-[#A8A8B0] leading-relaxed max-w-2xl">
              {autoVisionDone
                ? autoMethod === 'thumbnail-frames-vision'
                  ? 'ChannelDNA automatically inspected this channel\'s thumbnails because in-video storyboard frames were unavailable. That proves the visual medium, palette and subject style; in-video captions, camera movement and cut rate are not directly observed. Uploading screenshots below is optional if you want those measured.'
                  : 'ChannelDNA already inspected real frames from inside this channel\'s videos during analysis, and that evidence feeds the blueprint visual recipe. You do not need to upload screenshots.'
                : 'Automatic frame inspection did not return usable frames for this analysis, so the visual style below is estimated from metadata and transcripts and labelled as inferred in the blueprint. Re-running the analysis usually collects frames automatically; uploading screenshots is an optional fallback, not a requirement.'}
            </p>
            {autoEditing?.inspectionNotes && (
              <p className="text-xs text-[#D4D4D8] leading-relaxed bg-[#101012] border border-white/[0.06] rounded-xl px-4 py-3">
                {autoEditing.inspectionNotes}
              </p>
            )}
          </div>

          {autoVisionDone && autoEditing?.primaryVisualMedium && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#101012] border border-white/[0.06]">
                <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">Observed visual medium</span>
                <p className="text-xs font-semibold text-[#FAFAFA]">{autoEditing.primaryVisualMedium}</p>
                {(autoEditing.visualMediumBreakdown || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {(autoEditing.visualMediumBreakdown || []).map((slice, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[#141416] border border-white/[0.08] text-[#FAFAFA]">
                        {slice.medium} · {slice.percentage}%
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {autoFormatSpecific.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {autoFormatSpecific.slice(0, 8).map(([key, value]) => (
                    <div key={key} className="p-3 rounded-xl bg-[#101012] border border-white/[0.06]">
                      <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">{humanizeKey(key)}</span>
                      <p className="text-xs text-[#FAFAFA] leading-relaxed">{String(value)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="pt-1 border-t border-white/[0.06]">
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="text-xs font-mono text-[#8F8F98] hover:text-[#FAFAFA] transition-colors cursor-pointer flex items-center gap-1.5 min-h-10"
            >
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showUpload ? 'rotate-90' : ''}`} />
              <span>Advanced (optional): add your own screenshots</span>
            </button>
            {showUpload && uploadPanel}
          </div>
        </div>
      )}

      {/* 2. STATE: VISUAL EVIDENCE ANALYZED (Updated Vision View) */}
      {visualResult && (
        <div className="space-y-6">
          {/* Main Feedback Banner */}
          <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#10B981]/10 border border-[#10B981]/20 flex items-center justify-center text-[#10B981]">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#FAFAFA]">
                      Visual analysis updated
                    </h3>
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 font-bold">
                      {visualResult.framesAnalyzed} Frames Grounded
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                      v{visualResult.version}
                    </span>
                  </div>
                  <p className="text-xs text-[#A8A8B0] mt-0.5">
                    Grounded observations, inferences, and explicit limitations extracted from {visualResult.framesAnalyzed} uploaded screenshots.
                  </p>
                </div>
              </div>

              {/* Version & Toggle Controls */}
              <div className="flex items-center gap-2">
                <div className="bg-[#101012] p-1 rounded-xl border border-white/[0.08] flex items-center text-xs font-mono">
                  <button
                    onClick={() => setViewMode('updated')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      viewMode === 'updated'
                        ? 'bg-[#5E6AD2] text-white font-bold'
                        : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Vision Grounded
                  </button>
                  <button
                    onClick={() => setViewMode('baseline')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      viewMode === 'baseline'
                        ? 'bg-[#1B1B1E] text-white font-bold'
                        : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Original Baseline
                  </button>
                </div>

                <button
                  onClick={handleResetVisualEvidence}
                  className="p-2 rounded-xl bg-[#101012] text-[#8F8F98] hover:text-red-400 border border-white/[0.08] transition-colors cursor-pointer"
                  title="Clear Visual Evidence"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Transparent Key Findings Summary Checklist */}
            <div className="space-y-2">
              <span className="text-xs font-mono uppercase text-[#8F8F98] font-bold">
                EVIDENCE FINDINGS SUMMARY:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visualResult.summaryFeedback.map((feedback, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#101012] border border-white/[0.04] flex items-start gap-2.5 text-xs text-[#FAFAFA]"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] mt-1.5 shrink-0" />
                    <span>{feedback}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual & Art Production Style Card (Phase 5.1B) */}
            {visualResult.visualStyle && (
              <div className="p-4 rounded-xl bg-[#101012] border border-white/[0.1] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold uppercase bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                      Visual Style Analysis
                    </span>
                    <h4 className="text-sm font-bold text-[#FAFAFA]">
                      {visualResult.visualStyle.primaryStyle}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#A8A8B0]">
                    <span>Basis: {visualResult.visualStyle.evidenceBasis}</span>
                    <span>•</span>
                    <span className="text-[#10B981]">
                      Confidence: {Math.round(visualResult.visualStyle.confidence * 100)}% ({visualResult.visualStyle.confidenceLevel})
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#A8A8B0] leading-relaxed">
                  {visualResult.visualStyle.description}
                </p>

                {visualResult.visualStyle.characteristics?.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-xs font-mono uppercase text-[#8F8F98] block font-bold">
                      Observable Art & Production Characteristics:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {visualResult.visualStyle.characteristics.map((char, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[#141416] border border-white/[0.08] text-[#FAFAFA]"
                        >
                          {char}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. INTERACTIVE FRAME GALLERY INSPECTOR */}
          <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#FAFAFA]">
                  Frame-by-Frame Visual Inspector
                </h4>
                <p className="text-xs text-[#A8A8B0]">
                  Select a frame to inspect shot composition, caption styling, lighting, and palette.
                </p>
              </div>
              <div className="text-xs font-mono text-[#10B981]">
                Confidence: {Math.round(visualResult.confidence * 100)}% ({visualResult.confidenceLevel})
              </div>
            </div>

            {/* Frame Selector Thumbnails */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {visualResult.frameBreakdowns.map((fb) => (
                <button
                  key={fb.frameIndex}
                  onClick={() => setActiveFrameIndex(fb.frameIndex)}
                  className={`p-2 rounded-xl text-left transition-all border cursor-pointer relative overflow-hidden flex flex-col gap-2 ${
                    activeFrameIndex === fb.frameIndex
                      ? 'bg-[#1B1B1E] border-[#5E6AD2] ring-1 ring-[#5E6AD2]'
                      : 'bg-[#101012] border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="aspect-video bg-black/50 rounded-lg overflow-hidden relative">
                    {fb.previewUrl ? (
                      <img
                        src={fb.previewUrl}
                        alt={`Frame ${fb.frameIndex}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#8F8F98]">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-xs font-mono text-white">
                      #{fb.frameIndex}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#FAFAFA] block truncate">
                      {fb.shotType}
                    </span>
                    <span className="text-xs font-mono text-[#8F8F98] block truncate">
                      {fb.captionsVisible ? 'Captions Active' : 'No Text'}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Active Frame Detail Card */}
            {currentFrameBreakdown && (
              <div className="bg-[#101012] border border-white/[0.06] rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.04]">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1] text-xs font-mono font-bold">
                      FRAME #{currentFrameBreakdown.frameIndex} INSPECTOR
                    </span>
                    <span className="text-xs font-bold text-[#FAFAFA]">
                      {currentFrameBreakdown.shotType}
                    </span>
                  </div>
                  {currentFrameBreakdown.fileName && (
                    <span className="text-xs font-mono text-[#8F8F98]">
                      File: {currentFrameBreakdown.fileName}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Composition & Subject */}
                  <div className="space-y-2 bg-[#141416] p-3.5 rounded-xl border border-white/[0.04]">
                    <span className="text-xs font-mono uppercase text-[#8F8F98] block">
                      COMPOSITION & SUBJECT
                    </span>
                    <p className="text-xs font-semibold text-[#FAFAFA]">
                      {currentFrameBreakdown.composition}
                    </p>
                    <p className="text-xs text-[#A8A8B0]">
                      Subject Placement: <span className="text-white font-mono">{currentFrameBreakdown.subjectPlacement}</span>
                    </p>
                  </div>

                  {/* Captions & Text Overlays */}
                  <div className="space-y-2 bg-[#141416] p-3.5 rounded-xl border border-white/[0.04]">
                    <span className="text-xs font-mono uppercase text-[#8F8F98] block">
                      CAPTIONS & OVERLAYS
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                          currentFrameBreakdown.captionsVisible
                            ? 'bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20'
                            : 'bg-[#8F8F98]/10 text-[#8F8F98]'
                        }`}
                      >
                        {currentFrameBreakdown.captionsVisible ? 'Captions Present' : 'No Captions'}
                      </span>
                    </div>
                    <p className="text-xs text-[#A8A8B0] leading-relaxed">
                      {currentFrameBreakdown.captionDetails || currentFrameBreakdown.graphicsOrOverlay}
                    </p>
                  </div>

                  {/* Lighting, Background & Palette */}
                  <div className="space-y-2 bg-[#141416] p-3.5 rounded-xl border border-white/[0.04]">
                    <span className="text-xs font-mono uppercase text-[#8F8F98] block">
                      LIGHTING & COLOR PALETTE
                    </span>
                    <p className="text-xs text-[#A8A8B0]">
                      {currentFrameBreakdown.backgroundStyle}
                    </p>
                    <div className="flex items-center gap-1.5 pt-1">
                      {currentFrameBreakdown.dominantColors.map((col, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#101012] border border-white/[0.08]"
                        >
                          <div
                            className="w-2.5 h-2.5 rounded-full border border-white/20"
                            style={{ backgroundColor: col }}
                          />
                          <span className="text-xs font-mono text-[#A8A8B0]">{col}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Key Observations */}
                {currentFrameBreakdown.keyObservations.length > 0 && (
                  <div className="pt-2">
                    <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1.5">
                      DIRECT FRAME OBSERVATIONS:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {currentFrameBreakdown.keyObservations.map((obs, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[#141416] text-[#FAFAFA] border border-white/[0.06]"
                        >
                          • {obs}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. CLASSIFIED EVIDENCE MATRIX (OBSERVATION vs INFERENCE vs UNKNOWN) */}
          <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-[#FAFAFA]">
                  Evidence Classification Matrix
                </h4>
                <p className="text-xs text-[#A8A8B0]">
                  Strictly separating direct visual observations from inferences and temporal unknowns.
                </p>
              </div>

              {/* Classification Filter Tabs */}
              <div className="flex items-center gap-1 bg-[#101012] p-1 rounded-xl border border-white/[0.06] text-xs font-mono">
                <button
                  onClick={() => setActiveFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    activeFilter === 'ALL'
                      ? 'bg-[#1B1B1E] text-white font-bold border border-white/[0.08]'
                      : 'text-[#8F8F98] hover:text-[#A8A8B0]'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setActiveFilter('OBSERVATION')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    activeFilter === 'OBSERVATION'
                      ? 'bg-[#10B981]/20 text-[#10B981] font-bold border border-[#10B981]/30'
                      : 'text-[#8F8F98] hover:text-[#A8A8B0]'
                  }`}
                >
                  Observations ({visualResult.observations.length})
                </button>
                <button
                  onClick={() => setActiveFilter('INFERENCE')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    activeFilter === 'INFERENCE'
                      ? 'bg-white/[0.04] text-[#9BA3E8] font-bold border border-white/[0.1]'
                      : 'text-[#8F8F98] hover:text-[#A8A8B0]'
                  }`}
                >
                  Inferences ({visualResult.inferences.length})
                </button>
                <button
                  onClick={() => setActiveFilter('UNKNOWN')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    activeFilter === 'UNKNOWN'
                      ? 'bg-[#F59E0B]/20 text-[#F59E0B] font-bold border border-[#F59E0B]/30'
                      : 'text-[#8F8F98] hover:text-[#A8A8B0]'
                  }`}
                >
                  Unknowns ({visualResult.unknowns.length})
                </button>
              </div>
            </div>

            {/* List of Classified Items */}
            <div className="space-y-3">
              {/* Inferences */}
              {(activeFilter === 'ALL' || activeFilter === 'INFERENCE') &&
                visualResult.inferences.map((inf) => (
                  <div
                    key={inf.id}
                    className="p-4 rounded-xl bg-[#101012] border border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-xs font-mono font-bold uppercase bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                          INFERENCE • {inf.isRecurringPattern ? 'RECURRING PATTERN' : 'ONE-OFF OBSERVATION'}
                        </span>
                        <span className="text-xs font-mono text-[#A8A8B0]">
                          Supported by {inf.supportingFramesCount} of {inf.totalFramesCount} frames
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#FAFAFA]">
                        {inf.inference}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="text-xs font-mono text-[#10B981]">
                        Confidence: {Math.round(inf.confidence * 100)}%
                      </span>
                    </div>
                  </div>
                ))}

              {/* Direct Observations */}
              {(activeFilter === 'ALL' || activeFilter === 'OBSERVATION') &&
                visualResult.observations.map((obs) => (
                  <div
                    key={obs.id}
                    className="p-4 rounded-xl bg-[#101012] border border-[#10B981]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-xs font-mono font-bold uppercase bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/30">
                          OBSERVATION (FRAME #{obs.frameIndex})
                        </span>
                        <span className="text-xs font-mono text-[#8F8F98] uppercase">
                          Category: {obs.category}
                        </span>
                      </div>
                      <p className="text-xs text-[#FAFAFA]">
                        {obs.observation}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="text-xs font-mono text-[#10B981]">
                        Confidence: {Math.round(obs.confidence * 100)}%
                      </span>
                    </div>
                  </div>
                ))}

              {/* Mandatory Unknowns (Limitations) */}
              {(activeFilter === 'ALL' || activeFilter === 'UNKNOWN') &&
                visualResult.unknowns.map((unk) => (
                  <div
                    key={unk.id}
                    className="p-4 rounded-xl bg-[#101012] border border-[#F59E0B]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-xs font-mono font-bold uppercase bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30 flex items-center gap-1">
                          <VolumeX className="w-3 h-3" />
                          UNKNOWN • LIMITATION
                        </span>
                        <span className="text-xs font-bold text-[#FAFAFA]">
                          {unk.aspect}
                        </span>
                      </div>
                      <p className="text-xs text-[#A8A8B0]">
                        Reason: {unk.reason}
                      </p>
                      <p className="text-xs text-[#F59E0B] font-mono">
                        {unk.explanation}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <span className="px-2.5 py-1 rounded text-xs font-mono bg-white/[0.04] text-[#8F8F98]">
                        Insufficient Evidence
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
