import { ChannelAnalysisResult } from '../types';

export type MasterPromptMode = 'full' | 'script' | 'thumbnail' | 'skill';
export type TargetVideoLength = 'short' | 'mid' | 'deep';

export interface MasterPromptOptions {
  mode: MasterPromptMode;
  topic?: string;
  targetLength?: TargetVideoLength;
}

const LENGTH_DESCRIPTIONS: Record<TargetVideoLength, string> = {
  short: 'Under 60 seconds (Vertical Short — ~130–160 spoken words, rapid 1–2s hook)',
  mid: '8–12 minutes (Mid-Form YouTube — ~1,300–1,900 spoken words, high-retention pacing)',
  deep: '15–22 minutes (Deep-Dive Documentary/Essay — ~2,400–3,500 spoken words, multi-act open loops)',
};

export function generateMasterAIPrompt(
  analysis: ChannelAnalysisResult,
  options: MasterPromptOptions
): string {
  const { channel, niche, contentPillars, titlePatterns, thumbnailPatterns, editingPatterns, pacing, videoStructures, videos, productionResearch } = analysis;
  const topicText = options.topic?.trim() || '[INSERT YOUR VIDEO TOPIC OR IDEA HERE]';
  const lengthLabel = LENGTH_DESCRIPTIONS[options.targetLength || 'mid'];

  const topFormulas = titlePatterns.recurringFormulas
    .slice(0, 5)
    .map((f, i) => `  ${i + 1}. Pattern: \`${f.formula}\` (Frequency: ${f.frequency}) — Example: "${f.example}"`)
    .join('\n');

  const topPillars = contentPillars
    .slice(0, 4)
    .map((p) => `  - ${p.name} (${p.percentage}% of catalog): ${p.description}`)
    .join('\n');

  const templateBreakdown = thumbnailPatterns.templates
    .slice(0, 3)
    .map(
      (t, i) =>
        `  ${i + 1}. ${t.name} (~${t.percentage}% usage): Subject: ${t.subjectLayout} | Text: ${t.textLayout} | Background: ${t.backgroundStyle} | Accent: ${t.colorAccent}`
    )
    .join('\n');

  const primaryStructure = videoStructures?.[0];
  const timelineSegments = primaryStructure?.segments?.length
    ? primaryStructure.segments
        .map((seg) => `  - [${seg.timeRange}] ${seg.name}: ${seg.description}`)
        .join('\n')
    : `  - [0:00-0:30] HOOK: Immediate curiosity gap or bold thesis statement\n  - [0:30-2:00] CONTEXT: Establish stakes and why this matters\n  - [2:00-End] PAYOFF & ESCALATION: Progressive revelations with visual proof\n  - [Final 15s] CTA: Seamless bridge to next video`;

  const topSampleTitles = videos
    .slice(0, 6)
    .map((v) => `  - "${v.title}" (${v.publicViews || 'N/A'} views, ${v.duration})`)
    .join('\n');

  const roleHeader =
    options.mode === 'script'
      ? `You are an elite YouTube High-Retention Scriptwriter & Story Producer.`
      : options.mode === 'thumbnail'
      ? `You are an elite YouTube Packaging Strategist & Viral Thumbnail Art Director.`
      : options.mode === 'skill'
      ? `You are an elite YouTube Technical Producer, Creative Automation Architect & AI Video Production Engineer.`
      : `You are an elite YouTube Creative Director, High-Retention Scriptwriter, Technical Production Architect & Viral Packaging Strategist.`;

  const sharedChannelContext = `
====================================================================
1. CHANNEL IDENTITY & AUDIENCE PSYCHOLOGY (${channel.name} / ${channel.handle})
====================================================================
- Primary Niche: ${niche.primaryNiche}
- Sub-Niche & Angle: ${niche.subNiche} — ${niche.microNiche}
- Channel Positioning: ${niche.channelPositioning}
- Target Audience: ${niche.targetAudience}
- Audience Interests: ${(niche.audienceInterests || []).join(', ')}

Core Content Pillars:
${topPillars || '  - Core Educational & Curiosity Storytelling'}

Top Proven Reference Titles from This Channel:
${topSampleTitles || '  - Refer to title formulas below'}
`.trim();

  const titleSection = `
====================================================================
2. TITLE ENGINEERING DNA
====================================================================
- Target Length: ~${titlePatterns.averageTitleLength} characters (punchy, mobile-readable)
- Capitalization Style: ${titlePatterns.capitalizationStyle}
- Curiosity & Psychological Hooks: ${(titlePatterns.curiosityPatterns || []).join(', ')}
- High-Frequency Trigger Words: ${(titlePatterns.commonWords || []).slice(0, 10).join(', ')}
- Question Rate: ${titlePatterns.questionFormatsPercent}% | Number/Specificity Rate: ${titlePatterns.numberFormatsPercent}%

Recurring Title Formulas:
${topFormulas || '  1. What If [Extreme Scenario] Happened to [Relatable Subject]?'}
`.trim();

  const thumbnailSection = `
====================================================================
3. VISUAL THUMBNAIL DESIGN SYSTEM
====================================================================
- Core Composition Rule: ${thumbnailPatterns.composition}
- Subject Placement & Focal Point: ${thumbnailPatterns.subjectPlacement}
- Facial Expression / Emotion Style: ${thumbnailPatterns.facialExpressions}
- Text Overlay Placement & Density: ${thumbnailPatterns.textPlacement} (${thumbnailPatterns.textAmount})
- Color Palette & Contrast: ${(thumbnailPatterns.colorPatterns || []).join(', ')} (${thumbnailPatterns.contrastRatio})
- Background Treatment: ${thumbnailPatterns.backgroundType}
- Visual Accents & Cues: ${(thumbnailPatterns.visualAccents || []).join(', ')}
- Visual Hierarchy Order: ${thumbnailPatterns.visualHierarchy}

Recurring Thumbnail Templates:
${templateBreakdown || '  1. High-Contrast Focal Subject + Minimal Curiosity Text'}
`.trim();

  const visualMediumSummary = (editingPatterns.visualMediumBreakdown || [])
    .slice(0, 5)
    .map((m) => `  - ${m.medium} (${m.percentage}%): ${m.evidence}`)
    .join('\n');

  const verificationSourceLabel =
    editingPatterns.inspectionMethod === 'gemini-native-video'
      ? 'Direct Video Playback Inspection'
      : editingPatterns.inspectionMethod === 'storyboard-frames-vision'
      ? 'Sequential Video Frame Sheet Inspection'
      : editingPatterns.inspectionMethod === 'thumbnail-frames-vision'
      ? 'Automatic Thumbnail Frame Inspection (in-video frames unavailable)'
      : 'Transcript & Metadata Inference';

  const scriptRetentionSection = `
====================================================================
4. SPOKEN SCRIPT, RETENTION ARC & EDITING PACING DNA
====================================================================
- Primary Visual Production Medium: ${editingPatterns.primaryVisualMedium || 'Mixed visual B-roll & narration'}
- Visual Verification Source: ${verificationSourceLabel}${editingPatterns.inspectionNotes ? ` — ${editingPatterns.inspectionNotes}` : ''}
- Overall Cadence: ${pacing.overallCadence}
- First 30-Second Hook Velocity: ${pacing.openingVelocity}
- Visual Pattern Interruptions: ${pacing.patternInterruptions}
- Explanation & Depth Style: ${pacing.explanationSections}
- Shot Cut Frequency: ${editingPatterns.shotCutFrequency} (~${editingPatterns.approxShotDuration} per shot)
- Visual Production Mix: ${editingPatterns.bRollPercent}% B-Roll/Illustration | ${editingPatterns.screenRecordingsPercent}% Diagrams/Screen | ${editingPatterns.talkingHeadPercent}% Presenter/Avatar
- Text Overlays & Captions: ${editingPatterns.textOverlaysAndCaptions}
- Motion Graphics Style: ${editingPatterns.motionGraphics}
- Sound Design & Music Ducking: ${editingPatterns.inspectionMethod === 'gemini-native-video' ? `${editingPatterns.soundDesign} (${editingPatterns.musicAndDucking})` : 'Not observable from silent frames (audio not inspected — do not assume SFX/music/ducking)'}
${visualMediumSummary ? `\nVerified Visual Production Layers (Match all [VISUAL] script cues to these exact mediums):\n${visualMediumSummary}\n` : ''}
Observed Video Structural Arc:
${timelineSegments}
`.trim();

  const stackSteps = (productionResearch?.workflowSteps || [])
    .map((step, i) => `  ${i + 1}. ${step}`)
    .join('\n');
  const tutorialRefs = (productionResearch?.tutorials || [])
    .slice(0, 3)
    .map((t) => `  - "${t.title}" by ${t.channelName} (${t.viewsFormatted}): ${t.url}`)
    .join('\n');
  const resourceLinks = (productionResearch?.publicResourceLinks || [])
    .slice(0, 5)
    .map((l) => `  - ${l.label}: ${l.url}`)
    .join('\n');

  const productionBuildSection = productionResearch
    ? `
====================================================================
5. BEHIND-THE-SCENES PRODUCTION STACK & BUILD SKILL (HOW THIS CHANNEL ACTUALLY MAKES VIDEOS)
====================================================================
- Verified Build Method: ${productionResearch.creationMethodSummary}
- Code-Driven Programmatic Video: ${productionResearch.isCodeDrivenAnimation ? 'YES — Animations/scenes are generated in code (e.g. Claude Code + Remotion/SVG/Canvas) rather than manual timeline keyframing' : 'Standard Editor / Hybrid Production Pipeline'}
- Tools & Software Stack: ${(productionResearch.detectedToolsAndStack || []).join(', ') || editingPatterns.primaryVisualMedium || 'Refer to steps below'}
- Research Basis: ${productionResearch.honestScopeNote}

Step-by-Step Creation Workflow:
${stackSteps || '  1. Follow the verified visual production medium cues above.'}
${productionResearch.reusableSkillOrPromptTemplate ? `\nExtracted Production Skill & Blueprint:\n${productionResearch.reusableSkillOrPromptTemplate}` : ''}
${tutorialRefs ? `\nReference Breakdown Tutorials:\n${tutorialRefs}` : ''}
${resourceLinks ? `\nPublic Resources Linked by Breakdown Creators:\n${resourceLinks}` : ''}
`.trim()
    : '';

  let deliverableBlock = '';

  if (options.mode === 'full') {
    deliverableBlock = `
====================================================================
YOUR MISSION & DELIVERABLES FOR MY VIDEO TOPIC
====================================================================
My Video Topic: "${topicText}"
Target Video Length: ${lengthLabel}

Using the complete Channel DNA above, generate a 100% ORIGINAL production package tailored to this exact style (do NOT copy existing video titles or scripts verbatim):

### PART A: 5 HIGH-CTR TITLE OPTIONS
- Apply the channel's exact title formulas and ~${titlePatterns.averageTitleLength}-char target length.
- Label which psychological trigger each title uses.

### PART B: 3 VIRAL THUMBNAIL CONCEPTS + AI IMAGE PROMPTS
For each concept provide:
1. **Visual Layout Brief** (matching the channel's subject placement, background, contrast, and hierarchy).
2. **Exact Thumbnail Text** (0–4 words max, matching text density rules, different from the title so title + thumbnail create a curiosity loop).
3. **Copy-Paste Image Generation Prompt** (ready for Midjourney / DALL·E / Imagen, specifying 16:9 composition, lighting, colors, style, and clean space for text).

### PART C: FULL WORD-FOR-WORD HIGH-RETENTION SCRIPT${productionResearch?.isCodeDrivenAnimation ? ' + CODE-ANIMATED SCENE SPECS' : ''}
Write the complete spoken narration + inline production cues:
- **0:00–0:30 Cold Open Hook**: Zero fluff, zero "hey guys welcome back". Immediately trigger curiosity, validate the title's click premise, and open a loop within the first 2 sentences.
- **Retention Body Sections**: Follow the channel's exact structural arc, escalating stakes at every transition, planting micro open-loops before resolving points so viewers don't drop off.
- **Inline Visual & Audio Cues**: Next to every 1–2 sentences (calibrated to ~${editingPatterns.approxShotDuration} pacing), insert tags like \`[VISUAL: ...]\`, \`[MOTION GRAPHIC: ...]\`, \`[SFX: ...]\`, \`[PACING: ...]\`${productionResearch?.isCodeDrivenAnimation ? ' formatted cleanly so an AI coding agent (Claude Code / Remotion) can turn each scene directly into animated components' : ''}.
- **Seamless Outro & Next-Video Bridge**: End on a curiosity bridge or loop without sounding like a generic outro.${productionResearch ? `\n\n### PART D: PRODUCTION BUILD EXECUTION (${productionResearch.isCodeDrivenAnimation ? 'CLAUDE CODE / PROGRAMMATIC ANIMATION BLUEPRINT' : 'WORKFLOW & TOOL EXECUTION GUIDE'})\nProvide the concrete build checklist using the verified stack (${(productionResearch.detectedToolsAndStack || []).join(', ') || 'above'}) so I can immediately assemble/render this video from start to finish.` : ''}
`.trim();
  } else if (options.mode === 'script') {
    deliverableBlock = `
====================================================================
YOUR MISSION: WRITE A HIGH-RETENTION WORD-FOR-WORD SCRIPT
====================================================================
My Video Topic: "${topicText}"
Target Video Length: ${lengthLabel}

Write a complete, word-for-word spoken script engineered to match ${channel.name}'s exact retention architecture, pacing, and narrative tone—100% original content:

1. **Pre-Script Angle Check**: Confirm the core curiosity gap and 3 best title hooks for this topic.
2. **0:00–0:30 High-Velocity Hook**: Open directly on tension, paradox, or stakes—no greetings or channel intros. Confirm the click promise in line 1 and open a primary narrative loop.
3. **Full Act-by-Act Script with Retention Mechanics**:
   - Follow the structural arc above.
   - Insert re-hooks / pattern interrupts every 30–60 seconds so retention never flattens.
   - Use natural spoken rhythm matched to a ${pacing.overallCadence} delivery.
4. **Embedded Visual & Editing Cues**: Alongside every beat (matching ~${editingPatterns.approxShotDuration} shot changes), include \`[VISUAL / SCENE]\`, \`[TEXT ON SCREEN]\`, and \`[SFX / MUSIC]\` instructions tailored to **${productionResearch?.creationMethodSummary || editingPatterns.primaryVisualMedium || 'this channel workflow'}**.
5. **Fast Outro CTA**: Bridge directly into a related next-watch premise with zero "thanks for watching" drop-off cue.
`.trim();
  } else if (options.mode === 'skill') {
    deliverableBlock = `
====================================================================
YOUR MISSION: ACT AS THE PRODUCTION BUILD AGENT / CLAUDE SKILL FOR THIS CHANNEL
====================================================================
My Video Topic: "${topicText}"
Target Video Length: ${lengthLabel}

Using the Verified Production Stack & Build Skill in Section 5, generate an end-to-end technical build plan and ready-to-execute assets for **${channel.name}'s exact production method**:

1. **System & Project Setup**: List exact project structure, libraries/tools (${(productionResearch?.detectedToolsAndStack || []).join(', ') || editingPatterns.primaryVisualMedium || 'production tools'}), canvas resolution (1920x1080 @ 30fps or 60fps), color palette, typography, and character/scene rig specs.
2. **Timestamped Scene-by-Scene Build Specification**: Break the topic into timed scenes aligned to the channel's retention arc and ~${editingPatterns.approxShotDuration} pacing, with spoken narration lines paired 1:1 with exact visual state changes.
3. **${productionResearch?.isCodeDrivenAnimation ? 'Starter Animation Code / Scene Components (Claude Code / Remotion / SVG-Canvas Ready)' : 'Step-by-Step Asset Prompts & Timeline Assembly Instructions'}**:
   - ${productionResearch?.isCodeDrivenAnimation ? 'Write modular, clean starter animation code for the opening 0:00–0:30 hook scene (character state, camera pan/zoom, synchronized caption/tracker overlay, and TTS timing markers) so I can drop it straight into Claude Code / Remotion.' : 'Provide the exact visual asset generation prompts, motion graphic specs, and editor timeline track layout for Hook -> Body -> Payoff.'}
4. **Audio, Voiceover & Rendering Checklist**: Specify TTS/narration pacing, music ducking levels, SFX trigger timestamps, and final export settings.
`.trim();
  } else {
    deliverableBlock = `
====================================================================
YOUR MISSION: GENERATE THUMBNAIL CONCEPTS & AI IMAGE PROMPTS
====================================================================
My Video Topic: "${topicText}"

Using ${channel.name}'s exact Thumbnail Visual System and Title DNA above, design 4 distinct high-CTR packaging concepts:

For each of the 4 concepts, output:
1. **Paired Video Title** (~${titlePatterns.averageTitleLength} chars using the channel's formulas).
2. **Thumbnail Visual Breakdown**:
   - Foreground Subject & Expression/Pose
   - Background & Lighting Style
   - Color Contrast Strategy (${(thumbnailPatterns.colorPatterns || []).slice(0, 3).join(', ')})
   - Focal Point Hierarchy (what the viewer's eye hits in 0.2s)
3. **On-Image Text**: Exact 0–4 words (never repeating the title) + font/placement instruction.
4. **Ready-to-Paste AI Image Prompt (16:9)**: A vivid, detailed prompt for Midjourney / DALL·E / Imagen matching this channel's exact visual aesthetic, leaving negative space where text belongs.
5. **Click-Psychology Why It Works**: One sentence explaining the curiosity gap between Title + Thumbnail.
`.trim();
  }

  const sections = [
    `${roleHeader}\n\nI have reverse-engineered the complete Channel DNA of **${channel.name} (${channel.handle})** across ${channel.videoCount} public videos. Study every section below carefully before generating anything.`,
    sharedChannelContext,
  ];

  if (options.mode === 'full' || options.mode === 'thumbnail') {
    sections.push(titleSection, thumbnailSection);
  }
  if (options.mode === 'full' || options.mode === 'script' || options.mode === 'skill') {
    sections.push(scriptRetentionSection);
  }
  if ((options.mode === 'full' || options.mode === 'script' || options.mode === 'skill') && productionBuildSection) {
    sections.push(productionBuildSection);
  }

  sections.push(deliverableBlock);

  return sections.join('\n\n');
}
