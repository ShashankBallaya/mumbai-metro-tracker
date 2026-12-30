/** Press coverage of the site. The hub banner and the footer list every outlet; each story has a thank-you page under /press/. */
export interface PressStory {
  /** The page slug under /press/. */
  slug: string;
  outlet: string;
  outlet_mr: string;
  headline: string;
  /** BCP 47 tag of the headline when it is not in English, e.g. 'mr'. */
  headline_lang?: string;
  /** Our English translation of a headline that is not in English. */
  headline_en?: string;
  writer: string;
  photographer?: string;
  /** Publication day, YYYY-MM-DD. */
  date: string;
  href: string;
  /** The outlet's own social posts of the story. */
  posts: { label: string; href: string }[];
  /** A few words the writer sent for the thank-you page, word for word. */
  words?: { text: string; by: string };
  /** The thank-you sentence under the headline, after "On <date>, <outlet> told its readers about the site." */
  thanks: string;
  /** The maker's paragraph about this writer, between the opening and closing paragraphs of the note. */
  writer_note?: string;
}

/** Newest first: the hub banner, the footer and the About page list them in this order. */
export const PRESS: PressStory[] = [
  {
    slug: 'mumbai-tarun-bharat',
    outlet: 'Mumbai Tarun Bharat',
    outlet_mr: 'मुंबई तरुण भारत',
    headline: '‘मुंबई मेट्रो’चा वाटाड्या...',
    headline_lang: 'mr',
    headline_en: 'The guide to Mumbai Metro',
    writer: 'Vijay Kulkarni',
    date: '2026-12-30',
    href: 'https://www.mahamtb.com/Encyc/2026/12/30/mumbai-metro-trackermumbai-metro-tracker-shashank-ballaya-metro-website-mumbai.php',
    posts: [],
    thanks: 'Our thanks to Vijay Kulkarni sir and the whole Mumbai Tarun Bharat team for telling the story of a small, independent project in Marathi.',
  },
  {
    slug: 'mid-day',
    outlet: 'mid-day',
    outlet_mr: 'मिड-डे',
    headline: 'Mumbai: New website built by 24-year-old tracks construction progress, costs and delays of 21 metro corridors',
    writer: 'Rajendra B. Aklekar',
    photographer: 'Satej Shinde',
    date: '2026-11-09',
    href: 'https://www.mid-day.com/mumbai/mumbai-news/article/mumbai-new-website-built-by-24-year-old-tracks-construction-progress-costs-and-delays-of-21-metro-corridors-23659102',
    posts: [
      { label: 'X', href: 'https://x.com/mid_day/status/2119635740267303175' },
      { label: 'Instagram', href: 'https://www.instagram.com/p/DfgYbl7H8jO/' },
    ],
    // Sent by Rajendra B. Aklekar on WhatsApp for this page, Nov 2026.
    words: {
      text: 'A fantastic initiative by a young mind! Public infrastructure projects affect all of us, and citizens deserve to know how they’re progressing, where their money is going, and why delays occur. Making this information easily accessible is a meaningful step towards greater transparency and accountability. It also shows how individual initiative and smart use of technology can help bridge the information gap between authorities and citizens. We need more such efforts that encourage public awareness, informed discussions and better governance. Truly commendable!',
      by: 'Rajendra B. Aklekar',
    },
    thanks: 'Our thanks to Rajendra B. Aklekar sir and the whole mid-day team for giving a small, independent project a place in the paper.',
    writer_note: 'Rajendra B. Aklekar sir has written about Mumbai\'s railways for many years. Readers trust his reporting because he checks his facts. For him to look at this site, ask hard questions and then write about it means a great deal to me.',
  },
  {
    slug: 'curly-tales',
    outlet: 'Curly Tales',
    outlet_mr: 'कर्ली टेल्स',
    headline: "A 24-Year-Old From Kalyan Builds A Website To Track Mumbai's Entire Metro Network",
    writer: 'Tanvi Shrivastava',
    date: '2026-11-09',
    href: 'https://curlytales.com/india/trending/a-year-old-from-kalyan-builds-a-website-to-track-mumbais-entire-metro-network/',
    posts: [],
    thanks: 'Our thanks to Tanvi Shrivastava and the whole Curly Tales team for sharing a small, independent project with their readers.',
  },
];

export const pressBySlug = (slug: string) => PRESS.find((p) => p.slug === slug);
