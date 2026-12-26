// Nigerian pricing-hint tests.
// Run: bun scripts/pricing-locale-test.ts
const {
  APPROX_NGN_PER_USD,
  NGN_PRICING_DISCLAIMER,
  isNigerianLocale,
  approxNgnForUsd,
  formatApproxNgn,
} = await import('../src/pricingLocale');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

// Detection: timezone or NG-region language, nothing else.
check('Africa/Lagos timezone', isNigerianLocale({ timeZone: 'Africa/Lagos', languages: ['en-US'] }));
check('en-NG language', isNigerianLocale({ timeZone: 'Europe/London', languages: ['en-NG'] }));
check('ha-NG language', isNigerianLocale({ languages: ['ha-NG', 'en'] }));
check('underscore en_NG', isNigerianLocale({ languages: ['en_NG'] }));
check('case-insensitive en-ng', isNigerianLocale({ languages: ['en-ng'] }));
check('plain en is not Nigerian', !isNigerianLocale({ timeZone: 'America/New_York', languages: ['en'] }));
check('en-US is not Nigerian', !isNigerianLocale({ timeZone: 'America/Los_Angeles', languages: ['en-US'] }));
check('en-GB is not Nigerian', !isNigerianLocale({ timeZone: 'Europe/London', languages: ['en-GB'] }));
check('empty signals', !isNigerianLocale({}));
check('null-ish signals', !isNigerianLocale({ timeZone: null, languages: [null, undefined, ''] }));

// Conversion: approx, rounded up to nearest ₦100, never understates.
check('rate is the ~1420 display estimate', APPROX_NGN_PER_USD === 1420);
check('Creator $7.99 -> ₦11,400', approxNgnForUsd(7.99) === 11400, `${approxNgnForUsd(7.99)}`);
check('Pro $14.99 -> ₦21,300', approxNgnForUsd(14.99) === 21300, `${approxNgnForUsd(14.99)}`);
check('free -> 0', approxNgnForUsd(0) === 0);
check('invalid -> 0', approxNgnForUsd(Number.NaN) === 0);
check(
  'never understates raw conversion',
  approxNgnForUsd(7.99) >= 7.99 * APPROX_NGN_PER_USD &&
    approxNgnForUsd(14.99) >= 14.99 * APPROX_NGN_PER_USD,
);
check('format Creator', formatApproxNgn(7.99) === '≈ ₦11,400', formatApproxNgn(7.99));
check('format Pro', formatApproxNgn(14.99) === '≈ ₦21,300', formatApproxNgn(14.99));
check(
  'disclaimer says approximate + Whop sets rate',
  /approximate/i.test(NGN_PRICING_DISCLAIMER) && /Whop/.test(NGN_PRICING_DISCLAIMER),
);

if (failures > 0) {
  console.log(`\n${failures} FAILURES`);
  process.exit(1);
}
console.log('\nALL PASS');
