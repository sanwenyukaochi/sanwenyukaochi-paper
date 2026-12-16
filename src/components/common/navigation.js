// Adapted from SivaLabs main.js (Apache-2.0).
const menuButton = document.querySelector("[data-menu-toggle]");
const navigation = document.querySelector("[data-site-navigation]");
if (menuButton && navigation) {
  const mobileQuery = window.matchMedia("(max-width: 640px)");

  const setMenuOpen = (isOpen) => {
    menuButton.setAttribute("aria-expanded", String(isOpen));
    navigation.hidden = !isOpen && mobileQuery.matches;
  };

  const syncMenu = () => {
    if (mobileQuery.matches) {
      setMenuOpen(menuButton.getAttribute("aria-expanded") === "true");
    } else {
      navigation.hidden = false;
      menuButton.setAttribute("aria-expanded", "false");
    }
  };

  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });

  document.addEventListener("click", (event) => {
    if (
      !mobileQuery.matches ||
      menuButton.getAttribute("aria-expanded") !== "true" ||
      !(event.target instanceof Node) ||
      menuButton.contains(event.target) ||
      navigation.contains(event.target)
    ) {
      return;
    }
    setMenuOpen(false);
  });

  navigation.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement && mobileQuery.matches) {
      setMenuOpen(false);
    }
  });

  mobileQuery.addEventListener("change", syncMenu);
  syncMenu();
}

(() => {
  const root = document.querySelector("[data-agents-menu]");
  if (!root) return;
  const toggle = root.querySelector("[data-agents-toggle]");
  const menu = root.querySelector(".site-agents__menu");
  const setOpen = (open) => {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(menu.hidden));
  document.addEventListener("click", (e) => {
    if (!root.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
})();
