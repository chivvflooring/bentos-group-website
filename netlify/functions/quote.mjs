import { contactErrors, validEmail } from '../../js/contact-rules.js';
import { ownerEmail, sendLead } from '../lib/lead-delivery.mjs';
import { LINK, leadStatus, subjectLabel } from '../lib/lead-labels.mjs';
export { isLinkSpam, isOwnerTest, leadLabel, leadStatus, subjectLabel } from '../lib/lead-labels.mjs';

const MAX_BODY_BYTES = 20_000;
// Photos are shrunk in the browser first; these limits keep requests well
// under Netlify's 6 MB function limit.
const MAX_PHOTO_BODY_BYTES = 4_600_000;
const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 3_400_000;
const ALLOWED_FIELDS = [
  'Name', 'Location', 'Phone', 'Email', 'Preferred Contact Method', 'Best Contact Time',
  'Customer Reported Discovery', 'Service', 'Square Footage', 'Project Description',
  'Estimated Budget', 'Timeline', 'Financing Interest', 'Flooring Interest',
  'Flooring Project Type', 'Existing Flooring', 'Flooring Rooms or Areas',
  'Flooring Stairs Included', 'Flooring Material Status', 'Project Stage',
  'Showroom Appointment Request', 'Preferred Showroom Date',
  'Preferred Showroom Time (America/New_York)', 'Showroom Alternative Times and Notes',
  'Custom Home Lot Status', 'Custom Home Plans Status', 'Custom Home Size Sq Ft',
  'Custom Home Budget Scope', 'Inquiry Source Page', 'Campaign Source', 'Campaign Tag',
  'Campaign Label', 'Link Source', 'Referring Website', 'Cabinet Style', 'Cabinet Series', 'Linear Feet'
];

function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}

function clean(value, max = 2_000) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
    : '';
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function parseBody(event) {
  const type = (event.headers?.['content-type'] || event.headers?.['Content-Type'] || '').split(';')[0];
  const limit = type === 'application/json' ? MAX_PHOTO_BODY_BYTES : MAX_BODY_BYTES;
  if (!event.body || Buffer.byteLength(event.body, 'utf8') > limit) {
    throw Object.assign(new Error('Invalid request size.'), { status: event.body ? 413 : 400 });
  }
  if (type === 'application/json') {
    try { return JSON.parse(event.body); }
    catch { throw Object.assign(new Error('Invalid JSON.'), { status: 400 }); }
  }
  if (type === 'application/x-www-form-urlencoded') {
    return Object.fromEntries(new URLSearchParams(event.body));
  }
  throw Object.assign(new Error('Unsupported request format.'), { status: 415 });
}

function photoAttachments(photos) {
  if (photos === undefined || photos === null) return [];
  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) {
    throw Object.assign(new Error('Please send up to 5 photos.'), { status: 400 });
  }
  let total = 0;
  return photos.map((photo, index) => {
    const content = typeof photo?.content === 'string' ? photo.content : '';
    if (!content || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) {
      throw Object.assign(new Error('One of the photos could not be read.'), { status: 400 });
    }
    const bytes = Buffer.from(content, 'base64');
    total += bytes.length;
    if (total > MAX_PHOTO_BYTES) throw Object.assign(new Error('Photos are too large.'), { status: 413 });
    let ext;
    if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) ext = 'jpg';
    else if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ext = 'png';
    else if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') ext = 'webp';
    else throw Object.assign(new Error('Please use JPG, PNG or WebP photos.'), { status: 400 });
    return { filename: `project-photo-${index + 1}.${ext}`, content };
  });
}

const NO_VISIT = 'No appointment requested';
const VISIT_UNCLEAR = 'Not requested. The customer entered visit details but did not choose a visit. Ask before arranging one.';

function submittedFields(data) {
  const values = { ...data };
  // Never tell the owner "no appointment" beside a requested date or time.
  const visitDetails = ['Preferred Showroom Date', 'Preferred Showroom Time (America/New_York)']
    .concat('Showroom Alternative Times and Notes').some(label => clean(data[label]));
  if (visitDetails && [NO_VISIT, ''].includes(clean(data['Showroom Appointment Request']))) {
    values['Showroom Appointment Request'] = VISIT_UNCLEAR;
  }
  return ALLOWED_FIELDS
    .map(label => [label, clean(values[label])])
    .filter(([, value]) => value);
}

export async function handler(event, _context, dependencies = {}) {
  if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed.' });

  let data;
  try { data = parseBody(event); }
  catch (error) { return response(error.status || 400, { error: error.message }); }

  // Do not reveal the honeypot to automated senders and never email its contents.
  if (clean(data._honey)) return response(202, { ok: true });

  const name = clean(data.Name, 120);
  const location = clean(data.Location, 160);
  const phone = clean(data.Phone, 60);
  const email = clean(data.Email, 254).toLowerCase();
  if (name.length < 2 || location.length < 2) {
    return response(400, { error: 'Please provide your name and the project city or ZIP.' });
  }
  // A mistake in an optional detail never loses a request that has a working one.
  const contactError = contactErrors(clean(data['Preferred Contact Method'], 40), phone, email).find(([, , optional]) => !optional);
  if (contactError) return response(400, { error: contactError[1] });

  const env = dependencies.env || process.env;
  if (!env.RESEND_API_KEY) {
    console.error('Quote notification is missing Resend configuration.');
    return response(503, { error: 'Quote delivery is temporarily unavailable.' });
  }

  let attachments;
  try { attachments = photoAttachments(data.photos); }
  catch (error) { return response(error.status || 400, { error: error.message }); }

  const fields = submittedFields(data);
  if (attachments.length) fields.push(['Photos', `${attachments.length} attached`]);
  const description = clean(data['Project Description']);
  const services = clean(data.Service, 300) || 'Project consultation';
  const subject = `${subjectLabel(name, location, description)} Website quote request — ${services.split('\n')[0].slice(0, 80)} — ${LINK.test(location) ? 'link in city field' : location}`;
  const text = [
    'New website quote request', '',
    ...fields.map(([label, value]) => `${label}: ${value}`), '',
    'Source: Bento’s Group estimate form'
  ].join('\n');
  const htmlRows = fields.map(([label, value]) =>
    `<tr><th align="left" style="padding:8px;border-bottom:1px solid #ddd">${escapeHtml(label)}</th>` +
    `<td style="padding:8px;border-bottom:1px solid #ddd;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`
  ).join('');

  const payload = {
    to: [ownerEmail],
    subject,
    text,
    html: `<h1>New website quote request</h1><table style="border-collapse:collapse">${htmlRows}</table><p>Source: Bento’s Group estimate form</p>`
  };
  if (validEmail(email)) payload.reply_to = email;
  if (attachments.length) payload.attachments = attachments;

  // The provider ignores an identical repeat within 24 hours, so a customer can
  // retry safely after a lost connection. Only a provider reference is success.
  let reference = '';
  try { reference = await sendLead('quote', payload, dependencies); }
  catch (error) { console.error('Quote notification could not be confirmed.', { message: error.message }); }
  if (!reference) return response(502, { error: 'Quote delivery is temporarily unavailable.' });

  console.info('Website quote notification accepted.', { service: services.slice(0, 100), hasEmail: Boolean(email), photos: attachments.length });
  return response(201, { ok: true, reference, lead: leadStatus(name, location, description) });
}
