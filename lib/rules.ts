import * as chrono from "chrono-node";
import type { ProjectType } from "./types";
import { findVagueTerms } from "./lexicon";

/**
 * Mask emails and phone numbers before any text leaves our server.
 * Masking keeps the same length so character offsets stay valid.
 */
export function redact(text: string): { text: string; count: number } {
  let count = 0;
  const mask = (m: string) => {
    count++;
    return m.replace(/[^\s]/g, "•");
  };
  let out = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, mask);
  out = out.replace(/\+?\(?\d[\d\s()-]{8,16}\d\b/g, (m) => (m.replace(/\D/g, "").length >= 10 ? mask(m) : m));
  return { text: out, count };
}

export interface Candidate {
  fieldId: string;
  label: string;
  value: string;
  status: "confirmed" | "unclear";
  quote: string;
  reason?: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function firstMatch(text: string, re: RegExp): RegExpExecArray | null {
  re.lastIndex = 0;
  return re.exec(text);
}

function allMatches(text: string, re: RegExp): RegExpExecArray[] {
  const out: RegExpExecArray[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push(m);
    if (!re.global) break;
  }
  return out;
}

const FEATURE_WORDS: [RegExp, string][] = [
  [/\bcontact (?:us )?form\b/gi, "Contact form"],
  [/\b(?:a |an )?blog\b/gi, "Blog"],
  [/\b(?:photo |image )?gallery\b/gi, "Gallery"],
  [/\b(?:log ?in|sign ?in|sign ?up|user accounts?)\b/gi, "User login / accounts"],
  [/\b(?:shopping )?cart\b/gi, "Shopping cart"],
  [/\bsearch\b/gi, "Search"],
  [/\b(?:live )?chat\b/gi, "Chat"],
  [/\bwhatsapp (?:button|chat|link|integration)\b/gi, "WhatsApp button"],
  [/\b(?:customer )?reviews?\b|\btestimonials?\b/gi, "Reviews / testimonials"],
  [/\bnewsletter\b/gi, "Newsletter sign-up"],
  [/\badmin (?:panel|dashboard)\b|\bdashboard\b/gi, "Admin dashboard"],
  [/\bpush notifications?\b|\bnotifications?\b/gi, "Notifications"],
  [/\b(?:google )?maps?\b|\blocation\b/gi, "Map / location"],
  [/\b(?:see|show|display|view)(?:ing)? (?:our |the )?menu\b|\bmenu\b/gi, "Menu display"],
  [/\bbook(?:ing)? (?:an? )?appointments?\b|\bappointments?\b/gi, "Appointment booking"],
  [/\bmulti[- ]?language\b|\bmultilingual\b|\bhindi and english\b/gi, "Multiple languages"],
  [/\bportfolio\b/gi, "Portfolio"],
  [/\bproduct (?:catalog(?:ue)?|listing|pages?)\b/gi, "Product catalogue"],
  [/\bworkout plans?\b|\bdiet plans?\b|\bprogress track(?:ing|er)\b/gi, "Plans / progress tracking"],
];

const DELIVERABLES: [RegExp, string][] = [
  [/\b(?:e-?commerce|online store|online shop)(?: (?:site|website))?\b/i, "E-commerce website"],
  [/\blanding page\b/i, "Landing page"],
  [/\bportfolio (?:site|website)\b/i, "Portfolio website"],
  [/\bweb ?site\b/i, "Website"],
  [/\b(?:android and ios|ios and android) app\b/i, "Mobile app (Android and iOS)"],
  [/\bandroid app\b/i, "Android app"],
  [/\b(?:ios|iphone) app\b/i, "iOS app"],
  [/\bmobile app\b|\bapp\b/i, "Mobile app"],
  [/\blogo\b/i, "Logo"],
  [/\bbrand(?:ing| identity)\b/i, "Brand identity"],
  [/\bsocial media (?:posts?|content|management)\b/i, "Social media content"],
];

/**
 * Rules-only extraction. Every candidate's quote is an exact substring of the
 * text, so it always passes verification. Used as the fallback when the
 * language model is unavailable, and to parse client replies offline.
 */
export function ruleCandidates(text: string, type: ProjectType, onlyFields?: Set<string>): Candidate[] {
  const out: Candidate[] = [];
  const want = (f: string) => !onlyFields || onlyFields.has(f);
  const push = (c: Candidate) => {
    if (want(c.fieldId)) out.push(c);
  };

  // Deliverable
  for (const [re, label] of DELIVERABLES) {
    const m = firstMatch(text, re);
    if (m) {
      push({ fieldId: type === "design" ? "design_items" : "deliverable", label: type === "design" ? "Design items" : "Deliverable", value: label, status: "confirmed", quote: m[0] });
      break;
    }
  }

  // Pages
  const pages = firstMatch(text, /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:page|pager)s?\b/i);
  if (pages) push({ fieldId: "pages", label: "Pages", value: `${pages[1]} pages`, status: "confirmed", quote: pages[0] });
  else {
    const list = firstMatch(text, /\b(?:pages?(?: like| such as|:)?\s+)?((?:home|about(?: us)?|contact(?: us)?|services|gallery|menu|blog|shop|pricing|faq|team|careers)(?:\s*(?:,|and|&|\/)\s*(?:home|about(?: us)?|contact(?: us)?|services|gallery|menu|blog|shop|pricing|faq|team|careers)){1,})(?:\s+pages?)?/i);
    if (list) push({ fieldId: "pages", label: "Pages", value: cap(list[1]), status: "confirmed", quote: list[0].trim() });
  }

  // Features
  const seen = new Set<string>();
  for (const [re, label] of FEATURE_WORDS) {
    const m = allMatches(text, re)[0];
    if (m && !seen.has(label)) {
      seen.add(label);
      push({ fieldId: "features", label: "Feature", value: label, status: "confirmed", quote: m[0] });
    }
  }

  // Payments / ordering
  const noPay = firstMatch(text, /\b(?:no|not|don't|do not|doesn't|does not|won't|without|never)\b[^.!?\n]{0,25}\b(?:online payments?|payments?|pay online|payment gateway|subscriptions?)\b/i);
  const pay = firstMatch(text, /\b(?:online payments?|pay online|payment gateway|razorpay|stripe|paytm|upi|card payments?|subscriptions?)\b/i);
  if (noPay) push({ fieldId: "transactions", label: "Payments / bookings", value: "No online payments", status: "confirmed", quote: noPay[0] });
  else if (pay) push({ fieldId: "transactions", label: "Payments / bookings", value: `Online payments (${pay[0]})`, status: "confirmed", quote: pay[0] });
  else {
    const order = firstMatch(text, /\b(?:order(?:ing)?|book(?:ing)?|buy(?:ing)?|purchase|sell(?:ing)?|reservations?)\b(?:\s+\w+){0,2}/i);
    if (order) push({ fieldId: "transactions", label: "Payments / bookings", value: "Ordering or booking is mentioned", status: "unclear", quote: order[0], reason: "It isn't clear whether customers pay online or just send a request you follow up." });
  }

  // Deadline: explicit date beats vague wording
  const dates = chrono.parse(text, new Date(), { forwardDate: true });
  const dated = dates.find((d) => /\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month/i.test(d.text));
  if (dated) {
    const vagueDate = /^(?:this|next) (?:week|month)$|^(?:today|tomorrow)$/i.test(dated.text.trim());
    push({ fieldId: "deadline", label: "Deadline", value: vagueDate ? `Around ${dated.text}` : dated.start.date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), status: vagueDate ? "unclear" : "confirmed", quote: dated.text, reason: vagueDate ? "A rough period, not a date." : undefined });
  } else {
    const t = findVagueTerms(text).find((v) => v.fieldHint === "deadline");
    if (t) push({ fieldId: "deadline", label: "Deadline", value: "To be confirmed", status: "unclear", quote: t.term, reason: t.why });
  }

  // Budget
  const money = firstMatch(text, /(?:₹|rs\.?|inr|\$|usd|€|£)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|l|lakhs?|lacs?|thousand)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:k|l|lakhs?|lacs?|thousand)?\s?(?:rupees|rs|inr|dollars|usd)\b/i);
  if (money) {
    const ctx = firstMatch(text, new RegExp(`(?:budget|around|about|approx(?:imately)?|max(?:imum)?|up to|under)?\\s*(?:is\\s*|of\\s*)?${money[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"));
    push({ fieldId: "budget", label: "Budget", value: money[0].trim(), status: "confirmed", quote: (ctx?.[0] ?? money[0]).trim() });
  } else {
    const t = findVagueTerms(text).find((v) => v.fieldHint === "budget");
    if (t) push({ fieldId: "budget", label: "Budget", value: "To be confirmed", status: "unclear", quote: t.term, reason: t.why });
  }

  // Content provider
  const clientContent = firstMatch(text, /\b(?:we|i)(?:'ll| will| can| shall)? (?:provide|send|share|give|supply)\b[^.!?\n]{0,50}\b(?:content|text|images?|photos?|pictures?|logo|menu|details)\b/i);
  const builderContent = firstMatch(text, /\byou(?:'ll| will| can| should)? (?:write|create|provide|source|arrange|design)\b[^.!?\n]{0,40}\b(?:content|text|images?|photos?|pictures?|copy)\b/i);
  if (clientContent) push({ fieldId: "content", label: "Content provider", value: "Client provides content", status: "confirmed", quote: clientContent[0] });
  else if (builderContent) push({ fieldId: "content", label: "Content provider", value: "Builder creates content", status: "confirmed", quote: builderContent[0] });

  // Style
  const styleRef = firstMatch(text, /\b(?:like|similar to|inspired by)\s+(?:https?:\/\/)?[\w-]+\.(?:com|in|io|co|org|net)\b/i);
  if (styleRef) push({ fieldId: "style", label: "Look and feel", value: `Reference: ${styleRef[0]}`, status: "confirmed", quote: styleRef[0] });
  else {
    const t = findVagueTerms(text).find((v) => v.fieldHint === "style");
    if (t) push({ fieldId: "style", label: "Look and feel", value: `"${t.term}" (style not defined)`, status: "unclear", quote: t.term, reason: t.why });
  }

  // Platforms
  const both = firstMatch(text, /\b(?:android and ios|ios and android|both platforms|android and iphone|iphone and android)\b/i);
  const plat = both ?? firstMatch(text, /\b(?:android|ios|iphone)\b/i);
  if (plat) push({ fieldId: "platforms", label: "Platforms", value: both ? "Android and iOS" : cap(plat[0]), status: "confirmed", quote: plat[0] });

  // Accounts / admin
  const acc = firstMatch(text, /\b(?:log ?in|sign ?up|sign ?in|user accounts?|register)\b/i);
  if (acc) push({ fieldId: "accounts", label: "User accounts", value: "Users have accounts", status: "confirmed", quote: acc[0] });
  const adm = firstMatch(text, /\badmin (?:panel|dashboard)\b/i);
  if (adm) push({ fieldId: "admin", label: "Admin panel / backend", value: "Admin panel needed", status: "confirmed", quote: adm[0] });

  // Domain / hosting
  const dom = firstMatch(text, /\b(?:already (?:have|own|bought)|we have|we own|i have)\b[^.!?\n]{0,20}\b(?:domain|hosting)\b/i);
  if (dom) push({ fieldId: "domain_hosting", label: "Domain & hosting", value: "Client already has domain/hosting", status: "confirmed", quote: dom[0] });

  // Self-editing
  const cms = firstMatch(text, /\b(?:update|edit|change|manage)\b[^.!?\n]{0,30}\b(?:ourselves|myself|by ourselves|on our own)\b|\b(?:wordpress|cms)\b/i);
  if (cms) push({ fieldId: "self_editing", label: "Editing content", value: "Client wants to edit content", status: "confirmed", quote: cms[0] });

  // Revisions
  const rev = firstMatch(text, /\b(\d+|one|two|three|four|five)\s+(?:rounds? of )?(?:revisions?|changes|iterations)\b/i);
  if (rev) push({ fieldId: "revisions", label: "Revisions", value: `${rev[1]} rounds`, status: "confirmed", quote: rev[0] });

  // Design items
  if (type === "design") {
    for (const [re, label] of [[/\blogo\b/i, "Logo"], [/\bbusiness cards?\b/i, "Business card"], [/\bletterhead\b/i, "Letterhead"], [/\b(?:social media )?templates?\b/i, "Social media templates"], [/\bposters?\b/i, "Poster"], [/\bflyers?\b/i, "Flyer"], [/\bbrochures?\b/i, "Brochure"], [/\bpackaging\b/i, "Packaging"]] as [RegExp, string][]) {
      const m = firstMatch(text, re);
      if (m) push({ fieldId: "design_items", label: "Design items", value: label, status: "confirmed", quote: m[0] });
    }
    const concepts = firstMatch(text, /\b(\d+|one|two|three|four|five|a few|some|several|multiple)\s+(?:\w+\s+)?(?:options|concepts|designs|variations|versions)\b/i);
    if (concepts) {
      const vague = /few|some|several|multiple/i.test(concepts[1]);
      push({ fieldId: "concepts", label: "Concepts", value: vague ? "A number of options (not specified)" : `${concepts[1]} options`, status: vague ? "unclear" : "confirmed", quote: concepts[0], reason: vague ? "No exact number of options." : undefined });
    }
    const fmt = firstMatch(text, /\b(?:svg|png|pdf|ai|eps|psd|jpe?g)\b(?:\s*(?:,|and|&|\/)\s*(?:svg|png|pdf|ai|eps|psd|jpe?g))*/i);
    if (fmt) push({ fieldId: "formats", label: "File formats", value: fmt[0].replace(/\b(?!and\b)\w+\b/gi, (w) => w.toUpperCase()), status: "confirmed", quote: fmt[0] });
  }

  // Marketing
  if (type === "marketing") {
    for (const ch of allMatches(text, /\b(?:instagram|facebook|linkedin|youtube|twitter|email newsletter|google ads|blog)\b/gi)) {
      push({ fieldId: "channels", label: "Channels", value: cap(ch[0]), status: "confirmed", quote: ch[0] });
    }
    const q = firstMatch(text, /\b(\d+)\s+(?:posts?|reels?|articles?|videos?|blogs?|ads?|stories)\b/i);
    if (q) push({ fieldId: "quantity", label: "Quantity", value: q[0], status: "confirmed", quote: q[0] });
    const dur = firstMatch(text, /\b(?:per|a|every|each)\s+(?:day|week|month)\b|\b(?:daily|weekly|monthly)\b|\bfor\s+(?:\d+|one|two|three|six)\s+(?:weeks?|months?)\b/i);
    if (dur) push({ fieldId: "duration", label: "Duration / frequency", value: dur[0], status: "confirmed", quote: dur[0] });
  }

  // Goal (light): "so that / so customers can / to help"
  const goal = firstMatch(text, /\bso (?:that )?(?:customers|people|users|clients|students|visitors)\b[^.!?\n]{3,80}/i);
  if (goal) push({ fieldId: "goal", label: "Goal / purpose", value: cap(goal[0].replace(/^so (?:that )?/i, "")), status: "confirmed", quote: goal[0] });

  return out;
}
