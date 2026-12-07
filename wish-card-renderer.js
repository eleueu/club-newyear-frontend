(() => {
  "use strict";

  /* =====================================================================
     НАСТРОЙКИ — всё, что можно подкрутить, собрано здесь
     ===================================================================== */

  // Ширина открытки на экране (px), в которой заданы размеры шрифта.
  // 24 px здесь — это 24 px на открытке шириной 314 px; на PNG размер
  // пересчитывается пропорционально.
  const REF_WIDTH = 314;

  // Пожелание: подбор идёт от FONT_MAX вниз до FONT_MIN.
  // Короткие тексты получают крупный шрифт, длинные — мельче.
  const WISH_FONT_MAX = 34;
  const WISH_FONT_MIN = 14;

  // Подпись: не крупнее пожелания и не крупнее SIGNATURE_FONT_MAX,
  // но если не помещается в свою зону — уменьшается сама.
  const SIGNATURE_FONT_MAX = 26;
  const SIGNATURE_FONT_MIN = 12;

  const FONT_STEP = 0.5;

  // Межстрочный интервал в долях размера шрифта.
  // Было 28/24 ≈ 1.17. Меньше — плотнее; разумный диапазон 0.9–1.1.
  const LINE_RATIO = 1.0;

  // Цвет «чернил». Тёплый тёмно-коричневый (сепия) мягче чисто чёрного
  // рядом с акварельными фонами. Было #000000.
  const INK = "#3a2a20";

  const FONT_FAMILY = '"Florisel Script"';

  // Слова-аббревиатуры, которые в Florisel Script читаются плохо
  // (заглавные буквы с завитками).
  const ACRONYMS = ["МГУ"];

  // Как их рисовать:
  //   "serif"  — запасным шрифтом с засечками (см. ниже);
  //   "lower"  — тем же рукописным шрифтом, но строчными: «мгу»;
  //   "script" — как есть, заглавными рукописным шрифтом.
  const ACRONYM_MODE = "serif";

  const SERIF_FAMILY = 'Georgia, "Times New Roman", serif';
  const SERIF_STYLE = "italic";
  const SERIF_SCALE = 0.72; // размер относительно основного текста

  const ANONYMOUS_SIGNATURE =
    "От анонимного участника Клуба классической музыки МГУ";

  // Зоны текста — доли от ширины и высоты открытки.
  // Пожелание везде одинаковое; подпись у каждого фона своя, потому что
  // в нижней части оформление разное (лампа, снегири, белка, конверт).
  // Зоны подписи подобраны по измерению: это чистая бумага без оформления
  // сразу под пожеланием, по центру открытки.
  const DEFAULT_ZONES = {
    wish:      { left: 0.14, top: 0.25, width: 0.72, height: 0.43 },
    signature: { left: 0.14, top: 0.79, width: 0.72, height: 0.17 }
  };

  // Порядок такой же, как у кнопок «Открытка 1–4» на странице проверки.
  const CARDS = [
    {
      // 1 — тёплая, лампа и снегири
      src: "cards/card-1.png",
      signature: { left: 0.330, top: 0.690, width: 0.345, height: 0.130 }
    },
    {
      // 2 — светлая, снегири
      src: "cards/card-2.png",
      signature: { left: 0.307, top: 0.694, width: 0.430, height: 0.130 }
    },
    {
      // 3 — белка и санки
      src: "cards/card-3.png",
      signature: { left: 0.307, top: 0.698, width: 0.440, height: 0.150 }
    },
    {
      // 4 — конверт и звезда
      src: "cards/card-4.png",
      signature: { left: 0.280, top: 0.690, width: 0.490, height: 0.130 }
    }
  ];

  /* ===================================================================== */

  const wishCard = document.getElementById("received-wish-card");
  const postcardSurface = wishCard?.querySelector(".received-postcard");
  const wishText = document.getElementById("received-wish-text");
  const wishSignature = document.getElementById("received-wish-signature");
  const downloadLink = document.getElementById("download-card");

  if (
    !wishCard ||
    !postcardSurface ||
    !wishText ||
    !wishSignature ||
    !downloadLink
  ) {
    return;
  }

  let currentObjectUrl = null;
  let renderTimeout = null;
  let renderVersion = 0;

  // Состояние открытки на экране: pending → ready или failed.
  // В pending и ready текст в DOM скрыт (он уже нарисован на картинке),
  // в failed показывается обычным текстом поверх фона.
  function setState(state) {
    postcardSurface.dataset.wishState = state;
  }

  // Один и тот же текст получает один и тот же фон.
  function getCardIndex(text, signature) {
    const source = `${text}|${signature}`;
    let hash = 2166136261;

    for (let i = 0; i < source.length; i++) {
      hash ^= source.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    return (hash >>> 0) % CARDS.length;
  }

  function zonesFor(card, width, height) {
    const toPixels = (zone) => ({
      left: zone.left * width,
      top: zone.top * height,
      width: zone.width * width,
      height: zone.height * height
    });

    return {
      wish: toPixels({ ...DEFAULT_ZONES.wish, ...card.wish }),
      signature: toPixels({ ...DEFAULT_ZONES.signature, ...card.signature })
    };
  }

  /* ---------- Шрифты и измерение ---------- */

  function isAcronym(word) {
    const core = word
      .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")
      .toUpperCase();

    return ACRONYMS.includes(core);
  }

  // На странице проверки режим и цвет можно переключать кнопками.
  function acronymMode() {
    return window.__wishCardPreviewAcronym || ACRONYM_MODE;
  }

  function inkColor() {
    return window.__wishCardPreviewInk || INK;
  }

  // Что именно рисуем для слова и каким шрифтом.
  function prepareWord(word) {
    if (!isAcronym(word)) {
      return { text: word, serif: false };
    }

    const mode = acronymMode();

    if (mode === "serif") {
      return { text: word, serif: true };
    }

    if (mode === "lower") {
      return { text: word.toLowerCase(), serif: false };
    }

    return { text: word, serif: false };
  }

  function setFont(context, serif, px) {
    context.font = serif
      ? `${SERIF_STYLE} ${px * SERIF_SCALE}px ${SERIF_FAMILY}`
      : `${px}px ${FONT_FAMILY}`;
  }

  function measure(context, text, serif, px) {
    setFont(context, serif, px);
    return context.measureText(text).width;
  }

  function makeItem(context, text, serif, px) {
    return { text, serif, width: measure(context, text, serif, px) };
  }

  /* ---------- Перенос слов ---------- */

  // Возвращает строки вида { items: [{ text, serif, width }], width }.
  function wrapText(context, text, maxWidth, px) {
    const space = measure(context, " ", false, px);
    const lines = [];

    for (const paragraph of String(text).split("\n")) {
      const words = paragraph.split(/\s+/).filter(Boolean);

      if (words.length === 0) {
        lines.push({ items: [], width: 0 });
        continue;
      }

      let items = [];
      let width = 0;

      const flush = () => {
        if (items.length) {
          lines.push({ items, width });
        }
        items = [];
        width = 0;
      };

      for (const word of words) {
        const prepared = prepareWord(word);
        const item = makeItem(context, prepared.text, prepared.serif, px);
        const needed = items.length ? width + space + item.width : item.width;

        if (needed <= maxWidth) {
          items.push(item);
          width = needed;
          continue;
        }

        flush();

        if (item.width <= maxWidth) {
          items = [item];
          width = item.width;
          continue;
        }

        // Очень длинное слово — режем по буквам.
        let part = "";

        for (const character of word) {
          const test = part + character;

          if (part && measure(context, test, false, px) > maxWidth) {
            const done = makeItem(context, part, false, px);
            lines.push({ items: [done], width: done.width });
            part = character;
          } else {
            part = test;
          }
        }

        const rest = makeItem(context, part, false, px);
        items = [rest];
        width = rest.width;
      }

      flush();
    }

    return { lines, space };
  }

  // Берём самый крупный размер, при котором текст помещается в зону.
  function fitText(context, text, zone, scale, maxSize, minSize) {
    let size = maxSize;
    let result = null;

    for (; size >= minSize; size -= FONT_STEP) {
      result = wrapText(context, text, zone.width, size * scale);

      if (result.lines.length * size * scale * LINE_RATIO <= zone.height) {
        return { size, ...result };
      }
    }

    // Не поместилось даже на минимальном размере.
    size = minSize;
    result = wrapText(context, text, zone.width, size * scale);

    return { size, ...result };
  }

  /* ---------- Рисование ---------- */

  function drawLines(context, layout, zone, px) {
    const lineHeight = px * LINE_RATIO;
    const totalHeight = layout.lines.length * lineHeight;

    let y = zone.top + (zone.height - totalHeight) / 2 + lineHeight / 2;

    context.fillStyle = inkColor();
    context.textAlign = "left";
    context.textBaseline = "middle";

    for (const line of layout.lines) {
      let x = zone.left + (zone.width - line.width) / 2;

      for (const item of line.items) {
        setFont(context, item.serif, px);
        context.fillText(item.text, x, y);
        x += item.width + layout.space;
      }

      y += lineHeight;
    }
  }

  // Рамки зон — только для страницы проверки (?preview=wish&cards=1).
  function drawGuides(context, zones, scale) {
    context.save();
    context.lineWidth = 2 * scale;
    context.setLineDash([8 * scale, 5 * scale]);

    context.strokeStyle = "rgba(255, 0, 0, 0.85)";
    context.strokeRect(
      zones.wish.left,
      zones.wish.top,
      zones.wish.width,
      zones.wish.height
    );

    context.strokeStyle = "rgba(0, 110, 255, 0.85)";
    context.strokeRect(
      zones.signature.left,
      zones.signature.top,
      zones.signature.width,
      zones.signature.height
    );

    context.restore();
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

  function isStale(version) {
    return version !== renderVersion || wishCard.hidden;
  }

  async function renderPostcard() {
    if (wishCard.hidden) {
      return;
    }

    // Получаем именно отправленный текст пожелания.
    const text = wishText.textContent.trim();

    if (!text) {
      return;
    }

    // Используем подпись отправителя или согласованный анонимный вариант.
    let signature = wishSignature.textContent.trim();

    if (!signature || signature.toLowerCase() === "анонимно") {
      signature = ANONYMOUS_SIGNATURE;
      wishSignature.textContent = signature;
    }

    const version = ++renderVersion;

    const previewIndex = window.__wishCardPreviewIndex;

    const imageIndex = Number.isInteger(previewIndex)
      ? previewIndex
      : getCardIndex(text, signature);

    const card = CARDS[imageIndex] || CARDS[0];

    try {
      // Загружаем шрифт сразу с нужными буквами (кириллица).
      if (document.fonts && document.fonts.load) {
        await document.fonts.load(`24px ${FONT_FAMILY}`, text + signature);
      }

      const image = new Image();
      image.src = card.src;

      await image.decode();

      if (isStale(version)) {
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Не удалось подготовить изображение");
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      if (isStale(version)) {
        return;
      }

      // Размер шрифта задан для открытки шириной REF_WIDTH,
      // на PNG он пересчитывается пропорционально.
      const scale = canvas.width / REF_WIDTH;
      const zones = zonesFor(card, canvas.width, canvas.height);

      const wishLayout = fitText(
        context,
        text,
        zones.wish,
        scale,
        WISH_FONT_MAX,
        WISH_FONT_MIN
      );

      drawLines(context, wishLayout, zones.wish, wishLayout.size * scale);

      // Подпись: тот же шрифт и цвет, размер не больше пожелания,
      // но со своим подбором — чтобы она всегда помещалась в свою зону.
      const signatureLayout = fitText(
        context,
        signature,
        zones.signature,
        scale,
        Math.min(wishLayout.size, SIGNATURE_FONT_MAX),
        SIGNATURE_FONT_MIN
      );

      drawLines(
        context,
        signatureLayout,
        zones.signature,
        signatureLayout.size * scale
      );

      if (window.__wishCardPreviewGuides === true) {
        drawGuides(context, zones, scale);
      }

      const blob = await canvasToBlob(canvas);

      if (isStale(version)) {
        return;
      }

      const previousUrl = currentObjectUrl;
      currentObjectUrl = URL.createObjectURL(blob);

      // На экране показываем ту же самую картинку, что и скачивается:
      // «что видишь — то и получаешь».
      postcardSurface.style.setProperty(
        "--wish-card-image",
        `url("${currentObjectUrl}")`
      );

      postcardSurface.setAttribute("role", "img");
      postcardSurface.setAttribute("aria-label", `${text} ${signature}`);

      setState("ready");

      if (previousUrl) {
        URL.revokeObjectURL(previousUrl);
      }

      // Ссылка и её оформление остаются прежними.
      downloadLink.href = currentObjectUrl;
      downloadLink.download = "novogodnyaya-otkrytka.png";
      downloadLink.hidden = false;

    } catch (error) {
      console.error("Ошибка создания открытки:", error);

      if (version === renderVersion) {
        // Запасной вариант: фон и обычный текст поверх него.
        postcardSurface.style.setProperty(
          "--wish-card-image",
          `url("${card.src}")`
        );
        postcardSurface.removeAttribute("role");
        postcardSurface.removeAttribute("aria-label");
        setState("failed");
      }

      downloadLink.hidden = true;
    }
  }

  function scheduleRender() {
    // Пока открытка собирается, не показываем устаревший текст.
    setState("pending");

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

  // Не даём старому обработчику перехватить скачивание blob-файла.
  downloadLink.addEventListener("click", (event) => {
    if (downloadLink.href.startsWith("blob:")) {
      event.stopImmediatePropagation();
    }
  }, true);

  window.addEventListener("pagehide", () => {
    clearTimeout(renderTimeout);

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
  });

  scheduleRender();
})();
