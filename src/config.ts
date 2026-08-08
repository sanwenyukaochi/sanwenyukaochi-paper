export const SITE = {
  title: "sanwenyukaochi",
  description: "The personal blog of sanwenyukaochi",
  subtitle: "Learning, thinking, and building",
  author: "sanwenyukaochi",
  authorRole: "Blogger",
  authorBio: "Welcome to the personal blog of sanwenyukaochi.",
  authorImage: "/web-app-manifest-512x512.png",
  locale: "zh-CN",
  postsPerPage: 12,
} as const;

export const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Blog", href: "/blog/" },
  { label: "Tutorials", href: "/tutorials/" },
  { label: "Books", href: "/books/" },
  { label: "Courses", href: "/courses/" },
  { label: "Videos", href: "/blog/videos/" },
  { label: "Projects", href: "/projects/" },
  { label: "Conferences", href: "/conferences/" },
  { label: "Support", href: "/support/" },
  { label: "About", href: "/about/" },
] as const;

export const SOCIAL_LINKS = [
  { label: "GitHub", href: "https://github.com/sanwenyukaochi", icon: "github" },
  { label: "Twitter", href: "https://twitter.com/sanwenyukaochi", icon: "x" },
  { label: "YouTube", href: "https://www.youtube.com/@sanwenyukaochi", icon: "youtube" },
] as const;
