
(() => {
  "use strict";

  const CARD_IMAGES = [
    "cards/card-1.png",
    "cards/card-2.png",
    "cards/card-3.png",
    "cards/card-4.png"
  ];

  const FONT_FAMILY = '"Florisel Script"';

  const ANONYMOUS_SIGNATURE =
    "От анонимного участника Клуба классической музыки МГУ";

  const wishCard = document.getElementById("received-wish-card");
  const postcardSurface = wishCard?.querySelector(".received-postcard");
  const wishText = document.getElementById("received-wish-text");
  const wishSignature = document.getElementById("received-wish-signature");
  const downloadLink = document.getElementById("download-card");

  if (!wishCard || !postcardSurface || !wishText ||
      !wishSignature || !downloadLink) {
    return;
  }

  let currentObjectUrl = null;
  let renderTimeout = null;
  let renderVersion = 0;

  // Один и тот же текст всегда получает один и тот же фон.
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

  // Разбиваем текст на строки, чтобы он помещался на открытке.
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

  // Рисуем основное пожелание.
  function drawWishText(context, text, width, height) {
    const left = width * 0.14;
    const maxWidth = width * 0.72;

    const top = height * 0.27;
    const maxHeight = height * 0.39;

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

    return fontSize;
  }

  // Подпись использует тот же размер шрифта, что и пожелание.
  function drawSignature(context, signature, width, height, fontSize) {
    const left = width * 0.14;
    const maxWidth = width * 0.72;

    const top = height * 0.79;
    const maxHeight = height * 0.17;

    context.font = `${fontSize}px ${FONT_FAMILY}`;
    context.fillStyle = "#75452f";
    context.textAlign = "center";
    context.textBaseline = "middle";

    const lines = wrapText(context, signature, maxWidth);
    const lineHeight = fontSize * 1.45;
    const totalHeight = lines.length * lineHeight;

    let y = top + lineHeight / 2;

    // Если подпись длинная, уменьшаем только межстрочный
    // интервал, но не размер шрифта.
    if (totalHeight > maxHeight) {
      y = top + (maxHeight - totalHeight) / 2 + lineHeight / 2;
    }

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

    // Берём именно текст пожелания, отправленный участником.
    const text = wishText.textContent.trim();

    if (!text) {
      return;
    }

    // Если подпись не указана, используем согласованную фразу.
    let signature = wishSignature.textContent.trim();

    if (!signature) {
      signature = ANONYMOUS_SIGNATURE;
      wishSignature.textContent = signature;
    }

    const version = ++renderVersion;

    const imageIndex = getCardIndex(text, signature);
    const imagePath = CARD_IMAGES[imageIndex];

    try {
      // Загружаем нужный шрифт.
      if (document.fonts && document.fonts.load) {
        await document.fonts.load(`24px ${FONT_FAMILY}`);
      }

      const image = new Image();
      image.src = imagePath;

      await image.decode();

      if (version !== renderVersion || wishCard.hidden) {
        return;
      }

      // Создаём изображение в исходном размере фоновой картинки.
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Не удалось подготовить изображение");
      }

      // Сначала рисуем фон.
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

      // Затем пожелание.
      const fontSize = drawWishText(
        context,
        text,
        canvas.width,
        canvas.height
      );

      // И подпись тем же размером шрифта.
      drawSignature(
        context,
        signature,
        canvas.width,
        canvas.height,
        fontSize
      );

      const blob = await canvasToBlob(canvas);

      if (version !== renderVersion || wishCard.hidden) {
        return;
      }

      releaseCurrentImage();

      currentObjectUrl = URL.createObjectURL(blob);

      // Важно: фон задаём непосредственно элементу открытки.
      postcardSurface.style.setProperty(
        "--wish-card-image",
        `url("${imagePath}")`
      );

      // Скачивание готового изображения.
      // Само оформление ссылки здесь не меняем.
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

  const observer = new MutationObserver(scheduleRender);

  observer.observe(wishText, {
    childList: true,
    characterData: true,
    subtree: true
  });

  observer.observe(wishSignature, {
    childList: true,
    characterData: true,
    subtree: true
  });

  observer.observe(wishCard, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  // Не даём старому обработчику перехватить blob-ссылку.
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
