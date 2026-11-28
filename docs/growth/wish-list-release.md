# Wish List and Friends & Neighbors release

## Homeowner intake

The homepage leads with painting, flooring, hardwood refinishing and practical home improvements. The hero uses the completed checkerboard entry and tiled deck photographs already documented in the portfolio. The visible caption identifies those projects. City is omitted because the published project evidence does not establish it. Keep locally labeled construction progress and concept imagery explicitly identified elsewhere. Add city details to completed project pages only after checking the project record and permission.

The Wish List requires a first project, name, city or ZIP, and one contact detail. Email is selected by default. Phone and text reveal a phone field in its place. Extra work and timing are optional. The existing secured quote endpoint handles the request. Reply-to and staff routing follow the normal quote flow. The regular estimate and photo-enabled Punch List remain available for more detailed inquiries. The target is under 90 seconds. Check that separately on real devices with consented first-time testers during release acceptance.

The Friends & Neighbors page uses the existing referral route. In the private sales dashboard, staff can generate a unique referral link using an opaque customer identifier from their private roster. A code is valid for 90 days. Share it directly with the intended customer. Qualified attribution requires staff review. The code is not an identity credential. Do not put names, addresses or emails in the partner ID or share them in links. The production ledger must be configured before staff can issue real links.

## GA4 validation

Keep the existing `generate_lead` conversion. The Wish List adds `application_type=wish_list` on HTTP 201 provider acceptance. Failed submissions, HTTP 202 responses and labeled owner tests do not count as new Wish List conversions. Existing consent and Ads event behavior applies. The referral code stays out of the GA4 event and sanitized landing URL.

After release approval, verify the existing web stream in GA4 DebugView or Realtime with an approved staff control. Confirm one accepted event, no duplicate from page reload or HTTP 202, and no personal data or referral code. Disable GA4 Enhanced Measurement form interactions if they duplicate the site’s custom `form_start` and `form_submit` events. Keep the sitewide `generate_lead` key event as the primary goal and optionally register the existing event parameter as a reporting dimension. Report accepted applications separately from qualified leads, estimates and signed contracts.

## Email advertising handoff

- [Wish List HTML draft](emails/wishlist.html) for selected homeowner contacts with current marketing eligibility.
- [Friends & Neighbors HTML draft](emails/friends-neighbors.html) for selected customers whose eligibility and campaign suitability have been checked.

The drafts reuse original completed project photography and tag primary links by campaign. For a staff seed, verify the production image and landing URLs, address, reply-to mailbox and per-recipient unsubscribe. The drafts include the previously approved business mailing address. Reconcile the final selected recipients against current unsubscribe and suppression records and deduplicate. No production email campaign is needed to test the HTML.

## Google Business Profile checklist

- [ ] Open the existing Alpharetta profile. Verify owner or manager access and review pending changes before editing.
- [ ] Verify real-world name, phone, website, business hours, service area and storefront or service-area status. Confirm the primary category and offered services using actual business activity. Keep an approval record before edits that can prompt reverification.
- [ ] Compare the website, official profile and independent listings. Correct the transposed number in the older Nextdoor story through its owner account.
- [ ] Select completed projects with original photographs, permission, verified city and actual scope. Label progress and design views plainly. Begin with painting and refinishing when matching completed evidence is available.
- [ ] Verify direct estimate destination and use a consistent Business Profile UTM pattern. Preview the mobile flow and log qualified requests by staff-confirmed origin.
- [ ] Invite genuine reviews with the established business review link and without incentives. Respond factually and omit private project details.
- [ ] Record the existing profile’s 28-day searches, website clicks and call actions before changes. Compare with Search Console and staff-confirmed leads after approval. Local pack position varies with relevance, distance and prominence.

[Google Business Profile ranking guidance](https://support.google.com/business/answer/7091) · [Google Search AI guidance](https://developers.google.com/search/docs/appearance/ai-features)
