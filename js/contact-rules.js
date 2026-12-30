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
  if (phone && !validPhone(phone) && !flagged.includes('phone')) errors.push(['phone', phoneMessage]);
  if (email && !validEmail(email) && !flagged.includes('email')) errors.push(['email', emailMessage]);
  return errors;
}
