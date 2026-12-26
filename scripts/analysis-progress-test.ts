// Analysis progress + blueprint auto-generate guard tests.
// Run: bun scripts/analysis-progress-test.ts
const {
  ANALYSIS_PROGRESS_CAP,
  progressPercentForElapsed,
  stepIndexForElapsed,
  formatElapsed,
  progressHintForElapsed,
  shouldAutoGenerateBlueprint,
  completionPercent,
  ANALYSIS_COMPLETION_ANIMATION_MS,
} = await import('../src/analysisProgress');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

// Percent: never 100 before done, monotonic, sane pacing.
check('percent at 0s small', progressPercentForElapsed(0) <= 5);
check('percent at 6s not 100 (old bug)', progressPercentForElapsed(6_000) < 30, `${progressPercentForElapsed(6_000)}%`);
check('percent at 60s near-done (typical finish)', progressPercentForElapsed(60_000) >= 85 && progressPercentForElapsed(60_000) <= 92, `${progressPercentForElapsed(60_000)}%`);
check('percent at 75s low-90s', progressPercentForElapsed(75_000) >= 90 && progressPercentForElapsed(75_000) <= 94, `${progressPercentForElapsed(75_000)}%`);
check('percent at 90s at cap zone, never 100', progressPercentForElapsed(90_000) >= 92 && progressPercentForElapsed(90_000) < 100, `${progressPercentForElapsed(90_000)}%`);
check('percent capped at 5min', progressPercentForElapsed(300_000) <= ANALYSIS_PROGRESS_CAP && ANALYSIS_PROGRESS_CAP < 100);
let monotonic = true;
let prev = -1;
for (let t = 0; t <= 300_000; t += 5_000) {
  const p = progressPercentForElapsed(t);
  if (p < prev) monotonic = false;
  prev = p;
}
check('percent monotonic', monotonic);

// Steps advance by elapsed, last step only after 100s.
check('step 0 at start', stepIndexForElapsed(0, 7) === 0);
check('not last step at 6s (old bug)', stepIndexForElapsed(6_000, 7) < 3);
check('vision step by 48s', stepIndexForElapsed(48_000, 7) === 5);
check('last step at 65s', stepIndexForElapsed(65_000, 7) === 6);
check('step clamped to count', stepIndexForElapsed(999_000, 3) === 2);

check('formatElapsed', formatElapsed(65_000) === '1:05' && formatElapsed(0) === '0:00');
check('hint mentions vision after 35s', /vision/i.test(progressHintForElapsed(40_000)));
// Completion animation: eases to exactly 100 over ~600ms, no jump.
check('completion starts at from-percent', completionPercent(92, 0) === 92);
check('completion mid-way between', completionPercent(92, 300) > 92 && completionPercent(92, 300) < 100, `${completionPercent(92, 300)}%`);
check('completion reaches 100 at animation end', completionPercent(92, ANALYSIS_COMPLETION_ANIMATION_MS) === 100);
check('completion clamps past end', completionPercent(70, 5_000) === 100);

// Auto-generate guard.
const base = {
  loadChecked: true,
  hasCurrentBlueprint: false,
  isGenerating: false,
  attemptedKey: null as string | null,
  autoKey: 'chan:2026:bpv4',
};
check('auto-generates when ready', shouldAutoGenerateBlueprint(base));
check('waits for cache check', !shouldAutoGenerateBlueprint({ ...base, loadChecked: false }));
check('skips when current blueprint exists', !shouldAutoGenerateBlueprint({ ...base, hasCurrentBlueprint: true }));
check('skips while generating', !shouldAutoGenerateBlueprint({ ...base, isGenerating: true }));
check('one attempt per key (no loop/double quota)', !shouldAutoGenerateBlueprint({ ...base, attemptedKey: base.autoKey }));
check('new analysis key may generate again', shouldAutoGenerateBlueprint({ ...base, attemptedKey: 'chan:old:bpv3' }));
check('stale analysis never auto-generates blueprint', !shouldAutoGenerateBlueprint({ ...base, analysisCurrent: false }));
check('current analysis may auto-generate', shouldAutoGenerateBlueprint({ ...base, analysisCurrent: true }));

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
