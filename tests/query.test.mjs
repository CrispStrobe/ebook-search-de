import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STATE,
  normalizeState,
  validateState,
  buildAmazonUrl,
  parseAmazonUrl,
  encodeShareState,
  decodeShareState,
} from '../public/assets/query.mjs';

const EXAMPLE = 'https://www.amazon.de/s?i=digital-text&rh=n%3A530886031%2Cp_n_feature_nineteen_browse-bin%3A4787284031%2Cp_27%3Awight&s=relevancerank';
const query = (state) => new URL(buildAmazonUrl(state)).searchParams;

test('reproduces the exact user-provided Kindle+ author search URL', () => {
  assert.equal(buildAmazonUrl({ author: 'wight' }), EXAMPLE);
  assert.equal(buildAmazonUrl(parseAmazonUrl(EXAMPLE).state), EXAMPLE);
});

test('normalization is fresh, whitelisted, and does not mutate defaults', () => {
  const source = { author: '  Will Wight  ', priceMin: '1,29', extraRefinements: [' p_999:example '], unexpected: 'ignored' };
  const state = normalizeState(source);
  assert.equal(state.author, 'Will Wight');
  assert.equal(state.priceMin, '1.29');
  assert.deepEqual(state.extraRefinements, ['p_999:example']);
  assert.equal('unexpected' in state, false);
  state.extraRefinements.push('p_111:other');
  assert.equal(source.extraRefinements.length, 1);
  assert.equal(DEFAULT_STATE.extraRefinements.length, 0);
});

test('Unicode, ampersands, percent signs, quotes and hashes survive encoding', () => {
  const text = 'Düster & groß 50% #1 "magic"';
  const params = query({ keywords: text, author: 'José Müller', title: 'Rätsel & Räume' });
  assert.equal(params.get('k'), text);
  assert.equal(params.get('field-title'), 'Rätsel & Räume');
  assert.match(params.get('rh'), /p_27:José Müller/u);
  assert.equal(params.has('groß'), false);
});

test('author punctuation cannot inject rh refinements', () => {
  const author = 'Wight, p_36:0-0';
  const params = query({ author });
  assert.equal(params.get('field-author'), author);
  assert.doesNotMatch(params.get('rh'), /p_36/u);
  assert.equal(parseAmazonUrl(buildAmazonUrl({ author })).state.author, author);
});

test('structured filters use evidenced field names and cent prices', () => {
  const params = query({ catalog: 'all', title: 'Cradle', series: 'Cradle', publisher: 'Hidden Gnome', language: 'English', rating: '4', category: '647907031', priceMin: '1.29', priceMax: '4,99', sort: 'date-desc-rank' });
  assert.equal(params.get('field-title'), 'Cradle');
  assert.equal(params.get('field-collection'), 'Cradle');
  assert.equal(params.get('field-publisher'), 'Hidden Gnome');
  assert.equal(params.get('rh'), 'n:530886031,n:647907031,p_20:English,p_72:4-,p_36:129-499');
  assert.equal(params.get('s'), 'date-desc-rank');
});

test('€0 purchase mode is distinct from subscription eligibility', () => {
  const free = query({ catalog: 'free' }).get('rh');
  assert.match(free, /p_36:0-0/u);
  assert.doesNotMatch(free, /4787284031/u);
  const unlimited = query({ catalog: 'ku' }).get('rh');
  assert.match(unlimited, /4787284031/u);
  assert.doesNotMatch(unlimited, /p_36/u);
  assert.throws(() => buildAmazonUrl({ catalog: 'free', priceMin: '2', priceMax: '5' }), /€0/u);
});

test('prices must have both boundaries and sensible numeric ranges', () => {
  for (const state of [
    { priceMin: '2' },
    { priceMax: '5' },
    { priceMin: '9', priceMax: '1' },
    { priceMin: '-1', priceMax: '5' },
    { priceMin: '1.234', priceMax: '5' },
    { priceMin: '1e3', priceMax: '10000' },
  ]) assert.ok(validateState(state).length > 0);
  assert.match(query({ priceMin: '0.29', priceMax: '0.58' }).get('rh'), /p_36:29-58/u);
});

test('publication boundaries preserve month precision and form capitalization', () => {
  assert.match(query({ publishedAfter: '2025-01' }).get('rh'), /p_46:After,p_45:1,p_47:2025/u);
  assert.match(query({ publishedBefore: '2026-12' }).get('rh'), /p_46:before,p_45:12,p_47:2026/u);
  assert.throws(() => buildAmazonUrl({ publishedAfter: '2025-01', publishedBefore: '2026-12' }), /one publication boundary/u);
  for (const date of ['2025-13', '2025-00', '2025-02-01', '2025-1', 'today']) {
    assert.ok(validateState({ publishedAfter: date }).some(({ field }) => field === 'publishedAfter'));
  }
});

test('normal searches roundtrip all supported state through Amazon URLs', () => {
  const state = normalizeState({ author: 'José Wight', title: 'Cradle', series: 'Cradle', publisher: 'Hidden Gnome', keywords: 'magic & swords', language: 'English', rating: '4', category: '647907031', priceMin: '0.99', priceMax: '9.99', publishedAfter: '2020-03', sort: 'review-rank' });
  assert.deepEqual(parseAmazonUrl(buildAmazonUrl(state)).state, state);
});

test('imports Jungle Search field-* parameters and the sort alias', () => {
  const input = 'https://www.amazon.de/s?field-keywords=dark+fantasy&field-author=Will+Wight&field-title=Cradle&field-collection=Cradle&field-publisher=Hidden+Gnome&sort=date-desc-rank&rh=p_20:English,p_72:4-,p_46:before,p_45:12,p_47:2026';
  const { state } = parseAmazonUrl(input);
  assert.equal(state.catalog, 'all');
  assert.equal(state.keywords, 'dark fantasy');
  assert.equal(state.author, 'Will Wight');
  assert.equal(state.series, 'Cradle');
  assert.equal(state.sort, 'date-desc-rank');
  assert.equal(state.publishedBefore, '2026-12');
});

test('unknown numeric rating IDs and other refinements are preserved, not reinterpreted', () => {
  const { state, warnings } = parseAmazonUrl('https://www.amazon.de/s?i=digital-text&rh=n:530886031,p_72:419117031,p_n_other_browse-bin:123');
  assert.equal(state.rating, '');
  assert.deepEqual(state.extraRefinements, ['p_72:419117031', 'p_n_other_browse-bin:123']);
  assert.ok(warnings.some((warning) => warning.includes('preserved exactly')));
  assert.match(query(state).get('rh'), /p_72:419117031,p_n_other_browse-bin:123/u);
});

test('unrepresented date modes and open price facets remain intact', () => {
  const original = 'https://www.amazon.de/s?rh=p_46:During,p_45:2,p_47:2026,p_36:100-';
  const { state } = parseAmazonUrl(original);
  assert.equal(state.publishedAfter, '');
  assert.equal(state.priceMin, '');
  assert.deepEqual(state.extraRefinements, ['p_46:During', 'p_45:2', 'p_47:2026', 'p_36:100-']);
  assert.match(query(state).get('rh'), /p_46:During,p_45:2,p_47:2026,p_36:100-/u);
});

test('category ancestors are retained and the deepest node remains selected', () => {
  const { state } = parseAmazonUrl('https://www.amazon.de/s?rh=n:530886031,n:579956031,n:579995031,n:647907031');
  assert.equal(state.category, '647907031');
  assert.deepEqual(state.extraRefinements, ['n:579956031', 'n:579995031']);
  assert.equal(query(state).get('rh'), 'n:530886031,n:579956031,n:579995031,n:647907031');
});

test('a node query parameter becomes the visible category when rh has no category', () => {
  const { state } = parseAmazonUrl('https://www.amazon.de/s?i=digital-text&node=647907031&rh=p_n_feature_nineteen_browse-bin:4787284031&bbn=579956031');
  assert.equal(state.category, '647907031');
  assert.deepEqual(state.extraParams, [['bbn', '579956031']]);
  const rebuilt = query(state);
  assert.equal(rebuilt.has('node'), false);
  assert.match(rebuilt.get('rh'), /^n:530886031,n:647907031,/u);
  assert.equal(parseAmazonUrl(buildAmazonUrl(state)).state.category, '647907031');
});

test('redundant node parameters are consumed and different node constraints remain explicit', () => {
  const { state: redundant } = parseAmazonUrl('https://amazon.de/s?node=579956031&rh=n:530886031,n:579956031,n:647907031');
  assert.equal(redundant.category, '647907031');
  assert.deepEqual(redundant.extraParams, []);
  assert.deepEqual(redundant.extraRefinements, ['n:579956031']);

  const { state: different, warnings } = parseAmazonUrl('https://amazon.de/s?node=647926031&rh=n:530886031,n:647907031');
  assert.equal(different.category, '647907031');
  assert.deepEqual(different.extraParams, [['node', '647926031']]);
  assert.ok(warnings.some((warning) => warning.includes('node=647926031') && warning.includes('differs')));
  assert.equal(query(different).get('node'), '647926031');
});

test('invalid or ambiguous category query parameters are rejected', () => {
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?node=bad'), /invalid node/u);
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?node=123&node=456'), /conflicting/u);
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?bbn=bad'), /must be numeric/u);
});

test('zero price import does not erase a simultaneously selected subscription filter', () => {
  const { state: free } = parseAmazonUrl('https://www.amazon.de/s?rh=p_36:0-0');
  assert.equal(free.catalog, 'free');
  const { state: both } = parseAmazonUrl('https://www.amazon.de/s?rh=p_36:0-0,p_n_feature_nineteen_browse-bin:4787284031');
  assert.equal(both.catalog, 'ku');
  assert.equal(both.priceMin, '0.00');
  assert.equal(both.priceMax, '0.00');
  assert.match(query(both).get('rh'), /4787284031,p_36:0-0/u);
});

test('safe search parameters survive import while affiliate and tracking keys are removed', () => {
  const { state, warnings } = parseAmazonUrl('https://www.amazon.de/s/ref=somewhere?i=digital-text&field-isbn=1234&low-price=0&high-price=10&page=2&tag=someone-21&qid=123&ref_=test');
  assert.deepEqual(state.extraParams, [['field-isbn', '1234'], ['low-price', '0'], ['high-price', '10'], ['page', '2']]);
  const result = query(state);
  assert.equal(result.get('field-isbn'), '1234');
  assert.equal(result.get('page'), '2');
  assert.equal(result.has('tag'), false);
  assert.ok(warnings.some((warning) => warning.includes('tag, qid, ref_')));
});

test('rejects foreign hosts, misleading URLs, credentials and product pages', () => {
  for (const url of [
    'https://amazon.com/s?i=digital-text',
    'https://amazon.de.example.com/s',
    'https://evilamazon.de/s',
    'https://amazon.de@evil.com/s',
    'https://evil.com@amazon.de/s',
    'https://amazon.de:1234/s',
    'http://www.amazon.de/s',
    'javascript:alert(1)',
    'https://amazon.de/dp/123',
    '//www.amazon.de/s',
    'not a URL',
  ]) assert.throws(() => parseAmazonUrl(url));
  assert.doesNotThrow(() => parseAmazonUrl('https://amazon.de/s?i=digital-text'));
});

test('rejects incompatible indexes and ambiguous repeated filters', () => {
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?i=books'), /different store/u);
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?k=one&k=two'), /conflicting/u);
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?field-author=one&rh=p_27:two'), /two different author/u);
  assert.throws(() => parseAmazonUrl('https://amazon.de/s?s=unknown'), /not supported/u);
});

test('extra filters cannot inject parameters or silently contradict visible controls', () => {
  for (const state of [
    { extraRefinements: ['p_20:English,p_72:4-'] },
    { extraRefinements: ['invalid'] },
    { extraRefinements: [42] },
    { extraParams: [['tag', 'affiliate-21']] },
    { extraParams: [['field-title', 'line\nbreak']] },
    { extraParams: 'broken' },
    { rating: '4', extraRefinements: ['p_72:419117031'] },
    { priceMin: '0', priceMax: '10', extraParams: [['low-price', '1']] },
    { category: NaN },
  ]) assert.ok(validateState(state).length > 0);
});

test('shared hashes restore Unicode and opaque refinements without a server route', () => {
  const state = normalizeState({ keywords: 'Düster & größer', catalog: 'all', author: 'Müller, José', extraRefinements: ['p_72:419117031'], extraParams: [['field-isbn', '123']] });
  const hash = encodeShareState(state);
  assert.ok(hash.startsWith('#search='));
  assert.deepEqual(decodeShareState(hash), state);
  assert.deepEqual(decodeShareState(encodeShareState({})), normalizeState({}));
});

test('malformed, unsupported or hostile shared state never partially applies', () => {
  for (const hash of [
    '', '#other=1', '#search=%', '#search=%7Bbroken',
    '#search=null', '#search=[]',
    `#search=${encodeURIComponent(JSON.stringify({ v: 2, state: { author: 'ignored' } }))}`,
    `#search=${encodeURIComponent(JSON.stringify({ v: 1, state: { author: 'valid', category: 'bad' } }))}`,
    '#search=%7B%22v%22%3A1%2C%22state%22%3A%7B%22__proto__%22%3A%7B%22polluted%22%3Atrue%7D%7D%7D',
    '#search=%7B%22v%22%3A1%2C%22state%22%3A%7B%7D%7D&search=second',
  ]) assert.equal(decodeShareState(hash), null);
  assert.equal({}.polluted, undefined);
});

test('input limits bound pasted URLs, share links and additional filter counts', () => {
  assert.throws(() => parseAmazonUrl(`https://amazon.de/s?k=${'x'.repeat(16000)}`), /16,000/u);
  assert.equal(decodeShareState(`#search=${'x'.repeat(48000)}`), null);
  assert.ok(validateState({ keywords: 'x'.repeat(501) }).length);
  assert.ok(validateState({ extraRefinements: Array.from({ length: 41 }, (_, i) => `p_${i}:test`) }).length);
  assert.ok(validateState({ extraParams: Array.from({ length: 21 }, (_, i) => [`field-extra${i}`, 'test']) }).length);
  const oversized = { extraParams: Array.from({ length: 20 }, (_, i) => [`field-extra${i}`, 'x'.repeat(1000)]) };
  assert.throws(() => buildAmazonUrl(oversized), /too long/u);
  assert.throws(() => encodeShareState(oversized), /too long/u);
});
