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
export function isOwnerTest(name) {
  return name.replace(/[—–-]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase().startsWith('SYSTEM TEST NOT A CUSTOMER');
}

// Phrases businesses use when selling to us, which homeowners do not use. A plain
// link is not enough: customers often share a listing or an inspiration photo.
const PITCH = /<a\b|\bseo\b|\bback ?links?\b|\bguest post|\blink building\b|search engine optimi[sz]ation|\brank(?:ing)? (?:your|higher|on google)\b|\bdigital marketing\b|\blead generation\b|\b(?:qualified|exclusive) leads\b|\bmore (?:leads|customers|clients) (?:for|to) your\b|\bgrow your (?:business|company)\b|\bsocial media (?:marketing|management)\b|\bvirtual assistants?\b|\bbusiness (?:loans?|funding)\b|\bmerchant cash\b|\bwhite[ -]label\b|\b(?:takeoff|estimating) services?\b/i;

// 'new' means nothing suspicious was found. It does not mean the lead is qualified.
export function leadStatus(name, location, message = '') {
  if (isOwnerTest(name)) return 'test';
  return isLinkSpam(name, location) || PITCH.test(message) ? 'review' : 'new';
}

export function subjectLabel(name, location, message = '') {
  if (isOwnerTest(name)) return `[TEST] [${leadLabel(location)}]`;
  if (isLinkSpam(name, location)) return '[POSSIBLE SPAM]';
  return PITCH.test(message) ? '[POSSIBLE SALES PITCH]' : `[${leadLabel(location)}]`;
}
