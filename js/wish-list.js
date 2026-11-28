import { createSubmissionGuard, sendFormSubmit } from './form-submit.js';

const form = document.getElementById('reformaForm');
const contact = document.getElementById('wish-contact');
const email = document.getElementById('client-email');
const phone = document.getElementById('client-phone');
const button = form.querySelector('button[type="submit"]');
const status = document.getElementById('wish-status');
const guard = createSubmissionGuard();

contact.addEventListener('change', () => {
  const byEmail = contact.value === 'Email';
  email.disabled = document.getElementById('wish-email').hidden = !byEmail;
  phone.disabled = document.getElementById('wish-phone').hidden = byEmail;
  email.required = byEmail;
  phone.required = !byEmail;
});
const categories = new Map([
  ['painting', 'painting'], ['Flooring', 'flooring'], ['Handyman / Repair', 'repairs'],
  ['Decks & Porches', 'decks'], ['Kitchen Remodeling', 'kitchens'], ['Bathroom Remodeling', 'bathrooms'],
  ['Basement Remodeling', 'renovations'], ['Full Renovation', 'renovations']
]);
const campaignProjects = new Map([
  ['painting', 'painting'],
  ['flooring', 'Flooring'],
  ['repairs', 'Handyman / Repair'],
  ['decks', 'Decks & Porches'],
  ['kitchen', 'Kitchen Remodeling'],
  ['bathroom', 'Bathroom Remodeling']
]);
const service = new URLSearchParams(window.location.search).get('service');
if (campaignProjects.has(service)) {
  form.elements.Service.value = campaignProjects.get(service);
}

window.bentosLeadCategory = wishForm => categories.get(wishForm.elements.Service.value) || 'other';

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!guard.begin()) return;
  button.disabled = true;
  status.textContent = 'Sending your wish list…';
  window.bentosTrack?.('estimate_form_attempt');
  try {
    const response = await sendFormSubmit(form.action, new FormData(form));
    if (response.status === 201) window.bentosTrackQuote?.(form);
    status.textContent = 'Your wish list was received. We’ll be in touch about your project.';
    status.focus();
    form.reset();
    contact.dispatchEvent(new Event('change'));
  } catch {
    window.bentosTrack?.('estimate_form_error', {error_type:'delivery'});
    status.textContent = 'We couldn’t confirm delivery. Your entries are still here. Try again or call (678) 571-7028.';
    status.focus();
    guard.finish();
    button.disabled = false;
  }
});
