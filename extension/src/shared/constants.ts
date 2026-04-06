// Phrases that immediately identify AI-generated content (no API call needed)
export const EXPLICIT_AI_PHRASES: RegExp[] = [
  /\bAs an AI( language model)?\b/i,
  /\bI('m| am) (just |)an AI\b/i,
  /\bI('m| am) (just |)a large language model\b/i,
  /\bAs a language model\b/i,
];

// Platform-native AI disclosure label selectors
export const PLATFORM_AI_LABEL_SELECTORS: string[] = [
  '[aria-label*="AI-assisted"]',
  '[aria-label*="Written with AI"]',
  '[aria-label*="AI generated"]',
  '[data-testid*="ai-label"]',
  '[class*="ai-label"]',
  '[class*="ai-generated"]',
];

export const PLATFORM_SELECTORS = {
  twitter: {
    feedRoot: '[data-testid="primaryColumn"]',
    post: 'article[data-testid="tweet"]',
    postText: '[data-testid="tweetText"]',
    authorLink: '[data-testid="User-Name"] a[href^="/"]',
  },
  linkedin: {
    feedRoot: ".scaffold-finite-scroll__content",
    post: ".feed-shared-update-v2",
    postText: ".feed-shared-update-v2__description",
    authorName: ".feed-shared-actor__name",
  },
  facebook: {
    feedRoot: '[role="feed"]',
    post: '[role="article"]',
    postText: null, // use article.innerText
    authorLink: 'h2 a[role="link"]',
  },
} as const;

// Text that appears in Facebook article UI and should be stripped before analysis
export const FACEBOOK_UI_NOISE = [
  "Like",
  "Comment",
  "Share",
  "Most relevant",
  "View more comments",
  "Write a comment",
];
