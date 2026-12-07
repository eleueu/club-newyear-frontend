(() => {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  if (
    params.get("preview") !== "wish" ||
    params.get("cards") !== "1"
  ) {
    return;
  }

  const images = [
    "cards/card-1.png",
    "cards/card-2.png",
    "cards/card-3.png",
    "cards/card-4.png"
  ];

  const longWish = (
    "Пусть новый год принесёт много радости, вдохновения, " +
    "тёплых встреч, прекрасной музыки и счастливых мгновений. " +
    "Желаю, чтобы рядом всегда были близкие люди, чтобы " +
    "каждый день находилось место для маленьких чудес, " +
    "добрых слов, новых открытий и исполнения самых заветных " +
    "желаний. Пусть в доме царят уют, любовь и гармония, " +
    "а впереди ждут только светлые события и удивительные " +
    "возможности. " 
  ).repeat(3).slice(0, 300);

  const longSignature =
    "С самыми тёплыми пожеланиями от участника Клуба".slice(0, 60);

  const presets = {
    short: {
      wish: "Пусть новый год будет счастливым, светлым и музыкальным!",
      signature: "С теплом, Ваш друг"
    },
    long: {
      wish: longWish,
      signature: longSignature
    },
    anonymous: {
      wish: longWish,
      signature: ""
    },
    noSignature: {
      wish: "Желаю счастья, здоровья и исполнения желаний!",
      signature: ""
    },
    mgu: {
      wish: "С Новым годом, друзья! Пусть в МГУ и за его стенами " +
        "всегда звучит прекрасная музыка!",
      signature: "Студент МГУ"
    }
  };

  let selectedIndex = 0;

  const card = document.getElementById("received-wish-card");
  const text = document.getElementById("received-wish-text");
  const signature = document.getElementById("received-wish-signature");

  if (!card || !text || !signature) return;

  const panel = document.createElement("section");
  panel.className = "wish-preview-controls";

  panel.innerHTML = `
    <p class="wish-preview-heading">Проверка оформления открыток</p>
    <p class="wish-preview-label">Выберите фон</p>
    <div class="wish-preview-backgrounds">
      ${images.map((_, i) => `
        <button type="button" data-background="${i}"
          class="wish-preview-button">
          Открытка ${i + 1}
        </button>
      `).join("")}
    </div>
    <p class="wish-preview-label">Выберите текст</p>
    <div class="wish-preview-presets">
      <button type="button" data-preset="short">Короткий</button>
      <button type="button" data-preset="long">300 + 60 символов</button>
      <button type="button" data-preset="anonymous">300 символов, анонимно</button>
      <button type="button" data-preset="noSignature">Короткий, анонимно</button>
      <button type="button" data-preset="mgu">«МГУ» в тексте</button>
    </div>
    <p class="wish-preview-label">Цвет текста</p>
    <div class="wish-preview-presets">
      <button type="button" data-ink="#3a2a20">Сепия</button>
      <button type="button" data-ink="#000000">Чёрный</button>
      <button type="button" data-ink="#2a2f4a">Тёмно-синий</button>
      <button type="button" data-ink="#5a4030">Тёплый коричневый</button>
    </div>
    <p class="wish-preview-label">«МГУ» в тексте</p>
    <div class="wish-preview-presets">
      <button type="button" data-acronym="serif">С засечками</button>
      <button type="button" data-acronym="lower">Строчными, «мгу»</button>
      <button type="button" data-acronym="script">Заглавными, рукописным</button>
    </div>
    <label class="wish-preview-guides">
      <input type="checkbox" data-guides>
      Показать зоны текста (красная — пожелание, синяя — подпись)
    </label>
    <p class="wish-preview-counter"></p>
  `;

  card.parentElement.insertBefore(panel, card);

  function updateCounter() {
    const wishLength = text.textContent.length;
    const signatureLength = signature.textContent.length;

    panel.querySelector(".wish-preview-counter").textContent =
      `Пожелание: ${wishLength}/300 · Подпись: ${signatureLength}/60`;
  }

  // Изменение текста запускает обычную отрисовку открытки.
  function rerender() {
    const currentText = text.textContent;
    text.textContent = currentText + " ";
    text.textContent = currentText;
  }

  function selectBackground(index) {
    selectedIndex = index;
    window.__wishCardPreviewIndex = index;

    panel.querySelectorAll("[data-background]").forEach((button) => {
      button.classList.toggle(
        "selected",
        Number(button.dataset.background) === index
      );
    });

    rerender();
    updateCounter();
  }

  function selectPreset(name) {
    const preset = presets[name];
    if (!preset) return;

    text.textContent = preset.wish;

    signature.textContent = preset.signature ||
      "От анонимного участника Клуба классической музыки МГУ";

    signature.classList.toggle("is-signed", Boolean(preset.signature));

    updateCounter();
  }

  panel.querySelectorAll("[data-background]").forEach((button) => {
    button.addEventListener("click", () => {
      selectBackground(Number(button.dataset.background));
    });
  });

  panel.querySelectorAll("[data-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      selectPreset(button.dataset.preset);
    });
  });

  // Цвет текста: переключаем и перерисовываем открытку.
  function selectInk(ink) {
    window.__wishCardPreviewInk = ink;

    panel.querySelectorAll("[data-ink]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.ink === ink);
    });

    rerender();
  }

  // Начертание «МГУ».
  function selectAcronym(mode) {
    window.__wishCardPreviewAcronym = mode;

    panel.querySelectorAll("[data-acronym]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.acronym === mode);
    });

    rerender();
  }

  panel.querySelectorAll("[data-ink]").forEach((button) => {
    button.addEventListener("click", () => selectInk(button.dataset.ink));
  });

  panel.querySelectorAll("[data-acronym]").forEach((button) => {
    button.addEventListener("click", () => {
      selectAcronym(button.dataset.acronym);
    });
  });

  panel.querySelector("[data-guides]").addEventListener("change", (event) => {
    window.__wishCardPreviewGuides = event.target.checked;
    rerender();
  });

  // Начальные значения совпадают с настройками renderer.
  panel.querySelector('[data-ink="#3a2a20"]').classList.add("selected");
  panel.querySelector('[data-acronym="serif"]').classList.add("selected");

  selectBackground(0);
  selectPreset("long");

  const observer = new MutationObserver(() => {
    if (!card.hidden) {
      panel.hidden = false;
    }
  });

  observer.observe(card, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  panel.hidden = true;
})();
