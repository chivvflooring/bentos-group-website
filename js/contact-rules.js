// One set of contact rules for the forms and the server. Keep in step with
// window.bentosContactErrors in free-quote.html (tests compare both).
export function validEmail(value) {
  return value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>.]{2,}$/.test(value);
}

export function validPhone(value) {
  const digits = value.replace(/(?:ext\.?|x)\s*\d+\s*$/i, '').replace(/\D/g, '');
  // Relocating homeowners may only have an international number.
  if (/^\s*\+(?!1)/.test(value)) return digits.length >= 8 && digits.length <= 15;
  return /^1?[2-9]\d{9}$/.test(digits);
}

// Each error is [field, message], plus true when the field is optional: the other
// contact method works, so the customer may correct this one or simply remove it.
export function contactErrors(preference, phone, email) {
  const errors = [];
  const phoneMessage = 'Please check the phone number. We need all 10 digits.';
  const emailMessage = 'Please check the email address. Example: name@example.com';
  if (preference === 'Email') {
    if (!validEmail(email)) errors.push(['email', email ? emailMessage : 'Please enter your email address so we can reply by email.']);
  } else if (preference === 'Phone call' || preference === 'Text message') {
    if (!validPhone(phone)) errors.push(['phone', phone ? phoneMessage : `Please enter your phone number so we can ${preference === 'Phone call' ? 'call' : 'text'} you.`]);
  } else if (!phone && !email) {
    errors.push(['phone', 'Please enter a phone number or an email address. One is enough.']);
  }
  const flagged = errors.map(([field]) => field);
  const anyMethod = !['Email', 'Phone call', 'Text message'].includes(preference);
  if (phone && !validPhone(phone) && !flagged.includes('phone')) {
    errors.push(anyMethod && !validEmail(email) ? ['phone', phoneMessage] : ['phone', 'This phone number looks incomplete. Correct it, or remove it and continue.', true]);
  }
  if (email && !validEmail(email) && !flagged.includes('email')) {
    errors.push(anyMethod && !validPhone(phone) ? ['email', emailMessage] : ['email', 'This email address looks incomplete. Correct it, or remove it and continue.', true]);
  }
  return errors;
}

// One tap removes an optional contact detail that has a mistake. Nothing else changes.
export function addRemoveButton(input, kind, done) {
  input.parentElement.querySelector('.remove-contact')?.remove();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'remove-contact';
  button.textContent = kind === 'phone' ? 'Remove phone number' : 'Remove email address';
  button.style.cssText = 'display:block;min-height:44px;margin-top:8px;padding:8px 14px;border:2px solid #2c5531;border-radius:6px;background:#fff;color:#214126;font:700 15px Arial,sans-serif;cursor:pointer';
  button.addEventListener('click', event => {
    event.preventDefault();
    input.value = '';
    button.remove();
    done(kind === 'phone' ? 'Phone number removed. You can send your request now.' : 'Email address removed. You can send your request now.');
  });
  input.parentElement.append(button);
}
