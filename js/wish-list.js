import { createSubmissionGuard, sendFormSubmit } from './form-submit.js';

const form = document.getElementById('reformaForm');
const contact = document.getElementById('wish-contact');
const email = document.getElementById('client-email');
const phone = document.getElementById('client-phone');
const button = form.querySelector('button[type="submit"]');
const status = document.getElementById('wish-status');
const photoInput = document.getElementById('project-photos');
const guard = createSubmissionGuard();

contact.addEventListener('change', () => {
  const byEmail = contact.value === 'Email';
  email.disabled = document.getElementById('wish-email').hidden = !byEmail;
  phone.disabled = document.getElementById('wish-phone').hidden = byEmail;
  email.required = byEmail;
  phone.required = !byEmail;
});
const categories = new Map([
  ['painting', 'painting'], ['Flooring', 'flooring'], ['Handyman / Repair', 'other'],
  ['Decks & Porches', 'decks'], ['Kitchen Remodeling', 'kitchens'], ['Bathroom Remodeling', 'bathrooms'],
  ['Basement Remodeling', 'renovations'], ['Full Renovation', 'renovations']
]);
const campaignProjects = new Map([
  ['painting', 'painting'],
  ['flooring', 'Flooring'],
  ['repairs', 'Handyman / Repair'],
  ['decks', 'Decks & Porches'],
  ['kitchen', 'Kitchen Remodeling'],
  ['bathroom', 'Bathroom Remodeling'],
  ['basement', 'Basement Remodeling'],
  ['full-renovation', 'Full Renovation']
]);
const service = new URLSearchParams(window.location.search).get('service');
if (campaignProjects.has(service)) {
  form.elements.Service.value = campaignProjects.get(service);
}

window.bentosLeadCategory = wishForm => categories.get(wishForm.elements.Service.value) || 'other';

// Keep only simple public link labels so each request shows which email link brought it in.
const params = new URLSearchParams(window.location.search);
const linkLabels = ['source', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']
  .map(key => [key, params.getAll(key)])
  .filter(([, values]) => values.length === 1 && /^[a-z0-9_-]{1,40}$/i.test(values[0]))
  .map(([key, values]) => `${key}=${values[0]}`);
if (linkLabels.length) {
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'Link Source';
  input.value = linkLabels.join(', ');
  form.append(input);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!guard.begin()) return;
  button.disabled = photoInput.disabled = true;
  status.textContent = 'Sending your wish list…';
  window.bentosTrack?.('estimate_form_attempt');
  try {
    const data = new FormData(form);
    const photos = (await window.bentosQuotePhotos?.()) || [];
    const response = await sendFormSubmit(form.action, data, undefined, photos.length ? 60000 : undefined, photos);
    if (response.status === 201) window.bentosTrackQuote?.(form);
    form.reset();
    contact.dispatchEvent(new Event('change'));
    status.textContent = 'Your wish list was received. We’ll be in touch about your project.';
    status.focus();
  } catch {
    window.bentosTrack?.('estimate_form_error', {error_type:'delivery'});
    status.textContent = 'We couldn’t confirm delivery. Your entries are still here. Try again or call (678) 571-7028.';
    status.focus();
    guard.finish();
    button.disabled = photoInput.disabled = false;
  }
});
