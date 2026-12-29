import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MediaKitPage from "@/app/media-kit/page";
import AdvertisePage, { metadata } from "@/app/advertise/page";
import { SPONSOR_OFFER, SPONSOR_PAGES } from "@/lib/sponsor-slots";
import { WIDGET_URL } from "@/lib/widget-meta";

function renderPage(element: React.ReactElement) {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(element);
  return root;
}

describe("sponsor materials", () => {
  it("keeps the screen and print versions consistent", () => {
    const kit = renderPage(<MediaKitPage />);
    for (const selector of ["#inventory-h + p", ".media-kit-one-page"]) {
      const copy = kit.querySelector(selector)?.textContent;
      expect(copy).toContain(SPONSOR_OFFER.price);
      expect(copy).toContain(SPONSOR_OFFER.placement);
    }
    const print = kit.querySelector(".media-kit-one-page")?.textContent;
    for (const phrase of [WIDGET_URL, "Advertisement", "Chart reproduction licence", "delayed", "FCA"]) {
      expect(print).toContain(phrase);
    }
    expect(kit.querySelector('#inventory-h')?.parentElement?.querySelector('a[href="/widget"]')).toBeTruthy();
    expect(kit.querySelector("a[download]")?.getAttribute("href")).toBe("/Crude-Oracle-Sponsor-Kit.pdf");
  });

  it("links the same pages on Advertise and describes them in the form and metadata", () => {
    const ad = renderPage(<AdvertisePage />);
    const links = ad.querySelectorAll('section[aria-labelledby="offer-h"] li a');
    expect(Array.from(links, a => ({ href: a.getAttribute("href"), label: a.textContent }))).toEqual(SPONSOR_PAGES);
    expect(ad.querySelector("form")?.textContent).toContain(SPONSOR_OFFER.placement);
    expect(metadata.description).toContain(SPONSOR_OFFER.placement);
    expect(ad.querySelector("a[download]")?.getAttribute("href")).toBe("/Crude-Oracle-Sponsor-Kit.pdf");
    expect(ad.textContent).toContain("Book £100/month sponsorship now");
    expect(ad.textContent).toContain("Send an enquiry");
    expect(ad.textContent).toContain("Sponsorship questions");
    expect(ad.textContent).toContain("quoted in US dollars");
    expect(ad.querySelector("figure")?.textContent).toContain("Advertisement");
    expect(ad.querySelector("figure")?.textContent).toContain("Sponsor this page");
  });
});
