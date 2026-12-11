# Tidy Spot experiment

A standalone copy of the Tidy Spot store prototype for a pre-launch smoke test. Meta ads drive traffic here. Visitors can pick a car, add to cart and click Check out. Checkout shows a "You're early" message that collects an email instead of taking payment.

It's separate from the Shopify store work: plain HTML, no build step, no Shopify.

## What's in it

| File | What it does |
|---|---|
| `index.html` | The site, copied from `Shopify Store/prototype` on Dec 5, 2026, plus tracking, the "You're early" checkout message, email capture and a privacy page (`#/privacy`) |
| `analytics.js` | All settings (`CONFIG` at the top), PostHog, the Meta pixel, ad tags and email sending |
| `apps-script/Code.gs` | Google Apps Script that adds each signup to a Google Sheet |
| `img/`, `models/` | Product images, car photos and the 3D model |

The page has `noindex`, so search engines leave this temporary site out.

## Setup

### 1. PostHog
1. Sign up at posthog.com and choose the **US** region.
2. Copy the project API key (starts with `phc_`) into `posthogKey` in `analytics.js`.
3. In PostHog project settings, turn on **Session replay**. Heatmaps and autocapture are on from the site side.
4. Settings > **Filter out internal and test users**: add the filter `internal` = `true`.

### 2. Google Sheet for signups
1. Create a Google Sheet, for example "Tidy Spot signups".
2. Extensions > Apps Script. Replace the code with `apps-script/Code.gs` and save.
3. Optional: put your address in `NOTIFY_EMAIL` to get an email for every signup.
4. Deploy > New deployment > type **Web app**. Execute as: **Me**. Who has access: **Anyone**. Authorize when asked.
5. Copy the web app URL (ends in `/exec`) into `leadEndpoint` in `analytics.js`.
6. Open the URL in a browser. It should say "Tidy Spot signup endpoint is running."

The sheet gets a `Leads` tab with one row per signup: time, email, where it was entered (`checkout` or `coming_soon`), product, make, model, year, cart, ad tags, landing page, device.

### 3. Meta pixel
1. Meta Events Manager > Data sources > your dataset (pixel). Copy its ID into `metaPixelId`.
2. Events sent: `PageView` on every page, `ViewContent` on product pages, `AddToCart`, `InitiateCheckout` when Check out is clicked, and `Lead` for every email.
3. Verify the domain: Business settings > Brand safety > Domains, then add the TXT record it gives you at your domain registrar.
4. Ad URL parameters, so every visit is tagged with its campaign and ad:
   ```
   utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}
   ```

### 4. Contact email
Put a real address in `contactEmail`. It appears on the privacy page.

### 5. Hosting on GitHub Pages with a custom domain
1. Create a repo and push this folder. Settings > Pages > deploy from the `main` branch, root folder.
2. Add a file named `CNAME` containing just the domain, for example `www.example.com`.
3. At the registrar, add DNS records:
   - `www`: CNAME to `cichonship.github.io`
   - The bare domain (`@`): A records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
4. GitHub Settings > Pages: enter the domain, wait for the check, then tick **Enforce HTTPS**.
5. GitHub account Settings > Pages > **Verified domains**: verify the domain, so no one else can point a GitHub site at it.

## Testing

- `?debug=1` shows a live panel of every event in the bottom-left corner, and logs them to the browser console. `?debug=0` turns it off.
- `?internal=1` marks your own browser, so your visits are tagged `internal` and can be filtered out in PostHog. The Meta pixel still fires, so you can check it with Meta Pixel Helper. Do this once on every device you test with. `?internal=0` clears it.
- With `?debug=1`, the panel also lists every Meta pixel event as it fires (lines starting with `meta`).
- Run a test signup and check that a row appears in the sheet.

## Events

| Event | When | Main properties |
|---|---|---|
| `$pageview` | Every page, including coming-soon products | `page` |
| `car_selected` | A year is picked in any car selector | `make`, `model`, `year`, `selector`, `product` |
| `find_clicked` | "Find yours", or a car change on a product page | `complete`, `make`, `model`, `year`, `product` |
| `product_viewed` | Any product page | `product`, `available`, `fit` |
| `fit_selected` | Model Y / Model 3 button | `fit` |
| `gallery_viewed` | Gallery thumbnail or arrow | `slide`, `index`, `how` |
| `3d_interacted` | First drag of a 3D model on a page | `where` (`home` or `product`) |
| `ar_clicked` | "View in your space" | `where` |
| `add_to_cart` | Add to cart, main button or sticky bar | `fit`, `source`, `value` |
| `cart_opened`, `cart_changed`, `cart_removed` | Cart actions | `items`, `fit`, `qty` |
| `checkout_clicked` | Check out | `cart`, `cart_items`, `cart_value` |
| `email_submitted` | Any email form | `email`, `source`, `product`, `make`, `model`, `year`, cart, ad tags |
| `early_message_closed` | "You're early" message closed | |
| `faq_opened`, `accordion_opened` | A question or product-page section opened | `question`, `product` |

PostHog also records every click automatically, time on page and scroll depth (with each `$pageleave` and next `$pageview`), and session replays.

Every event carries the visit's ad tags (`utm_*`), `device` and `internal`.

## Suggested PostHog dashboard
- **Funnel:** `$pageview` > `product_viewed` (available = true) > `add_to_cart` > `checkout_clicked` > `email_submitted` (source = checkout). Break down by `utm_content` (ad) and `device`.
- **Trend:** `email_submitted` (source = coming_soon), broken down by `product` and `model`, to see which cars people want next.
- **Trend:** `car_selected`, broken down by `model` and `year`.
- Session replays filtered to visits with `add_to_cart`.
