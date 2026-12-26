export type NavView = 'landing' | 'auth' | 'outliers' | 'analysis' | 'channels' | 'tracking' | 'history' | 'mcp' | 'pricing';

export type WorkspaceTab =
  | 'overview'
  | 'dna'
  | 'videos'
  | 'niche'
  | 'content'
  | 'titles'
  | 'thumbnails'
  | 'editing'
  | 'structure'
  | 'pacing'
  | 'performance'
  | 'comparison'
  | 'chat'
  | 'blueprint';

export type VideoCountOption = 10 | 25 | 50 | 100 | 200;
export type AnalysisDepth = 'Quick' | 'Standard' | 'Deep';

export interface AnalysisSettings {
  videoCount: VideoCountOption;
  depth: AnalysisDepth;
}

export interface ChannelIdentifier {
  url: string;
  handle: string;
  name: string;
  avatarUrl?: string;
  verified?: boolean;
}

export type EvidenceType = 'OBSERVED' | 'INFERRED' | 'UNKNOWN' | 'USER_REQUESTED';

export interface EvidenceItem {
  finding: string;
  type: EvidenceType;
  confidence: number;
  evidence: string[];
  sampleSize: number;
}

export interface VideoItem {
  id: string;
  channelId: string;
  url: string;
  title: string;
  publishedAt: string;
  duration: string;
  durationSeconds?: number;
  publicViews?: string;
  viewCountNum?: number;
  thumbnailUrl: string;
  topic?: string;
  format?: string;
  titleFormula?: string;
  thumbnailTemplate?: string;
  hookType?: string;
  pacing?: string;
  observableStructureSummary?: string;
  /** Spoken transcript text when retrieved (may be a snippet). */
  transcriptSnippet?: string;
  /** Full transcript word count when known (preferred for voice-pace). */
  transcriptWordCount?: number;
}

export interface NicheAnalysis {
  primaryNiche: string;
  subNiche: string;
  microNiche: string;
  targetAudience: string;
  audienceInterests: string[];
  channelPositioning: string;
  contentCategory: string;
  adjacentNiches: string[];
  confidence: number;
  explanation: string;
}

export interface ContentPillar {
  id: string;
  name: string;
  description: string;
  videoCount: number;
  percentage: number;
  exampleVideos: string[];
  confidence: number;
}

export interface TopicCluster {
  id: string;
  topic: string;
  videoCount: number;
  exampleTitles: string[];
  relativeFrequency: 'High' | 'Medium' | 'Low';
  percentage: number;
}

export interface VideoFormat {
  id: string;
  formatName: string;
  videoCount: number;
  percentage: number;
  exampleVideos: string[];
  observableStructure: string;
}

export interface TitleFormula {
  formula: string;
  frequency: 'High' | 'Medium' | 'Low';
  example: string;
  observedCount: number;
  description?: string;
}

export interface TitlePatterns {
  averageTitleLength: number;
  commonWords: string[];
  repeatedPhrases: string[];
  questionFormatsPercent: number;
  numberFormatsPercent: number;
  curiosityPatterns: string[];
  benefitOrientedPercent: number;
  problemOrientedPercent: number;
  emotionalIntensity: 'High' | 'Moderate' | 'Low';
  urgencyLevel: 'High' | 'Moderate' | 'Low';
  specificityLevel: 'High' | 'Moderate' | 'Low';
  capitalizationStyle: string;
  recurringFormulas: TitleFormula[];
}

export interface ThumbnailTemplate {
  id: string;
  name: string;
  count: number;
  percentage: number;
  subjectLayout: string;
  textLayout: string;
  backgroundStyle: string;
  colorAccent: string;
  exampleThumbnailUrls: string[];
  description: string;
}

export interface ThumbnailPatterns {
  composition: string;
  subjectPlacement: string;
  textPlacement: string;
  textAmount: string;
  colorPatterns: string[];
  contrastRatio: string;
  backgroundType: string;
  facialExpressions: string;
  visualAccents: string[];
  visualHierarchy: string;
  templates: ThumbnailTemplate[];
}

export interface VisualMediumSlice {
  medium: string;
  percentage: number;
  evidence: string;
}

export interface EditingPatterns {
  shotCutFrequency: string;
  approxShotDuration: string;
  jumpCutsUsage: string;
  zoomUsage: string;
  cameraFraming: string;
  bRollPercent: number;
  screenRecordingsPercent: number;
  talkingHeadPercent: number;
  textOverlaysAndCaptions: string;
  motionGraphics: string;
  transitions: string[];
  soundDesign: string;
  musicAndDucking: string;
  pacingShifts: string;
  primaryVisualMedium?: string;
  visualMediumBreakdown?: VisualMediumSlice[];
  inspectionMethod?: 'gemini-native-video' | 'storyboard-frames-vision' | 'thumbnail-frames-vision' | 'metadata-inferred';
  inspectionNotes?: string;
  /**
   * Format-specific vision observations (map era variants, clip source,
   * rig movement, caption measurements...). Only trusted as OBSERVED when
   * inspectionMethod is a vision method; keys are defined by the vision
   * prompt in analysisPipeline. Unknown values are omitted, never guessed.
   */
  formatSpecific?: Record<string, string>;
}

export interface VideoTimelineSegment {
  name:
    | 'HOOK'
    | 'INTRODUCTION'
    | 'PROBLEM'
    | 'CONTEXT'
    | 'MAIN CONTENT'
    | 'DEMONSTRATION'
    | 'EXAMPLE'
    | 'PAYOFF'
    | 'SUMMARY'
    | 'CTA';
  timeRange: string;
  startPercent: number;
  endPercent: number;
  description: string;
  color: string;
}

export interface VideoStructure {
  videoId?: string;
  titlePattern: string;
  totalDuration?: string;
  segments: VideoTimelineSegment[];
}

export interface PacingAnalysis {
  overallCadence: 'Fast-paced' | 'Moderate' | 'Slow-paced' | 'Mixed pacing';
  openingVelocity: string;
  visualChangeRate: string;
  explanationSections: string;
  patternInterruptions: string;
  confidence: number;
}

export interface PerformanceObservation {
  type: 'Topic' | 'Format' | 'Thumbnail' | 'Title';
  observation: string;
  comparisonMetric: string;
  confidence: number;
  note: string;
}

export interface ChannelDNA {
  niche: NicheAnalysis;
  audience: {
    targetAudience: string;
    interests: string[];
    positioning: string;
  };
  contentPillars: ContentPillar[];
  topicClusters: TopicCluster[];
  videoFormats: VideoFormat[];
  titlePatterns: TitlePatterns;
  thumbnailPatterns: ThumbnailPatterns;
  editingPatterns: EditingPatterns;
  videoStructures: VideoStructure[];
  pacing: PacingAnalysis;
  performanceObservations: PerformanceObservation[];
  confidence: {
    overall: number;
    nicheConfidence: number;
    patternConfidence: number;
  };
}

export interface ProductionTutorialVideo {
  videoId: string;
  title: string;
  url: string;
  channelName: string;
  thumbnailUrl: string;
  viewsFormatted: string;
  publishedAt: string;
  descriptionSnippet?: string;
  extractedLinks?: Array<{ label: string; url: string }>;
  chapters?: string[];
}

export interface ProductionResearchResult {
  status: 'verified-from-tutorials' | 'style-fallback' | 'no-tutorials-found';
  researchedAt: string;
  searchQueriesUsed: string[];
  isCodeDrivenAnimation: boolean;
  creationMethodSummary: string;
  detectedToolsAndStack: string[];
  workflowSteps: string[];
  reusableSkillOrPromptTemplate?: string;
  publicResourceLinks: Array<{ label: string; url: string; sourceTitle?: string }>;
  tutorials: ProductionTutorialVideo[];
  honestScopeNote: string;
}

export interface ChannelAnalysisResult {
  /** ANALYSIS_SCHEMA_VERSION at generation time; absent on pre-v4 saves. */
  schemaVersion?: number;
  channel: {
    id: string;
    url: string;
    name: string;
    handle: string;
    description: string;
    avatarUrl?: string;
    analyzedAt: string;
    videoCount: number;
  };
  videos: VideoItem[];
  niche: NicheAnalysis;
  contentPillars: ContentPillar[];
  topicClusters: TopicCluster[];
  videoFormats: VideoFormat[];
  titlePatterns: TitlePatterns;
  thumbnailPatterns: ThumbnailPatterns;
  editingPatterns: EditingPatterns;
  videoStructures: VideoStructure[];
  pacing: PacingAnalysis;
  performanceObservations: PerformanceObservation[];
  evidenceEngine: EvidenceItem[];
  channelDNA: ChannelDNA;
  productionResearch?: ProductionResearchResult;
  /**
   * Sections filled by keyword heuristics because the AI call failed or
   * returned nothing usable for them. Absent on older saved analyses.
   */
  dataQuality?: {
    heuristicFallbackSections: string[];
    note: string;
  };
}

export interface AnalysisProgressStep {
  id: string;
  label: string;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  detail?: string;
}

export interface ChatEvidenceCitation {
  videoId?: string;
  title?: string;
  finding?: string;
  snippet?: string;
  url?: string;
}

export interface ChatStructuredSections {
  answer?: string;
  evidence?: string;
  observedPattern?: string;
  interpretation?: string;
  confidence?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  evidenceCitations?: ChatEvidenceCitation[];
  confidence?: {
    level: 'High' | 'Medium' | 'Low';
    score?: number;
    label?: string;
  };
  structuredSections?: ChatStructuredSections;
  isDeepAnalysis?: boolean;
  retrievedVectors?: string[];
  isStreaming?: boolean;
  provider?: string;
  model?: string;
}

export interface ChatConversation {
  id: string;
  analysisId: string;
  channelHandle: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface SavedInsight {
  id: string;
  analysisId: string;
  channelHandle: string;
  title: string;
  insight: string;
  evidence?: string;
  confidence?: string;
  category?: 'niche' | 'content' | 'titles' | 'thumbnails' | 'editing' | 'structure' | 'pacing' | 'general';
  createdAt: string;
}

export interface ChannelBlueprintData {
  nicheInsights: string[];
  contentInsights: string[];
  titleInsights: string[];
  thumbnailInsights: string[];
  editingInsights: string[];
  structureInsights: string[];
  audienceInsights: string[];
  evidence: string[];
  confidence: Record<string, number | string>;
}

// ----------------------------------------------------
// PHASE 3 — Channel Blueprint Data Model & Systems
// ----------------------------------------------------

export interface TopicMapNode {
  id: string;
  name: string;
  videoCount?: number;
  percentage?: number;
  category?: string;
  children?: TopicMapNode[];
  exampleVideoTitles?: string[];
}

export interface TitleFormulaItem {
  id: string;
  name: string;
  formula: string;
  frequency: string;
  observedCount: number;
  examples: string[];
  commonKeywords: string[];
  typicalLength: string;
  curiosityPattern: string;
  applicablePillar: string;
  confidence: number;
}

export interface ThumbnailTemplateDetail {
  id: string;
  name: string;
  usedCount: number;
  totalVideos: number;
  percentage: number;
  layout: {
    subjectPlacement: string;
    textPlacement: string;
    textAmount: string;
    backgroundStyle: string;
    contrast: string;
    colorAccent: string;
    visualEmphasis: string;
  };
  recurringElements: string[];
  exampleThumbnails?: string[];
  exampleTitles?: string[];
  associatedFormats?: string[];
  confidence: number;
}

export interface EditingRecipeStep {
  phase: string;
  timing: string;
  technique: string;
  observablePattern: string;
  visualEmphasis: string;
}

export interface EditingDNASystem {
  cutFrequency: string;
  approxShotDuration: string;
  jumpCuts: string;
  zooms: string;
  cameraChanges: string;
  bRollPercent: number;
  screenRecordingPercent: number;
  talkingHeadPercent: number;
  captions: string;
  textOverlays: string;
  motionGraphics: string;
  transitions: string[];
  soundEffects: string;
  musicAndDucking: string;
  silenceUsage: string;
  visualEmphasis: string;
  pacingChanges: string;
  confidence: number;
  recipeSteps: EditingRecipeStep[];
}

export interface VideoStructureStage {
  stage: string;
  typicalTiming: string;
  observableBehavior: string;
  editingBehavior: string;
  confidence: number;
}

export interface HookPatternItem {
  id: string;
  name: string;
  frequency: string;
  description: string;
  examples: string[];
  associatedFormats: string[];
  confidence: number;
}

export interface PacingMapPoint {
  timeCode: string;
  speed: 'FAST' | 'MODERATE' | 'SLOW';
  description: string;
  relativeVelocity: number; // 1-10 scale
}

export interface ProductionPatternItem {
  id: string;
  name: string;
  frequency: string;
  description: string;
  exampleVideos: string[];
  confidence: number;
}

export interface PerformancePatternObservation {
  category: string;
  observation: string;
  sampleCorrelation: string;
  higherViewPattern: string;
  middleViewPattern?: string;
  lowerViewPattern: string;
  confidence: number;
}

export interface ContentProductionFrameworkStep {
  stepNumber: number;
  title: string;
  action: string;
  channelInsightApplied: string;
  originalAdaptationTip: string;
}

export interface EvidenceCitationItem {
  id: string;
  finding: string;
  type: EvidenceType;
  confidence: number;
  sourceVideos: string[];
  observedData: string;
}

/**
 * Visual Recipe — the concrete look spec a blueprint follower needs to
 * reproduce a channel's visual identity (palette, camera, captions, audio…),
 * not just its structure. Every field carries its basis so measured facts
 * are never confused with guidance: 'observed' = vision inspection of the
 * sample, 'inferred' = derived from thumbnail/metadata/text analysis,
 * 'guidance' = generic production advice, 'not-observed' = no data —
 * run visual evidence instead of guessing.
 */
export type VisualRecipeBasis = 'observed' | 'inferred' | 'guidance' | 'not-observed';

export interface VisualRecipeField {
  /** The spec to follow, or an explicit "Not observed …" statement. */
  spec: string;
  basis: VisualRecipeBasis;
  /** Where the spec came from, e.g. "vision inspection (visualMediumBreakdown)". */
  source: string;
}

export interface VisualRecipeReference {
  title: string;
  /** Sample video thumbnail URL. A thumbnail, NOT an in-video frame. */
  thumbnailUrl: string;
  videoUrl?: string;
  note: string;
}

export type VisualRecipeFormatType =
  | 'map-animation'
  | 'merged-clip-countdown'
  | '2d-cartoon-story'
  | 'talking-head-longform'
  | 'faceless-documentary'
  | 'gaming'
  | 'tech-review-unboxing'
  | 'finance-charts'
  | 'true-crime'
  | 'podcast-clips'
  | 'vlog'
  | 'ai-generated-story'
  | 'screen-recording-tutorial'
  | 'asmr'
  | 'sports-highlights'
  | 'news-commentary'
  | 'other';

export interface VisualRecipeFormatField {
  key: string;
  label: string;
  field: VisualRecipeField;
}

export interface VisualRecipe {
  summary: string;
  /** Detected production format; detection itself is inferred, with signals. */
  formatType: VisualRecipeFormatType;
  formatLabel: string;
  formatBasis: VisualRecipeBasis;
  formatSignals: string[];
  /** Format-conditional look fields for the detected format. */
  formatFields: VisualRecipeFormatField[];
  /**
   * Universal look dimensions measured for EVERY format (subject/framing,
   * background/set, lighting/grade, camera, cuts, captions, graphics/B-roll,
   * audio, pacing, thumbnail-vs-in-video, assets). Unknown formats still get
   * the full universal recipe — fields are not-observed, never empty.
   */
  universalFields: VisualRecipeFormatField[];
  /**
   * 0-100 COVERAGE: how much of the look was observed vs inferred/guidance/
   * missing. Coverage is NOT accuracy — observed text can still be wrong.
   */
  coverage: number;
  /** @deprecated alias of coverage; do not present as accuracy/confidence. */
  confidence: number;
  observedFieldCount: number;
  totalFieldCount: number;
  paletteAndBackground: VisualRecipeField;
  textureAndMedium: VisualRecipeField;
  cameraAndMovement: VisualRecipeField;
  highlightAndAccentRule: VisualRecipeField;
  characterAndSubject: VisualRecipeField;
  captionSpec: VisualRecipeField;
  labelAndOverlaySpec: VisualRecipeField;
  audioSpec: VisualRecipeField;
  pacingAndVisualChange: VisualRecipeField;
  productionWorkflow: VisualRecipeField;
  /** Assets needed to execute the recipe; guidance unless production research verified them. */
  assetsNeeded: string[];
  /** Real sample thumbnails (labelled as thumbnails, not frames). */
  referenceThumbnails: VisualRecipeReference[];
  /** Why these are thumbnails and what true reference frames would require. */
  referenceFramesNote: string;
  /** Explicit gaps: what was not measured and how to measure it. */
  gaps: string[];
  /**
   * Curated per-format production guidance (workflow/tools/tutorial search
   * terms). Always GUIDANCE, never observed creator stack, no fabricated
   * tutorial titles or links.
   */
  productionGuidance: {
    workflow: string[];
    tools: string[];
    tutorialSearchTerms: string[];
    note: string;
  };
}

export interface ChannelBlueprint {
  /** BLUEPRINT_SCHEMA_VERSION at generation time; absent on pre-v4 saves. */
  schemaVersion?: number;
  id: string;
  analysisId: string;
  channelHandle: string;
  channelName: string;
  title: string;
  /** Heuristic-fallback sections from the source analysis, if any. */
  heuristicFallbackSections?: string[];
  overview: {
    name: string;
    url: string;
    videosAnalyzed: number;
    analysisDate: string;
    overallConfidence: number;
    primaryNiche: string;
    subNiche: string;
    targetAudience: string;
    coreContentPillars: string[];
    primaryVideoFormats: string[];
  };
  niche: {
    primaryNiche: string;
    subNiche: string;
    microNiche: string;
    adjacentNiches: string[];
    targetAudience: string;
    audienceProblems: string[];
    audienceInterests: string[];
    channelPositioning: string;
    confidence: number;
    evidence: string[];
  };
  audience: {
    targetProfile: string;
    coreProblemsSolved: string[];
    skillLevel: string;
    consumptionMotivations: string[];
  };
  positioning: {
    uniqueAngle: string;
    observableValueProposition: string;
    competitiveMoatSummary: string;
  };
  contentPillars: {
    id: string;
    name: string;
    description: string;
    percentage: number;
    frequency: string;
    exampleVideos: string[];
    typicalFormat: string;
    typicalTitlePattern: string;
    typicalThumbnailPattern: string;
    typicalEditingPattern: string;
    confidence: number;
  }[];
  topicMap: TopicMapNode[];
  videoFormats: {
    id: string;
    formatName: string;
    purpose: string;
    frequency: number;
    typicalDuration: string;
    typicalStructure: string;
    typicalHook: string;
    typicalEditing: string;
    typicalThumbnail: string;
    typicalCTA: string;
    exampleVideos: string[];
    confidence: number;
  }[];
  titleSystem: {
    formulas: TitleFormulaItem[];
    avgLength: number;
    commonKeywords: string[];
    emotionalCuriosityPatterns: string[];
    questionPercent: number;
    numberPercent: number;
    capitalizationStyle: string;
    confidence: number;
  };
  thumbnailSystem: {
    templates: ThumbnailTemplateDetail[];
    compositionRules: string;
    colorRelationships: string[];
    visualHierarchy: string;
    recurringBadgesOrAccents: string[];
    confidence: number;
  };
  editingSystem: EditingDNASystem;
  /** Concrete look spec; absent on blueprints generated before this section existed. */
  visualRecipe?: VisualRecipe;
  videoStructure: {
    masterArc: string;
    stages: VideoStructureStage[];
    ctaPatterns: {
      type: string;
      timing: string;
      placement: string;
      wordingStyle: string;
    }[];
  };
  hookPatterns: HookPatternItem[];
  pacing: {
    overallCadence: string;
    openingVelocity: string;
    pacingMap: PacingMapPoint[];
  };
  productionPatterns: ProductionPatternItem[];
  performanceObservations: PerformancePatternObservation[];
  channelFormula: {
    masterSequence: string[];
    explanation: string;
  };
  productionFramework: ContentProductionFrameworkStep[];
  originalAdaptationGuide: {
    principles: string[];
    doNots: string[];
    adaptationWalkthrough: string[];
  };
  evidence: EvidenceCitationItem[];
  unknowns: string[];
  confidence: {
    overall: number;
    nicheClarity: number;
    contentConsistency: number;
    thumbnailConsistency: number;
    editingConsistency: number;
    formatConsistency: number;
  };
  customSections?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface BlueprintGenerationProgress {
  step: string;
  percent: number;
  isComplete: boolean;
  message: string;
}

export interface BlueprintChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citedSections?: string[];
  evidence?: string[];
}

// ----------------------------------------------------
// CHANNELDNA PATCH — VISUAL EVIDENCE V2 DATA TYPES
// ----------------------------------------------------

export type EvidenceClassification = 'OBSERVATION' | 'INFERENCE' | 'UNKNOWN';

export interface VisualEvidenceItem {
  type: 'uploaded_frame';
  frameId: string;
  frameIndex: number;
  fileName?: string;
  thumbnailUrl?: string;
  description: string;
  supports: string;
  confidence: number;
  observedElements: string[];
}

export interface VisualObservationItem {
  id: string;
  frameId?: string;
  frameIndex?: number;
  observation: string;
  category:
    | 'composition'
    | 'framing'
    | 'subject'
    | 'captions'
    | 'graphics'
    | 'color'
    | 'lighting'
    | 'broll'
    | 'style';
  confidence: number;
  classification: 'OBSERVATION';
}

export interface VisualInferenceItem {
  id: string;
  inference: string;
  isRecurringPattern: boolean;
  supportingFramesCount: number;
  totalFramesCount: number;
  supportingFrameIndices: number[];
  confidence: number;
  classification: 'INFERENCE';
}

export interface VisualUnknownItem {
  id: string;
  aspect: string;
  reason: string;
  explanation: string;
  classification: 'UNKNOWN';
}

export interface FrameBreakdownItem {
  frameIndex: number;
  frameId: string;
  fileName?: string;
  previewUrl?: string;
  shotType: string;
  composition: string;
  subjectPlacement: string;
  captionsVisible: boolean;
  captionDetails?: string;
  graphicsOrOverlay: string;
  backgroundStyle: string;
  lightingAndContrast: string;
  dominantColors: string[];
  keyObservations: string[];
}

export interface VisualStyleDetail {
  primaryStyle: string;
  description: string;
  characteristics: string[];
  evidenceObservations: string[];
  confidence: number;
  confidenceLevel: 'Low' | 'Moderate' | 'High' | 'Very high';
  evidenceBasis: string;
}

export interface VisualAnalysisResult {
  id: string;
  channelHandle?: string;
  videoId?: string;
  videoTitle?: string;
  status: 'insufficient_evidence' | 'analyzed' | 'error';
  framesAnalyzed: number;
  visualStyle?: VisualStyleDetail;
  observations: VisualObservationItem[];
  inferences: VisualInferenceItem[];
  unknowns: VisualUnknownItem[];
  visualPatterns: string[];
  confidence: number;
  confidenceLevel: 'Low' | 'Moderate' | 'High' | 'Very high';
  evidence: VisualEvidenceItem[];
  frameBreakdowns: FrameBreakdownItem[];
  summaryFeedback: string[];
  combinedWithExisting: boolean;
  analyzedAt: string;
  version: number;
  previousVersionAnalysis?: Partial<VisualAnalysisResult> | null;
}

export interface UploadedScreenshotFile {
  id: string;
  name: string;
  type: string;
  size: number;
  base64: string;
  previewUrl?: string;
}

// ----------------------------------------------------
// MONETIZATION & SUBSCRIPTION DATA TYPES
// ----------------------------------------------------

export type SubscriptionTier = 'free' | 'creator' | 'pro';
export type BillingInterval = 'month' | 'year';

export interface PlanFeature {
  text: string;
  highlight?: boolean;
  tooltip?: string;
  included: boolean;
}

export interface SubscriptionPlan {
  id: SubscriptionTier;
  name: string;
  tagline: string;
  badge?: string;
  popular?: boolean;
  price: {
    month: number;
    year: number; // monthly equivalent when billed annually
    annualTotal: number;
  };
  features: PlanFeature[];
  limits: {
    monthlyAnalyses: number; // 3 vs 30 vs 100
    maxVideoSample: number; // 25 vs 100 vs 200
    deepReasoning: boolean;
    blueprintExport: 'basic' | 'standard' | 'full';
    chatQueriesPerDay: number; // 10 for free, 50 for creator, 200 for pro
    chatQueriesPerMonth: number; // 100 vs 500 vs 2000
    visualEvidenceFrames: number; // 2 vs 5 vs 10
    mcpApiAccess: boolean;
    apiMonthlyCalls: number; // 0 vs 1000 vs 10000
    priorityQueue: boolean;
    customWebhooks: boolean;
    trackedChannels: number; // 1 vs 5 vs 20 (Phase 4 competitor tracking)
    nextVideoPacksPerDay: number; // 0 vs 5 vs 20 (Phase 4; Free is preview-only)
  };
}

export interface BillingInvoice {
  id: string;
  number: string;
  date: string;
  amount: number;
  currency: string;
  status: 'paid' | 'open' | 'void';
  planName: string;
  billingInterval: BillingInterval;
  pdfUrl?: string;
}

export interface UserCredits {
  analysesRemaining: number;
  analysesTotal: number;
  chatTurnsToday: number;
  chatTurnsLimit: number;
  chatTurnsThisMonth: number;
  chatTurnsLimitMonth: number;
  apiCallsThisMonth: number;
  apiCallsLimit: number;
  visualEvidenceSlots: number;
}

export interface CreditPackOption {
  id: 'analyses_10' | 'analyses_30' | 'chat_500';
  badge: string;
  title: string;
  description: string;
  priceUsd: number;
  analysesAdded: number;
  chatAdded: number;
}

export interface UserSubscriptionState {
  tier: SubscriptionTier;
  status: 'active' | 'trialing' | 'canceled' | 'past_due';
  billingInterval: BillingInterval;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  email: string;
  paymentProvider?: 'whop' | 'vip' | 'gift' | 'free';
  customerId?: string;
  subscriptionId?: string;
  manageUrl?: string;
  credits: UserCredits;
  invoices: BillingInvoice[];
  paymentMethod?: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  };
}

// ----------------------------------------------------
// OUTLIER RADAR & BREAKOUT NICHE FINDER DATA TYPES
// ----------------------------------------------------

export interface OutlierRadarPreset {
  id: string;
  label: string;
  tagline: string;
  seedQueries: string[];
  estimatedRpmRange: string;
  typicalFormat: string;
}

export interface OutlierFilterParams {
  query?: string;
  presetId?: string;
  maxSubscribers: number; // e.g. 5000, 25000, 50000, 100000, 500000, or 0 for any
  daysAgo: number; // e.g. 7, 30, 90, 180
  minMultiplier: number; // e.g. 1.5, 3, 5, 10
  videoFormat: 'longform' | 'shorts' | 'all';
}

export interface OutlierAIInsight {
  nicheLabel: string;
  productionStyle: string;
  replicability: 'Easy' | 'Medium' | 'Hard';
  whyItWentViral: string;
  spinOffIdea: string;
}

export interface OutlierCandidateItem {
  videoId: string;
  videoUrl: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
  publishedDaysAgo: number;
  duration: string;
  durationSeconds: number;
  viewsCount: number;
  viewsFormatted: string;
  likesCount: number;
  viewsPerDay: number;
  viewsPerDayFormatted: string;
  channelId: string;
  channelName: string;
  channelHandle: string;
  channelUrl: string;
  channelAvatarUrl: string;
  subscriberCount: number;
  subscriberFormatted: string;
  totalChannelVideos: number;
  totalChannelViews: number;
  channelAvgViews: number;
  channelAvgViewsFormatted: string;
  outlierMultiplier: number; // Video Views / Subscribers
  vsChannelAvgMultiplier: number; // Video Views / Channel Average Views
  breakoutScore: number; // 0-100 weighted composite score
  isFreshChannel: boolean; // totalChannelVideos <= 30
  repeatabilityStatus: 'Repeatable Breakout Niche' | 'Rising Multi-Hit Channel' | 'Single-Video Breakout';
  aiInsight: OutlierAIInsight;
}

export interface OutlierQuotaInfo {
  tier: 'free' | 'creator' | 'pro';
  isVip: boolean;
  scansPerDay: number;
  scansRemaining: number;
  customScansPerDay: number;
  customScansRemaining: number;
  resultsPreview: number;
  /** Present on scan responses: how many results exist vs were shown. */
  resultsTotal?: number;
  resultsShown?: number;
  previewCapped?: boolean;
  /** True when served from cache without consuming quota. */
  cached?: boolean;
}

export interface OutlierScanResult {
  quota?: OutlierQuotaInfo;
  queryUsed: string;
  presetLabel?: string;
  scannedVideosCount: number;
  scannedChannelsCount: number;
  filtersApplied: OutlierFilterParams;
  outliers: OutlierCandidateItem[];
  marketSummary: {
    topBreakoutNiche: string;
    highestMultiplier: number;
    fastestVelocityPerDay: number;
    repeatableChannelsCount: number;
    freshChannelsCount: number;
  };
  scannedAt: string;
}



// ----------------------------------------------------
// PHASE 4 — TRACKED CHANNELS, OUTLIER ALERTS, NEXT-10-VIDEOS PACKS
// ----------------------------------------------------

export interface TrackedVideoSnapshot {
  id: string;
  title: string;
  url: string;
  publishedAt: string; // ISO date
  viewCount: number;
  thumbnailUrl: string;
  durationSeconds: number;
}

export interface ChannelSnapshot {
  takenAt: string; // ISO timestamp
  subscriberCount: number | null; // null when hidden by the channel
  totalViewCount: number;
  videoCount: number;
  /** Latest uploads, newest first (max 15). */
  videos: TrackedVideoSnapshot[];
}

export interface TrackedChannel {
  id: string; // `${ownerEmail}:${channelId}` server-side; channelId in API responses
  channelId: string;
  name: string;
  handle: string;
  avatarUrl: string;
  url: string;
  addedAt: string;
  lastCheckedAt: string;
  snapshot: ChannelSnapshot;
  previousSnapshot?: ChannelSnapshot;
}

export interface OutlierAlert {
  id: string;
  channelId: string;
  channelName: string;
  channelHandle: string;
  videoId: string;
  videoTitle: string;
  videoUrl: string;
  thumbnailUrl: string;
  viewCount: number;
  /** Median views of the channel's other recent videos at detection time. */
  baselineMedianViews: number;
  multiplier: number;
  detectedAt: string;
  readAt?: string;
}

export interface NextVideoIdea {
  titleOptions: string[];
  hook: string; // first-3-seconds spoken hook
  thumbnailText: string;
  thumbnailVisual: string;
  outline: string[]; // script beats
  whyItFits: string;
  formatName?: string;
  pillarName?: string;
}

export interface NextVideoPack {
  id: string;
  channelId: string;
  channelName: string;
  channelHandle: string;
  createdAt: string;
  ideas: NextVideoIdea[];
  /** Present when the owner created a revocable public share link. */
  shareToken?: string;
}
