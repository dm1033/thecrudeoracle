/**
 * GIE AGSI+ and ALSI both require a free API key. There is no official
 * keyless feed. These strings name the credential and where it is added.
 * They never include a key value.
 */

export const GIE_REGISTER_URL = "https://agsi.gie.eu/account";

export const GIE_STORAGE_UNAVAILABLE =
  "GIE AGSI+ EU gas storage needs a free GIE API key. Register at https://agsi.gie.eu/account. The same account covers GIE ALSI. Add AGSI_API_KEY as a GitHub Actions secret and as a Vercel environment variable. No storage figure is shown until that key is set.";

export const GIE_ALSI_UNAVAILABLE =
  "GIE ALSI LNG send-out needs a free GIE API key. Register at https://agsi.gie.eu/account. The same account covers AGSI+. Add ALSI_API_KEY or AGSI_API_KEY as a GitHub Actions secret and as a Vercel environment variable. No send-out figure is shown until that key is set.";
