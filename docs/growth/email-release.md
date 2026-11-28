# Painting campaign release checks

The homeowner and real estate drafts are [responsive HTML for homeowners](emails/homeowners.html) and [responsive HTML for real estate professionals](emails/real-estate.html). Their titles specify the subject lines and the hidden preheader supplies preview text. Use the existing verified domain with an owner-confirmed From name and a monitored Reply-To. The two audiences have different estimate options and tracked links.

The visible caption identifies the inspiration photo as stock. The image is a cropped, metadata-stripped copy of Gilberto Peralta Bocio’s photograph. The authentic supporting photo is from the candidate’s original tiled deck case study. Approve its reuse for advertising and supply a verified original painting photo with project caption and rights before final creative approval. The draft uses a JPEG copy of the original project image for email client compatibility. The hosted image paths must resolve on the production domain before a send. [Original stock photo](https://unsplash.com/photos/a-person-painting-a-wall-with-a-paint-roller-IfK_pZkYBas) [Commercial-use license](https://unsplash.com/license)

Replace the address marker with Bento’s valid business mailing address confirmed by the owner. Keep the native broadcast unsubscribe variable in the HTML and plain-text version. Check that the delivered unsubscribe URL works while signed out, the contact becomes suppressed, and a repeat test excludes the address. Do not use the supplier showroom as the company mailing address. [Resend broadcast HTML reference](https://resend.com/docs/api-reference/broadcasts/create-broadcast)

Use separate approved homeowner and professional segments. Trim/lowercase email for exact deduplication, retain original contact and consent provenance privately, and exclude global suppressions, complaints, hard bounces and uncertain permission. Do not merge dots or plus aliases by assumption. Resolve cross-segment overlap explicitly and use one recipient per send. Do not upload addresses from website estimates without separate permission. Record a private campaign ID, recipient counts before and after suppression and a single send job per approved audience and variant. Keep contacts and deliverability data out of the public repository.

Use a staff-only seed segment for delivery QA before approving bulk sends. Check Gmail and Outlook rendering and one iPhone mail client at native size. Click the estimate links and verify destination and campaign attribution. Verify email client receipt independently of Resend accepted/delivered, and verify one signed allowed click event when tracking is approved and configured. Compare unique clicks with consented landing events and staff-qualified opportunities. Use more than one source for delivery and total sales outcomes. Count scanner clicks as possible noise. Treat opens as a diagnostic affected by client privacy protections. Keep transactional and campaign event reporting separate and verify which events the selected Resend campaign integration supplies.

No provider drafts or marketing audiences were activated by adding these templates. Resend reported the domain verified, sending enabled, no webhooks, and open and click tracking disabled at the time of inspection. Staff-only delivery QA for these advertising drafts is pending.

## Home Improvement Wish List

[Broadcast HTML draft](emails/wishlist.html). With the approved mailing address, sender and monitored Reply-To, use the existing Resend Broadcasts workflow with a dedicated staff seed segment. Use the title as the subject and include the tagged Wish List URL and native unsubscribe variable in the plain-text version. Select an approved permissioned audience and honor suppression before any separately approved send. A Wish List or estimate request does not add anyone to an audience. PR #41 remains the existing separate subscription work.

Keep the public contact address on its current routing until an authorized external message and reply confirm reliable incoming delivery to hello@bentos-group.com. Existing outbound samples establish sending only. Add Manus creative when its source files, usage rights and campaign labels are available.

### Wish List sender and audience reconciliation

Use **Bento’s Group | CHIVV Flooring <hello@bentos-group.com>** as the advertising From and **charlesbgroup@gmail.com** as Reply-To. The approved business mailing address and telephone appear in the [HTML](emails/wishlist.html) and [plain text](emails/wishlist.txt). The finished deck photograph resolves on the production domain. The tagged landing URL requires the approved site release before distribution.

On November 28 the most recent sent customer campaign and the current Thanksgiving draft both used the existing **Holiday Refresh Corrected — Nov 14 2026** segment. That segment contained 43 unique contacts. The provider returned no current global unsubscribe flags in the segment, four distinct broadcast unsubscribe records across the three sent broadcasts, and six current suppressions. None matched the 43 selected contacts by normalized email. This is a read-only snapshot. Recheck against new opt-outs, private/manual records and permission provenance before any send approval.

The 43 contacts also show opt_out for each of the nine existing private topics. These topics default to opt_out and there is no dedicated Wish List topic. The existing segment had no matching records in the global exclusion comparison, but this does not establish topic consent or authorize a broadcast. Keep the audience on hold pending campaign-specific permission review.

### Wish List integration and approval

The review creative uses three finished-project photographs from the existing site. All three original-site JPEG URLs returned HTTP 200. The repository evidence identifies the published files and their projects. The owner still needs to confirm the original capture or rights record and permission for this advertising placement.

| Original website file under `assets/images/projects/` | Project evidence |
| --- | --- |
| `deck-tiled-after.jpg` | [Tiled deck before-and-after case study](https://bentos-group.com/gallery#project-tiled-deck-surface) and existing Wish List creative |
| `checkerboard-floor.jpg` | [Original checkerboard entry photograph](https://bentos-group.com/assets/images/projects/checkerboard-floor.jpg) and the source recorded in [project photo refresh](../project-photo-refresh-oct11.md) |
| `bathroom-black-tub.jpg` | [Bathroom project evidence](https://bentos-group.com/bathroom-shower-remodeling-sandy-springs-ga#photo-heading), which identifies this as an original Bento’s Group photograph and makes no location claim |

The HTML and plain text use Resend Broadcasts’ [documented contact-name fallback and unsubscribe tokens](https://resend.com/docs/api-reference/broadcasts/create-broadcast). Use the PR’s Netlify host for internal form checks and the canonical host in the release creative. Production `/wishlist` returned HTTP 404 on November 28. Keep the campaign gated until the approved production deployment serves the route.

A fresh read of the 43 selected Resend contacts found 43 unique addresses, zero global contact opt-outs, and zero matches against the six current suppressions or the three sent broadcasts’ four unsubscribe and two permanent-bounce records. Those broadcasts returned zero complaint and suppressed-recipient rows. Private and cross-provider opt-outs and Wish List marketing permission remain approval items.

For the staff seed, use only the two designated internal inboxes. Check the named and missing-name cases, links, monitored Reply-To and native mobile rendering. Use a dedicated disposable seed contact for a real unsubscribe action so the staff inboxes’ marketing preferences are preserved. Keep the customer audience on hold pending the owner’s approval and the completed seed test.
