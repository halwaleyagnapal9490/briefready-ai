import type { ProjectType } from "./types";

export type Affects = "cost" | "scope" | "timeline" | "quality";

export interface ChecklistField {
  id: string;
  label: string;
  /** What a builder needs decided, used in prompts. */
  description: string;
  /** Default plain-language question to the client. */
  question: string;
  /** 1–5: how much the answer changes cost, scope or start date. */
  impact: number;
  affects: Affects[];
}

const F = (id: string, label: string, description: string, question: string, impact: number, affects: Affects[]): ChecklistField => ({ id, label, description, question, impact, affects });

const COMMON = {
  deliverable: F("deliverable", "Deliverable", "What exactly will be handed over (e.g. website, Android app, logo files).", "What exactly would you like us to deliver at the end of the project?", 5, ["scope", "cost"]),
  goal: F("goal", "Goal / purpose", "Why the client wants it and what success looks like for their business.", "What is the main goal of this project? What should it help your business achieve?", 3, ["scope"]),
  audience: F("audience", "Target audience", "Who will use the product.", "Who are the main people who will use this?", 2, ["scope"]),
  features: F("features", "Features", "Specific things users must be able to do.", "Which specific features do you need? Please list the things users must be able to do.", 5, ["scope", "cost", "timeline"]),
  content: F("content", "Content provider", "Who supplies text, images, logos, product data.", "Will you provide the text, images and logo, or should we create or source them?", 4, ["timeline", "cost"]),
  deadline: F("deadline", "Deadline", "An exact date the work must be live or delivered.", "By what exact date do you need this ready?", 5, ["timeline", "cost"]),
  budget: F("budget", "Budget", "A figure or range the client can spend.", "What budget range do you have in mind for this project?", 5, ["cost", "scope"]),
  style: F("style", "Look and feel", "Visual style, brand colours, reference examples.", "Could you share 2–3 examples (websites, apps or designs) whose style you like?", 2, ["quality"]),
  done: F("done", "Definition of done", "How both sides will agree the work is finished.", "How will we agree the project is complete? Is there anything it must do or pass before sign-off?", 4, ["scope"]),
  revisions: F("revisions", "Revisions", "How many rounds of changes are included.", "How many rounds of changes would you like included?", 3, ["cost", "timeline"]),
  maintenance: F("maintenance", "After launch", "Who updates, hosts and maintains it after delivery.", "After delivery, who will maintain and update it? Do you need ongoing support?", 2, ["cost"]),
};

export const CHECKLISTS: Record<ProjectType, { label: string; fields: ChecklistField[] }> = {
  website: {
    label: "Website",
    fields: [
      COMMON.deliverable,
      F("pages", "Pages", "Which pages and how many.", "Which pages do you need (for example Home, About, Services, Contact)?", 5, ["scope", "cost"]),
      COMMON.features,
      F("transactions", "Payments / bookings", "Whether visitors pay, book or order online, or only enquire.", "Should customers be able to pay or book online, or just send an enquiry that you follow up?", 5, ["cost", "scope", "timeline"]),
      COMMON.content,
      F("self_editing", "Editing content", "Whether the client needs to update content themselves (CMS).", "Will you want to update text, prices or photos yourself after launch?", 3, ["cost", "scope"]),
      F("domain_hosting", "Domain & hosting", "Whether a domain and hosting already exist and who pays for them.", "Do you already have a domain name and hosting, or should we set them up?", 3, ["cost", "timeline"]),
      COMMON.deadline,
      COMMON.budget,
      COMMON.style,
      COMMON.done,
      COMMON.revisions,
      COMMON.audience,
      COMMON.goal,
    ],
  },
  mobile_app: {
    label: "Mobile app",
    fields: [
      COMMON.deliverable,
      F("platforms", "Platforms", "Android, iOS or both; native or cross-platform.", "Do you need the app on Android, iPhone, or both?", 5, ["cost", "scope", "timeline"]),
      COMMON.features,
      F("accounts", "User accounts", "Whether users sign up / log in, and how.", "Will users need to create an account and log in?", 4, ["scope", "cost"]),
      F("admin", "Admin panel / backend", "Whether the client needs a dashboard to manage data.", "Do you need an admin panel to manage users, content or orders?", 4, ["scope", "cost"]),
      F("transactions", "Payments", "In-app payments or subscriptions.", "Will the app take payments or subscriptions?", 5, ["cost", "scope"]),
      COMMON.content,
      F("publishing", "Store publishing", "Who publishes to Play Store / App Store and owns the accounts.", "Should we publish the app to the Play Store / App Store, and do you have developer accounts?", 3, ["timeline", "cost"]),
      COMMON.deadline,
      COMMON.budget,
      COMMON.style,
      COMMON.done,
      COMMON.maintenance,
      COMMON.audience,
    ],
  },
  design: {
    label: "Design / branding",
    fields: [
      F("design_items", "Design items", "Exactly which assets: logo, business card, social templates, etc.", "Which design items do you need (for example logo, business card, social media templates)?", 5, ["scope", "cost"]),
      F("concepts", "Concepts", "How many initial concepts or options to present.", "How many initial design options would you like to choose from?", 3, ["cost", "timeline"]),
      F("existing_brand", "Existing brand", "Existing colours, fonts, guidelines to follow.", "Do you have existing brand colours, fonts or guidelines we should follow?", 3, ["scope"]),
      F("formats", "File formats", "Which files are delivered (AI, SVG, PNG, PDF) and for which uses.", "Which file formats do you need, and where will the designs be used (print, web, social)?", 3, ["scope"]),
      COMMON.style,
      COMMON.deadline,
      COMMON.budget,
      COMMON.revisions,
      COMMON.done,
      COMMON.audience,
    ],
  },
  marketing: {
    label: "Content / marketing",
    fields: [
      F("channels", "Channels", "Which platforms: Instagram, LinkedIn, email, blog, ads.", "Which platforms or channels should this cover?", 5, ["scope", "cost"]),
      F("quantity", "Quantity", "How many posts, articles, videos or ads.", "How many pieces of content do you need (posts, articles, videos)?", 5, ["scope", "cost"]),
      F("duration", "Duration / frequency", "Over what period and how often.", "Over what period should this run, and how often should content go out?", 4, ["cost", "timeline"]),
      COMMON.content,
      F("approval", "Approval process", "Who approves content before it goes live.", "Who will review and approve content before it is published?", 3, ["timeline"]),
      F("metrics", "Success measure", "What result counts as success (followers, leads, sales).", "How will you measure whether this worked (for example leads, followers or sales)?", 3, ["scope"]),
      COMMON.deadline,
      COMMON.budget,
      COMMON.style,
      COMMON.audience,
    ],
  },
  general: {
    label: "General project",
    fields: [COMMON.deliverable, COMMON.goal, COMMON.features, COMMON.content, COMMON.deadline, COMMON.budget, COMMON.done, COMMON.revisions, COMMON.audience, COMMON.style],
  },
};

export function getChecklist(type: ProjectType) {
  return CHECKLISTS[type] ?? CHECKLISTS.general;
}

export function fieldById(type: ProjectType, id: string): ChecklistField | undefined {
  return getChecklist(type).fields.find((f) => f.id === id);
}

/** Simple keyword-based project type detection, used when the model is unavailable or to cross-check it. */
export function detectProjectType(text: string): ProjectType {
  const t = text.toLowerCase();
  const score: Record<ProjectType, number> = { website: 0, mobile_app: 0, design: 0, marketing: 0, general: 0 };
  const add = (type: ProjectType, re: RegExp, w = 1) => {
    const m = t.match(re);
    if (m) score[type] += m.length * w;
  };
  add("website", /\b(website|web site|site|landing page|webpage|web page|e-?commerce|online store|portfolio site|wordpress|shopify|domain)\b/g, 2);
  add("mobile_app", /\b(mobile app|android|ios|iphone|play ?store|app ?store|flutter|react native)\b/g, 2);
  add("mobile_app", /\bapp\b/g, 1);
  add("design", /\b(logo|branding|brand identity|business card|poster|flyer|banner|brochure|packaging|illustration|ui design|mockup)\b/g, 2);
  add("marketing", /\b(instagram|social media|posts?|reels?|seo|ads?|campaign|content calendar|newsletter|blog posts?|linkedin|marketing)\b/g, 2);
  const best = (Object.entries(score) as [ProjectType, number][]).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : "general";
}
