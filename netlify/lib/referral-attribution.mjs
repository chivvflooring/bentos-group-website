import { createHmac, randomBytes } from 'node:crypto';
import { campaignValue } from './lead-delivery.mjs';

export const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_content', 'utm_term'];

const codeKey = (secret, code) => 'referral-codes/' +
  createHmac('sha256', secret).update(code.toLowerCase()).digest('hex');

export async function issueReferral(store, secret, partnerId, now = new Date()) {
  const code = randomBytes(16).toString('hex');
  const result = await store.setJSON(codeKey(secret, code), {
    partnerId, issuedAt: now.toISOString()
  }, {onlyIfNew: true});
  if (!result.modified) throw new Error('Referral issuance conflict');
  return code;
}

export async function intakeAttribution(store, secret, raw, now = Date.now()) {
  const utm = Object.fromEntries(utmKeys.map(key => [key, campaignValue(raw[key])]).filter(([, value]) => value));
  const code = typeof raw.ref === 'string' && /^[a-f0-9]{32}$/i.test(raw.ref) ? raw.ref : '';
  const attribution = Object.keys(utm).length ? {utm} : {};
  if (!code || !store) return attribution;
  const record = await store.get(codeKey(secret, code), {type: 'json'});
  if (record && now - Date.parse(record.issuedAt) < 90 * 86_400_000) {
    attribution.referral = {partnerId: record.partnerId, status: 'pending_review'};
  }
  return attribution;
}
