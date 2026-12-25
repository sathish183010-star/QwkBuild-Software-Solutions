export function initializeNavigation(reducedMotion) {
  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");

  if (!menuToggle || !navLinks) {
    throw new Error("Navigation elements are missing from the page.");
  }

  menuToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  document.querySelectorAll(".nav-links a").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });

  document.querySelectorAll('a[href="#top"]').forEach(link => {
    link.addEventListener("click", event => {
      if (window.location.hash === "#top") {
        event.preventDefault();
        window.scrollTo({
          top: 0,
          behavior: reducedMotion.matches ? "auto" : "smooth"
        });
      }
    });
  });
}
