import { submitEnquiry } from "./api-client.js";
import { initializeContactForm } from "./features/contact-form.js";
import { initializeSuccessDialog } from "./features/success-dialog.js";
import { initializeVisualInteractions } from "./features/visual-interactions.js";
import { initializeNavigation } from "./navigation.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

initializeNavigation(reducedMotion);
initializeVisualInteractions(reducedMotion);
document.getElementById("year").textContent = new Date().getFullYear();
initializeContactForm(submitEnquiry, initializeSuccessDialog(reducedMotion));
