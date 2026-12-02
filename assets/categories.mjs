/**
 * Historical Amazon.de browse-node facts, retrieved 2026-12-01.
 * Sources describe an archived taxonomy; Amazon determines current results.
 * English display labels are translations of the source labels.
 */
const sourceFor = (id) => `https://www.browsenodes.com/amazon.de/browseNodeLookup/${id}.html`;

export const CATEGORY_SOURCE = Object.freeze({
  url: sourceFor('530886031'),
  checked: '2026-12-01',
  status: 'Archived category map; live availability is checked by Amazon.',
});

const children = (parent, entries) => entries.map(([id, label, originalLabel]) => ({
  id,
  label,
  parent,
  originalLabel,
  source: sourceFor(parent),
  legacy: true,
}));

export const CATEGORIES = Object.freeze([
  {
    id: '530886031', label: 'All Kindle ebooks', parent: null,
    originalLabel: 'Kindle eBooks', source: sourceFor('530886031'), legacy: true,
  },
  ...children('530886031', [
    ['567111031', 'Literature & Fiction', 'Belletristik'],
    ['567112031', 'Biographies & Memoirs', 'Biografien & Erinnerungen'],
    ['567113031', 'Business & Careers', 'Business & Karriere'],
    ['567114031', 'Investing & Money', 'Börse & Geld'],
    ['567115031', 'Comics & Manga', 'Comics & Mangas'],
    ['567116031', 'Computers & Internet', 'Computer & Internet'],
    ['611339031', 'Erotica', 'Erotik'],
    ['567117031', 'Spirituality', 'Esoterik'],
    ['567118031', 'Textbooks & Professional', 'Fachbücher'],
    ['567119031', 'Fantasy & Science Fiction', 'Fantasy & Science Fiction'],
    ['567120031', 'Film, Art & Culture', 'Film, Kunst & Kultur'],
    ['567121031', 'Hobbies, Home & Garden', 'Freizeit, Haus & Garten'],
    ['567122031', 'Gift Books', 'Geschenkbücher'],
    ['4931127031', 'Teen & Young Adult', 'Jugendbücher'],
    ['567124031', 'Children’s Books', 'Kinderbücher'],
    ['567125031', 'Food & Cooking', 'Kochen & Genießen'],
    ['567126031', 'Crime & Thrillers', 'Krimis & Thriller'],
    ['567127031', 'Education & Reference', 'Lernen & Nachschlagen'],
    ['610659031', 'Romance', 'Liebesromane'],
    ['567128031', 'Sheet Music', 'Musiknoten'],
    ['567129031', 'Science & Technology', 'Naturwissenschaften & Technik'],
    ['567130031', 'Politics & History', 'Politik & Geschichte'],
    ['567131031', 'Advice & Self-Help', 'Ratgeber'],
    ['567132031', 'Travel & Adventure', 'Reise & Abenteuer'],
    ['567133031', 'Religion & Faith', 'Religion & Glaube'],
    ['567134031', 'Sports & Fitness', 'Sport & Fitness'],
    ['567135031', 'Foreign-Language Ebooks', 'Fremdsprachige eBooks'],
  ]),
  ...children('567119031', [
    ['620981031', 'Fantasy', 'Fantasy'],
    ['620982031', 'Science Fiction', 'Science Fiction'],
    ['620983031', 'Vampire Fiction', 'Vampirromane'],
  ]),
  ...children('620981031', [
    ['8421127031', 'Epic Fantasy', 'Epen'],
    ['8421124031', 'Fantasy Anthologies', 'Fantasy-Anthologien'],
    ['8421129031', 'Historical Fantasy', 'Historisch'],
    ['8421133031', 'Myths & Legends', 'Mythen & Legenden'],
    ['8421139031', 'Paranormal Fantasy', 'Paranormal'],
    ['8421141031', 'Sword & Sorcery', 'Schwert & Magie'],
    ['8421131031', 'LGBTQ+ Fantasy', 'Schwul & Lesbisch'],
    ['8421142031', 'Urban Fantasy', 'Urban'],
    ['8421126031', 'Contemporary Fantasy', 'Zeitgenössisch'],
  ]),
  ...children('620982031', [
    ['8421143031', 'Science Fiction Adventure', 'Abenteuer'],
    ['8421146031', 'Alternate History', 'Alternative Weltgeschichte'],
    ['8421144031', 'Alien Encounters', 'Außerirdische Begegnungen'],
    ['8421148031', 'Cyberpunk', 'Cyberpunk'],
    ['8421149031', 'Dystopian Fiction', 'Dystopien'],
    ['8421150031', 'First Contact', 'Erstkontakt'],
    ['8421153031', 'Genetic Engineering', 'Gentechnik'],
    ['8421154031', 'High-Tech Science Fiction', 'High-Tech'],
    ['8421161031', 'Science Fiction Short Stories', 'Kurzgeschichten'],
    ['8421157031', 'Military Science Fiction', 'Militär'],
    ['8421160031', 'Post-Apocalyptic Fiction', 'Post-Apokalyptisch'],
    ['8421163031', 'Space Opera', 'Space Opera'],
    ['8421164031', 'Steampunk', 'Steampunk'],
    ['8421165031', 'Time Travel', 'Zeitreisen'],
    ['8421156031', 'Psychic & Supernatural', 'Übersinnliches & Hellseherisches'],
  ]),
  {
    id: '579956031', label: 'English ebooks', parent: '530886031',
    originalLabel: 'Englische eBooks', source: sourceFor('579956031'), legacy: true,
  },
  ...children('579956031', [
    ['580005031', 'Architecture, Technology & Engineering', 'Architektur, Technik & Ingenieurswesen'],
    ['579987031', 'Literature & Fiction', 'Belletristik'],
    ['579988031', 'Biographies & Memoirs', 'Biografien & Erinnerungen'],
    ['579989031', 'Business, Careers & Money', 'Business, Karriere & Geld'],
    ['579991031', 'Comics, Manga & Graphic Novels', 'Comics, Mangas & Graphic Novels'],
    ['579992031', 'Computers & Internet', 'Computer & Internet'],
    ['647555031', 'Parenting & Family', 'Eltern & Familie'],
    ['7200130031', 'Erotica', 'Erotik'],
    ['579994031', 'Textbooks & Professional', 'Fachbücher'],
    ['579995031', 'Fantasy & Science Fiction', 'Fantasy & Science Fiction'],
    ['579997031', 'Hobbies, Home & Garden', 'Freizeit, Haus & Garten'],
    ['580006031', 'History', 'Geschichte'],
    ['579993031', 'Health, Mind & Body', 'Gesundheit, Geist & Körper'],
    ['580000031', 'Children’s & Young Adult', 'Kinder- & Jugendbücher'],
    ['580001031', 'Food & Cooking', 'Kochen & Genießen'],
    ['580002031', 'Crime & Thrillers', 'Krimis & Thriller'],
    ['645767031', 'Art & Photography', 'Kunst & Fotografie'],
    ['580003031', 'Education & Reference', 'Lernen & Nachschlagen'],
    ['647895031', 'Romance', 'Liebesromane & -erzählungen'],
    ['647239031', 'Medicine', 'Medizin'],
    ['648089031', 'Sheet Music', 'Musiknoten'],
    ['647532031', 'Outdoors, Environment & Nature', 'Outdoor, Umwelt & Natur'],
    ['647063031', 'Law', 'Recht'],
    ['580008031', 'Travel & Adventure', 'Reise & Abenteuer'],
    ['580009031', 'Religion & Spirituality', 'Religion & Esoterik'],
    ['647376031', 'Nonfiction', 'Sachbücher'],
    ['646608031', 'LGBTQ+ Books', 'Schwul & Lesbisch'],
    ['580010031', 'Sports & Fitness', 'Sport & Fitness'],
    ['579996031', 'Entertainment & Culture', 'Unterhaltung & Kultur'],
  ]),
  ...children('579995031', [
    ['647907031', 'Fantasy', 'Fantasy'],
    ['647925031', 'Media', 'Medien'],
    ['647926031', 'Science Fiction', 'Science Fiction'],
    ['647918031', 'Games', 'Spiele'],
  ]),
  ...children('647926031', [
    ['647927031', 'Science Fiction Adventure', 'Abenteuer'],
    ['647928031', 'Alternate History', 'Alternative Weltgeschichte'],
    ['647929031', 'Science Fiction Anthologies', 'Anthologien'],
    ['647931031', 'History & Criticism', 'Geschichte & Kritik'],
    ['646266031', 'Graphic Novels', 'Graphic Novels'],
    ['647930031', 'High-Tech Science Fiction', 'High-Tech'],
    ['647933031', 'Science Fiction Short Stories', 'Kurzgeschichten'],
    ['647932031', 'Series', 'Serien'],
    ['647934031', 'Space Opera', 'Space Opera'],
  ]),
].map((category) => Object.freeze(category)));

const categoryById = new Map(CATEGORIES.map((category) => [category.id, category]));

export function getCategory(id) {
  return categoryById.get(String(id));
}

/** Ancestor objects in root-to-selection order; unknown IDs return []. */
export function getCategoryPath(id) {
  const path = [];
  let category = getCategory(id);
  while (category) {
    path.unshift(category);
    category = category.parent === null ? undefined : getCategory(category.parent);
  }
  return path;
}
