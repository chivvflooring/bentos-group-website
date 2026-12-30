import {MAX_PHOTOS,MAX_ORIGINAL_BYTES,MAX_TOTAL_BYTES,preparePhoto} from './repair-photos.js';
import {contactErrors,addRemoveButton} from './contact-rules.js';
import {services,estimate} from './punch-pricing.js';
const form=document.querySelector('#repair-form'),container=document.querySelector('#services'),status=document.querySelector('#status'),photoInput=document.querySelector('#repair-photos');
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
for(const s of services){const card=document.createElement('article');card.className='service';card.innerHTML=`<label><input type="checkbox" value="${s.id}">${s.name}</label><p>${s.description}</p><p><b>${s.min?`${money(s.min)}–${money(s.max)} / ${s.unit} · labor reference`:'Photo review for pricing'}</b></p><label>Quantity ${s.unit?`(${s.unit})`:''}<input class="quantity" type="number" min="1" max="10000" step="1" value="1" aria-label="${s.name} quantity" disabled></label>`;container.append(card);}
function items(){return [...container.querySelectorAll('.service')].filter(c=>c.querySelector('[type=checkbox]').checked).map(c=>({id:c.querySelector('[type=checkbox]').value,quantity:Number(c.querySelector('[type=number]').value)}));}
function update(){for(const c of container.children)c.querySelector('[type=number]').disabled=!c.querySelector('[type=checkbox]').checked;const selected=items(),list=document.querySelector('#selected-list');list.replaceChildren();for(const i of selected){const p=document.createElement('p');p.textContent=`${services.find(s=>s.id===i.id).name} × ${i.quantity}`;list.append(p);}if(!selected.length)list.textContent='Select a repair to get started.';try{const e=estimate(selected);document.querySelector('#total').textContent=selected.length?`${e.low?`${money(e.low)}–${money(e.high)} reference labor`:''}${e.review?` · ${e.review} item(s) need review`:''}`:'';}catch{document.querySelector('#total').textContent='Enter a quantity from 1 to 10,000.';}}
container.addEventListener('input',update);
const params=new URLSearchParams(location.search);const interest=params.get('service');if(services.some(s=>s.id===interest)){container.querySelector(`input[value="${interest}"]`).checked=true;update();}

const photoStatus = document.querySelector('#photo-status');
const clearPhotos = document.querySelector('#clear-photos');
const preview = document.querySelector('#photo-preview');
const button = form.querySelector('button[type=submit]');
const contactHelp = document.querySelector('#contact-help');
let photos = [];
let previewUrls = [];
let selection = 0;
let photoWork = Promise.resolve();
let sending = false;

// iPhones convert HEIC to JPEG by themselves when only standard types are requested.
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (ios) photoInput.accept = 'image/jpeg,image/png,image/webp';
form.noValidate = true;
let photoNote = '';

// Photos are resized on the device. One unreadable photo never blocks the request.
async function readPhotos() {
  const revision = ++selection;
  const files = [...photoInput.files];
  previewUrls.forEach(url => URL.revokeObjectURL(url));
  previewUrls = [];
  preview.replaceChildren();
  photos = [];
  photoNote = '';
  photoStatus.textContent = '';
  clearPhotos.hidden = !files.length;
  if (!files.length) return;
  const ready = [], problems = [];
  let total = 0;
  for (const [index, file] of files.entries()) {
    const label = `Photo ${index + 1}${file.name ? ` (${file.name.slice(0, 40)})` : ''}`;
    if (index >= MAX_PHOTOS) { problems.push(`${label}: only ${MAX_PHOTOS} photos fit`); continue; }
    photoStatus.textContent = `Getting photo ${index + 1} of ${Math.min(files.length, MAX_PHOTOS)} ready…`;
    if (file.size > MAX_ORIGINAL_BYTES) { problems.push(`${label}: file is too large`); continue; }
    try {
      const photo = await preparePhoto(file);
      if (revision !== selection) return;
      if (total + photo.size > MAX_TOTAL_BYTES) { problems.push(`${label}: too large with the others`); continue; }
      total += photo.size;
      ready.push({ photo, label });
    } catch {
      if (revision !== selection) return;
      problems.push(`${label}: this device could not open it`);
    }
  }
  photos = ready.map(({ photo }) => photo);
  photoNote = problems.join('; ');
  for (const { photo, label } of ready) {
    const image = document.createElement('img');
    image.src = URL.createObjectURL(photo);
    previewUrls.push(image.src);
    image.alt = label;
    preview.append(image);
  }
  photoStatus.textContent = `${ready.length} ${ready.length === 1 ? 'photo is' : 'photos are'} ready.` +
    (problems.length ? ` Not attached: ${photoNote}. You can still send your list and text us those photos at (678) 571-7028.` : '');
}
// If the customer changes the photos while we wait, wait for the new choice too.
async function photosReady() {
  let work;
  do { work = photoWork; await work; } while (work !== photoWork);
}
function clearContactErrors() {
  form.querySelectorAll('.remove-contact, .contact-error').forEach(element => element.remove());
  for (const name of ['name', 'zip', 'phone', 'email']) form.elements[name].removeAttribute('aria-invalid');
}
function showContactError([name, message, optional]) {
  const input = form.elements[name];
  const note = document.createElement('span');
  note.className = 'contact-error';
  note.setAttribute('role', 'alert');
  note.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.after(note);
  if (optional) addRemoveButton(input, name, text => {
    clearContactErrors(); status.dataset.error = 'false'; status.textContent = text; button.focus();
  });
}
function offerWithoutPhotos() {
  if (!photos.length || document.querySelector('#send-without-photos')) return;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.id = 'send-without-photos';
  retry.textContent = 'Send without photos';
  retry.addEventListener('click', () => {
    const count = photos.length;
    photoInput.value = '';
    photoWork = readPhotos();
    photoNote = `${count} left out because sending with photos did not work`;
    retry.remove();
    form.requestSubmit();
  });
  status.after(retry);
}
photoInput.addEventListener('change', () => { photoWork = readPhotos(); });
clearPhotos.addEventListener('click', () => { photoInput.value = ''; photoWork = readPhotos(); photoInput.focus(); });

form.elements.contactMethod.addEventListener('change', event => {
  clearContactErrors();
  contactHelp.textContent = event.target.value === 'Email' ? 'Email is required. Phone is optional.'
    : event.target.value === 'No preference' ? 'Phone or email. One is enough.' : 'Phone is required. Email is optional.';
});

const encode = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve({ content: reader.result.split(',')[1] });
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  const selected = items();
  status.dataset.error = 'true';
  if (!selected.length) { status.textContent = 'Choose at least one repair.'; return; }
  try { estimate(selected); } catch { status.textContent = 'Check your repair quantities.'; return; }
  clearContactErrors();
  const errors = [];
  if (form.elements.name.value.trim().length < 2) errors.push(['name', 'Please enter your name.']);
  errors.push(...contactErrors(form.elements.contactMethod.value, form.elements.phone.value.trim(), form.elements.email.value.trim()));
  if (!/^\d{5}(-\d{4})?$/.test(form.elements.zip.value.trim())) errors.push(['zip', 'Please enter the 5-digit ZIP of the property.']);
  if (errors.length) {
    errors.forEach(showContactError);
    status.textContent = `${errors[0][1]} Nothing you entered was lost.`;
    form.elements[errors[0][0]].focus();
    window.bentosTrack?.('estimate_form_error', { error_type: 'validation' });
    return;
  }

  sending = true;
  button.disabled = true;
  photoInput.disabled = clearPhotos.disabled = true;
  document.querySelector('#send-without-photos')?.remove();
  status.dataset.error = 'false';
  status.textContent = 'Sending your request…';
  let timer;
  try {
    await photosReady();
    const data = Object.fromEntries(new FormData(form));
    const attachments = await Promise.all(photos.map(encode));
    const controller = new AbortController();
    // Photos need longer on a slow connection: allow for about 40 KB a second.
    const photoBytes = photos.reduce((sum, photo) => sum + photo.size, 0);
    if (photos.length) status.textContent = 'Sending your request and photos. This can take a minute or two on a slow connection…';
    timer = setTimeout(() => controller.abort(), 25000 + photoBytes * 1.34 / 40);
    const response = await fetch('/.netlify/functions/punch-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, items: selected, photos: attachments, photoNote,
        details: document.querySelector('#details').value,
        campaign: (params.get('utm_campaign') || '').slice(0, 100),
        source: (params.get('utm_source') || '').slice(0, 100),
        interest: services.some(s => s.id === interest) ? interest : '' }),
      signal: controller.signal
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.ok) throw new Error(body.error || 'Delivery could not be confirmed.');
    status.textContent = 'Your request was accepted for delivery. We’ll review the scope and contact you to confirm pricing. No work is booked yet.';
    button.textContent = 'Request sent';
    if (response.status !== 202) {
      window.bentosTrackAccepted?.('punch_list_submitted', { name: data.name, lead: body.lead, lead_service: 'punch_list' });
    }
  } catch (error) {
    window.bentosTrack?.('estimate_form_error', { error_type: 'delivery' });
    status.dataset.error = 'true';
    const message = error.name === 'AbortError' ? 'We could not confirm your request in time. You can try again; the same request will not be sent twice.'
      : error instanceof TypeError ? 'We could not connect. Check your connection and try again, or call (678) 571-7028.' : error.message;
    status.textContent = `${message} Your entries are still here.`;
    button.disabled = false;
    photoInput.disabled = clearPhotos.disabled = false;
    offerWithoutPhotos();
    sending = false;
  } finally {
    clearTimeout(timer);
  }
});
