/**
 * Amazon.de search URL construction. This module has no browser dependencies.
 *
 * These are URL patterns, not an Amazon API or a guarantee that Amazon will
 * honour a refinement. See docs/FILTER-MAPPINGS.md for provenance and limits.
 */

export const ROOT_CATEGORY = '530886031';
export const KINDLE_UNLIMITED_REFINEMENT = 'p_n_feature_nineteen_browse-bin:4787284031';

export const SUPPORTED_SORTS = Object.freeze([
  'relevancerank',
  'featured-rank',
  'price-asc-rank',
  'price-desc-rank',
  'review-rank',
  'date-desc-rank',
  // Retained for older Amazon links; the UI can identify it as a legacy option.
  'exact-aware-popularity-rank',
]);

export const DEFAULT_STATE = Object.freeze({
  keywords: '',
  author: '',
  title: '',
  series: '',
  publisher: '',
  catalog: 'ku',
  language: '',
  category: ROOT_CATEGORY,
  sort: 'relevancerank',
  rating: '',
  publishedAfter: '',
  publishedBefore: '',
  priceMin: '',
  priceMax: '',
  extraRefinements: Object.freeze([]),
  extraParams: Object.freeze([]),
});

const STRING_KEYS = Object.keys(DEFAULT_STATE).filter((key) => typeof DEFAULT_STATE[key] === 'string');
const TEXT_KEYS = ['keywords', 'author', 'title', 'series', 'publisher'];
const MAX_URL_LENGTH = 16000;
const MAX_SHARED_LENGTH = 48000;
const MAX_REFINEMENTS = 40;
const MAX_EXTRA_PARAMS = 20;
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isControlText = (value) => /[\u0000-\u001f\u007f]/u.test(value);
const isFacet = (value) => /^(?:n|p_[A-Za-z0-9_-]+):[^,\u0000-\u001f\u007f]+$/u.test(value);
const splitFacet = (value) => [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)];

function safeExtraParam(key) {
  return /^(?:field-[A-Za-z0-9_-]+|p_[A-Za-z0-9_-]+)$/u.test(key)
    || ['low-price', 'high-price', 'bbn', 'node', 'page', 'language', 'unfiltered'].includes(key);
}

function normalizeText(value, fallback = '') {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

/** Return a fresh, whitelisted state. Unknown keys never enter the result. */
export function normalizeState(input = {}) {
  const source = isRecord(input) ? input : {};
  const state = {};
  for (const key of STRING_KEYS) {
    state[key] = own(source, key) ? normalizeText(source[key], DEFAULT_STATE[key]) : DEFAULT_STATE[key];
  }
  for (const key of ['priceMin', 'priceMax']) state[key] = state[key].replace(',', '.');
  state.extraRefinements = Array.isArray(source.extraRefinements)
    ? source.extraRefinements.filter((item) => typeof item === 'string').map((item) => item.trim())
    : [];
  state.extraParams = Array.isArray(source.extraParams)
    ? source.extraParams
      .filter((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((item) => typeof item === 'string'))
      .map(([key, value]) => [key.trim(), value.trim()])
    : [];
  return state;
}

function cents(value) {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/u.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

function euros(value) {
  const amount = Number(value);
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, '0')}`;
}

function validMonth(value) {
  return /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/u.test(value);
}

function managedRefinements(state) {
  const refinements = [];
  if (state.catalog === 'ku') refinements.push(KINDLE_UNLIMITED_REFINEMENT);
  // Commas delimit rh facets. Names containing a comma or colon use the
  // independent field-author parameter, which cannot inject another facet.
  if (state.author && !/[,:]/u.test(state.author)) refinements.push(`p_27:${state.author}`);
  if (state.language) refinements.push(`p_20:${state.language}`);
  if (state.rating) refinements.push(`p_72:${state.rating}-`);
  if (state.catalog === 'free') refinements.push('p_36:0-0');
  else if (state.priceMin !== '' && state.priceMax !== '') {
    refinements.push(`p_36:${cents(state.priceMin)}-${cents(state.priceMax)}`);
  }
  const publication = state.publishedAfter || state.publishedBefore;
  if (publication) {
    const [year, month] = publication.split('-');
    refinements.push(`p_46:${state.publishedAfter ? 'After' : 'before'}`, `p_45:${Number(month)}`, `p_47:${year}`);
  }
  return refinements;
}

function managedParameters(state) {
  const parameters = [];
  if (state.author && /[,:]/u.test(state.author)) parameters.push(['field-author', state.author]);
  if (state.title) parameters.push(['field-title', state.title]);
  if (state.series) parameters.push(['field-collection', state.series]);
  if (state.publisher) parameters.push(['field-publisher', state.publisher]);
  return parameters;
}

/** Validate user-entered state without discarding malformed or conflicting input. */
export function validateState(input = {}) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });
  if (!isRecord(input)) return [{ field: 'state', message: 'Search settings must be an object.' }];
  for (const key of STRING_KEYS) {
    if (own(input, key) && input[key] != null && !['string', 'number'].includes(typeof input[key])) {
      add(key, 'Use a text value for this setting.');
    }
    if (typeof input[key] === 'number' && !Number.isFinite(input[key])) add(key, 'Use a finite value for this setting.');
  }
  if (own(input, 'extraRefinements') && (!Array.isArray(input.extraRefinements)
    || input.extraRefinements.some((item) => typeof item !== 'string'))) {
    add('extraRefinements', 'Additional refinements must be a list of strings.');
  }
  if (own(input, 'extraParams') && (!Array.isArray(input.extraParams)
    || input.extraParams.some((pair) => !Array.isArray(pair) || pair.length !== 2 || !pair.every((item) => typeof item === 'string')))) {
    add('extraParams', 'Additional parameters must be key/value pairs.');
  }
  const state = normalizeState(input);
  for (const key of TEXT_KEYS) {
    if (state[key].length > 500) add(key, 'Keep this field to 500 characters or fewer.');
    if (isControlText(state[key])) add(key, 'Remove line breaks and control characters from this field.');
  }
  if (!['ku', 'all', 'free'].includes(state.catalog)) add('catalog', 'Choose Kindle+, all Kindle books, or €0 purchase price.');
  if (!/^\d{1,20}$/u.test(state.category)) add('category', 'Use a numeric Amazon category ID.');
  if (state.language && !/^[A-Za-z][A-Za-z -]{0,49}$/u.test(state.language)) add('language', 'Use a single language name, such as English or German.');
  if (!SUPPORTED_SORTS.includes(state.sort)) add('sort', 'Choose a supported sort order.');
  if (!['', '1', '2', '3', '4'].includes(state.rating)) add('rating', 'Choose a minimum rating from 1 to 4 stars.');
  for (const key of ['publishedAfter', 'publishedBefore']) {
    if (state[key] && !validMonth(state[key])) add(key, 'Use a valid month in YYYY-MM format.');
  }
  if (state.publishedAfter && state.publishedBefore) {
    add('publishedBefore', 'Choose one publication boundary: after or before. Amazon’s form exposes one boundary at a time.');
  }
  for (const key of ['priceMin', 'priceMax']) {
    if (state[key] !== '' && cents(state[key]) === null) add(key, 'Use a nonnegative euro amount with at most two decimal places.');
  }
  if (state.catalog !== 'free' && ((state.priceMin === '') !== (state.priceMax === ''))) {
    add(state.priceMin === '' ? 'priceMin' : 'priceMax', 'Set both price limits; the minimum can be 0.');
  }
  if (state.priceMin !== '' && state.priceMax !== '' && cents(state.priceMin) > cents(state.priceMax)) {
    add('priceMax', 'The maximum price must be at least the minimum price.');
  }
  if (state.catalog === 'free' && [state.priceMin, state.priceMax].some((value) => value !== '' && cents(value) !== 0)) {
    add('catalog', '€0 purchase mode cannot be combined with a nonzero price range.');
  }
  if (state.extraRefinements.length > MAX_REFINEMENTS) add('extraRefinements', `Use no more than ${MAX_REFINEMENTS} additional refinements.`);
  const generated = managedRefinements(state);
  const generatedKeys = new Set(generated.map((facet) => splitFacet(facet)[0]));
  for (const facet of state.extraRefinements) {
    if (facet.length > 500 || !isFacet(facet)) {
      add('extraRefinements', 'Each additional refinement must have a valid key:value pair without commas or line breaks.');
      continue;
    }
    const [key, value] = splitFacet(facet);
    if (key === 'n' && !/^\d{1,20}$/u.test(value)) add('extraRefinements', 'Additional category IDs must be numeric.');
    if (generatedKeys.has(key) && !generated.includes(facet)) {
      add('extraRefinements', `The imported ${key} refinement conflicts with a selected filter. Remove it or clear that filter.`);
    }
  }
  if (state.extraParams.length > MAX_EXTRA_PARAMS) add('extraParams', `Use no more than ${MAX_EXTRA_PARAMS} additional parameters.`);
  const generatedParams = new Map(managedParameters(state));
  if (state.keywords) generatedParams.set('field-keywords', state.keywords);
  if (state.author) generatedParams.set('field-author', state.author);
  for (const [key, value] of state.extraParams) {
    if (!safeExtraParam(key) || key.length > 100 || value.length > 1000 || isControlText(value)) {
      add('extraParams', 'Additional parameters must be supported search fields without control characters.');
    }
    if (generatedParams.has(key) && generatedParams.get(key) !== value) {
      add('extraParams', `The imported ${key} parameter conflicts with a selected filter.`);
    }
    if (['low-price', 'high-price'].includes(key) && (state.catalog === 'free' || state.priceMin !== '' || state.priceMax !== '')) {
      add('extraParams', 'Remove imported price parameters before setting another price filter.');
    }
    if (['node', 'bbn'].includes(key) && !/^\d{1,20}$/u.test(value)) add('extraParams', 'Imported category and browse-context IDs must be numeric.');
  }
  return errors;
}

function requireValid(input) {
  const errors = validateState(input);
  if (errors.length) {
    const error = new TypeError(errors.map(({ message }) => message).join(' '));
    error.validationErrors = errors;
    throw error;
  }
  return normalizeState(input);
}

/** Construct an Amazon.de URL, always using the Kindle search index. */
export function buildAmazonUrl(input = {}) {
  const state = requireValid(input);
  const categories = [`n:${ROOT_CATEGORY}`, ...state.extraRefinements.filter((facet) => facet.startsWith('n:'))];
  if (state.category !== ROOT_CATEGORY) categories.push(`n:${state.category}`);
  const refinements = [...new Set([
    ...categories,
    ...managedRefinements(state),
    ...state.extraRefinements.filter((facet) => !facet.startsWith('n:')),
  ])];
  const pairs = [['i', 'digital-text']];
  if (state.keywords) pairs.push(['k', state.keywords]);
  pairs.push(['rh', refinements.join(',')]);
  pairs.push(...managedParameters(state), ['s', state.sort]);
  for (const pair of state.extraParams) {
    if (!pairs.some(([key, value]) => key === pair[0] && value === pair[1])) pairs.push(pair);
  }
  const result = `https://www.amazon.de/s?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`;
  if (result.length > MAX_URL_LENGTH) throw new RangeError('This search URL is too long. Remove some text or additional refinements.');
  return result;
}

function singleParameter(parameters, keys, warnings) {
  const matches = keys.flatMap((key) => parameters.getAll(key));
  const distinct = [...new Set(matches.filter((value) => value !== ''))];
  if (distinct.length > 1) throw new TypeError(`This link contains conflicting ${keys.join('/')} search parameters.`);
  if (matches.length > 1) warnings.push(`Repeated ${keys[0]} parameters were combined.`);
  return distinct[0] ?? '';
}

/**
 * Import a search link, keeping unrecognised search refinements verbatim.
 * Tracking and affiliate parameters are excluded, with a visible warning.
 */
export function parseAmazonUrl(input) {
  if (typeof input !== 'string' || input.length > MAX_URL_LENGTH) throw new TypeError('Paste an Amazon.de search URL of at most 16,000 characters.');
  let url;
  try { url = new URL(input.trim()); } catch { throw new TypeError('Paste a complete Amazon.de search URL.'); }
  if (url.protocol !== 'https:' || !['amazon.de', 'www.amazon.de'].includes(url.hostname) || url.username || url.password || url.port) {
    throw new TypeError('Only HTTPS search links from amazon.de or www.amazon.de are supported.');
  }
  if (!/^\/s(?:\/.*)?$/u.test(url.pathname)) throw new TypeError('Use an Amazon search-results link with the /s path.');
  const warnings = [];
  const params = url.searchParams;
  const index = singleParameter(params, ['i'], warnings);
  if (index && index !== 'digital-text') throw new TypeError('This link searches a different store. Choose the Kindle Store on Amazon.de first.');
  const state = normalizeState({ catalog: 'all' });
  state.keywords = singleParameter(params, ['k', 'field-keywords'], warnings);
  state.author = singleParameter(params, ['field-author'], warnings);
  state.title = singleParameter(params, ['field-title'], warnings);
  state.series = singleParameter(params, ['field-collection'], warnings);
  state.publisher = singleParameter(params, ['field-publisher'], warnings);
  const sort = singleParameter(params, ['s', 'sort'], warnings);
  if (sort) {
    if (!SUPPORTED_SORTS.includes(sort)) throw new TypeError(`The sort order “${sort}” is not supported. Choose a standard Amazon sort order first.`);
    state.sort = sort;
  }
  const facets = params.getAll('rh').flatMap((value) => value.split(',')).map((value) => value.trim()).filter(Boolean);
  if (facets.length > MAX_REFINEMENTS + 15 || facets.some((facet) => !isFacet(facet))) {
    throw new TypeError('This link contains malformed or too many search refinements.');
  }
  const occurrences = new Map();
  for (const facet of facets) {
    const [key, value] = splitFacet(facet);
    if (!occurrences.has(key)) occurrences.set(key, []);
    occurrences.get(key).push(value);
  }
  const uniqueValue = (key) => {
    const values = [...new Set(occurrences.get(key) ?? [])];
    return values.length === 1 ? values[0] : null;
  };
  const consumed = new Set();
  const consume = (key) => { for (const value of occurrences.get(key) ?? []) consumed.add(`${key}:${value}`); };
  const nodes = [...new Set(occurrences.get('n') ?? [])];
  if (nodes.some((node) => !/^\d{1,20}$/u.test(node))) throw new TypeError('This link contains an invalid category ID.');
  const nodeParameter = singleParameter(params, ['node'], warnings);
  if (nodeParameter && !/^\d{1,20}$/u.test(nodeParameter)) throw new TypeError('This link contains an invalid node category ID.');
  let nodeConsumed = !nodeParameter;
  if (nodes.length) {
    state.category = nodes.at(-1);
    consumed.add(`n:${ROOT_CATEGORY}`);
    consumed.add(`n:${state.category}`);
    if (nodes.includes(nodeParameter)) nodeConsumed = true;
    else if (nodeParameter) warnings.push(`The URL also contains node=${nodeParameter}, which differs from its rh category. It was preserved in advanced parameters; choosing a category replaces both.`);
  } else if (nodeParameter) {
    state.category = nodeParameter;
    nodeConsumed = true;
  }
  if (uniqueValue('p_n_feature_nineteen_browse-bin') === '4787284031') {
    state.catalog = 'ku';
    consume('p_n_feature_nineteen_browse-bin');
  }
  const author = uniqueValue('p_27');
  if (author !== null) {
    if (state.author && state.author !== author) throw new TypeError('The link contains two different author filters.');
    state.author = author;
    consume('p_27');
  }
  const language = uniqueValue('p_20');
  if (language && /^[A-Za-z][A-Za-z -]{0,49}$/u.test(language)) {
    state.language = language;
    consume('p_20');
  }
  const rating = uniqueValue('p_72');
  if (rating && /^[1-4]-$/u.test(rating)) {
    state.rating = rating[0];
    consume('p_72');
  }
  const price = uniqueValue('p_36');
  if (price && /^\d{1,9}-\d{1,9}$/u.test(price)) {
    const [min, max] = price.split('-');
    if (Number(min) <= Number(max)) {
      if (Number(min) === 0 && Number(max) === 0 && state.catalog !== 'ku') state.catalog = 'free';
      else {
        state.priceMin = euros(min);
        state.priceMax = euros(max);
      }
      consume('p_36');
    }
  }
  const dateRelation = uniqueValue('p_46');
  const dateMonth = uniqueValue('p_45');
  const dateYear = uniqueValue('p_47');
  if (dateRelation && /^(?:after|before)$/iu.test(dateRelation) && dateMonth && /^\d{1,2}$/u.test(dateMonth) && dateYear) {
    const month = `${dateYear}-${dateMonth.padStart(2, '0')}`;
    if (validMonth(month)) {
      state[dateRelation.toLowerCase() === 'after' ? 'publishedAfter' : 'publishedBefore'] = month;
      for (const key of ['p_46', 'p_45', 'p_47']) consume(key);
    }
  }
  state.extraRefinements = [...new Set(facets.filter((facet) => !consumed.has(facet)))];
  if (state.extraRefinements.some((facet) => !facet.startsWith('n:'))) {
    warnings.push('Unrecognised refinements were preserved exactly. Their meaning and current Amazon support have not been verified.');
  }
  const handled = new Set(['i', 'k', 'field-keywords', 'field-author', 'field-title', 'field-collection', 'field-publisher', 's', 'sort', 'rh']);
  if (nodeConsumed) handled.add('node');
  const removed = new Set();
  for (const [key, value] of params) {
    if (handled.has(key)) continue;
    if (safeExtraParam(key)) state.extraParams.push([key, value]);
    else removed.add(key);
  }
  if (state.extraParams.length) warnings.push('Additional search parameters were preserved; review them in the advanced filters.');
  if (removed.size) warnings.push(`Removed tracking or non-filter parameters: ${[...removed].join(', ')}.`);
  if (url.hash) warnings.push('The Amazon URL fragment was removed.');
  const normalized = requireValid(state);
  // Enforce the generated URL limit as well as the imported one.
  buildAmazonUrl(normalized);
  return { state: normalized, warnings };
}

/** A shareable app hash; state remains client-side and needs no server route. */
export function encodeShareState(input = {}) {
  const state = requireValid(input);
  // Every emitted share link must restore to an actually constructible search.
  buildAmazonUrl(state);
  const compact = {};
  for (const [key, value] of Object.entries(state)) {
    if (JSON.stringify(value) !== JSON.stringify(DEFAULT_STATE[key])) compact[key] = value;
  }
  const hash = `#search=${encodeURIComponent(JSON.stringify({ v: 1, state: compact }))}`;
  if (hash.length > MAX_SHARED_LENGTH) throw new RangeError('This saved search is too long to share as a link.');
  return hash;
}

/** Invalid or unsupported shared state returns null and never partly applies. */
export function decodeShareState(hash) {
  if (typeof hash !== 'string' || hash.length > MAX_SHARED_LENGTH) return null;
  try {
    const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    if (params.getAll('search').length !== 1) return null;
    const raw = params.get('search');
    if (raw === null) return null;
    const data = JSON.parse(raw);
    if (!isRecord(data) || data.v !== 1 || !isRecord(data.state)) return null;
    if (Object.keys(data.state).some((key) => !own(DEFAULT_STATE, key))) return null;
    if (validateState(data.state).length) return null;
    const state = normalizeState(data.state);
    buildAmazonUrl(state);
    return state;
  } catch {
    return null;
  }
}
