import { createSubmissionGuard, sendFormSubmit, sendPhotoForm } from './form-submit.js';
import { MAX_PHOTOS, MAX_ORIGINAL_BYTES, preparePhoto, encodePhoto } from './repair-photos.js';

const form = document.getElementById('reformaForm');
const contact = document.getElementById('wish-contact');
const email = document.getElementById('client-email');
const phone = document.getElementById('client-phone');
const button = form.querySelector('button[type="submit"]');
const status = document.getElementById('wish-status');
const photoInput = document.getElementById('wish-photos');
const photoStatus = document.getElementById('wish-photo-status');
const clearPhotos = document.getElementById('wish-clear-photos');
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
  ['bathroom', 'Bathroom Remodeling'],
  ['basement', 'Basement Remodeling'],
  ['full-renovation', 'Full Renovation']
]);
const service = new URLSearchParams(window.location.search).get('service');
if (campaignProjects.has(service)) {
  form.elements.Service.value = campaignProjects.get(service);
}

window.bentosLeadCategory = wishForm => categories.get(wishForm.elements.Service.value) || 'other';

function checkPhotos() {
  const files = [...photoInput.files];
  const error = files.length > MAX_PHOTOS ? 'Choose up to 5 photos.'
    : files.some(file => file.size > MAX_ORIGINAL_BYTES) ? 'Choose photos under 20 MB each.' : '';
  photoInput.setCustomValidity(error);
  photoStatus.textContent = error || (files.length ? `${files.length} selected.` : '');
  clearPhotos.hidden = !files.length;
}
photoInput.addEventListener('change', checkPhotos);
clearPhotos.addEventListener('click', () => {
  photoInput.value = '';
  checkPhotos();
  photoInput.focus();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!guard.begin()) return;
  button.disabled = photoInput.disabled = clearPhotos.disabled = true;
  status.textContent = 'Sending your wish list…';
  window.bentosTrack?.('estimate_form_attempt');
  let photoError = '';
  try {
    const data = new FormData(form);
    const photos = [];
    try {
      for (const file of photoInput.files) {
        status.textContent = 'Preparing your photos…';
        photos.push(await encodePhoto(await preparePhoto(file)));
      }
    } catch {
      photoError = 'This device could not open a photo. Choose JPG or PNG, or remove the photos and submit.';
      throw new Error(photoError);
    }
    status.textContent = 'Sending your wish list…';
    const response = photos.length
      ? await sendPhotoForm(form.action, data, photos)
      : await sendFormSubmit(form.action, data);
    if (response.status === 201) window.bentosTrackQuote?.(form);
    status.textContent = 'Your wish list was received. We’ll be in touch about your project.';
    status.focus();
    form.reset();
    checkPhotos();
    contact.dispatchEvent(new Event('change'));
  } catch {
    window.bentosTrack?.('estimate_form_error', {error_type:'delivery'});
    status.textContent = photoError || 'We couldn’t confirm delivery. Your entries are still here. Try again or call (678) 571-7028.';
    status.focus();
    guard.finish();
    button.disabled = photoInput.disabled = clearPhotos.disabled = false;
  }
});
