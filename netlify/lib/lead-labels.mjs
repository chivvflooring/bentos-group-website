import { ownerEmail } from './lead-delivery.mjs';

// Google searches in Georgia bring real homeowners; the form also attracts sales
// pitches. Nothing uncertain is discarded: the label only helps the owner reply
// to local requests first. A link in the name or city is almost always spam, so it is
// labelled, never dropped while telling the visitor that it was delivered.
// The label uses only the city or ZIP the customer entered, never the page visited.
export const LINK = /https?:|www\.|<a\b/i;
const GA_PLACES = /\b(alpharetta|roswell|johns creek|milton|cumming|forsyth|sandy springs|dunwoody|buckhead|atlanta|brookhaven|marietta|woodstock|acworth|canton|kennesaw|suwanee|duluth|norcross|buford|dawsonville|ga|georgia)\b/i;
const GA_ZIP = /\b(30\d{3}|31\d{3}|398\d{2}|399\d{2})\b/;

export function isLinkSpam(name, location) {
  return LINK.test(name) || LINK.test(location);
}

export function leadLabel(location) {
  if (GA_PLACES.test(location) || GA_ZIP.test(location)) return 'LOCAL';
  return /\b\d{5}\b/.test(location) ? 'OUT OF AREA?' : 'CHECK CITY';
}

// Labelled owner checks must never be counted as customers.
export function isOwnerTest(name, email) {
  const label = name.replace(/[—–-]+/g, ' ').replace(/\s+/g, ' ').toUpperCase();
  return label.startsWith('SYSTEM TEST NOT A CUSTOMER') && email === ownerEmail;
}

export function subjectLabel(name, location, email) {
  if (isOwnerTest(name, email)) return `[TEST] [${leadLabel(location)}]`;
  return isLinkSpam(name, location) ? '[POSSIBLE SPAM]' : `[${leadLabel(location)}]`;
}
