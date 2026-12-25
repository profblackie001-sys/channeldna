// Blueprint accuracy regression tests.
// GeoGlobeTales evidence: 25 Shorts (0:42-1:43) produced a blueprint claiming
// 10:45 typical duration, 44% screen recording / 24% talking head, end-screen
// CTA, 80% question titles, 0.92% confidence. None of that may recur.
// Run: bun scripts/blueprint-accuracy-test.ts
const { buildDeterministicBlueprint, formatBlueprintAsMarkdown, sanitizeStaleAnalysisForBlueprint } = await import(
  '../server/blueprintEngine'
);
const {
  deriveFormatProfile,
  computeTitleStats,
  normalizeConfidence,
  formatConfidencePercent,
  deriveVisualMix,
} = await import('../src/formatProfile');
const { buildHeuristicTitles, buildHeuristicStructure, buildHeuristicEditing } = await import(
  '../server/ai/analysisPipeline'
);

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const geoTitles = [
  'Why Canada Sends Boston a Giant Christmas Tree 🇨🇦🤯',
  'How the US Got Florida 🇺🇸🤯',
  'How a Tiny Island Got Richer Than the USA 🇳🇷🤯',
  'Why the Caspian Sea is Not a Sea 🌊🤯',
  'What Is El Niño & Why Is It So Powerful 🌡️🤯',
  'Is the UK a Country? 🇬🇧🤯',
  'How Brazil Got Its Borders 🇧🇷🤯',
  'Why Cyprus Is Divided 🇨🇾🤯',
  'The True Size of Hawaii 🏝️🤯',
  'Why the Falkland Islands are British 🇬🇧🤯',
];
const geoDurations = [62, 78, 95, 84, 78, 84, 90, 86, 68, 103]; // median 84s = 1:24

function makeAnalysis(titles: string[], durations: number[], editing: any) {
  const videos = titles.map((title, i) => ({
    id: `v${i}`,
    channelId: 'UCtest',
    url: `https://youtube.com/watch?v=v${i}`,
    title,
    publishedAt: '2026-12-01',
    duration: `${Math.floor(durations[i] / 60)}:${String(durations[i] % 60).padStart(2, '0')}`,
    durationSeconds: durations[i],
    publicViews: '1M',
    viewCountNum: 1_000_000 - i * 10_000,
    thumbnailUrl: 'https://i.ytimg.com/vi/x/hq.jpg',
  }));
  return {
    channel: {
      id: 'UCtest', url: 'https://youtube.com/@geoglobetales', name: 'GeoGlobeTales',
      handle: '@geoglobetales', description: 'Geography Shorts', analyzedAt: '2026-12-25',
      videoCount: videos.length,
    },
    videos,
    niche: {
      primaryNiche: 'Education', subNiche: 'Geography',
      microNiche: 'Rapid-fire geography explainers', targetAudience: 'Curious viewers',
      audienceInterests: ['Geopolitics'], channelPositioning: 'Animated map explainers',
      contentCategory: 'Education', adjacentNiches: ['History'], confidence: 94,
      explanation: 'Sample titles are geography explainers.',
    },
    contentPillars: [{
      id: 'p1', name: 'Geopolitical Oddities', description: 'Borders and deals',
      videoCount: 6, percentage: 60, exampleVideos: titles.slice(0, 2), confidence: 0.91,
    }],
    topicClusters: [],
    videoFormats: [{
      id: 'f1', formatName: 'Animated Explainer Short', videoCount: 10, percentage: 100,
      exampleVideos: titles.slice(0, 2),
      observableStructure: '00:00 Hook -> 01:00 Setup -> 04:00 Core -> 08:00 Payoff',
    }],
    titlePatterns: {
      averageTitleLength: 999, commonWords: ['Why', 'How'], repeatedPhrases: [],
      questionFormatsPercent: 80, numberFormatsPercent: 44, curiosityPatterns: [],
      benefitOrientedPercent: 55, problemOrientedPercent: 45, emotionalIntensity: 'High',
      urgencyLevel: 'Moderate', specificityLevel: 'High', capitalizationStyle: 'Title Case',
      recurringFormulas: [{
        formula: 'Why [Topic] is [Oddity] 🤯', frequency: 'High',
        example: titles[3], observedCount: 4, description: 'Curiosity question',
      }],
    },
    thumbnailPatterns: {
      composition: 'Dark satellite map with focal region', subjectPlacement: 'Map region',
      textPlacement: 'Hook text', textAmount: '3-8 words', colorPatterns: ['#0B0F19'],
      contrastRatio: 'High', backgroundType: 'Darkened satellite map',
      facialExpressions: 'None', visualAccents: ['Arrows'], visualHierarchy: 'Map -> text',
      templates: [{
        id: 't1', name: 'Geographical Narrative Pointer', count: 6, percentage: 60,
        subjectLayout: 'Icon on map', textLayout: 'Hook text', backgroundStyle: 'Dark map',
        colorAccent: '#FF4D4D', exampleThumbnailUrls: [], description: 'Map pointer',
      }],
    },
    editingPatterns: editing,
    videoStructures: [{
      titlePattern: 'Arc', totalDuration: '10:45',
      segments: [
        { name: 'HOOK', timeRange: '00:00–00:35', startPercent: 0, endPercent: 8, description: 'Hook', color: '#fff' },
        { name: 'MAIN CONTENT', timeRange: '02:00–08:30', startPercent: 22, endPercent: 85, description: 'Core', color: '#fff' },
        { name: 'CTA', timeRange: '10:15–10:45', startPercent: 96, endPercent: 100, description: 'CTA', color: '#fff' },
      ],
    }],
    pacing: {
      overallCadence: 'Fast-paced', openingVelocity: 'Fast', visualChangeRate: 'High',
      explanationSections: 'Dense', patternInterruptions: 'Frequent', confidence: 90,
    },
    performanceObservations: [{
      type: 'Title', observation: 'Extreme concepts correlate with views',
      comparisonMetric: 'Views vs title', confidence: 0.92, note: 'Sample correlation',
    }],
    evidenceEngine: [{
      finding: 'Geography niche', type: 'OBSERVED', confidence: 0.94,
      evidence: ['Titles'], sampleSize: 10,
    }],
    channelDNA: {
      confidence: { overall: 94, nicheConfidence: 94, patternConfidence: 93 },
    },
    dataQuality: { heuristicFallbackSections: [], note: '' },
  } as any;
}

const visionEditing = {
  shotCutFrequency: '30-45 cuts per minute', approxShotDuration: '1.5-2.5 seconds',
  jumpCutsUsage: 'Characters pop between scenes', zoomUsage: 'Continuous map zooms',
  cameraFraming: 'Vertical animated map', bRollPercent: 32, screenRecordingsPercent: 44,
  talkingHeadPercent: 24, textOverlaysAndCaptions: 'Phrase captions',
  motionGraphics: '2D map animation + pawn characters', transitions: ['Hard cut'],
  soundDesign: 'Whooshes', musicAndDucking: 'Ducked under VO', pacingShifts: 'Fast throughout',
  primaryVisualMedium: '2D Map Motion Graphics + Character Animation',
  visualMediumBreakdown: [
    { medium: 'Animated map / satellite imagery', percentage: 70, evidence: 'Dark satellite maps with glowing borders' },
    { medium: '2D pawn character animation', percentage: 30, evidence: 'Chibi characters acting scenes' },
  ],
  inspectionMethod: 'storyboard-frames-vision', inspectionNotes: 'Storyboard frames inspected',
};

// --- Format profile / title stats / confidence units ---
const profile = deriveFormatProfile(geoDurations.map((d) => ({ durationSeconds: d })));
check('shorts profile median 1:24', profile.medianSeconds === 84 && profile.typicalDuration === '1:24', JSON.stringify(profile));
check('shorts classification', profile.isShorts === true);
const stats = computeTitleStats(geoTitles);
check('question % counts only "?" (1/10)', stats.questionFormatsPercent === 10, `${stats.questionFormatsPercent}%`);
check('avg title length computed', stats.averageTitleLength > 20 && stats.averageTitleLength < 80, `${stats.averageTitleLength}`);
check('confidence 0.92 -> 92', normalizeConfidence(0.92) === 92 && formatConfidencePercent(0.92) === '92%');
check('confidence 92 stays 92', normalizeConfidence(92) === 92);
const mix = deriveVisualMix(visionEditing as any);
check('vision mix: no talking head/screen claimed', mix.talkingHeadPercent === 0 && mix.screenRecordingPercent === 0, JSON.stringify(mix));
check('metadata-only mix claims nothing', deriveVisualMix({ inspectionMethod: 'metadata-inferred', talkingHeadPercent: 35 } as any).talkingHeadPercent === 0);

// --- Shorts blueprint ---
const bp = buildDeterministicBlueprint(makeAnalysis(geoTitles, geoDurations, visionEditing));
const md = formatBlueprintAsMarkdown(bp);
const blob = JSON.stringify(bp) + md;
check('no 10:45 anywhere', !blob.includes('10:45'));
check('typical duration = median 1:24', bp.videoFormats[0].typicalDuration === '1:24', bp.videoFormats[0].typicalDuration);
check('no talking-head claim', !/talking head/i.test(blob.replace(/0% Talking Head/g, '').replace(/no screen\/talking-head\/B-roll layer observed/g, '')));
check('no screen-recording claim', !/screen recording/i.test(blob.replace(/0% Screen Recording/g, '').replace(/no screen\/talking-head\/B-roll layer observed/g, '')));
check('no end-screen/companion/cursor/autonomous agent', !/end[- ]screen card|companion video|cursor|autonomous agent|prove-first/i.test(blob));
check('visual mix percents zero', bp.editingSystem.talkingHeadPercent === 0 && bp.editingSystem.screenRecordingPercent === 0);
check('production patterns from vision breakdown', bp.productionPatterns[0].name.includes('Animated map'));
check('question percent corrected to 10', bp.titleSystem.questionPercent === 10, `${bp.titleSystem.questionPercent}`);
check('avg length not model 999', bp.titleSystem.avgLength === stats.averageTitleLength);
check('performance confidence 92 not 0.92', bp.performanceObservations[0].confidence === 92);
check('evidence confidence 94', bp.evidence[0].confidence === 94);
check('pillar confidence 91', bp.contentPillars[0].confidence === 91);
check('structure timings within duration', bp.videoStructure.stages.every((st) => !/^[2-9]:|1\d:/.test(st.typicalTiming.split(' - ')[1] || '')), JSON.stringify(bp.videoStructure.stages.map((s) => s.typicalTiming)));
check('hook patterns counted from titles', bp.hookPatterns.length > 0 && /\/ 10 videos/.test(bp.hookPatterns[0].frequency), bp.hookPatterns[0]?.frequency);
check('synthesized sections labelled', (bp.heuristicFallbackSections || []).some((x) => x.includes('scaled to sample duration')));

// --- Metadata-only editing: nothing claimed ---
const bp2 = buildDeterministicBlueprint(makeAnalysis(geoTitles, geoDurations, {
  ...visionEditing, visualMediumBreakdown: undefined, primaryVisualMedium: undefined,
  inspectionMethod: 'metadata-inferred',
}));
check('metadata-only: mix zero + labelled', bp2.editingSystem.talkingHeadPercent === 0 &&
  (bp2.heuristicFallbackSections || []).some((x) => x.includes('not vision-observed')));

// --- Heuristic builders ---
const discovered = geoTitles.map((title, i) => ({
  id: `v${i}`, channelId: 'UC', url: '', title, publishedAt: '', duration: '1:24',
  durationSeconds: geoDurations[i], publicViews: '1M', viewCountNum: 1000,
  thumbnailUrl: '',
})) as any;
check('heuristic titles question % = 10', buildHeuristicTitles(discovered).questionFormatsPercent === 10);
const hs = buildHeuristicStructure(discovered);
check('heuristic structure total = median', hs.structures[0].totalDuration === '1:24', hs.structures[0].totalDuration);
check('heuristic editing mix zero', buildHeuristicEditing(discovered).talkingHeadPercent === 0);

// --- Long-form still works ---
const longTitles = [
  'I Built a Full App in 30 Days', 'How I Edit Videos Faster',
  'My Complete Studio Setup Tour', 'Testing 5 Cameras: Honest Results',
  'Why I Quit My Job to Make Videos',
];
const longDurations = [645, 720, 540, 900, 600]; // median 645 = 10:45 legitimately
const longEditing = {
  ...visionEditing,
  primaryVisualMedium: 'Live Talking Head + Screen Recording',
  visualMediumBreakdown: [
    { medium: 'Talking head presenter on camera', percentage: 40, evidence: 'Host speaking to camera' },
    { medium: 'Screen recording of editor', percentage: 45, evidence: 'Timeline capture' },
    { medium: 'B-roll location footage', percentage: 15, evidence: 'Studio shots' },
  ],
};
const lbp = buildDeterministicBlueprint(makeAnalysis(longTitles, longDurations, longEditing));
check('long-form median 10:45 allowed', lbp.videoFormats[0].typicalDuration === '10:45', lbp.videoFormats[0].typicalDuration);
check('long-form vision mix preserved', lbp.editingSystem.talkingHeadPercent === 40 && lbp.editingSystem.screenRecordingPercent === 45,
  JSON.stringify(lbp.editingSystem));
check('long-form structure scaled', lbp.videoStructure.stages[lbp.videoStructure.stages.length - 1].typicalTiming.endsWith('10:45'));

// --- Stale pre-fix analysis regeneration (user evidence 2026-12-25) ---
// Old saved analysis: median 84s videos, but stored fields carry the old
// template (10:45, 44/32/24, talking head, face/tool-UI hierarchy).
const stale = makeAnalysis(geoTitles, geoDurations, visionEditing);
stale.schemaVersion = undefined;
stale.videoFormats[0].typicalDuration = '10:45';
stale.thumbnailPatterns.visualHierarchy = '1. Subject face / reaction -> 2. 2-3 word bold text punchline -> 3. Contextual tool UI badge';
stale.thumbnailPatterns.composition = 'Subject face with cursor zoom-ins and end screen CTA at 10:15';
stale.editingPatterns.cameraFraming = 'Talking head with picture-in-picture screen recording';
stale.pacing.openingVelocity = 'Hook 0:00-0:25, payoff 8:30-10:15, CTA 10:15-10:45';
const sbp = buildDeterministicBlueprint(stale);
const smd = formatBlueprintAsMarkdown(sbp);
const sblob = JSON.stringify(sbp) + smd;
check('stale regen: no 10:45', !sblob.includes('10:45'));
check('stale regen: typical duration 1:24', sbp.videoFormats[0].typicalDuration === '1:24', sbp.videoFormats[0].typicalDuration);
check('stale regen: visual mix zeroed', sbp.editingSystem.screenRecordingPercent === 0 && sbp.editingSystem.bRollPercent === 0 && sbp.editingSystem.talkingHeadPercent === 0,
  JSON.stringify(sbp.editingSystem));
check('stale regen: no template claims', !/talking head with|screen recording \||cursor|tool ui|subject face|picture-in-picture|companion/i.test(sblob.replace(/0% Screen Recording/g, '').replace(/no screen\/talking-head\/B-roll layer observed/g, '')));
check('stale regen: blueprint stamped current version', sbp.schemaVersion === 2, `${sbp.schemaVersion}`);
check('stale regen: formula frequency numeric', /\d/.test(sbp.titleSystem.formulas[0].frequency), sbp.titleSystem.formulas[0].frequency);
const sanitized = sanitizeStaleAnalysisForBlueprint(stale);
check('sanitize: stored percents overridden', sanitized.editingPatterns.screenRecordingsPercent === 0 && sanitized.editingPatterns.talkingHeadPercent === 0);
check('sanitize: primary medium from breakdown', /map/i.test(sanitized.editingPatterns.primaryVisualMedium || ''), sanitized.editingPatterns.primaryVisualMedium);

// --- No-videos saved analysis: labelled synthesized, claims nothing ---
const empty = makeAnalysis(geoTitles, geoDurations, visionEditing);
empty.videos = [];
empty.editingPatterns = { ...visionEditing, visualMediumBreakdown: undefined, inspectionMethod: 'metadata-inferred' };
const ebp = buildDeterministicBlueprint(empty);
check('no-videos: labelled synthesized', (ebp.heuristicFallbackSections || []).some((x) => x.includes('no sample videos')));
check('no-videos: mix zero', ebp.editingSystem.talkingHeadPercent === 0 && ebp.editingSystem.screenRecordingPercent === 0);

// --- Cache version helpers ---
const { ANALYSIS_SCHEMA_VERSION, BLUEPRINT_SCHEMA_VERSION, isCurrentAnalysis, isCurrentBlueprint } = await import('../src/analysisVersion');
check('version constants = 2', ANALYSIS_SCHEMA_VERSION === 2 && BLUEPRINT_SCHEMA_VERSION === 2);
check('pre-fix analysis not current', !isCurrentAnalysis({}) && !isCurrentAnalysis({ schemaVersion: 1 }) && isCurrentAnalysis({ schemaVersion: 2 }));
check('pre-fix blueprint not current', !isCurrentBlueprint({}) && isCurrentBlueprint(sbp));

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
