# Amazon.de filter mappings

Checked: **1 December 2026**. This app constructs Amazon search URLs. It does not retrieve books, prices, subscription eligibility, or result counts.

## Evidence and limits

The baseline is the user-supplied [Kindle+ author search](https://www.amazon.de/s?i=digital-text&rh=n%3A530886031%2Cp_n_feature_nineteen_browse-bin%3A4787284031%2Cp_27%3Awight&s=relevancerank). The app reproduces that URL exactly for its corresponding settings.

Additional mappings were observed in the HTML and HTTP 302 responses of [Jungle Search’s German Kindle form](https://www.jungle-search.com/DE/kindle). Its form sends a GET request to `/DE/search`, which redirects to Amazon. This establishes what that service emits; it does not establish that Amazon still honors every legacy parameter.

Direct requests to Amazon.de search, category, advanced-search, Prime Reading, and Kindle Unlimited pages returned HTTP 503 or retrieval errors during verification. Current result behavior could not be independently checked. The public page and source data therefore identify these legacy mappings rather than promising exact filtering.

Amazon documents browse nodes and their hierarchy in its [GetBrowseNodes reference](https://partnernet.amazon.de/creatorsapi/docs/en-us/api-reference/operations/get-browse-nodes). That API documentation explains the category model; it does not document these storefront URL parameters as a stable interface.

## Search fields

| Field | Mapping | Evidence |
| --- | --- | --- |
| Store index | `i=digital-text` | Supplied URL and inspected form |
| Root category | `rh=n:530886031` | Supplied URL; form emits `node=530886031` |
| Kindle+ / Kindle Unlimited | `rh=p_n_feature_nineteen_browse-bin:4787284031` | Supplied URL and inspected form |
| Author | `rh=p_27:AUTHOR` | Supplied URL |
| Author fallback | `field-author=AUTHOR` | Inspected form |
| Keywords | `k=WORDS` | Normal storefront query convention; form emits `field-keywords=WORDS` |
| Title | `field-title=TITLE` | Inspected form |
| Series | `field-collection=SERIES` | Inspected form |
| Publisher | `field-publisher=PUBLISHER` | Inspected form |
| Book language | `rh=p_20:English` or another listed language | Inspected form |
| Minimum stars | `rh=p_72:4-` for four stars and up | Inspected form; analogous values `1-` through `5-` offered |
| Price | `rh=p_36:MIN-MAX` in euro cents | Redirect observations: €1.99–€4.99 becomes `199-499` |
| Zero-euro price request | `rh=p_36:0-0` | Redirect observation; Amazon determines actual prices |
| Date comparison | `rh=p_46:After`, `p_46:before`, or `p_46:During` | Exact case from inspected form and redirects |
| Publication month | `rh=p_45:MONTH` | Inspected form; numeric month 1–12 |
| Publication year | `rh=p_47:YEAR` | Inspected form |

The generator keeps `p_27` for exact baseline reproduction. Authors containing refinement delimiters use `field-author` so the name cannot introduce another `rh` refinement. All URL parameters are encoded.

Jungle Search dropped the price filter entirely when either price boundary was missing. The app requires explicit bounds instead of copying that silent failure. Subscription access and a €0 purchase-price request are different searches; the generated link does not establish eligibility or price for any book.

The inspected language options are English, French, German, Spanish, Portuguese, Japanese, Italian, Chinese, Russian, and Dutch. These describe book language, not the language of Amazon’s interface.

The six sort choices observed were `relevancerank`, `featured-rank`, `price-asc-rank`, `price-desc-rank`, `review-rank`, and `date-desc-rank`. The app uses `s=`, following the supplied URL; Jungle Search emitted `sort=`. No German-store bestseller sort was independently established.

Other observed legacy refinements, not required as dedicated controls, were Whispersync for Voice (`p_n_feature_three_browse-bin:4824718031`) and Word Wise (`p_n_special_occasion_browse-bin:5382144031`). A Prime Reading refinement was **not established and has not been guessed**. Imported refinements retain their raw meaning; unknown IDs are not relabeled as verified filters.

### Reproducible form observations

The GET request below returned the following `Location` header:

```text
https://www.jungle-search.com/DE/search?cat=530886031&type=kindle&kw=dragon&au=wight&ti=Cradle&se=Cradle&pu=Hidden+Gnome&la=English&cr=4-&ku=1&so=date-desc-rank

https://www.amazon.de/s?i=digital-text&node=530886031&rh=p_20:English,p_72:4-,p_n_feature_nineteen_browse-bin:4787284031&field-title=Cradle&field-collection=Cradle&field-author=wight&field-publisher=Hidden+Gnome&field-keywords=dragon&sort=date-desc-rank
```

Other captured redirects included `p_36:199-499` for `pr1=1.99&pr2=4.99`, `p_36:0-0` for `pr1=0&pr2=0`, and `p_46:before,p_45:12,p_47:2026` for `pd1=before&pd2=12&pd3=2026`.

## Archived category map

`public/assets/categories.mjs` stores IDs, English display labels, original labels, parent references, and a source URL for every record. Every category has `legacy: true`. The [root source](https://www.browsenodes.com/amazon.de/browseNodeLookup/530886031.html) and related pages were retrieved on 1 December 2026; their footer is dated 2019, and the underlying taxonomy’s exact update date is unknown. This is a useful starter hierarchy, not a complete or current Amazon category inventory.

Source pages for the included branches:

- [Kindle ebooks and main categories](https://www.browsenodes.com/amazon.de/browseNodeLookup/530886031.html)
- [Main fantasy and science fiction](https://www.browsenodes.com/amazon.de/browseNodeLookup/567119031.html)
- [Main fantasy subgenres](https://www.browsenodes.com/amazon.de/browseNodeLookup/620981031.html)
- [Main science-fiction subgenres](https://www.browsenodes.com/amazon.de/browseNodeLookup/620982031.html)
- [Legacy English ebooks and categories](https://www.browsenodes.com/amazon.de/browseNodeLookup/579956031.html)
- [Legacy English fantasy and science fiction](https://www.browsenodes.com/amazon.de/browseNodeLookup/579995031.html)
- [Legacy English fantasy](https://www.browsenodes.com/amazon.de/browseNodeLookup/647907031.html)
- [Legacy English science fiction](https://www.browsenodes.com/amazon.de/browseNodeLookup/647926031.html)

The main tree is a German-store taxonomy, not a German-language restriction. Use the book-language filter separately. The legacy English root is grouped below “All Kindle ebooks” for navigation; that grouping is not a claim about its current Amazon parent. Its historical hierarchy must not be reconstructed through the foreign-language node `567135031`, whose source now lists cross-language genres.

Node `647928031` (alternate history) appears under both English fantasy and English science fiction in the archived sources. The app lists it once under science fiction to avoid duplicate IDs. The archived English fantasy page supplies no other subgenre IDs; none have been invented.

## Maintaining the map

Open Amazon.de, select the desired filter, and inspect the resulting URL. Compare its `rh`, category, and field parameters with this file. Update mappings only from observed marketplace URLs, preserving source and verification notes. User-imported links and custom categories allow newly observed IDs to be used without a release. A valid generated URL is not proof that Amazon applied every requested filter.
