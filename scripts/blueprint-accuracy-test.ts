// Blueprint accuracy regression tests.
// GeoGlobeTales evidence: 25 Shorts (0:42-1:43) produced a blueprint claiming
// 10:45 typical duration, 44% screen recording / 24% talking head, end-screen
// CTA, 80% question titles, 0.92% confidence. None of that may recur.
// Run: bun scripts/blueprint-accuracy-test.ts
const { buildDeterministicBlueprint, formatBlueprintAsMarkdown, sanitizeStaleAnalysisForBlueprint, sanitizeStoredBlueprint } = await import(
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
const { textExceedsDuration } = await import('../src/formatProfile');
check('aspect ratio 9:16 is not a timestamp',
  !textExceedsDuration('Tilted relief map, vertical 9:16', profile) &&
  textExceedsDuration('Payoff at 10:15', profile));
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
check('stale regen: blueprint stamped current version', sbp.schemaVersion === 4, `${sbp.schemaVersion}`);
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

// --- Visual Recipe: look spec with per-field basis ---
const vr = bp.visualRecipe!;
check('visual recipe present', !!vr && vr.totalFieldCount === 16, `${vr?.totalFieldCount}`);
check('visual recipe texture observed from vision breakdown',
  vr.textureAndMedium.basis === 'observed' && vr.textureAndMedium.spec.includes('Animated map'));
check('visual recipe character observed from pawn slice',
  vr.characterAndSubject.basis === 'observed' && /pawn/i.test(vr.characterAndSubject.spec));
check('visual recipe palette inferred, hex labelled not sampled',
  vr.paletteAndBackground.basis === 'inferred' && vr.paletteAndBackground.spec.includes('NOT pixel-sampled'));
check('visual recipe audio states voice pace unmeasured',
  /voice pace.*not measured/i.test(vr.audioSpec.spec) && vr.gaps.some((g) => /voice pace/i.test(g)));
check('visual recipe reference thumbnails deduped + labelled not frames',
  vr.referenceThumbnails.length === 1 && /not an in-video frame/i.test(vr.referenceThumbnails[0].note));
check('visual recipe gaps name true-frame limitation',
  vr.gaps.some((g) => /reference frames are not embedded/i.test(g)));
check('visual recipe in markdown export',
  md.includes('## 8. Visual Recipe') && md.includes('Reference Thumbnails (not in-video frames)'));
check('visual recipe coverage sane + alias', vr.coverage > 50 && vr.coverage <= 100 && vr.confidence === vr.coverage, `${vr.coverage}`);
check('map format detected inferred with signals', vr.formatType === 'map-animation' && vr.formatBasis === 'inferred' && vr.formatSignals.length > 0);
check('map format fields present', ['eraStyleVariants','highlightFillRule','characterAnchoring'].every((k) => vr.formatFields.some((f) => f.key === k)));
check('map guidance labelled, search terms no links', vr.productionGuidance.tutorialSearchTerms.length > 0 && !/https?:/.test(JSON.stringify(vr.productionGuidance)));
check('markdown coverage not confidence', md.includes('Recipe coverage') && md.includes('NOT accuracy') && md.includes('Format-Specific Fields'));
check('visual recipe gaps surfaced in unknowns',
  bp.unknowns.some((u) => u.startsWith('Visual recipe gap:')));

// Metadata-only: look fields downgrade, never claim observed texture.
const vr2 = bp2.visualRecipe!;
check('metadata-only recipe: texture not observed', vr2.textureAndMedium.basis === 'not-observed');
check('metadata-only recipe: captions inferred not observed', vr2.captionSpec.basis === 'inferred');
check('metadata-only recipe coverage below vision recipe', vr2.coverage < vr.coverage,
  `${vr2.coverage} vs ${vr.coverage}`);

// Heuristic fallback thumbnails/editing: filler hexes/specs never pass as data.
const heuristicAnalysis = makeAnalysis(geoTitles, geoDurations, {
  shotCutFrequency: 'Not measured (no vision inspection)',
  approxShotDuration: 'Not measured (no vision inspection)',
  jumpCutsUsage: 'Not observed', zoomUsage: 'Not observed',
  cameraFraming: 'Vertical short-form framing (inferred from duration)',
  bRollPercent: 0, screenRecordingsPercent: 0, talkingHeadPercent: 0,
  textOverlaysAndCaptions: 'Not observed', motionGraphics: 'Not observed',
  transitions: ['Hard cut'], soundDesign: 'Not observed',
  musicAndDucking: 'Not observed', pacingShifts: 'Typical duration 1:24',
  inspectionMethod: 'metadata-inferred',
  inspectionNotes: 'Editing not vision-inspected; visual mix not claimed',
});
heuristicAnalysis.dataQuality = { heuristicFallbackSections: ['thumbnails', 'editing'], note: '' };
heuristicAnalysis.thumbnailPatterns = {
  composition: 'Two-Zone Asymmetric Split (Focal Subject + High-Contrast Visual Hook)',
  subjectPlacement: 'Right or center-right subject framing with expressive eye contact or action prop',
  textPlacement: 'Left-aligned 2-4 word bold sans-serif punchline when text is used',
  textAmount: '0–4 words max (often relies on pure visual curiosity)',
  colorPatterns: ['#FFD600 (High-Visibility Yellow)', '#FF3B30 (Signal Red)', '#0B0F19 (Deep Shadow)', '#FFFFFF (Clean White)'],
  contrastRatio: 'High dynamic contrast between foreground subject and environment',
  backgroundType: 'Real-world location or studio experiment with shallow depth of field',
  facialExpressions: 'Curiosity, wonder, or focused intensity',
  visualAccents: ['Physical experiment props', 'High-contrast arrows/labels', 'Side-by-side visual comparisons'],
  visualHierarchy: '1. Central Visual Anomaly/Experiment -> 2. Host Expression -> 3. Short Text Overlay',
  templates: [{
    id: 'template-a', name: 'Template A: The Curiosity Split', count: 6, percentage: 60,
    subjectLayout: 'Host on Right', textLayout: 'Callout on Left',
    backgroundStyle: 'Real-world environment or dark studio vignette',
    colorAccent: 'Vibrant Yellow / Signal Red', exampleThumbnailUrls: [], description: 'Split',
  }],
};
const hbp = buildDeterministicBlueprint(heuristicAnalysis);
const hvr = hbp.visualRecipe!;
check('heuristic recipe: palette not observed', hvr.paletteAndBackground.basis === 'not-observed');
check('heuristic recipe: no fallback hexes anywhere in recipe',
  !/#FFD600|#FF3B30|High-Visibility Yellow/.test(JSON.stringify(hvr)));
check('heuristic recipe: captions/audio not observed',
  hvr.captionSpec.basis === 'not-observed' && hvr.audioSpec.basis === 'not-observed');
check('heuristic recipe: markdown says NOT OBSERVED — run visual evidence',
  formatBlueprintAsMarkdown(hbp).includes('NOT OBSERVED') &&
  hvr.paletteAndBackground.spec.includes('run visual evidence'));

// Old saved blueprint without visualRecipe: export says regenerate, no crash.
const oldBp = JSON.parse(JSON.stringify(bp));
delete oldBp.visualRecipe;
check('old blueprint export notes missing visual recipe',
  formatBlueprintAsMarkdown(oldBp).includes('Regenerate the blueprint to get the look spec'));

// --- Format-aware recipe: 3 types + gates ---
const clipAnalysis = makeAnalysis(
  ['5 Animals Lions Are Afraid Of', '5 Deadliest Animals on Earth', '7 Animals That Can Live Forever'],
  [46, 33, 52],
  {
    ...visionEditing,
    primaryVisualMedium: 'Stock Footage Clip Compilation + Voiceover',
    visualMediumBreakdown: [
      { medium: 'Stock animal footage clips', percentage: 85, evidence: 'Full-frame close-up animal clips, hard cuts' },
      { medium: 'Number cards and captions', percentage: 15, evidence: 'Giant number text' },
    ],
    approxShotDuration: '3 seconds', textOverlaysAndCaptions: 'One-word bold captions, yellow keywords',
    formatSpecific: {
      clipSourceType: 'Licensed-looking stock animal footage, no watermarks visible',
      cropSubjectRule: 'Animal large and centred, full-frame 9:16',
      captionMeasurements: 'Captions ~8% of frame height, 1 word per chunk, ALL CAPS, low position, yellow keyword',
      captionWordTiming: 'One word at a time synced to speech',
    },
  }
);
clipAnalysis.niche = { ...clipAnalysis.niche, primaryNiche: 'Animals', subNiche: 'Wildlife countdowns', microNiche: 'Animal countdown Shorts', channelPositioning: 'Merged-clip animal countdowns' };
clipAnalysis.videos[0].transcriptWordCount = 138; // 138 words / 46s = 180 wpm
const cvr = buildDeterministicBlueprint(clipAnalysis).visualRecipe!;
check('merged-clip format detected', cvr.formatType === 'merged-clip-countdown', cvr.formatType);
check('merged-clip fields observed from formatSpecific',
  cvr.formatFields.find((f) => f.key === 'clipSourceType')?.field.basis === 'observed');
check('merged-clip clips-per-video estimated inferred',
  cvr.formatFields.find((f) => f.key === 'clipsPerVideo')?.field.basis === 'inferred');
check('merged-clip no flag/place-label assets', !/badges\/flags|place labels/i.test(cvr.assetsNeeded.join(' ')));
check('voice pace computed 180 wpm', /~180 words\/minute/.test(cvr.audioSpec.spec), cvr.audioSpec.spec);

const cartoonAnalysis = makeAnalysis(
  ['The Man Who Put a Doorbell on His Fridge', 'He Hid From His Landlord', 'The Elevator Button Prank'],
  [58, 61, 55],
  {
    ...visionEditing,
    primaryVisualMedium: '2D Cartoon Character Animation',
    visualMediumBreakdown: [
      { medium: 'Flat 2D cutout characters', percentage: 60, evidence: 'Stick-limb characters pop between poses' },
      { medium: 'Detailed illustrated backgrounds', percentage: 40, evidence: 'Dimensional kitchen/street scene plates' },
    ],
    formatSpecific: {
      characterRigMovement: 'Flat cutout, pop/bob/tilt/slide only, no walk cycle, no lip-sync',
      scenePlateStyle: 'Dimensional illustrated scene plates',
      characterBackgroundContrast: 'Flat characters over dimensional plates',
    },
  }
);
cartoonAnalysis.niche = { ...cartoonAnalysis.niche, primaryNiche: 'Comedy', subNiche: 'Cartoon stories', microNiche: 'Stickman story Shorts', channelPositioning: '2D cartoon stories' };
const tvr = buildDeterministicBlueprint(cartoonAnalysis).visualRecipe!;
check('cartoon format detected', tvr.formatType === '2d-cartoon-story', tvr.formatType);
check('cartoon rig/contrast fields observed',
  tvr.formatFields.find((f) => f.key === 'characterRigMovement')?.field.basis === 'observed' &&
  tvr.formatFields.find((f) => f.key === 'characterBackgroundContrast')?.field.basis === 'observed');
check('cartoon background slice not subject layer', !/Detailed illustrated backgrounds \(40%\)/.test(tvr.characterAndSubject.spec));

// Breakdown + metadata-inferred must NOT yield observed (gate bug).
const gated = makeAnalysis(geoTitles, geoDurations, { ...visionEditing, inspectionMethod: 'metadata-inferred' });
const gbp = buildDeterministicBlueprint(gated);
const gvr = gbp.visualRecipe!;
check('gate: deriveVisualMix breakdown+metadata not observed',
  deriveVisualMix(gated.editingPatterns).observed === false);
check('gate: texture downgraded inferred', gvr.textureAndMedium.basis === 'inferred', gvr.textureAndMedium.basis);
check('gate: no format field observed', gvr.formatFields.every((f) => f.field.basis !== 'observed'));
check('gate: production patterns not claimed inspected',
  gbp.productionPatterns[0].frequency === 'Not vision-observed', gbp.productionPatterns[0].frequency);
check('gate: coverage below vision recipe', gvr.coverage < vr.coverage, `${gvr.coverage} vs ${vr.coverage}`);


// --- Universal recipe: extra types + unknown ---
const gaming = makeAnalysis(['Minecraft Speedrun World Record','Fortnite Clutch Moments','Roblox Obby Race'],[600,540,480],{
  ...visionEditing, primaryVisualMedium:'Gameplay footage with facecam overlay',
  visualMediumBreakdown:[{medium:'Gameplay capture',percentage:85,evidence:'Full-screen gameplay HUD visible'},{medium:'Facecam overlay',percentage:15,evidence:'Corner facecam'}],
  formatSpecific:{gameplayCapture:'Full-screen gameplay, HUD visible, no FOV change',facecamOverlay:'Small corner facecam',lightingColourGrade:'Saturated game colours, high contrast',subjectFraming:'Gameplay full frame, facecam bottom-left'},
});
gaming.niche={...gaming.niche,primaryNiche:'Gaming',subNiche:'Gameplay',microNiche:'Speedruns',channelPositioning:'Gaming videos'};
const gvr2=buildDeterministicBlueprint(gaming).visualRecipe!;
check('gaming format detected',gvr2.formatType==='gaming',gvr2.formatType);
check('gaming universal fields full',gvr2.universalFields.length===11);
check('gaming lighting observed universal',gvr2.universalFields.find(f=>f.key==='lightingColourGrade')?.field.basis==='observed');

const docu = makeAnalysis(['The Fall of Rome','Why Empires Collapse','The Lost City Mystery'],[720,660,780],{
  ...visionEditing, primaryVisualMedium:'Faceless documentary stock footage narration',
  visualMediumBreakdown:[{medium:'Stock footage B-roll',percentage:80,evidence:'Archival and stock clips with slow zoom'},{medium:'Maps and graphics',percentage:20,evidence:'Timeline graphics'}],
  formatSpecific:{clipSourceType:'Stock/archival footage, slow push-in',graphicsBrollType:'Timeline and map graphics'},
});
docu.niche={...docu.niche,primaryNiche:'History',subNiche:'Documentary',microNiche:'Faceless documentary',channelPositioning:'Documentary narration'};
const dvr=buildDeterministicBlueprint(docu).visualRecipe!;
check('documentary format detected',dvr.formatType==='faceless-documentary',dvr.formatType);
check('documentary module fields observed',dvr.formatFields.find(f=>f.key==='clipSourceType')?.field.basis==='observed');

const unknown = makeAnalysis(['Random Video One','Something Else Entirely','Another Upload'],[300,320,280],{
  shotCutFrequency:'Not measured',approxShotDuration:'Not measured',jumpCutsUsage:'Not observed',zoomUsage:'Not observed',
  cameraFraming:'Not observed',bRollPercent:0,screenRecordingsPercent:0,talkingHeadPercent:0,
  textOverlaysAndCaptions:'Not observed',motionGraphics:'Not observed',transitions:[],soundDesign:'Not observed',
  musicAndDucking:'Not observed',pacingShifts:'Not observed',inspectionMethod:'metadata-inferred',
});
unknown.niche={...unknown.niche,primaryNiche:'Misc',subNiche:'Misc',microNiche:'Misc',channelPositioning:'Misc'};
const uvr=buildDeterministicBlueprint(unknown).visualRecipe!;
check('unknown format still full universal recipe',uvr.formatType==='other' && uvr.universalFields.length===11 && uvr.formatFields.length>0,uvr.formatType);
check('unknown universal mostly not-observed, none empty',uvr.universalFields.every(f=>f.field.spec.length>0) && uvr.universalFields.some(f=>f.field.basis==='not-observed'));
check('unknown guidance present with search terms',uvr.productionGuidance.tutorialSearchTerms.length>0);

// Thumbnail-only automatic vision: formatSpecific reaches recipe, gap disclosed.
const thumbOnly = makeAnalysis(geoTitles, geoDurations, { ...visionEditing, inspectionMethod: 'thumbnail-frames-vision' });
const thvr = buildDeterministicBlueprint(thumbOnly).visualRecipe!;
check('thumbnail vision mix observed', deriveVisualMix(thumbOnly.editingPatterns as any).observed === true);
check('thumbnail-only: no in-video format field observed', thvr.formatFields.every(f => f.field.basis !== 'observed'));
check('thumbnail-only gap disclosed', thvr.gaps.some(g => /thumbnail inspection only/i.test(g)));

// --- Cache version helpers ---
const { ANALYSIS_SCHEMA_VERSION, BLUEPRINT_SCHEMA_VERSION, isCurrentAnalysis, isCurrentBlueprint, isStaleAnalysis, hasCachedAnalysisForInput } = await import('../src/analysisVersion');
check('version constants = 4 (vision frame quality)', ANALYSIS_SCHEMA_VERSION === 4 && BLUEPRINT_SCHEMA_VERSION === 4);
check('pre-v4 analysis not current (v3 shared-cache bug)', !isCurrentAnalysis({}) && !isCurrentAnalysis({ schemaVersion: 2 }) && !isCurrentAnalysis({ schemaVersion: 3 }) && isCurrentAnalysis({ schemaVersion: 4 }));
check('pre-v4 blueprint not current', !isCurrentBlueprint({}) && !isCurrentBlueprint({ schemaVersion: 3 }) && isCurrentBlueprint(sbp));
check('isStaleAnalysis flags v3, not v4/null', isStaleAnalysis({ schemaVersion: 3 }) && !isStaleAnalysis({ schemaVersion: 4 }) && !isStaleAnalysis(null));
// Force re-analyze detection: Analyze clicked on an already-cached channel.
const cachedGeo = { schemaVersion: 3, channel: { id: 'UCgeo', handle: '@GeoGlobeTales', url: 'https://youtube.com/@geoglobetales' } };
check('cached same handle forces re-analyze', hasCachedAnalysisForInput([cachedGeo], { ok: true, type: 'handle', value: '@geoglobetales' }));
check('cached same channel id forces re-analyze', hasCachedAnalysisForInput([cachedGeo], { ok: true, type: 'channelId', value: 'UCgeo' }));
check('different channel does not force', !hasCachedAnalysisForInput([cachedGeo], { ok: true, type: 'handle', value: '@mrbeast' }));
check('video link does not force (channel unknown yet)', !hasCachedAnalysisForInput([cachedGeo], { ok: true, type: 'videoId', value: 'abcdefghijk' }));

// --- Live recipe-error regressions (2026-12-26 GeoGlobeTales blueprint) ---
// 1. Countryball thumbnail vs pawn in-video: thumbnail-only must not claim character.
const cb = makeAnalysis(geoTitles, geoDurations, { ...visionEditing, inspectionMethod:'thumbnail-frames-vision',
  visualMediumBreakdown:[{medium:'Character/Icon Overlays',percentage:15,evidence:"Animated country shapes with 2D eyes ('Countryball' style)"}],
  formatSpecific:{characterAnchoring:"Countryball eyes on country shapes", eraStyleVariants:'Single style: Modern political map', backgroundSet:'Static satellite Earth texture'} });
cb.thumbnailPatterns = { ...cb.thumbnailPatterns, subjectPlacement:'Anthropomorphic country faces over landmasses', facialExpressions:'Countryball faces' };
const cbvr = buildDeterministicBlueprint(cb).visualRecipe!;
check('countryball thumbnail: in-video character not-observed', cbvr.characterAndSubject.basis==='not-observed' && /thumbnail/i.test(cbvr.characterAndSubject.spec));
check('countryball thumbnail: characterAnchoring field not observed', cbvr.formatFields.find(f=>f.key==='characterAnchoring')?.field.basis!=='observed');
// 2. Era list preservation: single-style claim contradicted by history+present titles.
const era = makeAnalysis(['Why Virginia Split Into Two States','Which Country Gets the Most Snow?','How America Bought Alaska','Why Broadway Splits Manhattan'],[80,70,85,75],
  { ...visionEditing, formatSpecific:{ eraStyleVariants:'Single style: Modern political map', characterAnchoring:'Soft-shaded pawn characters anchored on map, scaling with camera, expression swaps' } });
const evr = buildDeterministicBlueprint(era).visualRecipe!;
const eraF = evr.formatFields.find(f=>f.key==='eraStyleVariants')!;
check('era single-style downgraded + topics listed', eraF.field.basis==='inferred' && /historical/i.test(eraF.field.spec) && /Virginia/.test(eraF.field.spec));
check('pawn in-video character observed', evr.characterAndSubject.basis==='observed' && /pawn/i.test(evr.characterAndSubject.spec));
// Era list preserved when vision lists variants.
const era2 = makeAnalysis(geoTitles, geoDurations, { ...visionEditing, formatSpecific:{ eraStyleVariants:'History topics: parchment tan land, teal ocean, tilted relief, pawn characters. Present-day topics: bright satellite, teal ocean, yellow routes.' } });
const e2f = buildDeterministicBlueprint(era2).visualRecipe!.formatFields.find(f=>f.key==='eraStyleVariants')!;
check('era variants list preserved observed', e2f.field.basis==='observed' && /parchment/i.test(e2f.field.spec) && /satellite/i.test(e2f.field.spec));
// 3. Static strip when fly-ins observed.
const stat = makeAnalysis(geoTitles, geoDurations, { ...visionEditing, zoomUsage:'Frequent camera fly-ins zooming into countries',
  formatSpecific:{ backgroundSet:'Static satellite Earth texture (Mercator-like projection), flat overhead, no tilt', mapPaletteTextureTilt:'Static deep blue oceans, flat overhead perspective (no tilt)' } });
const svr = buildDeterministicBlueprint(stat).visualRecipe!;
check('static stripped from background when camera moves', !/static/i.test(svr.universalFields.find(f=>f.key==='backgroundSet')!.field.spec));
check('static stripped from map palette field', !/static/i.test(svr.formatFields.find(f=>f.key==='mapPaletteTextureTilt')!.field.spec));
// 4. Unverified research downgrade.
const res = makeAnalysis(geoTitles, geoDurations, visionEditing);
res.productionResearch = { status:'verified-from-tutorials', creationMethodSummary:'GeoGlobeTales utilizes After Effects with GEOlayers 3 and Deep Glow, verified from tutorials',
  detectedToolsAndStack:['Adobe After Effects','GEOlayers 3','Deep Glow'], workflowSteps:['Import GeoJSON in GEOlayers 3'],
  honestScopeNote:'Verified from 4 YouTube breakdown tutorials', tutorials:[{url:'https://youtube.com/watch?v=tut1'}] };
const rbp = buildDeterministicBlueprint(res); const rvr = rbp.visualRecipe!;
check('research basis guidance not observed', rvr.productionWorkflow.basis==='guidance');
check('research no verified wording', !/\bverified from\b/i.test(rvr.productionWorkflow.spec) && /unverified/i.test(rvr.productionWorkflow.spec));
check('research tutorial source URL shown', rvr.productionWorkflow.spec.includes('youtube.com/watch?v=tut1'));
check('assets do not require unverified plugins', !/GEOlayers|Deep Glow/.test(rvr.assetsNeeded.join(' ')));
// 5. Audio basis silent frames.
const aud = makeAnalysis(geoTitles, geoDurations, { ...visionEditing, soundDesign:'Not observable from silent frames', musicAndDucking:'Not observable from silent frames' });
const avr = buildDeterministicBlueprint(aud).visualRecipe!;
check('audio silent frames basis not-observed', avr.audioSpec.basis==='not-observed', avr.audioSpec.basis);
// 6. Hook overlap note in export.
check('hook overlap note in markdown', /categories overlap/i.test(formatBlueprintAsMarkdown(era2 ? buildDeterministicBlueprint(era2) : bp)));
// 7. Coverage discounts generic pass-through.
const gen = makeAnalysis(geoTitles, geoDurations, { ...visionEditing,
  formatSpecific:{ eraStyleVariants:'Modern map', mapPaletteTextureTilt:'Blue oceans', highlightFillRule:'Solid fill', routeLabelFlagStyle:'White labels', characterAnchoring:'Characters', cameraFlyZoom:'Zooms' } });
const gencov = buildDeterministicBlueprint(gen).visualRecipe!.coverage;
check('coverage generic fields discounted (<80)', gencov < 80, `${gencov}`);

// --- Stored pre-fix blueprint served/exported as-is (live bug 2026-12-26) ---
// Reconstruct the exact old stored object: v2 stamp, Coverage 96%,
// OBSERVED verified-from-tutorials GEOlayers workflow, static satellite,
// single-era style, unverified tools as Assets Needed.
const storedOldBp: any = JSON.parse(JSON.stringify(buildDeterministicBlueprint(
  makeAnalysis(['Why Virginia Split Into Two States','Which Country Gets the Most Snow?','How America Bought Alaska','Why Broadway Splits Manhattan'],
    [80,70,85,75], visionEditing))));
storedOldBp.schemaVersion = 2;
const ovr = storedOldBp.visualRecipe;
ovr.coverage = 96; ovr.confidence = 96; ovr.observedFieldCount = 15; ovr.totalFieldCount = 17;
ovr.summary = 'Visual recipe for 2D Map-Based Character Animation: 15/17 look fields vision-observed, 2 inferred, 0 not observed. Coverage 96% = how much was observed, not accuracy.';
ovr.productionWorkflow = { spec: 'Creation method: GeoGlobeTales utilizes Adobe After Effects integrated with the GEOlayers 3 plugin. Detected tools/stack: Adobe After Effects, GEOlayers 3, ElevenLabs, Deep Glow, Adobe Illustrator. Verified from 4 YouTube breakdown tutorial(s) directly covering GeoGlobeTales.',
  basis: 'observed', source: 'production research (verified-from-tutorials)' };
ovr.universalFields = ovr.universalFields.map((f: any) =>
  f.key === 'productionAssetsTools' ? { ...f, field: { ...ovr.productionWorkflow } }
  : f.key === 'backgroundSet' ? { ...f, field: { spec: 'Static satellite Earth texture (Mercator-like projection).', basis: 'observed', source: 'vision inspection' } }
  : f.key === 'audioVoiceMusicSfx' ? { ...f, field: { spec: 'Sound effects: Not observable from silent frames. Music/ducking: Not observable from silent frames.', basis: 'observed', source: 'vision inspection' } }
  : f);
ovr.audioSpec = { spec: 'Sound effects: Not observable from silent frames. Music/ducking: Not observable from silent frames.', basis: 'observed', source: 'vision inspection' };
ovr.cameraAndMovement = { spec: 'Frequent camera fly-ins, zooming into specific continents or countries.', basis: 'observed', source: 'vision inspection' };
ovr.formatFields = ovr.formatFields.map((f: any) =>
  f.key === 'eraStyleVariants' ? { ...f, field: { spec: 'Single style: Modern political map.', basis: 'observed', source: 'vision inspection' } } : f);
ovr.assetsNeeded = ['Adobe After Effects','GEOlayers 3','ElevenLabs','Deep Glow','Adobe Illustrator'];
check('stored v2 blueprint is stale (regenerate, never serve)', !isCurrentBlueprint(storedOldBp));
const cleanBp = sanitizeStoredBlueprint(storedOldBp);
const scvr = cleanBp.visualRecipe!;
check('sanitize: production workflow guidance, no verified claim',
  scvr.productionWorkflow.basis === 'guidance' && !/verified from|verified-from/i.test(scvr.productionWorkflow.spec) && /unverified/i.test(scvr.productionWorkflow.spec));
check('sanitize: universal production field also guidance',
  scvr.universalFields.find(f=>f.key==='productionAssetsTools')!.field.basis === 'guidance');
check('sanitize: static stripped when fly-ins in recipe',
  !/static/i.test(scvr.universalFields.find(f=>f.key==='backgroundSet')!.field.spec));
check('sanitize: silent-frame audio basis not-observed', scvr.audioSpec.basis === 'not-observed');
check('sanitize: single-era downgraded vs own titles',
  scvr.formatFields.find(f=>f.key==='eraStyleVariants')!.field.basis === 'inferred');
check('sanitize: unverified tools removed from assets',
  !/GEOlayers|Deep Glow|ElevenLabs|Illustrator/.test(scvr.assetsNeeded.join(' ')) && scvr.assetsNeeded.length > 0);
check('sanitize: coverage recomputed, not stored 96', scvr.coverage !== 96 && scvr.coverage < 96, `${scvr.coverage}`);
check('sanitize: summary coverage/counts rewritten', !/Coverage 96%/.test(scvr.summary) && scvr.summary.includes(`Coverage ${scvr.coverage}%`));
check('sanitize: stored object not mutated', storedOldBp.visualRecipe.coverage === 96 && storedOldBp.visualRecipe.productionWorkflow.basis === 'observed');
const oldMd = formatBlueprintAsMarkdown(storedOldBp);
check('export markdown: no verified/GEOlayers assets/96% coverage/static',
  !/verified from|verified-from|Coverage 96%|Static satellite/.test(oldMd) &&
  !/### Assets Needed\n- (Adobe|GEOlayers|ElevenLabs|Deep Glow)/.test(oldMd));
check('export markdown: production workflow labelled GUIDANCE', /\*\*Production Workflow\*\* \[GUIDANCE/.test(oldMd));


// --- Contradiction cleanup: audio / gaps / tilt ---
// Storyboard (silent) analysis with hallucinated audio claims.
const contra = makeAnalysis(geoTitles, geoDurations, { ...visionEditing,
  soundDesign: 'Upbeat rhythmic music, localized SFX for character actions',
  musicAndDucking: 'Music ducks significantly during voiceover',
  formatSpecific: {
    captionMeasurements: 'Caption height 5-8% of frame height, 3-6 words per chunk, measured across 5 inspected video(s)',
    routeLabelFlagStyle: 'Text labels with associated flag icons',
    mapPaletteTextureTilt: 'Satellite texture, flat overhead projection',
  } });
const cbp2 = buildDeterministicBlueprint(contra); const contraVr = cbp2.visualRecipe!;
const cmd = formatBlueprintAsMarkdown(cbp2);
check('audio: editingSystem scrubbed when silent frames',
  /not observable/i.test(cbp2.editingSystem.soundEffects) && /not observable/i.test(cbp2.editingSystem.musicAndDucking));
check('audio: markdown has no ducking/SFX claim',
  !/ducks significantly|localized SFX|Music ducked at/i.test(cmd) && /Not observable from silent frames/.test(cmd));
check('audio: recipe basis not-observed agrees', contraVr.audioSpec.basis === 'not-observed');
const nativeBp = buildDeterministicBlueprint(makeAnalysis(geoTitles, geoDurations,
  { ...visionEditing, inspectionMethod: 'gemini-native-video' }));
check('audio: native inspection keeps observed claims',
  nativeBp.editingSystem.soundEffects === 'Whooshes' && /Ducked/.test(nativeBp.editingSystem.musicAndDucking));
check('gaps: no caption-not-stored gap when measurements present',
  !contraVr.gaps.some((g) => /caption size\/position\/keyword-color not stored/i.test(g)) &&
  /5-8%/.test(contraVr.captionSpec.spec) && !/are not stored/.test(contraVr.captionSpec.spec));
check('gaps: no label-not-observed gap when route/label observed',
  !contraVr.gaps.some((g) => /label\/overlay style not observed/i.test(g)) &&
  contraVr.labelAndOverlaySpec.basis === 'observed' && /flag icons/.test(contraVr.labelAndOverlaySpec.spec));
const noMeas = buildDeterministicBlueprint(makeAnalysis(geoTitles, geoDurations, visionEditing)).visualRecipe!;
check('gaps: caption gap kept when truly unmeasured',
  noMeas.gaps.some((g) => /caption size\/position\/keyword-color not stored/i.test(g)));
const tiltF = contraVr.formatFields.find((f) => f.key === 'mapPaletteTextureTilt')!;
check('tilt: bare flat-overhead softened + downgraded',
  /tilt\/perspective not verified/i.test(tiltF.field.spec) && tiltF.field.basis === 'inferred');
const tiltOk = buildDeterministicBlueprint(makeAnalysis(geoTitles, geoDurations, { ...visionEditing,
  formatSpecific: { mapPaletteTextureTilt: 'Flat top-down: uniform scale, north-up, no horizon, no relief shading' } }))
  .visualRecipe!.formatFields.find((f) => f.key === 'mapPaletteTextureTilt')!;
check('tilt: flat with stated cues stays observed',
  tiltOk.field.basis === 'observed' && !/not verified/i.test(tiltOk.field.spec));
const tiltRelief = buildDeterministicBlueprint(makeAnalysis(geoTitles, geoDurations, { ...visionEditing,
  formatSpecific: { mapPaletteTextureTilt: 'Tilted relief: horizon visible, relief shading, labels larger at bottom (scale gradient)' } }))
  .visualRecipe!.formatFields.find((f) => f.key === 'mapPaletteTextureTilt')!;
check('tilt: tilted relief with cues stays observed', tiltRelief.field.basis === 'observed');
// Stored blueprint: hallucinated editing audio + stale gaps scrubbed on read.
const storedContra: any = JSON.parse(JSON.stringify(cbp2));
storedContra.editingSystem.soundEffects = 'Upbeat music with SFX';
storedContra.editingSystem.musicAndDucking = 'Ducks under voiceover';
storedContra.visualRecipe.gaps = [...storedContra.visualRecipe.gaps,
  'Caption size/position/keyword-color not stored as structured measurements.',
  'In-video label/overlay style not observed; only thumbnail text placement is known.'];
storedContra.visualRecipe.captionSpec.spec += ' Structured caption measurements are not stored — match them against reference frames.';
const sc2 = sanitizeStoredBlueprint(storedContra);
check('sanitize: stored editing audio scrubbed to match recipe',
  /not observable/i.test(sc2.editingSystem.soundEffects) && /not observable/i.test(sc2.editingSystem.musicAndDucking));
check('sanitize: stale caption/label gaps removed',
  !sc2.visualRecipe!.gaps.some((g) => /not stored as structured|label\/overlay style not observed/i.test(g)) &&
  !/are not stored/.test(sc2.visualRecipe!.captionSpec.spec));
check('sanitize: stored markdown no ducking claim',
  !/Ducks under voiceover|Music ducked at/i.test(formatBlueprintAsMarkdown(storedContra)));

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
