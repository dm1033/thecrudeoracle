/**
 * GIE AGSI+ and ALSI both require a free API key. There is no official
 * keyless feed. Visitor pages use the neutral unavailable lines below.
 * Developer setup stays in README and admin notes, not on public pages.
 */

export const GIE_REGISTER_URL = "https://agsi.gie.eu/account";

/** Public copy. Does not name credentials or registration steps. */
export const GIE_STORAGE_UNAVAILABLE = "EU gas storage (GIE AGSI+) is currently unavailable.";

/** Public copy. Does not name credentials or registration steps. */
export const GIE_ALSI_UNAVAILABLE = "EU LNG send-out (GIE ALSI) is currently unavailable.";

/** Developer-only setup note. Do not render this on visitor pages. */
export const GIE_STORAGE_SETUP =
  "GIE AGSI+ EU gas storage needs a free GIE API key. Register at https://agsi.gie.eu/account. The same account covers GIE ALSI. Add AGSI_API_KEY as a GitHub Actions secret and as a Vercel environment variable. No storage figure is shown until that key is set.";

/** Developer-only setup note. Do not render this on visitor pages. */
export const GIE_ALSI_SETUP =
  "GIE ALSI LNG send-out needs a free GIE API key. Register at https://agsi.gie.eu/account. The same account covers AGSI+. Add ALSI_API_KEY or AGSI_API_KEY as a GitHub Actions secret and as a Vercel environment variable. No send-out figure is shown until that key is set.";

const CREDENTIAL_HINT =
  /AGSI_API_KEY|ALSI_API_KEY|agsi\.gie\.eu\/account|free GIE(?: API)? key|GIE API key/i;

/** Rewrite stored or live GIE setup instructions before a visitor sees them. */
export function visitorGieReason(reason: string): string {
  if (!CREDENTIAL_HINT.test(reason)) return reason;
  if (/ALSI|LNG send-out|send-out/i.test(reason) && !/AGSI\+|gas storage/i.test(reason)) {
    return GIE_ALSI_UNAVAILABLE;
  }
  if (/ALSI|LNG send-out/i.test(reason) && /AGSI\+|gas storage/i.test(reason)) {
    return `${GIE_STORAGE_UNAVAILABLE} ${GIE_ALSI_UNAVAILABLE}`;
  }
  return GIE_STORAGE_UNAVAILABLE;
}
