/**
 * Guesses the business details from the owner's one line ("Home bakery making custom cakes in Chennai"), so the
 * describe form fills itself and the owner only checks it. Words in English, Tamil and Hindi (also as typed in
 * English letters). A guess never overwrites what the owner typed.
 */

// Most specific first: "home bakery" is a café & bakery, not a home business; "saree" is a boutique.
const TYPES: [string, RegExp][] = [
  ['jewellery', /jewel|jewelry|\bgold\b|\bsilver\b|necklace|bangle|earring|நகை|ज्वेलरी|गहने|nagai/i],
  ['cafe', /bake|bakery|cake|cookie|brownie|pastr|café|cafe|coffee|bread|கேக்|பேக்கரி|केक|बेकरी/i],
  ['restaurant', /restaurant|hotel|biryani|food|tiffin|catering|\bmess\b|dhaba|kitchen|meals|உணவு|ஹோட்டல்|खाना|रेस्टोरेंट/i],
  ['salon', /salon|parlou?r|beauty|makeup|bridal|\bspa\b|\bhair|mehendi|mehndi|\bnails?\b|அழகு|பார்லர்|ब्यूटी|पार्लर|सैलून/i],
  ['boutique', /saree|sari|boutique|dress|kurti|blouse|lehenga|fashion|clothes|clothing|garment|tailor|silk|cotton|புடவை|சேலை|साड़ी|बुटीक|कपड़े/i],
  ['auto', /bike|\bcars?\b|garage|mechanic|service centre|service center|two.?wheeler|பைக்|बाइक|गाड़ी/i],
  ['electronics', /mobile|phone|electronic|laptop|computer|gadget|repair|tv\b|மொபைல்|मोबाइल/i],
  ['events', /photograph|photo studio|wedding|event|decorat|camera|போட்டோ|फ़ोटो|फोटो|इवेंट/i],
  ['furniture', /furniture|sofa|\bbeds?\b|decor|interior|carpent|ஃபர்னிச்சர்|फ़र्नीचर|फर्नीचर/i],
  ['grocery', /grocery|groceries|supermarket|kirana|provision|vegetable|fruit|மளிகை|किराना/i],
  ['fitness', /gym|fitness|yoga|zumba|workout|trainer|உடற்பயிற்சி|जिम|योग/i],
  ['classes', /\bclass(es)?\b|tuition|coaching|academy|school|teach|course|music|dance|வகுப்பு|ट्यूशन|कोचिंग|क्लास/i],
  ['travel', /travel|tour|trip|taxi|\bcabs?\b|holiday|பயண|यात्रा|टूर/i],
  ['home_insta', /handmade|home.?made|candle|resin|crochet|gift|hamper|craft|pickle|soap|கையால்|हाथ से/i],
  ['retail', /shop|store|mart|retail|sell|கடை|दुकान/i],
]

/** The business type key, or '' when nothing matches. */
export function guessType(line: string): string {
  return TYPES.find(([, re]) => re.test(line))?.[0] ?? ''
}

const tidy = (v: string) => v.replace(/[.,!।]+$/, '').trim()
const cap = (v: string) => v.replace(/\b\p{Ll}/gu, (c) => c.toUpperCase())

const STATE = /^(?:india|tamil ?nadu|tn|kerala|karnataka|andhra( pradesh)?|telangana|maharashtra|gujarat|rajasthan|punjab|haryana|uttar pradesh|up|madhya pradesh|mp|west bengal|bihar|odisha|assam)$/i
const PLACE_END = /\b(?:in|at|near|from)\s+([\p{L}][\p{L} .,'-]{1,50}?)\s*[.!]?\s*$/iu

/** "... in Chennai", "... near Anna Nagar, Madurai", "... from Karur" (English), "சென்னையில்" is left to the owner. */
export function guessCity(line: string): string {
  const m = line.match(PLACE_END)
  if (!m) return ''
  // "Anna Nagar, Madurai" -> "Madurai"; "Karur, Tamil Nadu" -> "Karur"
  const parts = m[1].split(',').map(tidy).filter(Boolean).filter((p) => !STATE.test(p))
  const city = parts[parts.length - 1] ?? ''
  return city.split(/\s+/).length <= 4 ? cap(city) : ''
}

/** "I sell handmade silk sarees in Karur" -> "handmade silk sarees"; "Home bakery making custom cakes" -> "custom cakes". */
export function guessProducts(line: string): string {
  if (/[^\u0000-\u024F]/.test(line)) return ''  // Tamil or Hindi script: the owner types the products
  let s = line.replace(PLACE_END, '').trim()
  const m = s.match(/\b(?:sell|selling|sells|make|making|makes|offer|offering|offers|do|doing|provide|providing|run|running)\s+(.+)$/i)
  if (m) s = m[1]
  else if (/^(?:i|we)\b/i.test(s)) return ''
  s = tidy(s.replace(/^(?:a|an|the|my|our)\s+/i, ''))
  return s.length >= 3 && s.length <= 80 && /[\p{L}]/u.test(s) ? s : ''
}
