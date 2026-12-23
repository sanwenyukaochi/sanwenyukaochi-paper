export const SITE = {
  title: "sanwenyukaochi",
  description:
    "Java, Spring Boot, software architecture, and engineering practices by sanwenyukaochi.",
  author: "sanwenyukaochi",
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

const accounts = {
  GitHub: "https://github.com/sanwenyukaochi",
  LinkedIn: "https://www.linkedin.com/in/sanwenyukaochi",
  YouTube: "https://www.youtube.com/@sanwenyukaochi",
  Twitter: "https://x.com/sanwenyukaochi",
  Bluesky: "https://bsky.app/profile/sanwenyukaochi.bsky.social",
};
export const SOCIAL_LINKS = Object.entries(accounts)
  .filter(([, url]) => url)
  .map(([label, href]) => ({ label, href }));
