/** Site-wide copy — single source for layout titles and brand name in UI. */

export const SITE_NAME = 'Hello Blue Cave';

export const SITE_EMAIL = 'info@hellobluecave.com';

/**
 * The site-wide number (footer, emails, "call us" links, structured data).
 * ClickUp "Contact Details mobile and whatsapp" (5 Nov 2026): Mare chose
 * +385 98 702 250 for the footer; the old +385 91 988 88 38 is gone.
 */
export const SITE_PHONE = '+38598702250';
export const SITE_PHONE_DISPLAY = '+385 98 702 250';

export type ContactNumber = { tel: string; display: string; /** Shows the "Fastest response" tag. */ fastest?: boolean };

/**
 * The three mobile numbers on the contact page, each one for calls and
 * WhatsApp (operator: "all 3 used for mobile and whatsapp"). Order and the
 * "Fastest response" tag follow Ivan's contact page design (board 11).
 */
export const CONTACT_NUMBERS: readonly ContactNumber[] = [
	{ tel: '+385994720697', display: '+385 99 472 0697', fastest: true },
	{ tel: '+38598702250', display: '+385 98 702 250' },
	{ tel: '+385993899994', display: '+385 99 389 9994' },
];

/** wa.me link for a number in E.164 form. */
export const whatsappLink = (tel: string) => `https://wa.me/${tel.replace(/\D/g, '')}`;

/** Instagram (ClickUp "Instagram", 4 Nov 2026: footer and contact page). */
export const INSTAGRAM_HANDLE = 'hellobluecave';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

/** Where every tour starts. One place for the website and the emails. */
export const MEETING_POINT_LABEL = 'Riva promenade, stand 14, Split';
/**
 * Pin on stand 14 (from the owner's map link, maps.app.goo.gl/ERYyiPtg45ux4DWL7).
 * A plain coordinates link rather than the short link, so it doesn't depend on
 * Google's link shortener; it opens the Maps app on phones.
 */
export const MEETING_POINT_MAP_URL = 'https://www.google.com/maps/search/?api=1&query=43.5072282%2C16.4391746';

/** Who signs the booking confirmation email. */
export const EMAIL_SIGN_OFF = 'The Hello Blue Cave team';

export const SITE_DEFAULT_DESCRIPTION =
	'Speedboat tours and private experiences from Split, Croatia: the Blue Cave, Hvar, Vis, the Pakleni Islands and the Blue Lagoon. Book your day online.';

/** Brand sea blue: the `theme-color` meta tag and the web app manifest. */
export const SITE_THEME_COLOR = '#1a6fc4';

/** Copy computes "years operating" from this (D-14; the design says 2015, the current site 2016). */
export const FOUNDING_YEAR = 2016;

/** Contact office hours, e.g. 'Daily 08:00–20:00'. Null until the owner confirms them (C-7); hidden until then. */
export const OFFICE_HOURS: string | null = null;

/**
 * "Licensed maritime operator · Croatia" in the footer and the checkout trust
 * strip. False until the owner confirms the licence (C-7): hidden until then.
 */
export const LICENCE_CONFIRMED = false;

/** The footer's one-line blurb (C-20). */
export const SITE_BLURB = 'Speedboat tours and private experiences from Split.';

/** How fast messages get a reply, as shown on the contact page ("We reply {REPLY_TIME}"). */
export const REPLY_TIME = 'the same day';

/**
 * What backs a "Best seller" badge (e.g. 'Most booked tour in 2025, booking
 * records'). Null hides every best-seller badge: without evidence the claim is
 * a misleading commercial practice (C-24, UCPD).
 */
export const BESTSELLER_EVIDENCE: string | null = null;

/** Icon paths — shared by BaseLayout's <link> tags and the web app manifest. */
export const FAVICON_PATH = '/favicon.svg';
export const APPLE_TOUCH_ICON_PATH = '/apple-touch-icon.png';

/** Default HTML `<title>` for the home page */
/** At most 60 characters, one "—" separator, like pageTitle (W1-D). */
export const HOME_PAGE_TITLE = `Blue Cave & Island Boat Tours from Split — ${SITE_NAME}`;

/**
 * Page titles: `"Segment — Hello Blue Cave"` (use for inner pages).
 * Home uses {@link HOME_PAGE_TITLE} instead.
 */
export function pageTitle(segment: string): string {
	return `${segment} — ${SITE_NAME}`;
}
