// Storyboard frame crop + per-video aggregation tests.
// GeoGlobeTales failure: whole sprite sheets downscaled by vision providers
// -> pawn characters misread as countryballs, tilted relief as flat,
// caption height 5% one run / 8-10% the next.
// Run: bun scripts/storyboard-frames-test.ts
import * as jpeg from 'jpeg-js';

const {
  selectDiverseIndices,
  selectFrameCellIndices,
  cellRect,
  cropStoryboardSheet,
  aggregatePerVideoStyles,
  guardCountryballArchetype,
  MAX_VISION_IMAGES,
} = await import('../server/storyboardFrames');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

// --- selection ---
check('diverse indices spread', JSON.stringify(selectDiverseIndices(25, 5)) === '[0,6,12,18,24]');
check('diverse indices small list', JSON.stringify(selectDiverseIndices(3, 5)) === '[0,1,2]');
check('cell indices spread', JSON.stringify(selectFrameCellIndices(25, 3)) === '[3,12,21]');
check('cell indices partial sheet', JSON.stringify(selectFrameCellIndices(7, 3)) === '[1,3,5]');
check('cell indices empty', selectFrameCellIndices(0, 3).length === 0);

// --- cell math ---
const rect = cellRect(800, 450, 5, 5, 12);
check('cell rect centre', !!rect && rect.x === 320 && rect.y === 180 && rect.width === 160 && rect.height === 90,
  JSON.stringify(rect));
check('cell rect out of range', cellRect(800, 450, 5, 5, 25) === null);

// --- crop a synthetic 5x5 sheet of 160x90 cells, each cell a solid colour ---
const COLS = 5; const ROWS = 5; const FW = 160; const FH = 90;
const sheetData = new Uint8Array(COLS * FW * ROWS * FH * 4);
for (let cell = 0; cell < COLS * ROWS; cell += 1) {
  const cx = (cell % COLS) * FW;
  const cy = Math.floor(cell / COLS) * FH;
  for (let y = 0; y < FH; y += 1) {
    for (let x = 0; x < FW; x += 1) {
      const i = ((cy + y) * COLS * FW + cx + x) * 4;
      sheetData[i] = cell * 10;          // R encodes cell index
      sheetData[i + 1] = 200 - cell * 5; // G
      sheetData[i + 2] = 128;
      sheetData[i + 3] = 255;
    }
  }
}
const sheetJpeg = jpeg.encode({ data: sheetData, width: COLS * FW, height: ROWS * FH }, 95);
const crops = cropStoryboardSheet(
  {
    base64: Buffer.from(sheetJpeg.data).toString('base64'),
    mimeType: 'image/jpeg',
    sheetIndex: 0,
    label: 'Opening & Act 1',
    cols: COLS, rows: ROWS, frameWidth: FW, frameHeight: FH, framesInSheet: 25, kind: 'sheet',
  },
  'Test Video',
  3
);
check('crop count', crops.length === 3, `${crops.length}`);
check('crop upscaled to ~480 wide', crops.every((c) => c.width === 480 && c.height === 270 && c.upscaled),
  crops.map((c) => `${c.width}x${c.height}`).join(','));
const centre = jpeg.decode(Buffer.from(crops[1].base64, 'base64'), { useTArray: true, formatAsRGBA: true });
const centrePixel = centre.data[(135 * centre.width + 240) * 4];
check('crop centre is cell 12', Math.abs(centrePixel - 120) < 25, `R=${centrePixel}`);
check('crop labels carry position', crops.every((c) => /frame at ~\d+% of sheet/.test(c.positionLabel)));
check('crop garbage returns []', cropStoryboardSheet(
  { base64: Buffer.from('not a jpeg').toString('base64'), mimeType: 'image/jpeg', sheetIndex: 0, label: 'x', kind: 'sheet' },
  'T', 3
).length === 0);
const singleFrame = cropStoryboardSheet(
  { base64: 'AAAA', mimeType: 'image/jpeg', sheetIndex: 0, label: 'Internal Frame Capture (~50% mark)', kind: 'frame' },
  'T', 3
);
check('single frame passthrough', singleFrame.length === 1 && singleFrame[0].base64 === 'AAAA');
check('image cap sane', MAX_VISION_IMAGES >= 10 && MAX_VISION_IMAGES <= 15);

// --- aggregation: variants never blended, caption range, literal kept ---
const agg = aggregatePerVideoStyles([
  { videoTitle: 'Why Virginia Split', medium: '2D map animation', characterLiteral: 'Pawn-like figure, large round head, bell-shaped coat, tricorn hat, stick arms', backgroundStyle: 'Parchment tan land, teal ocean, tilted relief', captionSpec: 'Height 4-6% of frame, 3-6 words per chunk, sentence case', eraStyle: 'Parchment history style' },
  { videoTitle: 'How Florida Was Bought', medium: '2D map animation', characterLiteral: 'Pawn-like figure in coat and hat with props', backgroundStyle: 'Parchment tan land, teal ocean, tilted relief', captionSpec: 'Height ~5% of frame, 4 words per chunk', eraStyle: 'Parchment history style' },
  { videoTitle: 'Which Country Gets Most Snow', medium: '2D map animation', characterLiteral: 'Pawn-like figure in winter coat', backgroundStyle: 'Bright satellite, teal ocean', captionSpec: 'Height 5-7% of frame, 3-5 words per chunk', eraStyle: 'Bright satellite present-day style' },
]);
check('variants counted separately', agg.variantCount === 2 && /2\/3/.test(agg.styleVariants) && /1\/3/.test(agg.styleVariants),
  agg.styleVariants);
check('caption range aggregated', !!agg.captionRange && /4-7%/.test(agg.captionRange) && /3-6 words/.test(agg.captionRange),
  agg.captionRange || 'null');
check('literal character kept', !!agg.characterLiteral && /bell-shaped coat/.test(agg.characterLiteral));

// --- countryball guard ---
check('guard strips countryball when clothing described',
  !/countryball/i.test(guardCountryballArchetype(
    'Countryballs animated as overlays',
    'Pawn-like figure, large round head, bell-shaped coat, tricorn hat, stick arms'
  )));
check('guard keeps true spherical flag ball',
  /countryball/i.test(guardCountryballArchetype(
    'Countryballs (spherical flag balls with eyes)',
    'Spherical ball with flag colours and two eyes, no body or clothing'
  )));
check('guard no-op without archetype',
  guardCountryballArchetype('Pawn characters on map', 'coat and hat') === 'Pawn characters on map');

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
