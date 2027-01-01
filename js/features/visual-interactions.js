export function initializeVisualInteractions(reducedMotion) {
  // Reveal sections as they enter the viewport.
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll(".reveal").forEach(item => revealObserver.observe(item));

  const siteLoader = document.getElementById("siteLoader");
  if (siteLoader) {
    const minimumVisibleTime = reducedMotion.matches ? 1200 : 3000;
    const loaderStartedAt = performance.now();
    let dismissalScheduled = false;

    const dismissLoader = () => {
      if (dismissalScheduled) return;
      dismissalScheduled = true;
      const remainingTime = Math.max(0, minimumVisibleTime - (performance.now() - loaderStartedAt));
      window.setTimeout(() => siteLoader.classList.add("is-hidden"), remainingTime);
    };

    if (document.readyState === "complete") {
      dismissLoader();
    } else {
      window.addEventListener("load", dismissLoader, { once: true });
    }
    window.setTimeout(dismissLoader, 3500);
  }

  const aboutSection = document.querySelector(".about-section");
  const aboutContent = document.querySelector(".about-content");

  if (aboutSection && aboutContent) {
    const aboutObserver = new IntersectionObserver((entries, observer) => {
      if (entries.some(entry => entry.isIntersecting)) {
        aboutContent.classList.add("is-unfolded");
        observer.disconnect();
      }
    }, { threshold: 0.1 });

    aboutObserver.observe(aboutSection);
  }

  // Assemble selected headings from scattered characters as they enter view.
  const scatterHeadings = document.querySelectorAll(
    "h1, .about-content h2, .section-heading h2, .approach-intro h2, .clients-copy h2, .testimonial-content h2, .founder-copy h2, .contact-copy h2"
  );

  scatterHeadings.forEach(heading => {
    const label = (heading.innerText || heading.textContent).replace(/\s+/g, " ").trim();
    heading.setAttribute("aria-label", label);

    const wrapText = node => {
      Array.from(node.childNodes).forEach(child => {
        if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) {
          const fragment = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(word => {
            if (!word.trim()) {
              fragment.append(document.createTextNode(word));
              return;
            }

            const wordElement = document.createElement("span");
            wordElement.className = "scatter-word";
            Array.from(word).forEach(character => {
              const letter = document.createElement("span");
              letter.className = "scatter-char";
              letter.setAttribute("aria-hidden", "true");
              letter.textContent = character;
              letter.style.setProperty("--scatter-x", `${Math.round(Math.random() * 140 - 70)}px`);
              letter.style.setProperty("--scatter-y", `${Math.round(Math.random() * 100 - 50)}px`);
              letter.style.setProperty("--scatter-rotate", `${Math.round(Math.random() * 70 - 35)}deg`);
              letter.style.setProperty("--scatter-delay", `${Math.random() * 450}ms`);
              wordElement.append(letter);
            });
            fragment.append(wordElement);
          });
          child.replaceWith(fragment);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          wrapText(child);
        }
      });
    };

    wrapText(heading);
    heading.classList.add("scatter-title");
  });

  const parallaxElements = Array.from(document.querySelectorAll("[data-parallax]"));

  if (parallaxElements.length && !reducedMotion.matches) {
    let parallaxFrame = 0;

    const updateParallax = () => {
      parallaxFrame = 0;
      const viewportCenter = window.innerHeight / 2;

      parallaxElements.forEach(element => {
        const speed = Number(element.dataset.parallax);
        const bounds = element.getBoundingClientRect();
        const distanceFromCenter = bounds.top + bounds.height / 2 - viewportCenter;
        const offset = Math.max(-24, Math.min(24, distanceFromCenter * speed));
        element.style.setProperty("--parallax-offset", `${offset.toFixed(1)}px`);
      });
    };

    const requestParallaxUpdate = () => {
      if (!parallaxFrame) parallaxFrame = window.requestAnimationFrame(updateParallax);
    };

    window.addEventListener("scroll", requestParallaxUpdate, { passive: true });
    window.addEventListener("resize", requestParallaxUpdate);
    requestParallaxUpdate();
  }

  const serviceCards = document.querySelectorAll(".service-card");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  if (finePointer.matches && !reducedMotion.matches) {
    serviceCards.forEach(card => {
      card.addEventListener("pointermove", event => {
        const bounds = card.getBoundingClientRect();
        const horizontalPosition = (event.clientX - bounds.left) / bounds.width - 0.5;
        const verticalPosition = (event.clientY - bounds.top) / bounds.height - 0.5;

        card.style.setProperty("--tilt-x", `${(horizontalPosition * 5).toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${(-verticalPosition * 5).toFixed(2)}deg`);
      });

      card.addEventListener("pointerleave", () => {
        card.style.removeProperty("--tilt-x");
        card.style.removeProperty("--tilt-y");
      });
    });
  }

  const founderWriting = document.querySelector(".founder-copy > p");

  if (founderWriting && !reducedMotion.matches) {
    const fullText = founderWriting.textContent.trim();
    founderWriting.classList.add("typewriter-text");
    founderWriting.setAttribute("aria-label", fullText);
    founderWriting.replaceChildren(document.createTextNode(""));

    const cursor = document.createElement("span");
    cursor.className = "typewriter-cursor";
    cursor.setAttribute("aria-hidden", "true");
    founderWriting.append(cursor);
    const typedText = founderWriting.firstChild;

    const founderSection = document.querySelector(".founder-section");
    const writingObserver = new IntersectionObserver((entries, observer) => {
      if (entries.some(entry => entry.isIntersecting)) {
        founderWriting.classList.add("is-typing");
        let characterIndex = 0;
        const writeNextCharacter = () => {
          typedText.textContent += fullText.charAt(characterIndex);
          characterIndex += 1;
          if (characterIndex < fullText.length) {
            window.setTimeout(writeNextCharacter, 18);
          }
        };

        writeNextCharacter();
        observer.disconnect();
      }
    }, { threshold: 0.2 });

    writingObserver.observe(founderSection);
  }

  const experienceDeck = document.querySelector(".experience-deck");

  if (experienceDeck) {
    const experienceCards = Array.from(experienceDeck.querySelectorAll("[data-deck-card]"));
    let deckIsVisible = false;
    let deckIsHovered = false;
    let deckIsFocused = false;
    let deckTimer = null;

    const advanceExperienceDeck = () => {
      experienceCards.forEach(card => {
        const currentPosition = Number(card.dataset.position);
        const nextPosition = (currentPosition - 1 + experienceCards.length) % experienceCards.length;
        card.dataset.position = String(nextPosition);
        card.setAttribute("aria-hidden", String(nextPosition !== 0));
        card.setAttribute("aria-label", `${nextPosition + 1} of ${experienceCards.length}`);
      });
    };

    const updateExperienceDeck = () => {
      const shouldAnimate =
        !reducedMotion.matches &&
        deckIsVisible &&
        !deckIsHovered &&
        !deckIsFocused &&
        !document.hidden;

      if (shouldAnimate && deckTimer === null) {
        deckTimer = window.setInterval(advanceExperienceDeck, 2500);
      } else if (!shouldAnimate && deckTimer !== null) {
        window.clearInterval(deckTimer);
        deckTimer = null;
      }
    };

    experienceDeck.addEventListener("pointerenter", () => {
      deckIsHovered = true;
      updateExperienceDeck();
    });
    experienceDeck.addEventListener("pointerleave", () => {
      deckIsHovered = false;
      updateExperienceDeck();
    });
    experienceDeck.addEventListener("focusin", () => {
      deckIsFocused = true;
      updateExperienceDeck();
    });
    experienceDeck.addEventListener("focusout", event => {
      deckIsFocused = experienceDeck.contains(event.relatedTarget);
      updateExperienceDeck();
    });
    document.addEventListener("visibilitychange", updateExperienceDeck);

    const deckObserver = new IntersectionObserver(entries => {
      deckIsVisible = entries.some(entry => entry.isIntersecting);
      updateExperienceDeck();
    }, { threshold: 0.25 });

    deckObserver.observe(experienceDeck);
    reducedMotion.addEventListener("change", updateExperienceDeck);
  }

  const servicesTrack = document.querySelector(".services-grid");

  if (servicesTrack) {
    const serviceCards = Array.from(servicesTrack.querySelectorAll(".service-card"));
    const previousButton = document.querySelector(".services-arrow-prev");
    const nextButton = document.querySelector(".services-arrow-next");

    const updateServiceArrowStates = () => {
      const maxScroll = servicesTrack.scrollWidth - servicesTrack.clientWidth;
      const boundaryTolerance = 2.5;
      previousButton.disabled = servicesTrack.scrollLeft <= boundaryTolerance;
      nextButton.disabled = maxScroll <= boundaryTolerance || servicesTrack.scrollLeft >= maxScroll - boundaryTolerance;
    };

    servicesTrack.addEventListener("scroll", updateServiceArrowStates, { passive: true });
    window.addEventListener("resize", updateServiceArrowStates);
    updateServiceArrowStates();

    const scrollToAdjacentCard = direction => {
      const currentIndex = serviceCards.reduce((closestIndex, card, index) => {
        const closestDistance = Math.abs(serviceCards[closestIndex].offsetLeft - servicesTrack.scrollLeft);
        const cardDistance = Math.abs(card.offsetLeft - servicesTrack.scrollLeft);
        return cardDistance < closestDistance ? index : closestIndex;
      }, 0);
      const nextIndex = Math.max(0, Math.min(serviceCards.length - 1, currentIndex + direction));
      servicesTrack.scrollTo({
        left: serviceCards[nextIndex].offsetLeft,
        behavior: reducedMotion.matches ? "auto" : "smooth"
      });
    };

    previousButton.addEventListener("click", () => scrollToAdjacentCard(-1));
    nextButton.addEventListener("click", () => scrollToAdjacentCard(1));
  }
}
