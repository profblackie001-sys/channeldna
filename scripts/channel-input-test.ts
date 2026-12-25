/**
 * Channel-input validation checks (no network): accepted YouTube forms,
 * instant rejection of wrong links, server/client parity, typed error.
 * Run: bun scripts/channel-input-test.ts
 */
import {
  validateChannelInput,
  normalizeChannelInput,
  InvalidChannelInputError,
  CHANNEL_INPUT_ERROR,
} from '../server/youtubeService';
import { validateChannelInput as validateClient } from '../src/channelInput';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
}

const UC = 'UC' + 'aB3-_xY9'.repeat(2) + 'aB3-_x'; // UC + 22 chars
const VID = 'dQw4w9WgXcQ';

const accepted: Array<[string, string, string]> = [
  // [input, expected type, expected value]
  ['https://www.youtube.com/@GeoGlobeTales', 'handle', '@GeoGlobeTales'],
  ['https://youtube.com/@mrbeast', 'handle', '@mrbeast'],
  ['youtube.com/@veritasium', 'handle', '@veritasium'],
  ['www.youtube.com/@mkbhd', 'handle', '@mkbhd'],
  ['https://m.youtube.com/@mkbhd', 'handle', '@mkbhd'],
  ['https://music.youtube.com/@mkbhd', 'handle', '@mkbhd'],
  ['http://youtube.com/@mkbhd/videos', 'handle', '@mkbhd'],
  ['https://youtube.com/@mkbhd?si=abc123', 'handle', '@mkbhd'],
  ['https://youtube.com/@mkbhd/shorts?si=abc', 'handle', '@mkbhd'],
  ['@GeoGlobeTales', 'handle', '@GeoGlobeTales'],
  ['@mrbeast?si=xyz', 'handle', '@mrbeast'],
  ['@mrbeast/videos', 'handle', '@mrbeast'],
  ['MrBeast', 'handle', '@MrBeast'],
  ['Mr.Beast', 'handle', '@Mr.Beast'],
  ['geo-globe_tales.1', 'handle', '@geo-globe_tales.1'],
  [`https://youtube.com/channel/${UC}`, 'channelId', UC],
  [`youtube.com/channel/${UC}?si=abc`, 'channelId', UC],
  [UC, 'channelId', UC],
  ['https://youtube.com/c/Veritasium', 'custom', 'Veritasium'],
  ['youtube.com/c/Veritasium/videos', 'custom', 'Veritasium'],
  ['https://youtube.com/user/Veritasium', 'custom', 'Veritasium'],
  [`https://www.youtube.com/watch?v=${VID}`, 'videoId', VID],
  [`https://youtube.com/watch?v=${VID}&t=42s`, 'videoId', VID],
  [`youtube.com/watch?si=abc&v=${VID}`, 'videoId', VID],
  [`https://youtu.be/${VID}`, 'videoId', VID],
  [`youtu.be/${VID}?si=abc123`, 'videoId', VID],
  [`https://youtube.com/shorts/${VID}`, 'videoId', VID],
  [`https://www.youtube.com/shorts/${VID}?si=abc`, 'videoId', VID],
  ['  @mkbhd  ', 'handle', '@mkbhd'],
  ['@mkbhd#about', 'handle', '@mkbhd'],
];

const rejected: string[] = [
  'channeldna.onrender.com',
  'https://channeldna.onrender.com',
  'https://channeldna.onrender.com/@mkbhd',
  'google.com',
  'https://www.google.com/search?q=mrbeast',
  'instagram.com/mrbeast',
  'https://instagram.com/@mrbeast',
  'https://x.com/@mrbeast',
  'example.com',
  'mysite.io',
  'something.app',
  '',
  '   ',
  'hello world',
  'mr beast channel',
  'check this channel out',
  'https://youtube.com',
  'https://youtube.com/',
  'youtube.com',
  'www.youtube.com',
  'https://youtube.com/results?search_query=mrbeast',
  'youtube.com/results?search_query=mrbeast',
  'https://youtube.com/feed/subscriptions',
  'https://youtube.com/playlist?list=PL1234567890',
  'https://youtube.com/watch',
  'https://youtube.com/watch?v=short',
  'https://youtu.be/',
  'https://youtu.be/not-a-video-id!!',
  'https://youtube.com/shorts/',
  'https://youtube.com/channel/notachannelid',
  'https://youtube.com/channel/',
  'https://youtube.com/c/',
  'https://youtube.com/@',
  '@ab',
  '@bad handle!',
  '@bad!handle',
  'bad!token',
  'ab',
  'ftp://youtube.com/@mkbhd',
  'javascript:alert(1)',
];

for (const [input, type, value] of accepted) {
  const r = validateChannelInput(input);
  check(`accept ${input}`, r.ok && r.type === type && r.value === value);
}
for (const input of rejected) {
  const r = validateChannelInput(input);
  check(`reject ${JSON.stringify(input)}`, !r.ok && r.error === CHANNEL_INPUT_ERROR);
}
check('reject non-string', !validateChannelInput(undefined).ok && !validateChannelInput(null).ok && !validateChannelInput(42).ok);

// Server/client parity on every case
const all = [...accepted.map(([i]) => i), ...rejected];
check('server/client parity', all.every((i) => JSON.stringify(validateChannelInput(i)) === JSON.stringify(validateClient(i))));

// normalizeChannelInput: passes valid, throws typed 400 for wrong links
check('normalize handle', normalizeChannelInput('youtube.com/@mkbhd').value === '@mkbhd');
let threw: unknown = null;
try { normalizeChannelInput('channeldna.onrender.com'); } catch (e) { threw = e; }
check('normalize throws typed 400',
  threw instanceof InvalidChannelInputError && (threw as InvalidChannelInputError).statusCode === 400);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
