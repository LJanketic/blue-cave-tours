# Go-live cutover runbook: hello-blue-cave.netlify.app → hellobluecave.com

W2-G from `docs/status-and-plan-2026-11-23.md`. Who: Luka and Alen (DNS). About 2 hours on the day, plus a mail step at least a day before.

## Before the day

These can be done in any order, but all of them must be done before step 3.

| # | What | Who | Done when |
|---|---|---|---|
| P1 | **Mail first.** Add an A record `mail.hellobluecave.com → 195.29.178.13` and point MX at `mail.hellobluecave.com` instead of the apex. Wait out the old MX TTL. | Alen | Webmail sends and receives, and `dig MX hellobluecave.com` shows `mail.hellobluecave.com` |
| P2 | **Resend domain.** In Resend, add the domain `hellobluecave.com`. Alen adds exactly the records Resend shows. They sit on the `send.` subdomain (MX + SPF TXT) and on `resend._domainkey` (DKIM), so the apex SPF and the cPanel mail stay untouched. Add DMARC too: `_dmarc TXT v=DMARC1; p=none; rua=mailto:info@hellobluecave.com`. | Luka + Alen | Resend shows the domain as Verified |
| P3 | **Netlify env (Production)**: `EMAIL_FROM=bookings@hellobluecave.com` (or `info@`, Q23), `EMAIL_SENDING=on`. On a paid Resend plan, raise `EMAIL_DAILY_CAP` (default 85). Previews share the Resend account: with `EMAIL_TEST_RECIPIENT` set for Deploy Previews they get `EMAIL_PREVIEW_DAILY_CAP` (default 10) on top, so keep the two under the plan's daily limit. | Luka | The test booking in step 5 arrives from the new address |
| P4 | **Turnstile (W2-F).** In a free Cloudflare account: Turnstile → Add site, hostnames `hellobluecave.com`, `www.hellobluecave.com`, `hello-blue-cave.netlify.app`. Set `PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in Netlify **scoped to Production only**, then redeploy (the site key is inlined at build time). Deploy previews (`deploy-preview-N--hello-blue-cave.netlify.app`) aren't subdomains of the site's hostname, so the real widget fails there: leave the keys unset for previews, or give previews Cloudflare's test keys (site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`). | Luka | The contact and charter forms show the widget and still send on production |
| P5 | **Redirects on a preview.** Open a deploy preview of the branch with the W2-A rules, then run `node scripts/check-redirects.mjs https://deploy-preview-<n>--hello-blue-cave.netlify.app` | Luka | `77/77 redirects OK` |
| P6 | Agree whether WordPress stays up read-only after the move (Q23) and take a final export of it | Luka + Alen | Export saved |

## On the day

1. Lower the TTL of the apex A and the `www` record to 300 s an hour or more before you start.
2. **Netlify:** Domain management → Add a domain: `hellobluecave.com`, then make it the primary domain (`www` redirects to it). In Site configuration → Environment variables, set `PUBLIC_SITE_URL=https://hellobluecave.com` for the Production context.
3. **DNS (Alen):** point the apex A record at Netlify's load balancer (`75.2.60.5`, or whatever Netlify's domain screen shows), and `www` as a CNAME to `hello-blue-cave.netlify.app`. Don't touch MX or `mail.`: P1 already moved them.
4. **Trigger a fresh production deploy** (Deploys → Trigger deploy → Clear cache and deploy). The canonical URLs, sitemap and JSON-LD are baked in at build time, so the deploy has to come after step 2.
5. Wait for Netlify's Let's Encrypt certificate to say Active, then check:
   - `curl -sI https://hellobluecave.com/` returns 200, and `strict-transport-security: max-age=31536000` has no `includeSubDomains` (mail and other subdomains stay outside HSTS).
   - The view-source of the home page has `<link rel="canonical" href="https://hellobluecave.com/">`, and the JSON-LD `url` matches.
   - `https://hellobluecave.com/sitemap-index.xml` and `/sitemap-0.xml` list `https://hellobluecave.com/...` URLs only.
   - `curl -sI https://hello-blue-cave.netlify.app/tours/` returns 301 to `https://hellobluecave.com/tours/`. If not, add `https://hello-blue-cave.netlify.app/*  https://hellobluecave.com/:splat  301!` as the first rule in `public/_redirects`.
   - `node scripts/check-redirects.mjs https://hellobluecave.com` prints `77/77 redirects OK`.
   - One real test booking with the demo-access cookie, plus one contact message: the emails arrive from the new address, in the inbox and not in spam.
   - Webmail still sends and receives.
6. **Search Console:** add a Domain property for `hellobluecave.com` (DNS TXT verification, Alen), submit `https://hellobluecave.com/sitemap-index.xml`, and use URL inspection on the home page and `/destinations/blue-cave/`. Check Pages → coverage again after 48 h.
7. Raise the DNS TTLs back.

## Rollback

1. Put the apex A and `www` records back to their old values. Mail is unaffected because P1 moved it to `mail.` first.
2. In Netlify, Domain management: remove `hellobluecave.com` (or at least stop it being primary), so Netlify stops redirecting `hello-blue-cave.netlify.app` to it. Otherwise the new site, `/admin` included, is unreachable on every host.
3. If step 5 added the forced `https://hello-blue-cave.netlify.app/* … 301!` rule to `public/_redirects`, remove it.
4. Set `PUBLIC_SITE_URL` back to `https://hello-blue-cave.netlify.app` and redeploy, so canonicals point at the working host again.
5. Check that `https://hello-blue-cave.netlify.app/admin/` answers 303 (login) and the home page 200.

## Still open before the day

- Q23: the sending address (`bookings@` or `info@`), the cutover date, and whether WordPress stays read-only.
- Q27: the redirect judgement calls (the gallery, the blog, and four off-topic posts to `/`). The rules default to 301 → `/`. `/hello-world` 404s.
- Q13: the two Blue Cave blog posts redirect to `/destinations/blue-cave/`. Their content is not ported yet (operator text needed).
