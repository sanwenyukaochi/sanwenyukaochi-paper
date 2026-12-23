export const SITE = {
  title: "sanwenyukaochi",
  description: "A fixed test site.",
  author: "Example Author",
  authorBio:
    "I write about Java, Spring Boot, software architecture, and the practical lessons I learn while building software.",
  authorImage: "/web-app-manifest-512x512.png",
  supportUrl: "",
  postsPerPage: 12,
  feedLimit: 50,
} as const;

export const AI_FILES = ["llms.txt", "llms-full.txt"] as const;

export const NAV_ITEMS = [
  "Home",
  "Blog",
  "Conferences",
  "Books",
  "Projects",
  "Courses",
  "Tutorials",
  "About",
].map((label) => ({
  label,
  href: label === "Home" ? "/" : "/" + label.toLowerCase() + "/",
}));

export const SOCIAL_LINKS = ["GitHub", "LinkedIn", "YouTube", "Twitter", "Bluesky"].map(
  (label) => ({ label, href: "https://example.org/" + label.toLowerCase() }),
);
