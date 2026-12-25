export function initializeContactForm(submitEnquiry, showSuccessDialog) {
  const contactForm = document.getElementById("contactForm");
  const formStatus = document.getElementById("formStatus");
  const submitButton = contactForm?.querySelector('button[type="submit"]');

  if (!contactForm || !formStatus || !submitButton) {
    throw new Error("Contact form elements are missing from the page.");
  }

  contactForm.addEventListener("submit", async event => {
    event.preventDefault();
    const formData = new FormData(contactForm);
    const enquiry = {
      name: formData.get("name"),
      email: formData.get("email"),
      mobileNumber: formData.get("mobileNumber"),
      company: formData.get("company"),
      message: formData.get("message")
    };

    submitButton.disabled = true;
    formStatus.textContent = "Sending your enquiry...";

    try {
      await submitEnquiry(enquiry);
      contactForm.reset();
      formStatus.textContent = "";
      showSuccessDialog();
    } catch (error) {
      console.error("Could not submit the enquiry.", error);
      formStatus.textContent = "We couldn't send your enquiry. Please try again or email connect@qwkbuild.in.";
    } finally {
      submitButton.disabled = false;
    }
  });
}
