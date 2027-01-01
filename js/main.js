import { submitEnquiry } from "./api-client.js";
import { initializeContactForm } from "./features/contact-form.js";
import { initializeSuccessDialog } from "./features/success-dialog.js";
import { initializeVisualInteractions } from "./features/visual-interactions.js";
import { initializeNavigation } from "./navigation.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const siteLoader = document.getElementById("siteLoader");

const hideSiteLoader = () => {
    if (!siteLoader) {
        return;
    }

    siteLoader.classList.add("is-hidden");
    siteLoader.addEventListener("transitionend", () => siteLoader.remove(), { once: true });
};

window.addEventListener("load", () => window.setTimeout(hideSiteLoader, 3000), { once: true });
// Keep a broken or slow external asset from blocking the page forever.
window.setTimeout(hideSiteLoader, 4000);

initializeNavigation(reducedMotion);
initializeVisualInteractions(reducedMotion);
document.getElementById("year").textContent = new Date().getFullYear();
initializeContactForm(submitEnquiry, initializeSuccessDialog(reducedMotion));
