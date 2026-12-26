// Chat quality regression tests.
// Evidence: user asked "what can u do" and got a bloated forensic template
// (ANSWER/EVIDENCE/OBSERVED PATTERN/INTERPRETATION/CONFIDENCE 100%), a leaked
// "11 Analyst Commandments" reference, and a wrong-channel (Veritasium)
// dataset claim. None of that may recur.
// Run: bun scripts/chat-quality-test.ts
import { readFileSync } from 'fs';
const {
  classifyChatIntent,
  capabilitiesAnswer,
  greetingAnswer,
  sanitizeChatResponse,
  generateGroundedAnalystTurn,
  buildAnalystSystemPrompt,
} = await import('../server/chatEngine');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};
const noSlop = (t: string) =>
  !/commandment/i.test(t) &&
  !/^(#{0,3}\s*)?(ANSWER|EVIDENCE|OBSERVED PATTERN|INTERPRETATION|CONFIDENCE)\s*:/im.test(t) &&
  !/100\s*%/.test(t);

const analysis: any = {
  channel: { id: 'UCx', name: 'GeoGlobeTales', handle: '@geoglobetales', url: 'https://youtube.com/@geoglobetales', videoCount: 25 },
  videos: [
    { id: '1', title: 'How a Tiny Island Got Richer Than the USA', viewCountNum: 2550000 },
    { id: '2', title: 'How the US Got Florida', viewCountNum: 628200 },
  ],
  niche: { primaryNiche: 'Education', subNiche: 'Geography', microNiche: 'Geo explainers', targetAudience: 'curious viewers', channelPositioning: 'Animated geography Shorts', audienceInterests: ['maps'], confidence: 94 },
  contentPillars: [{ name: 'Geopolitical Oddities', percentage: 45, description: 'Unusual borders.', exampleVideos: ['How the US Got Florida'] }],
  topicClusters: [],
  titlePatterns: {
    averageTitleLength: 62, commonWords: ['Why', 'How'], repeatedPhrases: [],
    questionFormatsPercent: 16, numberFormatsPercent: 12, benefitOrientedPercent: 40,
    emotionalIntensity: 'High', capitalizationStyle: 'Title Case',
    recurringFormulas: [{ formula: 'Why [Topic] is [Oddity]', example: 'Why the Caspian Sea is Not a Sea', observedCount: 5, frequency: 'High' }],
  },
  thumbnailPatterns: {
    composition: 'dark satellite map', contrastRatio: 'high contrast', textAmount: '3-8 words',
    textPlacement: 'lower third', subjectPlacement: 'center', colorPatterns: ['dark blue', 'red accent'],
    visualHierarchy: 'subject first', templates: [{ name: 'Map Pointer', percentage: 60, description: 'Icon on a map.', subjectLayout: 'center', textLayout: 'bold', backgroundStyle: 'map', colorAccent: 'red', count: 15 }],
  },
  editingPatterns: {
    shotCutFrequency: '30-45 cuts/min', approxShotDuration: '1.5-2.5s', bRollPercent: 0,
    screenRecordingsPercent: 0, talkingHeadPercent: 0, motionGraphics: 'Animated maps and characters.',
    textOverlaysAndCaptions: 'Phrase captions.', jumpCutsUsage: 'Frequent', zoomUsage: 'Continuous zooms',
  },
  videoStructures: [{ titlePattern: 'Hook arc', segments: [{ name: 'Hook' }, { name: 'Setup' }, { name: 'Payoff' }] }],
  pacing: { openingVelocity: 'fast', overallCadence: 'rapid', visualChangeRate: 'every 2s' },
};

// 1. Conversational intent: short, channel-tied, no template
for (const q of ['what can u do', 'what can you do?', 'What do you do', 'who are you', 'help', 'hi', 'sup']) {
  const c = classifyChatIntent({ message: q, analysis, channelHandle: '@geoglobetales' });
  check(`"${q}" conversational direct answer`, c.intent === 'casual_conversation' && !!c.directAnswer);
  check(`"${q}" answer clean + channel-tied`, !!c.directAnswer && noSlop(c.directAnswer) && c.directAnswer.includes('GeoGlobeTales') && c.directAnswer.length < 700);
}
// "sup" greeting is channel-specific too
check('greeting mentions loaded channel', greetingAnswer(analysis).includes('GeoGlobeTales'));
// No channel loaded: ask for one, never invent a dataset/channel
const noCh = classifyChatIntent({ message: 'what can u do', analysis: null });
check('no-channel capabilities asks to analyze first',
  !!noCh.directAnswer && /analyze a channel first/i.test(noCh.directAnswer) && !/veritasium/i.test(noCh.directAnswer));
check('capabilitiesAnswer(null) clean', noSlop(capabilitiesAnswer(null)));

// 2. System prompt: no commandments, no rigid template, no absolute confidence
const prompt = buildAnalystSystemPrompt('@geoglobetales', 'GeoGlobeTales', false, 'title_analysis');
check('prompt has no commandments', !/commandment/i.test(prompt));
check('prompt forbids rigid template', /do not use a rigid template/i.test(prompt));
check('prompt names only loaded channel', prompt.includes('GeoGlobeTales') && !/veritasium/i.test(prompt));
check('prompt bans absolute confidence', /never claim absolute certainty/i.test(prompt));
check('prompt caps length', /250 words/.test(prompt));

// 3. Fallbacks: concise, evidence-citing, no template/confidence
for (const intent of ['thumbnail_analysis', 'title_analysis', 'content_pillar_analysis',
  'editing_pacing_analysis', 'niche_audience_analysis', 'structure_timeline_analysis',
  'channel_performance_broad'] as const) {
  const out = generateGroundedAnalystTurn({ intent, message: 'test?', analysis });
  check(`fallback ${intent} clean`, noSlop(out), out.slice(0, 60));
  check(`fallback ${intent} concise + channel named`, out.length < 1200 && out.includes('GeoGlobeTales'));
}
const titleOut = generateGroundedAnalystTurn({ intent: 'title_analysis', message: 'titles?', analysis });
check('fallback cites real example title', titleOut.includes('Why the Caspian Sea is Not a Sea'));
const noAnalysisOut = generateGroundedAnalystTurn({ intent: 'title_analysis', message: 'titles?', analysis: null });
check('fallback no-analysis asks for channel', /no channel is loaded/i.test(noAnalysisOut) && noSlop(noAnalysisOut));

// 4. Sanitizer strips leaked template/internal rules/100% confidence
const leaked = `ANSWER:\nI operate within the 11 Analyst Commandments using the Veritasium dataset.\n\nEVIDENCE:\nTitles average 62 characters.\n\nCONFIDENCE:\n100% — this is my defined scope.`;
const cleaned = sanitizeChatResponse(leaked);
check('sanitizer removes commandments', !/commandment/i.test(cleaned));
check('sanitizer removes template headings', !/^(ANSWER|EVIDENCE|CONFIDENCE)\s*:/im.test(cleaned));
check('sanitizer removes 100% confidence', !/100\s*%/.test(cleaned));
check('sanitizer keeps real content', cleaned.includes('Titles average 62 characters'));

// 5. No Veritasium default channel state in App / chat engine
const appSrc = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const chatSrc = readFileSync(new URL('../server/chatEngine.ts', import.meta.url), 'utf8');
check('App has no Veritasium default', !/veritasium/i.test(appSrc));
check('chatEngine has no Veritasium/Tube' + 'Reverse', !/veritasium|tube\s?reverse/i.test(chatSrc));

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
