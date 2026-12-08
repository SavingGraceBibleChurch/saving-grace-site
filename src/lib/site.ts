// Navigation and church details. Every link uses the live WordPress URL.
import settings from "../data/site-settings.json";

export interface NavLink { label: string; href: string; sub?: boolean }
export interface NavItem { label: string; href: string; menu?: NavLink[] }

/** The banner above the header, edited in the admin. Empty when switched off. */
export const notice = settings.notice.show ? settings.notice.text.trim() : "";

export interface Announcement { label: string; title: string; date: string | null; linkText: string; linkHref: string }
/**
 * The announcement band at the top of the home page, edited in the admin. Null when it is switched off, has no
 * title, or its date has passed (the site rebuilds every day, so it comes down by itself the day after).
 */
export function currentAnnouncement(today: string): Announcement | null {
  const a = (settings as { announcement?: Record<string, unknown> }).announcement;
  const text = (key: string) => (typeof a?.[key] === "string" ? (a[key] as string).trim() : "");
  const title = text("title");
  if (a?.show !== true || !title) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/u.test(text("date")) ? text("date") : null;
  if (date && today > date) return null;
  const linkText = text("linkText");
  const linkHref = text("linkHref");
  // The same shape scripts/lib/validate.mjs accepts: an https address, or a page on this site.
  const linked = Boolean(linkText) && /^(?:https:\/\/\S+|\/(?![/\\])[^\s\\]*)$/u.test(linkHref);
  return { label: text("label") || "Announcement", title, date, linkText: linked ? linkText : "", linkHref: linked ? linkHref : "" };
}

// Address, phone, email and service times are edited in the admin (Church details).
const details = settings.contact;
export const contact = {
  name: "Saving Grace Bible Church",
  street: `${details.streetAddress},`,
  locality: `${details.addressLocality} ${details.addressRegion} ${details.postalCode}`,
  addressLocality: details.addressLocality,
  addressRegion: details.addressRegion,
  postalCode: details.postalCode,
  streetAddress: details.streetAddress,
  phone: details.phone,
  phoneHref: `tel:+61${details.phone.replace(/\D/gu, "").replace(/^0/u, "")}`,
  email: details.email,
  map: details.map,
};

export const services: string[] = settings.services;

export const primaryNav: NavItem[] = [
  { label: "Home", href: "/" },
  {
    label: "About Us",
    href: "/about/",
    menu: [
      { label: "About Us", href: "/about/" },
      { label: "Lord’s Day Service", href: "/pages/lordsdayservice/" },
      { label: "Evening Service", href: "/evening-service/" },
      { label: "Doctrinal Statement", href: "/doctrinal-statement/" },
      { label: "What We Teach", href: "/what-we-teach/" },
      { label: "The Gospel", href: "/what-we-teach/the-gospel/", sub: true },
      { label: "The Sufficiency of Scripture", href: "/what-we-teach/the-sufficiency-of-scripture/", sub: true },
      { label: "Mandated Church", href: "/what-we-teach/mandated-church/", sub: true },
      { label: "Believer’s Baptism", href: "/what-we-teach/believers-baptism/", sub: true },
      { label: "Elders", href: "/elders/" },
      { label: "Our History", href: "/our-history/" },
      { label: "Church Covenant", href: "/pages/church-covenant/" },
      { label: "Church Membership", href: "/church-membership/" },
    ],
  },
  {
    label: "Sermons",
    href: "/sermons/",
    menu: [
      { label: "All Sermons", href: "/sermons/" },
      { label: "By Speaker", href: "/sermons/speaker/" },
      { label: "By Series", href: "/sermons/series/" },
      { label: "By Bible Book", href: "/sermons/book/" },
      { label: "By Passage", href: "/sermons/passage/" },
      { label: "Archived Sermons", href: "/archived-sermons/" },
    ],
  },
  {
    label: "Ministries",
    href: "/ministries/",
    menu: [
      { label: "Ministries", href: "/ministries/" },
      { label: "Bible Studies", href: "/pages/biblestudies/" },
      { label: "Sunday School", href: "/pages/sunday-school/" },
      { label: "Men’s Ministry", href: "/mens-ministry/" },
      { label: "Women’s Ministry", href: "/womens-ministry/" },
      { label: "Local Outreach", href: "/pages/local-outreach/" },
      { label: "Teaching & Preaching Ministry", href: "/teaching-preaching-ministry/" },
      { label: "Music Ministry", href: "/music-ministry/" },
      { label: "Resources | Downloads", href: "/forms/" },
    ],
  },
  { label: "Tuesday Night Studies", href: "/studies/" },
  { label: "News & Events", href: "/events/" },
  { label: "Contact Us", href: "/contact-us-2/" },
];

export const footerLinks: NavLink[] = [
  { label: "About Us", href: "/about/" },
  { label: "Sermons", href: "/sermons/" },
  { label: "What We Teach", href: "/what-we-teach/" },
  { label: "Ministries", href: "/ministries/" },
  { label: "Blogs", href: "/blogs/" },
];

export const footerImprintLinks: NavLink[] = [
  { label: "Sermons", href: "/sermons/" },
  { label: "Tuesday Night Studies", href: "/studies/" },
  { label: "News & Events", href: "/events/" },
  { label: "Contact Us", href: "/contact-us-2/" },
  { label: "Sitemap", href: "/pages/sitemap/" },
];

export const givingPath = "/support-saving-grace-church-offering/";
