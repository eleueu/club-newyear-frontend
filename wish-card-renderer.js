
(() => {
  "use strict";

  const CARD_IMAGES = [
    "cards/card-1.png",
    "cards/card-2.png",
    "cards/card-3.png",
    "cards/card-4.png"
  ];

  const FONT_FAMILY = '"Florisel Script"';

  const wishCard = document.getElementById("received-wish-card");
  const wishText = document.getElementById("received-wish-text");
  const wishSignature = document.getElementById("received-wish-signature");
  const downloadLink = document.getElementById("download-card");

  if (!wishCard || !wishText || !wishSignature || !downloadLink) {
    return;
  }

  let currentObjectUrl = null;
  let renderTimeout = null;
  let renderVersion = 0;

  function getCardIndex(text, signature) {
    const source = `${text}|${signature}`;
    let hash = 2166136261;

    for (let i = 0; i < source.length; i++) {
      hash ^= source.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    return (hash >>> 0) % CARD_IMAGES.length;
  }

  function releaseCurrentImage() {
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
  }

  function wrapText(context, text, maxWidth) {
    const paragraphs = String(text).split("\n");
    const lines = [];

    for (const paragraph of paragraphs) {
      const words = paragraph.split(/\s+/).filter(Boolean);

      if (words.length === 0) {
        lines.push("");
        continue;
      }

      let line = "";

      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;

        if (context.measureText(testLine).width <= maxWidth) {
          line = testLine;
          continue;
        }

        if (line) {
          lines.push(line);
          line = "";
        }

        if (context.measureText(word).width > maxWidth) {
          let part = "";

          for (const character of word) {
            const testPart = part + character;

            if (
              part &&
              context.measureText(testPart).width > maxWidth
            ) {
              lines.push(part);
              part = character;
            } else {
              part = testPart;
            }
          }

          line = part;
        } else {
          line = word;
        }
      }

      if (line) {
        lines.push(line);
      }
    }

    return lines;
  }

  function getFontSize(context, text, maxWidth, maxHeight) {
    let fontSize = 42;
    const minFontSize = 22;

    while (fontSize >= minFontSize) {
      context.font = `${fontSize}px ${FONT_FAMILY}`;

      const lines = wrapText(context, text, maxWidth);
      const lineHeight = fontSize * 1.45;

      if (lines.length * lineHeight <= maxHeight) {
        return fontSize;
      }

      fontSize -= 1;
    }

    return minFontSize;
  }

  function drawWishText(context, text, width, height) {
    const left = width * 0.14;
    const maxWidth = width * 0.72;
    const top = height * 0.24;
    const maxHeight = height * 0.48;

    const fontSize = getFontSize(
      context,
      text,
      maxWidth,
      maxHeight
    );

    context.font = `${fontSize}px ${FONT_FAMILY}`;
    context.fillStyle = "#493725";
    context.textAlign = "center";
    context.textBaseline = "middle";

    const lines = wrapText(context, text, maxWidth);
    const lineHeight = fontSize * 1.45;
    const totalHeight = lines.length * lineHeight;

    let y = top + (maxHeight - totalHeight) / 2 + lineHeight / 2;

    for (const line of lines) {
      context.fillText(
        line,
        left + maxWidth / 2,
        y,
        maxWidth
      );

      y += lineHeight;
    }
  }

  function drawSignature(context, signature, width, height) {
    const left = width * 0.14;
    const maxWidth = width * 0.72;

    let fontSize = Math.min(42, width * 0.06);

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#75452f";

    context.font = `${fontSize}px ${FONT_FAMILY}`;

    while (
      fontSize > 20 &&
      context.measureText(signature).width > maxWidth
    ) {
      fontSize -= 1;
      context.font = `${fontSize}px ${FONT_FAMILY}`;
    }

    context.fillText(
      signature,
      left + maxWidth / 2,
      height * 0.86,
      maxWidth
    );
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Не удалось создать изображение открытки"));
        }
      }, "image/png");
    });
  }

  async function renderPostcard() {
    if (wishCard.hidden) {
      return;
    }

    const text = wishText.textContent.trim();
    const signature = wishSignature.textContent.trim();

    if (!text) {
      return;
    }

    const version = ++renderVersion;

    const imageIndex = getCardIndex(text, signature);
    const imagePath = CARD_IMAGES[imageIndex];

    try {
      if (document.fonts && document.fonts.load) {
        await document.fonts.load(`24px ${FONT_FAMILY}`);
      }

      const image = new Image();
      image.src = imagePath;

      await image.decode();

      if (version !== renderVersion || wishCard.hidden) {
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Не удалось подготовить изображение");
      }

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      if (version !== renderVersion || wishCard.hidden) {
        return;
      }

      drawWishText(
        context,
        text,
        canvas.width,
        canvas.height
      );

      if (signature) {
        drawSignature(
          context,
          signature,
          canvas.width,
          canvas.height
        );
      }

      const blob = await canvasToBlob(canvas);

      if (version !== renderVersion || wishCard.hidden) {
        return;
      }

      releaseCurrentImage();

      currentObjectUrl = URL.createObjectURL(blob);

      wishCard.style.setProperty(
        "--wish-card-image",
        `url("${imagePath}")`
      );

      downloadLink.href = currentObjectUrl;
      downloadLink.download = "novogodnyaya-otkrytka.png";
      downloadLink.hidden = false;

    } catch (error) {
      console.error("Ошибка создания открытки:", error);
      downloadLink.hidden = true;
    }
  }

  function scheduleRender() {
    clearTimeout(renderTimeout);

    renderTimeout = setTimeout(() => {
      renderPostcard();
    }, 100);
  }

  const textObserver = new MutationObserver(scheduleRender);

  textObserver.observe(wishText, {
    childList: true,
    characterData: true,
    subtree: true
  });

  textObserver.observe(wishSignature, {
    childList: true,
    characterData: true,
    subtree: true
  });

  textObserver.observe(wishCard, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  // Не даём старому обработчику скачивания перехватить blob-ссылку.
  downloadLink.addEventListener("click", (event) => {
    if (downloadLink.href.startsWith("blob:")) {
      event.stopImmediatePropagation();
    }
  }, true);

  window.addEventListener("pagehide", () => {
    clearTimeout(renderTimeout);
    releaseCurrentImage();
  });

  scheduleRender();
})();
