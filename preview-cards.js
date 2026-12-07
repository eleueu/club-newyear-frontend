(() => {
  const wishInput = document.getElementById("preview-wish");
  const signatureInput = document.getElementById("preview-signature");

  const anonymousSignature =
    "От анонимного участника Клуба классической музыки МГУ";

  function fitText(element, startSize, minSize) {
    let size = startSize;

    element.style.fontSize = `${size}px`;

    while (
      size > minSize &&
      (
        element.scrollHeight > element.clientHeight + 1 ||
        element.scrollWidth > element.clientWidth + 1
      )
    ) {
      size -= 0.5;
      element.style.fontSize = `${size}px`;
    }
  }

  function updateCards() {
    const wish = wishInput.value.trim() || "Здесь будет новогоднее пожелание";
    const signature = signatureInput.value.trim() || anonymousSignature;

    document.querySelectorAll(".preview-card").forEach((card) => {
      const wishElement = card.querySelector(".preview-wish");
      const signatureElement = card.querySelector(".preview-signature");

      wishElement.textContent = wish;
      signatureElement.textContent = signature;

      fitText(wishElement, 24, 14);
      fitText(signatureElement, 24, 12);
    });
  }

  wishInput.addEventListener("input", updateCards);
  signatureInput.addEventListener("input", updateCards);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateCards);
  }

  window.addEventListener("resize", updateCards);

  updateCards();
})();
