# Why Google Analytics undercounts visits, and a proposed fix

## What happens today
`js/analytics.js` loads GA4 (G-XRBMTBNP58) with Google consent mode set to
**denied** until a visitor clicks "Accept optional cookies". Most people never
click the banner, so GA4 only receives cookieless "pings". Google models those
pings into estimates only when a site has enough traffic; a small local site
like this mostly shows blank sources and very low visitor numbers.

Quote requests are not affected: since this change, every quote email now
includes the page, link label (for example `source=houzz`) and referring
website, so lead sources are visible even when GA4 is blind.

## Proposed privacy-respecting fix (not applied, needs owner approval)
1. **Allow basic, first-party analytics by default for US visitors**
   (`analytics_storage: 'granted'`) and keep everything ad-related denied
   (`ad_storage`, `ad_user_data`, `ad_personalization`). Georgia and US federal
   law do not require opt-in consent for first-party analytics; a clear
   "Cookie settings / opt out" control stays on every page.
2. **Keep opt-in for visitors from places that require it** (EU/UK/Switzerland)
   using gtag's `region` option, so the strict default still applies there.
3. Keep the existing protections: Google signals off, ad personalization off,
   no quote details or personal data sent to GA, IP not stored by GA4.
4. Update the banner text to: "We use basic analytics to see which pages help
   people request estimates. No ads tracking. You can opt out any time."
5. Honor the browser's Global Privacy Control signal
   (`navigator.globalPrivacyControl === true` → analytics denied).

Sketch:
```js
const optedOut = choice === 'reject' || navigator.globalPrivacyControl === true;
gtag('consent', 'default', { analytics_storage: optedOut ? 'denied' : 'granted',
  ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied',
  ad_user_data: 'denied', ad_personalization: 'denied',
  region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'] });
```
This is a policy choice, so it is left for Charles to approve before it ships.
A lawyer or the site's privacy policy owner should confirm the wording.
