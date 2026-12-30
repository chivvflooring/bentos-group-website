import {MAX_PHOTOS,MAX_ORIGINAL_BYTES,preparePhoto} from './repair-photos.js';
import {contactErrors} from './contact-rules.js';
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

// Photos are resized on the device. One unreadable photo never blocks the request.
async function readPhotos() {
  const revision = ++selection;
  const files = [...photoInput.files];
  previewUrls.forEach(url => URL.revokeObjectURL(url));
  previewUrls = [];
  preview.replaceChildren();
  photos = [];
  photoStatus.textContent = '';
  clearPhotos.hidden = !files.length;
  if (!files.length) return;
  photoStatus.textContent = 'Getting your photos ready…';
  const ready = [];
  let skipped = Math.max(0, files.length - MAX_PHOTOS);
  for (const file of files.slice(0, MAX_PHOTOS)) {
    try {
      if (file.size > MAX_ORIGINAL_BYTES) throw new Error('Too large');
      const photo = await preparePhoto(file);
      if (revision !== selection) return;
      ready.push(photo);
    } catch {
      if (revision !== selection) return;
      skipped++;
    }
  }
  photos = ready;
  for (const photo of photos) {
    const image = document.createElement('img');
    image.src = URL.createObjectURL(photo);
    previewUrls.push(image.src);
    image.alt = 'Selected repair photo';
    preview.append(image);
  }
  photoStatus.textContent = `${ready.length} ${ready.length === 1 ? 'photo is' : 'photos are'} ready.` +
    (skipped ? ` ${skipped} could not be added. You can still send your list and text us the rest at (678) 571-7028.` : '');
}
photoInput.addEventListener('change', () => { photoWork = readPhotos(); });
clearPhotos.addEventListener('click', () => { photoInput.value = ''; photoWork = readPhotos(); photoInput.focus(); });

form.elements.contactMethod.addEventListener('change', event => {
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
  const [contactError] = contactErrors(form.elements.contactMethod.value, form.elements.phone.value.trim(), form.elements.email.value.trim());
  if (contactError) {
    status.textContent = contactError[1];
    form.elements[contactError[0]].focus();
    window.bentosTrack?.('estimate_form_error', { error_type: 'validation' });
    return;
  }

  sending = true;
  button.disabled = true;
  status.dataset.error = 'false';
  status.textContent = 'Sending your request…';
  let timer;
  try {
    await photoWork;
    const data = Object.fromEntries(new FormData(form));
    const attachments = await Promise.all(photos.map(encode));
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), 25000);
    const response = await fetch('/.netlify/functions/punch-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, items: selected, photos: attachments,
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
      const ownerTest = /^SYSTEM TEST/i.test(data.name) && data.email.trim().toLowerCase() === 'charlesbgroup@gmail.com';
      window.bentosTrack?.(ownerTest ? 'punch_list_test_success' : 'punch_list_submitted', { lead_service: 'punch_list' });
    }
  } catch (error) {
    window.bentosTrack?.('estimate_form_error', { error_type: 'delivery' });
    status.dataset.error = 'true';
    const message = error.name === 'AbortError' ? 'We could not confirm your request in time. You can try again; the same request will not be sent twice.'
      : error instanceof TypeError ? 'We could not connect. Check your connection and try again, or call (678) 571-7028.' : error.message;
    status.textContent = `${message} Your entries are still here.`;
    button.disabled = false;
    sending = false;
  } finally {
    clearTimeout(timer);
  }
});
