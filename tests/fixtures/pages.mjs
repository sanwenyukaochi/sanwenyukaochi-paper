// Stable targets for the navigation and legacy redirects, independent of personal content.
export const pages = {
  about: { title: "About", template: "about" },
  books: {
    title: "Books",
    template: "books",
    books: [{ title: "Example", url: "https://example.org/book", image: "/apple-touch-icon.png" }],
  },
  conferences: { title: "Conferences" },
  contact: { title: "Contact Me", slug: "blog/contact-me" },
  courses: { title: "Courses", template: "courses" },
  privacy: { title: "Privacy", slug: "blog/privacy_policy" },
  projects: { title: "Projects" },
  support: { title: "Support", template: "support" },
  tutorials: { title: "Tutorials" },
  videos: { title: "Videos", slug: "blog/videos" },
};
