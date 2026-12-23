// Adapted from SivaLabs main.js (Apache-2.0).
function disclosure(button: HTMLButtonElement, panel: HTMLElement, mobile?: MediaQueryList) {
  const setOpen = (open: boolean) => {
    button.setAttribute("aria-expanded", String(open));
    panel.hidden = !open && (mobile?.matches ?? true);
  };
  const dismissOutside = (event: Event) => {
    const target = event.target;
    if (target instanceof Node && !button.contains(target) && !panel.contains(target))
      setOpen(false);
  };
  button.addEventListener("click", () => setOpen(Boolean(panel.hidden)));
  document.addEventListener("click", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      button.focus();
    }
  });
  mobile?.addEventListener("change", () => setOpen(false));
  setOpen(false);
  return setOpen;
}

const toggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
const nav = document.querySelector<HTMLElement>("[data-site-navigation]");
if (toggle && nav) {
  const setOpen = disclosure(toggle, nav, window.matchMedia("(max-width: 640px)"));
  nav.addEventListener("click", () => setOpen(false));
  toggle.closest("[data-header]")?.setAttribute("data-enhanced", "");
}
const agents = document.querySelector<HTMLButtonElement>("[data-agents-toggle]");
const menu = document.querySelector<HTMLElement>("[data-agent-links]");
if (agents && menu) {
  const setOpen = disclosure(agents, menu);
  const links = [...menu.querySelectorAll("a")];
  const navigate = (event: KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    setOpen(true);
    const index = links.findIndex((link) => link === document.activeElement);
    let next = (index + 1) % links.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = links.length - 1;
    if (event.key === "ArrowUp") next = index <= 0 ? links.length - 1 : index - 1;
    links[next]?.focus();
  };
  agents.addEventListener("keydown", navigate);
  menu.addEventListener("keydown", navigate);
}
