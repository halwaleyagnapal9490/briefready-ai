export interface Sample {
  id: string;
  title: string;
  text: string;
  reply: string;
}

/** One-click examples so judges and first-time users can try the product without writing anything. */
export const SAMPLES: Sample[] = [
  {
    id: "bakery",
    title: "Bakery website",
    text: "Hi! We're a small bakery in Pune called Sweet Crumbs. We need a modern website quickly so customers can see our menu and order cakes. Budget around ₹25k. Can you do it?",
    reply: "Thanks! Customers should just send an order request on WhatsApp, no online payment. We need it live by 15 January. We'll send you the menu, prices and photos. Pages: Home, Menu, About and Contact. We already have a domain.",
  },
  {
    id: "gym",
    title: "Gym mobile app",
    text: "Looking for someone to build an app for my gym, kind of like a simple fitness app where members can see workout plans and track progress. Should work on Android. Need it ASAP, budget is flexible. Also an admin panel so trainers can add plans.",
    reply: "Members should log in with their phone number. Android only for now, iPhone later. Launch date is 1 March. Budget up to ₹1.5 lakh. We don't need payments in the app.",
  },
  {
    id: "brand",
    title: "Café branding",
    text: "We're opening a café next month and need a logo and some branding stuff. Something clean and premium, like Blue Tokai. Please send a few options. Need PNG and SVG files.",
    reply: "We need the logo, a menu card design and Instagram post templates. 3 logo options to start, and 2 rounds of revisions. Final files by 20 January.",
  },
];
