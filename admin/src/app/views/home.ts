// Home: add this week's sermon, the church notice, the home page announcement, what needs attention, and recent changes.
import { DATA, SITE_URL } from "../config";
import type { Ctx } from "../context";
import { ConflictError, jsonEdit, type Announcement, type Settings } from "../store";
import { shortDate, timeAgo, WEEKDAYS } from "../text";
import { button, card, external, h, link, mount, nextId, setDirty } from "../ui";

/** Unsaved edits per card, so saving or reverting one card does not hide the other card's unsaved changes. */
const unsaved = { notice: false, announcement: false };
function markUnsaved(part: keyof typeof unsaved, value: boolean) {
  unsaved[part] = value;
  setDirty(unsaved.notice || unsaved.announcement);
}
/** After a card saves: redraw the page, unless a card still has edits that redrawing would throw away. */
function afterSave(ctx: Ctx, part: keyof typeof unsaved, stillUnsaved: boolean) {
  markUnsaved(part, stillUnsaved);
  if (!unsaved.notice && !unsaved.announcement) ctx.go(`#/?saved=${Date.now()}`);
}
// A card that was not redrawn after the other card's save still holds the values it opened with, so each save
// checks that the website's copy is still what the card started from.
const CHANGED_ELSEWHERE = "Not saved: someone else changed this while you were editing. Reload the page to see the latest version, then make your change again.";
/** Today's date in Melbourne, which is the date the website goes by. */
function melbourneToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function homePage(ctx: Ctx): Node {
  const { sermons, descriptions, sources } = ctx.store.data;
  const latest = sermons[0];
  const noDescription = sermons.filter((s) => !descriptions[String(s.wpId)]?.trim()).length;
  const noTranscript = sermons.filter((s) => !sources[String(s.wpId)]).length;
  const pending = sermons.filter((s) => s.sermonAudioId && !sources[String(s.wpId)]).length;
  unsaved.notice = unsaved.announcement = false;

  const recent = h("ul", { class: "changes changes--compact" }, h("li", { class: "changes__loading", text: "Loading…" }));
  ctx.gh.recentCommits(5).then((commits) => mount(recent, commits.map((c) =>
    h("li", { class: "changes__item" }, h("span", { class: "changes__message", text: c.message }), h("span", { class: "changes__meta", text: `${c.author} · ${timeAgo(c.date)}` }))))).catch(() => mount(recent, h("li", { text: "Could not load recent changes." })));

  return h("div", { class: "home" },
    h("header", { class: "page-head" }, h("h1", { class: "page-head__title", text: `Welcome, ${ctx.user}` }), h("p", { class: "page-head__lede", text: "Changes you save here go live on the website within about five minutes." })),
    h("section", { class: "hero-card" },
      h("div", null,
        h("h2", { class: "hero-card__title", text: "Add this week's sermon" }),
        h("p", { class: "hero-card__text" }, latest ? `Latest on the site: “${latest.title}”, ${shortDate(latest.date)}.` : "No sermons yet.")),
      button("Add sermon", () => ctx.go("#/sermons/new"), "primary", { "data-size": "large" })),
    h("div", { class: "grid-2" },
      noticeCard(ctx),
      card("Needs attention",
        h("ul", { class: "stats" },
          stat(noDescription, "sermons have no description", "#/sermons?show=no-description"),
          stat(noTranscript, "sermons have no transcript", "#/sermons?show=no-transcript"),
          stat(pending, "have SermonAudio audio but no transcript yet", "#/sermons?show=pending")),
        h("p", { class: "card__foot" }, "SermonAudio transcripts are fetched automatically every day once they exist."))),
    announcementCard(ctx),
    h("div", { class: "grid-2" },
      card("Recent changes", recent, h("p", { class: "card__foot" }, link("All changes", "#/changes"))),
      card("Go to",
        h("ul", { class: "quick" },
          h("li", null, link("Sermons", "#/sermons"), h("span", { text: `${sermons.length} sermons` })),
          h("li", null, link("Tuesday Night Studies", "#/studies"), h("span", { text: `${ctx.store.data.studies.sessions.length} studies` })),
          h("li", null, link("Events", "#/events"), h("span", { text: `${ctx.store.data.events.events.length} events` })),
          h("li", null, external("The website", SITE_URL), h("span", { text: "what visitors see" }))))));
}

function stat(count: number, label: string, href: string) {
  return h("li", { class: "stats__item" }, h("a", { class: "stats__link", attrs: { href } }, h("span", { class: ["stats__count", count > 0 && "is-warn"], text: String(count) }), h("span", { class: "stats__label", text: label })));
}

function noticeCard(ctx: Ctx) {
  const fromFile = (n: Settings["notice"]) => ({ show: n.show === true, text: (typeof n.text === "string" ? n.text : "").trim() });
  let current = fromFile(ctx.store.data.settings.notice);
  const textId = nextId("notice");
  const text = h("textarea", { class: "input input--area", attrs: { id: textId, rows: 2, maxlength: 200 } });
  text.value = current.text;
  const show = h("input", { attrs: { type: "checkbox", id: `${textId}-show` }, checked: current.show });
  const previewText = h("p", { text: current.text });
  const preview = h("div", { class: ["notice-preview", !current.show && "is-off"], attrs: { "aria-hidden": "true" } }, h("span", { class: "notice-preview__dot" }), previewText);
  const host = h("div");
  const clean = () => ({ show: show.checked, text: text.value.trim() });
  const changed = () => { const next = clean(); return next.text !== current.text || next.show !== current.show; };
  const save = button("Save notice", async () => {
    const next = clean(); // what was on screen at the click is what gets saved
    const base = current;
    save.disabled = true;
    const sha = await ctx.save(next.show ? `Update the church notice` : "Hide the church notice",
      [jsonEdit<Settings>(DATA.settings, (s) => {
        const there = fromFile(s.notice);
        if (there.show !== base.show || there.text !== base.text) throw new ConflictError(CHANGED_ELSEWHERE);
        s.notice = next;
      }, (s) => s.notice)], host);
    save.disabled = false;
    if (!sha) return;
    current = next;
    afterSave(ctx, "notice", changed());
  }, "primary");
  const sync = () => {
    previewText.textContent = text.value || "(empty)";
    preview.classList.toggle("is-off", !show.checked);
    markUnsaved("notice", changed());
  };
  text.addEventListener("input", sync);
  show.addEventListener("change", sync);
  return card("Church notice",
    h("p", { class: "card__lede", text: "The bar across the top of every page." }),
    preview,
    h("div", { class: "field" }, h("label", { class: "field__label", attrs: { for: textId }, text: "Notice text" }), text),
    h("div", { class: "row row--between" },
      h("label", { class: "switch", attrs: { for: `${textId}-show` } }, show, h("span", { class: "switch__track", attrs: { "aria-hidden": "true" } }), h("span", { text: "Show on the website" })),
      save),
    host);
}

/** The band at the top of the home page: a label, a title, an optional date (with a date tile) and an optional button. */
function announcementCard(ctx: Ctx) {
  const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const fromFile = (a: Partial<Announcement> | undefined): Announcement =>
    ({ show: a?.show === true, label: str(a?.label) || "Announcement", title: str(a?.title), date: str(a?.date), linkText: str(a?.linkText), linkHref: str(a?.linkHref) });
  let current = fromFile(ctx.store.data.settings.announcement);
  const id = nextId("announce");
  const title = h("textarea", { class: "input input--area", attrs: { id, rows: 2, maxlength: 140 } });
  title.value = current.title;
  const label = h("input", { class: "input", attrs: { type: "text", id: `${id}-label`, maxlength: 30, autocomplete: "off" }, value: current.label });
  const date = h("input", { class: "input", attrs: { type: "date", id: `${id}-date` }, value: current.date });
  const linkText = h("input", { class: "input", attrs: { type: "text", id: `${id}-link-text`, maxlength: 30, autocomplete: "off", placeholder: "e.g. Get directions" }, value: current.linkText });
  const linkHref = h("input", { class: "input", attrs: { type: "text", id: `${id}-link-href`, autocomplete: "off", spellcheck: "false", placeholder: "https://… or /events/" }, value: current.linkHref });
  const show = h("input", { attrs: { type: "checkbox", id: `${id}-show` }, checked: current.show });

  const tile = h("p", { class: "announce-preview__date" });
  const pLabel = h("p", { class: "announce-preview__label" });
  const pTitle = h("p", { class: "announce-preview__title" });
  const pWhen = h("p", { class: "announce-preview__when" });
  const pButton = h("span", { class: "announce-preview__button" });
  const preview = h("div", { class: "announce-preview", attrs: { "aria-hidden": "true" } }, tile, h("div", { class: "announce-preview__body" }, pLabel, pTitle, pWhen), pButton);
  const dateHint = h("p", { class: "field__hint" });
  const host = h("div");

  const clean = (): Announcement => ({ show: show.checked, label: label.value.trim() || "Announcement", title: title.value.trim(), date: date.value, linkText: linkText.value.trim(), linkHref: linkHref.value.trim() });
  const same = (a: Announcement, b: Announcement) => a.show === b.show && a.label === b.label && a.title === b.title && a.date === b.date && a.linkText === b.linkText && a.linkHref === b.linkHref;
  const render = () => {
    const next = clean();
    const past = Boolean(next.date) && next.date < melbourneToday();
    const [y, m, d] = next.date ? next.date.split("-").map(Number) : [];
    const weekday = next.date ? WEEKDAYS[new Date(y!, m! - 1, d!).getDay()]! : "";
    mount(tile, next.date ? [h("span", { text: weekday }), h("strong", { text: String(d) }), h("span", { text: shortDate(next.date).replace(/^\d+\s/u, "") })] : []);
    tile.hidden = !next.date;
    pLabel.textContent = next.label;
    pTitle.textContent = next.title || "(no title yet)";
    pWhen.textContent = next.date ? `${weekday} ${shortDate(next.date)}` : "";
    pWhen.hidden = !next.date;
    pButton.textContent = next.linkText;
    pButton.hidden = !next.linkText;
    preview.classList.toggle("is-off", !next.show || past);
    dateHint.textContent = past
      ? "This date has passed, so the website no longer shows the announcement (it comes down at the next rebuild: each morning, or when anything is saved)."
      : "Optional. Shows the date, and takes the announcement down by itself the day after.";
    dateHint.classList.toggle("is-error", past);
  };
  const sync = () => {
    render();
    markUnsaved("announcement", !same(clean(), current));
  };
  for (const el of [title, label, date, linkText, linkHref]) el.addEventListener("input", sync);
  show.addEventListener("change", sync);

  const save = button("Save announcement", async () => {
    const next = clean(); // what was on screen at the click is what gets saved
    const base = current;
    save.disabled = true;
    const sha = await ctx.save(next.show ? "Update the home page announcement" : "Hide the home page announcement",
      [jsonEdit<Settings>(DATA.settings, (s) => {
        if (!same(fromFile(s.announcement), base)) throw new ConflictError(CHANGED_ELSEWHERE);
        s.announcement = next;
      }, (s) => s.announcement)], host);
    save.disabled = false;
    if (!sha) return;
    current = next;
    afterSave(ctx, "announcement", !same(clean(), current));
  }, "primary");
  render();

  /** A labelled control whose hint is read out with it. */
  const labelled = (text: string, control: HTMLElement, hint?: HTMLElement | string, wide = false) => {
    const hintEl = typeof hint === "string" ? h("p", { class: "field__hint", text: hint }) : hint ?? null;
    if (hintEl) {
      hintEl.id = `${control.id}-hint`;
      control.setAttribute("aria-describedby", hintEl.id);
    }
    return h("div", { class: ["field", wide && "field--wide"] }, h("label", { class: "field__label", attrs: { for: control.id }, text }), control, hintEl);
  };
  return card("Home page announcement",
    h("p", { class: "card__lede", text: "The coloured band at the top of the home page, for news such as a special service or a change of place." }),
    preview,
    h("div", { class: "form-grid" },
      labelled("Announcement", title, "One short line, e.g. Our first worship service at 100 Sydney Road, Coburg.", true),
      labelled("Date", date, dateHint),
      labelled("Small label above it", label),
      labelled("Button label", linkText, "Optional."),
      labelled("Button link", linkHref, "A web address starting with https://, or a page on this site such as /events/.")),
    h("div", { class: "row row--between" },
      h("label", { class: "switch", attrs: { for: `${id}-show` } }, show, h("span", { class: "switch__track", attrs: { "aria-hidden": "true" } }), h("span", { text: "Show on the home page" })),
      save),
    host);
}
