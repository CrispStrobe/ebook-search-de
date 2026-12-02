import { DEFAULT_STATE, ROOT_CATEGORY, normalizeState, validateState, buildAmazonUrl, parseAmazonUrl, encodeShareState, decodeShareState } from './query.mjs';
import { CATEGORIES, getCategory, getCategoryPath } from './categories.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const SAVED_SEARCHES_KEY = 'kindle-finder.saved.v1';
const TEXT_FIELDS = ['keywords', 'author', 'language', 'title', 'series', 'publisher', 'rating', 'priceMin', 'priceMax'];
const CATALOG_NAMES = { ku: 'Kindle+', free: '€0 ebooks', all: 'All Kindle' };
let storageWorks = true;
let currentUrl = '';
let errors = [];
let categoryGroup = 'store';
let toastTimeout;
const expanded = new Set(['567119031', '579995031']);

function node(tag, className = '', text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}
function button(text, className, action, iconName) {
  const el = node('button', className);
  el.type = 'button';
  if (iconName) el.append(icon(iconName));
  if (text) el.append(document.createTextNode(text));
  el.addEventListener('click', action);
  return el;
}
function readStorage(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); }
  catch { storageWorks = false; return fallback; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { storageWorks = false; renderStorageMessage(); return false; }
}
function validSearch(value) {
  try { if (validateState(value).length) return false; buildAmazonUrl(value); return true; }
  catch { return false; }
}
const shared = decodeShareState(location.hash);
let state = shared || normalizeState(DEFAULT_STATE);
const storedSearches = readStorage(SAVED_SEARCHES_KEY, []);
let savedSearches = Array.isArray(storedSearches) ? storedSearches.filter(isSavedRecord).slice(0, 100).map(sanitizeSavedRecord) : [];

function isSavedRecord(entry) {
  return entry && typeof entry === 'object' && typeof entry.name === 'string'
    && entry.name.trim().length > 0 && entry.name.length <= 80 && validSearch(entry.state);
}
function sanitizeSavedRecord(entry) {
  return { id: typeof entry.id === 'string' && entry.id.length < 100 ? entry.id : newId(), name: entry.name.trim(), state: normalizeState(entry.state) };
}
function newId() { return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2); }
function toast(message) {
  clearTimeout(toastTimeout);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimeout = setTimeout(() => { $('#toast').hidden = true; }, 4200);
}
function notice(message) {
  const el = $('#notice');
  el.replaceChildren();
  if (!message) { el.hidden = true; return; }
  el.append(node('span', '', message));
  const close = button('', 'icon-button', () => { el.hidden = true; }, 'close');
  close.setAttribute('aria-label', 'Dismiss notice');
  el.append(close);
  el.hidden = false;
}
function renderStorageMessage() {
  $('#saved-privacy').textContent = storageWorks
    ? 'Saved in this browser. Export a backup to take them with you.'
    : 'Browser storage is unavailable. These searches last for this visit; export a backup to keep them.';
}
function selectValue(el, value, label) {
  if (![...el.options].some(option => option.value === value)) {
    const option = node('option', '', label || value + ' (imported)');
    option.value = value;
    el.append(option);
  }
  el.value = value;
}
function fillForm() {
  for (const field of TEXT_FIELDS) {
    const el = document.getElementById(field);
    if (el.tagName === 'SELECT') selectValue(el, state[field]);
    else el.value = state[field];
  }
  $$('input[name="catalog"]').forEach(el => { el.checked = el.value === state.catalog; });
  selectValue($('#sort'), state.sort, state.sort === 'exact-aware-popularity-rank' ? 'Popularity (legacy imported sort)' : undefined);
  $('#publication-rule').value = state.publishedAfter ? 'after' : state.publishedBefore ? 'before' : '';
  $('#publication-month').value = state.publishedAfter || state.publishedBefore;
  $('#custom-node').value = state.category === ROOT_CATEGORY ? '' : state.category;
  $('#extra-refinements').value = state.extraRefinements.join('\n');
  renderImportedParams();
  applyControlState();
}
function applyControlState() {
  const free = state.catalog === 'free';
  for (const name of ['priceMin', 'priceMax']) document.getElementById(name).disabled = free;
  $('#price-hint').textContent = free ? 'Free ebooks requests exactly €0. Confirm the purchase price on Amazon.' : 'Enter both bounds. Prices refer to buying, including for Kindle+ titles.';
  $('#publication-month').disabled = !$('#publication-rule').value;
}
function collectForm() {
  const next = { ...state };
  for (const field of TEXT_FIELDS) next[field] = document.getElementById(field).value;
  next.catalog = $('input[name="catalog"]:checked')?.value || 'ku';
  next.sort = $('#sort').value;
  const rule = $('#publication-rule').value;
  const month = $('#publication-month').value;
  next.publishedAfter = rule === 'after' ? month : '';
  next.publishedBefore = rule === 'before' ? month : '';
  next.extraRefinements = $('#extra-refinements').value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return normalizeState(next);
}
function updateSharedLocation() {
  if (errors.length || !currentUrl) return;
  if (location.hash.startsWith('#search=')) {
    try { history.replaceState(null, '', location.pathname + location.search + encodeShareState(state)); } catch { /* Memory and copy links remain available. */ }
  }
}
function setState(next, options = {}) {
  state = normalizeState(next);
  const path = getCategoryPath(state.category);
  path.forEach(cat => expanded.add(cat.id));
  if (path.some(cat => cat.id === '579956031')) categoryGroup = 'english';
  else categoryGroup = 'store';
  fillForm();
  renderCategoryTree();
  renderQuery();
  updateSharedLocation();
  if (options.scroll) $('#search-heading').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
}
function clearCategoryAncestors(next) {
  next.extraRefinements = next.extraRefinements.filter(value => !value.startsWith('n:'));
  next.extraParams = next.extraParams.filter(([key]) => !['node', 'bbn'].includes(key));
  return next;
}
function chooseCategory(id) {
  const next = clearCategoryAncestors({ ...state, category: id });
  setState(next);
  toast('Category selected: ' + (getCategory(id)?.label || id));
}
function renderCategoryTree() {
  $('#category-count').textContent = String(CATEGORIES.length);
  $$('[data-category-group]').forEach(el => {
    const active = el.dataset.categoryGroup === categoryGroup;
    el.classList.toggle('active', active);
    el.setAttribute('aria-pressed', String(active));
  });
  const root = $('#category-tree');
  root.replaceChildren();
  const query = $('#category-search').value.trim().toLocaleLowerCase();
  if (query) {
    const found = CATEGORIES.filter(cat => (cat.label + ' ' + cat.originalLabel + ' ' + cat.id).toLocaleLowerCase().includes(query));
    if (!found.length) { root.append(node('p', 'category-empty', 'No matching category. Try another term, or enter a custom category ID under the search form.')); return; }
    const list = node('ul', 'category-list');
    for (const cat of found) {
      const item = node('li');
      item.append(categoryLine(cat, false, false));
      list.append(item);
    }
    root.append(list);
    return;
  }
  const groupRoot = categoryGroup === 'english' ? '579956031' : ROOT_CATEGORY;
  const list = node('ul', 'category-list');
  const rootItem = node('li');
  rootItem.append(categoryLine(getCategory(groupRoot), false, false));
  list.append(rootItem);
  const children = parent => CATEGORIES.filter(cat => cat.parent === parent && (categoryGroup !== 'store' || cat.id !== '579956031'));
  function addBranch(cat, target) {
    const item = node('li');
    const descendants = children(cat.id);
    const open = expanded.has(cat.id);
    item.append(categoryLine(cat, descendants.length > 0, open));
    if (descendants.length && open) {
      const nested = node('ul', 'category-list');
      for (const child of descendants) addBranch(child, nested);
      item.append(nested);
    }
    target.append(item);
  }
  for (const cat of children(groupRoot)) addBranch(cat, list);
  root.append(list);
}
function categoryLine(cat, hasChildren, open) {
  const line = node('div', 'category-line');
  if (hasChildren) {
    const toggle = button('', 'branch-toggle', () => {
      if (expanded.has(cat.id)) expanded.delete(cat.id); else expanded.add(cat.id);
      renderCategoryTree();
      const replacement = $('[data-toggle-id="' + cat.id + '"]');
      replacement?.focus({ preventScroll: true });
    }, 'chevron');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', (open ? 'Collapse ' : 'Expand ') + cat.label);
    toggle.dataset.toggleId = cat.id;
    line.append(toggle);
  } else line.append(node('span', 'branch-spacer'));
  const option = button(cat.label, 'category-option', () => {
    chooseCategory(cat.id);
    $('[data-category-id="' + cat.id + '"]')?.focus({ preventScroll: true });
  });
  option.dataset.categoryId = cat.id;
  option.setAttribute('aria-pressed', String(state.category === cat.id));
  option.title = cat.originalLabel + ' · node ' + cat.id;
  if (state.category === cat.id) option.append(icon('check'));
  line.append(option);
  return line;
}
function renderImportedParams() {
  const box = $('#imported-parameters');
  box.replaceChildren();
  if (state.extraParams.length) {
    box.append(node('label', '', 'Other imported parameters'));
    const list = node('dl');
    for (const [key, value] of state.extraParams) {
      list.append(node('dt', '', key), node('dd', '', value));
    }
    box.append(list);
  }
  $('#clear-imported').hidden = !state.extraRefinements.length && !state.extraParams.length;
}
function renderQuery() {
  errors = validateState(state);
  if ($('#publication-rule').value && !$('#publication-month').value) errors.push({ field: 'publishedAfter', message: 'Choose a month and year, or choose Any date.' });
  currentUrl = '';
  if (!errors.length) {
    try { currentUrl = buildAmazonUrl(state); }
    catch (error) { errors = error.validationErrors || [{ field: 'state', message: error.message }]; }
  }
  for (const link of [$('#amazon-link'), $('#mobile-amazon-link')]) {
    if (currentUrl) { link.href = currentUrl; link.removeAttribute('aria-disabled'); link.removeAttribute('tabindex'); }
    else { link.removeAttribute('href'); link.setAttribute('aria-disabled', 'true'); link.tabIndex = -1; }
  }
  for (const id of ['copy-amazon', 'save-search', 'share-search']) document.getElementById(id).disabled = !currentUrl;
  $('#url-output').textContent = currentUrl || 'Resolve the highlighted fields to generate a search URL.';
  $('#query-description').textContent = { ku: 'Ask Amazon to filter for Kindle+ titles.', free: 'Explore Kindle ebooks with a €0 purchase price.', all: 'Explore the Kindle store, with your filters.' }[state.catalog] || 'Build a search with your filters.';
  const category = getCategory(state.category);
  const path = getCategoryPath(state.category);
  $('#selected-category-name').textContent = category?.label || 'Custom category · ' + state.category;
  $('#category-breadcrumb').textContent = path.length > 2 ? path.slice(1, -1).map(cat => cat.label).join(' / ') : '';
  $('#clear-category').hidden = state.category === ROOT_CATEGORY;
  const chipBox = $('#query-chips');
  chipBox.replaceChildren(node('span', 'query-chip primary', CATALOG_NAMES[state.catalog] || 'Custom search'));
  const chips = [];
  if (state.language) chips.push(state.language);
  if (state.category !== ROOT_CATEGORY) chips.push(category?.label || 'Category ' + state.category);
  else chips.push('All categories');
  if (state.author) chips.push(state.author);
  if (state.keywords) chips.push('“' + state.keywords + '”');
  if (state.title) chips.push('Title: ' + state.title);
  if (state.series) chips.push('Series: ' + state.series);
  if (state.publisher) chips.push('Publisher: ' + state.publisher);
  if (state.rating) chips.push(state.rating + '★ & up');
  if (state.publishedAfter) chips.push('After ' + state.publishedAfter);
  if (state.publishedBefore) chips.push('Before ' + state.publishedBefore);
  if (state.catalog !== 'free' && (state.priceMin || state.priceMax)) chips.push('€' + (state.priceMin || '…') + ' – €' + (state.priceMax || '…'));
  const extraCount = state.extraRefinements.length + state.extraParams.length;
  if (extraCount) chips.push(extraCount + ' additional ' + (extraCount === 1 ? 'filter' : 'filters'));
  chips.forEach(text => chipBox.append(node('span', 'query-chip', text.length > 90 ? text.slice(0, 87) + '…' : text)));
  const params = $('#parameter-list');
  params.replaceChildren();
  if (currentUrl) for (const [key, value] of new URL(currentUrl).searchParams) {
    params.append(node('dt', '', key), node('dd', '', key === 'rh' ? value.split(',').join('\n') : value));
  }
  const advancedCount = ['title', 'series', 'publisher', 'rating', 'publishedAfter', 'publishedBefore'].filter(key => state[key]).length + (state.priceMin || state.priceMax ? 1 : 0);
  $('#advanced-count').textContent = String(advancedCount);
  $('#advanced-count').hidden = !advancedCount;
  const errorBox = $('#form-errors');
  errorBox.replaceChildren();
  errorBox.hidden = !errors.length;
  $$('[aria-invalid="true"]').forEach(el => el.removeAttribute('aria-invalid'));
  if (errors.length) {
    const list = node('ul');
    const uniqueMessages = [...new Set(errors.map(error => error.message))];
    uniqueMessages.forEach(message => list.append(node('li', '', message)));
    errorBox.append(list);
    const fieldIds = { category: 'custom-node', extraRefinements: 'extra-refinements', publishedAfter: 'publication-month', publishedBefore: 'publication-month' };
    errors.forEach(error => document.getElementById(fieldIds[error.field] || error.field)?.setAttribute('aria-invalid', 'true'));
  }
  renderStorageMessage();
}
function onFormInput(event) {
  if (!event.target.matches('input,select,textarea')) return;
  const oldCategory = state.category;
  const oldCatalog = state.catalog;
  state = collectForm();
  if (event.target.id === 'custom-node') {
    state.category = event.target.value.trim() || ROOT_CATEGORY;
    state = clearCategoryAncestors(state);
    $('#extra-refinements').value = state.extraRefinements.join('\n');
    renderImportedParams();
  }
  if (event.target.name === 'catalog' && state.catalog === 'free' && oldCatalog !== 'free') {
    state.priceMin = '';
    state.priceMax = '';
    $('#priceMin').value = '';
    $('#priceMax').value = '';
  }
  if (event.target.id === 'publication-rule' && !event.target.value) $('#publication-month').value = '';
  applyControlState();
  if (state.category !== oldCategory) {
    const path = getCategoryPath(state.category);
    path.forEach(cat => expanded.add(cat.id));
    categoryGroup = path.some(cat => cat.id === '579956031') ? 'english' : 'store';
    renderCategoryTree();
  }
  if (event.target.id === 'extra-refinements') renderImportedParams();
  renderQuery();
  updateSharedLocation();
}
async function copyText(text, successMessage) {
  try { await navigator.clipboard.writeText(text); toast(successMessage); return; } catch { /* Clipboard may need browser permission; expose an explicit copy field. */ }
  const dialog = node('dialog');
  const header = node('div', 'dialog-header');
  header.append(node('h2', '', 'Copy this link'));
  const close = button('', 'icon-button', () => dialog.close(), 'close');
  close.setAttribute('aria-label', 'Close copy dialog');
  header.append(close);
  const help = node('p', '', 'Your browser did not allow automatic copying. The link is selected below; copy it with your usual keyboard shortcut.');
  const field = node('textarea');
  field.value = text;
  field.readOnly = true;
  field.rows = 6;
  field.setAttribute('aria-label', 'Link to copy');
  dialog.append(header, help, field);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  field.focus();
  field.select();
}
function openAbout() { $('#about-dialog').showModal(); }
function searchDescription(search) {
  const pieces = [CATALOG_NAMES[search.catalog], search.language, search.category === ROOT_CATEGORY ? '' : (getCategory(search.category)?.label || 'Category ' + search.category), search.author, search.keywords, search.title, search.series];
  return pieces.filter(Boolean).join(' · ');
}
function renderSaved() {
  $('#saved-count').textContent = String(savedSearches.length);
  $('#export-saved').disabled = !savedSearches.length;
  const box = $('#saved-list');
  box.replaceChildren();
  if (!savedSearches.length) {
    const empty = node('div', 'empty-shelf');
    const symbol = node('span'); symbol.append(icon('save'));
    const text = node('div'); text.append(node('strong', '', 'Keep a good search for another day.'), node('p', '', 'Build a search and choose Save search. Your shelf will be waiting here.'));
    empty.append(symbol, text); box.append(empty);
  }
  for (const entry of savedSearches) {
    const card = node('article', 'saved-card');
    const heading = node('div', 'saved-card-heading');
    heading.append(node('h3', '', entry.name), icon('save'));
    const description = node('p', 'saved-description', searchDescription(entry.state));
    const actions = node('div', 'saved-card-actions');
    const edit = button('Load search', 'text-button', () => {
      notice(''); setState(entry.state, { scroll: true }); toast('Loaded “' + entry.name + '”.');
    }, 'sliders');
    const open = node('a', '', 'Search Amazon');
    open.href = buildAmazonUrl(entry.state); open.target = '_blank'; open.rel = 'noopener noreferrer';
    const remove = button('', 'icon-button', () => {
      savedSearches = savedSearches.filter(item => item.id !== entry.id);
      writeStorage(SAVED_SEARCHES_KEY, savedSearches); renderSaved(); toast('Removed “' + entry.name + '”.');
    }, 'trash');
    remove.setAttribute('aria-label', 'Delete saved search ' + entry.name);
    actions.append(edit, open, remove); card.append(heading, description, actions); box.append(card);
  }
  renderStorageMessage();
}
function openSaveDialog() {
  if (!currentUrl) return;
  if (savedSearches.length >= 100) { toast('Your shelf holds 100 searches. Export a backup and remove a search to make space.'); return; }
  $('#save-name').value = (state.author || state.title || state.series || state.keywords || ((state.language ? state.language + ' · ' : '') + (getCategory(state.category)?.label || 'Custom search'))).slice(0, 80);
  $('#save-dialog').showModal();
  $('#save-name').select();
}
function downloadJSON(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = node('a'); anchor.href = url; anchor.download = filename;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('#search-form').addEventListener('input', onFormInput);
$('#search-form').addEventListener('change', event => { if (event.target.matches('select,input[type="radio"],input[type="month"]')) onFormInput(event); });
$('#search-form').addEventListener('submit', event => { event.preventDefault(); if (currentUrl) window.open(currentUrl, '_blank', 'noopener,noreferrer'); });
$('#search-form').addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches('input:not([type="radio"])')) {
    event.preventDefault();
    $('#search-form').requestSubmit();
  }
});
$('#sort').addEventListener('change', () => { state.sort = $('#sort').value; renderQuery(); updateSharedLocation(); });
$('#category-search').addEventListener('input', renderCategoryTree);
$$('[data-category-group]').forEach(el => el.addEventListener('click', () => { categoryGroup = el.dataset.categoryGroup; $('#category-search').value = ''; renderCategoryTree(); }));
$('#clear-category').addEventListener('click', () => chooseCategory(ROOT_CATEGORY));
$('#reset-button').addEventListener('click', () => {
  $('#category-search').value = ''; notice(''); setState(DEFAULT_STATE); toast('Search reset. Your saved searches are still here.');
});
$('#clear-imported').addEventListener('click', () => { setState({ ...state, extraRefinements: [], extraParams: [] }); toast('Additional filters removed.'); });
for (const id of ['about-button', 'category-help', 'mapping-info']) document.getElementById(id).addEventListener('click', openAbout);
$$('[data-close-dialog]').forEach(el => el.addEventListener('click', () => el.closest('dialog').close()));
$$('dialog').forEach(dialog => dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
}));
$('#copy-amazon').addEventListener('click', () => { if (currentUrl) copyText(currentUrl, 'Amazon search link copied.'); });
$('#share-search').addEventListener('click', () => {
  if (!currentUrl) return;
  const url = new URL(location.href); url.search = ''; url.hash = encodeShareState(state).slice(1);
  copyText(url.href, 'Shareable search copied. It opens these exact settings.');
});
$('#save-search').addEventListener('click', openSaveDialog);
$('#save-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('#save-name').value.trim();
  if (!name || !currentUrl || savedSearches.length >= 100) return;
  savedSearches.unshift({ id: newId(), name: name.slice(0, 80), state: normalizeState(state) });
  const persistent = writeStorage(SAVED_SEARCHES_KEY, savedSearches);
  renderSaved(); $('#save-dialog').close();
  toast(persistent ? '“' + name + '” saved to your shelf.' : 'Saved for this visit. Export a backup to keep it.');
});
$('#import-button').addEventListener('click', () => { $('#import-error').hidden = true; $('#import-url').value = ''; $('#import-dialog').showModal(); $('#import-url').focus(); });
$('#import-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const result = parseAmazonUrl($('#import-url').value.trim());
    setState(result.state);
    if (result.state.extraParams.length || result.state.extraRefinements.length) $('#custom-options').open = true;
    notice(result.warnings.join(' ')); $('#import-dialog').close(); toast('Amazon search imported.');
  } catch (error) { $('#import-error').textContent = error.message; $('#import-error').hidden = false; }
});
const PRESETS = {
  fantasy: { catalog: 'ku', language: 'English', category: '647907031' },
  wight: { catalog: 'ku', author: 'wight' },
  scifi: { catalog: 'ku', language: 'English', category: '647926031', sort: 'date-desc-rank' },
  classics: { catalog: 'free', language: 'English', keywords: 'classics' },
};
$$('[data-preset]').forEach(el => el.addEventListener('click', () => {
  notice(''); $('#category-search').value = ''; setState({ ...DEFAULT_STATE, ...PRESETS[el.dataset.preset] }, { scroll: innerWidth < 780 });
  toast('Starting point loaded. Make it your own.');
}));
$('#export-saved').addEventListener('click', () => {
  downloadJSON({ app: 'kindle-finder', version: 1, searches: savedSearches }, 'kindle-finder-searches.json');
  toast('Search backup downloaded.');
});
$('#import-saved').addEventListener('click', () => $('#saved-file').click());
$('#saved-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 2000000) throw new Error('Choose a search backup smaller than 2 MB.');
    const backup = JSON.parse(await file.text());
    if (!backup || backup.app !== 'kindle-finder' || backup.version !== 1 || !Array.isArray(backup.searches) || backup.searches.length > 100) throw new Error('Choose a version 1 Kindle Finder search backup with at most 100 searches.');
    if (!backup.searches.every(isSavedRecord)) throw new Error('The backup contains an invalid search. Nothing was imported.');
    const known = new Set(savedSearches.map(entry => entry.name + '\n' + encodeShareState(entry.state)));
    const additions = [];
    for (const item of backup.searches) {
      const key = item.name.trim() + '\n' + encodeShareState(item.state);
      if (!known.has(key)) { additions.push({ ...sanitizeSavedRecord(item), id: newId() }); known.add(key); }
    }
    if (savedSearches.length + additions.length > 100) throw new Error('This would exceed 100 saved searches. Remove some searches first; nothing was imported.');
    savedSearches = [...additions, ...savedSearches];
    const persistent = writeStorage(SAVED_SEARCHES_KEY, savedSearches); renderSaved();
    toast(additions.length + ' ' + (additions.length === 1 ? 'search' : 'searches') + ' imported.' + (persistent ? '' : ' Export a backup before leaving.'));
  } catch (error) { notice(error.message || 'This file could not be imported.'); }
});
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#search=')) return;
  const restored = decodeShareState(location.hash);
  if (restored) { notice(''); setState(restored); toast('Shared search loaded.'); }
  else notice('This shared search is invalid or from an unsupported version. Your current settings were kept.');
});

setState(state);
renderSaved();
if (location.hash.startsWith('#search=') && !shared) notice('This shared search could not be loaded. The default search is shown.');
if (shared) toast('Shared search loaded.');
