export function initializeSuccessDialog(reducedMotion) {
  const dialog = document.getElementById("enquirySuccessDialog");
  const pixelFragmentLayer = document.getElementById("enquiryPixelFragments");

  if (!dialog || !pixelFragmentLayer) {
    throw new Error("Enquiry success dialog elements are missing from the page.");
  }

  const pixelColumns = 11;
  const pixelRows = 9;
  for (let row = 0; row < pixelRows; row += 1) {
    for (let column = 0; column < pixelColumns; column += 1) {
      const pixel = document.createElement("span");
      const index = row * pixelColumns + column;
      const angle = index * 2.4;
      const distance = 24 + (index % 5) * 9;
      pixel.className = "enquiry-pixel-fragment";
      pixel.style.left = `${column * 100 / pixelColumns}%`;
      pixel.style.top = `${row * 100 / pixelRows}%`;
      pixel.style.setProperty("--pixel-x", `${Math.round(Math.cos(angle) * distance)}px`);
      pixel.style.setProperty("--pixel-y", `${Math.round(Math.sin(angle) * distance)}px`);
      pixel.style.setProperty("--pixel-delay", `${(row + column) % 5 * 30}ms`);
      pixelFragmentLayer.append(pixel);
    }
  }

  let autoDismissTimer;
  let dissolveTimer;
  const dismiss = () => {
    if (!dialog.open || dialog.classList.contains("is-dismissing")) return;
    window.clearTimeout(autoDismissTimer);

    if (reducedMotion.matches) {
      dialog.close();
      return;
    }

    dialog.classList.add("is-dismissing");
    dissolveTimer = window.setTimeout(() => {
      if (dialog.open) dialog.close();
    }, 950);
  };

  dialog.addEventListener("close", () => {
    window.clearTimeout(autoDismissTimer);
    window.clearTimeout(dissolveTimer);
    dialog.classList.remove("is-dismissing");
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dismiss();
  });

  return () => {
    dialog.classList.remove("is-dismissing");
    dialog.showModal();
    autoDismissTimer = window.setTimeout(dismiss, 5000);
  };
}
