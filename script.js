
const tg = window.Telegram?.WebApp;

const API_URL = 'https://club-newyear-backend-production.up.railway.app';

// Музыкальные композиции
const musicTracks = [
  'music/record_1.mp3',
  'music/record_2.mp3',
  'music/record_3.mp3',
  'music/record_4.mp3'
];

const wishInput = document.getElementById('wish');
const signatureInput = document.getElementById('signature');

const counter = document.getElementById('char-count');
const sendButton = document.getElementById('send-button');

const wishView = document.getElementById('wish-view');
const approvedView = document.getElementById('approved-view');
const rejectedView = document.getElementById('rejected-view');
const wishFormView = document.getElementById('wish-form-view');

const savedWish = document.getElementById('saved-wish');
const savedSignature = document.getElementById('saved-signature');

const withdrawButton = document.getElementById('withdraw-button');
const withdrawConfirm = document.getElementById('withdraw-confirm');
const confirmWithdrawButton = document.getElementById('confirm-withdraw-button');
const cancelWithdrawButton = document.getElementById('cancel-withdraw-button');
const newButton = document.getElementById('new-button');
const wishBadge = document.getElementById('wish-badge');
const loading = document.getElementById('loading');

const formNotice = document.getElementById('form-notice');
const status = document.getElementById('status');

const musicToggle = document.getElementById('music-toggle');
const musicMessage = document.getElementById('music-message');
const audio = document.getElementById('background-audio');

const successModal = document.getElementById('success-modal');
const successClose = document.getElementById('success-close');

let currentTrack = null;
let musicEnabled = false;
let currentWish = null;

// Подготавливаем Mini App к работе внутри Telegram
if (tg) {
  tg.ready();
  tg.expand();

  // Красим шапку Telegram в цвет приложения
  try {
    tg.setHeaderColor('#000433');
    tg.setBackgroundColor('#000433');
  } catch (error) {
    console.warn(error);
  }
}

// Проверяем, что приложение открыто внутри Telegram
function checkTelegram() {
  if (!tg || !tg.initData) {
    status.textContent =
      'Пожалуйста, откройте приложение через Telegram.';
    return false;
  }

  return true;
}

// Сервер отвечает по-английски, пользователю показываем по-русски
const errorMessages = {
  'Telegram authorization required': 'Откройте приложение через Telegram.',
  'Invalid or expired Telegram authorization':
    'Сессия устарела. Закройте приложение и откройте снова.',
  'Wish cannot be empty': 'Сначала напишите пожелание.',
  'Wish is too long': 'Пожелание должно быть не длиннее 300 символов.',
  'Signature is too long': 'Подпись должна быть не длиннее 60 символов.',
  'You already have an active wish': 'У Вас уже есть отправленное пожелание.',
  'No active wish found': 'Активное пожелание не найдено.',
  'No rejected wish found':
    'Не удалось найти отклонённое пожелание. Закройте почту и откройте её снова.',
  'Wish is already included in the distribution':
    'Пожелание уже участвует в распределении, отменить его нельзя.'
};

// Общая функция запросов к API
async function apiRequest(path, method = 'GET', body = null) {
  const options = {
    method,
    headers: {
      'Authorization': `tma ${tg.initData}`,
      'Content-Type': 'application/json'
    }
  };

  if (body !== null) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_URL}${path}`, options);

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error('Сервер вернул некорректный ответ.');
  }

  if (!response.ok) {
    throw new Error(
      errorMessages[data.detail] ||
      'Не удалось выполнить запрос. Попробуйте позже.'
    );
  }

  return data;
}


// -------------------------
// Фоновая музыка
// -------------------------

audio.preload = 'auto';

let musicMessageTimer = null;
let triedTracks = new Set();

// Обновляем состояние кнопки
function updateMusicButton() {
  const label = musicEnabled ? 'Выключить музыку' : 'Включить музыку';

  musicToggle.setAttribute('aria-pressed', String(musicEnabled));
  musicToggle.setAttribute('aria-label', label);
  musicToggle.classList.toggle('is-playing', musicEnabled);
}

// Сообщения о музыке показываем рядом с кнопкой
function showMusicMessage(message) {
  clearTimeout(musicMessageTimer);
  musicMessage.textContent = message;

  musicMessageTimer = setTimeout(() => {
    musicMessage.textContent = '';
  }, 4000);
}

// Выбираем случайную композицию,
// не повторяя предыдущую, если доступно больше одной
function chooseRandomTrack() {
  if (musicTracks.length === 0) {
    return null;
  }

  const availableTracks = musicTracks.length > 1
    ? musicTracks.filter(track => track !== currentTrack)
    : musicTracks;

  return availableTracks[
    Math.floor(Math.random() * availableTracks.length)
  ];
}

// Загружаем выбранный файл, не включая звук
function prepareTrack(track) {
  if (!track) {
    return;
  }

  currentTrack = track;
  audio.src = track;
  audio.load();
}

// Заранее готовим первую композицию при открытии приложения
function preloadFirstTrack() {
  const firstTrack = chooseRandomTrack();

  if (!firstTrack) {
    return;
  }

  prepareTrack(firstTrack);
}

// Запускаем текущую композицию.
// Если она уже была на паузе, воспроизведение продолжится
// с сохранённой позиции.
async function resumeCurrentTrack() {
  if (!musicEnabled || !currentTrack) {
    return;
  }

  try {
    await audio.play();
    musicMessage.textContent = '';
  } catch (error) {
    // Если воспроизведение прервано выключением звука,
    // не считаем это ошибкой и не переключаем композицию.
    if (error.name === 'AbortError' || !musicEnabled) {
      return;
    }

    console.warn('Не удалось запустить музыку:', error);

    // Не выбираем другой трек из-за временной ошибки play().
    // Если файл действительно не загрузился, сработает
    // отдельный обработчик audio error.
    showMusicMessage(
      'Не удалось запустить музыку. Попробуйте ещё раз.'
    );

    musicEnabled = false;
    audio.pause();
    updateMusicButton();
  }
}

// Запускаем следующую случайную композицию
async function playNextTrack() {
  if (!musicEnabled || musicTracks.length === 0) {
    return;
  }

  if (triedTracks.size >= musicTracks.length) {
    triedTracks.clear();
  }

  let nextTrack = null;

  // Ищем ещё не проверенную композицию
  const availableTracks = musicTracks.filter(
    track => track !== currentTrack && !triedTracks.has(track)
  );

  if (availableTracks.length > 0) {
    nextTrack = availableTracks[
      Math.floor(Math.random() * availableTracks.length)
    ];
  } else {
    // Если других композиций нет, начинаем новый круг
    triedTracks.clear();
    nextTrack = chooseRandomTrack();
  }

  if (!nextTrack) {
    return;
  }

  triedTracks.add(nextTrack);
  prepareTrack(nextTrack);

  await resumeCurrentTrack();
}

// Включение и выключение музыки
musicToggle.addEventListener('click', () => {
  if (musicEnabled) {
    // Выключаем звук, сохраняя позицию композиции.
    // Не меняем audio.src и не вызываем audio.load().
    musicEnabled = false;
    audio.pause();

    updateMusicButton();
    musicMessage.textContent = '';
    return;
  }

  if (musicTracks.length === 0) {
    showMusicMessage('Музыкальные композиции пока не добавлены.');
    return;
  }

  musicEnabled = true;
  updateMusicButton();

  // Если композиция ещё не выбрана, выбираем её.
  // При обычном повторном включении этот блок не срабатывает.
  if (!currentTrack || !audio.src) {
    prepareTrack(chooseRandomTrack());
  }

  // Продолжаем текущую композицию с места паузы.
  resumeCurrentTrack();
});

// Когда композиция заканчивается, запускаем следующую
audio.addEventListener('ended', () => {
  if (musicEnabled) {
    playNextTrack();
  }
});

// Если файл не удалось загрузить,
// пробуем другую композицию
audio.addEventListener('error', () => {
  if (!currentTrack) {
    return;
  }

  console.warn(
    'Не удалось загрузить композицию:',
    currentTrack
  );

  triedTracks.add(currentTrack);

  if (musicEnabled) {
    playNextTrack();
    return;
  }

  // Если звук выключен, заранее готовим другой файл
  const availableTracks = musicTracks.filter(
    track => track !== currentTrack
  );

  if (availableTracks.length > 0) {
    const alternativeTrack = availableTracks[
      Math.floor(Math.random() * availableTracks.length)
    ];

    prepareTrack(alternativeTrack);
  } else {
    showMusicMessage('Не удалось загрузить музыкальные композиции.');
  }
});

// При открытии приложения музыка выключена.
// Первую композицию начинаем загружать заранее.
updateMusicButton();
preloadFirstTrack();


// -------------------------
// Модал успешной отправки
// -------------------------

function showSuccessModal() {
  successModal.hidden = false;

  // Тактильный отклик, если доступен
  try {
    tg?.HapticFeedback?.notificationOccurred('success');
  } catch (error) {
    console.warn(error);
  }

  // Фокус на кнопке для доступности и клавиатуры
  successClose.focus();
}

function hideSuccessModal() {
  successModal.hidden = true;
}

successClose.addEventListener('click', hideSuccessModal);

// Клик по затемнённому фону закрывает окно
successModal.addEventListener('click', (event) => {
  if (event.target === successModal) {
    hideSuccessModal();
  }
});

// Esc закрывает окно
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !successModal.hidden) {
    hideSuccessModal();
  }
});


// -------------------------
// Пожелания
// -------------------------

// Поле растёт вместе с текстом, чтобы линейки не прокручивались
function resizeWishInput() {
  const style = getComputedStyle(wishInput);
  const row = parseFloat(style.lineHeight);
  const padding =
    parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

  wishInput.style.height = '';
  const rows = Math.ceil((wishInput.scrollHeight - padding - 1) / row);
  wishInput.style.height = `${Math.max(7, rows) * row + padding}px`;
}

// Обновление счётчика символов
wishInput.addEventListener('input', () => {
  counter.textContent = wishInput.value.length;
  resizeWishInput();
});

// Прячем всё, что относится к конкретному экрану
function resetScreen() {
  loading.hidden = true;

  wishView.hidden = true;
  approvedView.hidden = true;
  rejectedView.hidden = true;
  wishFormView.hidden = true;

  wishBadge.hidden = true;

  sendButton.hidden = true;
  withdrawButton.hidden = true;
  newButton.hidden = true;

  withdrawConfirm.hidden = true;

  formNotice.textContent = '';
  status.textContent = '';
}

// Показываем форму
function showForm(message = '') {
  resetScreen();

  wishFormView.hidden = false;
  sendButton.hidden = false;

  formNotice.textContent = message;

  resizeWishInput();
}

// Показываем пожелание, ожидающее модерации
function showPendingWish(wish) {
  wishView.hidden = false;

  savedWish.textContent = wish.text || '';

  savedSignature.textContent = wish.signature ||
    'От анонимного участника Клуба классической музыки МГУ';

  savedSignature.classList.toggle(
    'is-signed',
    Boolean(wish.signature)
  );

  wishBadge.textContent = 'Письмо проходит почтовую сортировку';
  wishBadge.className = 'badge pending';
  wishBadge.hidden = false;

  if (wish.can_withdraw) {
    withdrawButton.hidden = false;
  } else {
    formNotice.textContent =
      'Распределение уже зафиксировано, поэтому отменить его нельзя.';
  }
}

// Показываем запечатанное письмо после одобрения
function showApprovedWish(wish) {
  approvedView.hidden = false;

  if (wish.can_withdraw) {
    withdrawButton.hidden = false;
  } else {
    formNotice.textContent =
      'Распределение уже зафиксировано, поэтому отменить его нельзя.';
  }
}

// Показываем сообщение об отклонении
function showRejectedWish() {
  rejectedView.hidden = false;
  newButton.hidden = false;
}

// Показываем сохранённое пожелание с учётом статуса
function showWish(wish) {
  currentWish = wish;

  resetScreen();

  if (wish.status === 'pending') {
    showPendingWish(wish);
    return;
  }

  if (wish.status === 'approved') {
    showApprovedWish(wish);
    return;
  }

  if (wish.status === 'rejected') {
    showRejectedWish();
    return;
  }

  showForm();
}

// Загружаем состояние пользователя
async function loadMyWish() {
  if (!tg || !tg.initData) {
    showForm();
    checkTelegram();
    return;
  }

  try {
    const data = await apiRequest('/api/my-wish');
    const wish = data.wish;

    if (!wish) {
      currentWish = null;
      showForm();
    } else if (
      ['pending', 'approved', 'rejected'].includes(wish.status)
    ) {
      showWish(wish);
    } else if (wish.status === 'withdrawn') {
      currentWish = null;
      showForm();
    } else {
      currentWish = null;
      showForm();
    }

  } catch (error) {
    console.error(error);

    loading.hidden = true;

    status.textContent =
      error.message || 'Не удалось загрузить пожелание. Попробуйте позже.';
  }
}


// Отправка нового пожелания
sendButton.addEventListener('click', async () => {
  const text = wishInput.value.trim();
  const signature = signatureInput.value.trim();

  if (!text) {
    status.textContent = 'Сначала напишите пожелание.';
    return;
  }

  if (text.length > 300) {
    status.textContent =
      'Пожелание должно быть не длиннее 300 символов.';
    return;
  }

  if (signature.length > 60) {
    status.textContent =
      'Подпись должна быть не длиннее 60 символов.';
    return;
  }

  if (!checkTelegram()) {
    return;
  }

  sendButton.disabled = true;
  status.textContent = 'Отправляем пожелание…';

  try {
    await apiRequest('/api/wishes', 'POST', {
      text,
      signature: signature || null
    });

    wishInput.value = '';
    signatureInput.value = '';
    counter.textContent = '0';

    await loadMyWish();

    // Показываем подтверждение поверх обновлённого экрана
    showSuccessModal();

  } catch (error) {
    console.error(error);

    status.textContent =
      error.message || 'Не удалось отправить пожелание.';
  } finally {
    sendButton.disabled = false;
  }
});


// Новое пожелание после отклонённого.
// Сначала сохраняем выбор на сервере, чтобы старое пожелание
// не появлялось снова после закрытия и повторного открытия почты.
newButton.addEventListener('click', async () => {
  if (!checkTelegram()) {
    return;
  }

  newButton.disabled = true;
  status.textContent = 'Открываем новую форму…';

  try {
    await apiRequest('/api/replacement-started', 'POST');

    wishInput.value = '';
    signatureInput.value = '';
    counter.textContent = '0';

    showForm();
  } catch (error) {
    console.error(error);

    status.textContent =
      error.message || 'Не удалось открыть новую форму. Попробуйте ещё раз.';
  } finally {
    newButton.disabled = false;
  }
});


// Показываем подтверждение отзыва
withdrawButton.addEventListener('click', () => {
  withdrawButton.hidden = true;
  withdrawConfirm.hidden = false;

  withdrawConfirm.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
});

// Отменяем отзыв
cancelWithdrawButton.addEventListener('click', () => {
  withdrawConfirm.hidden = true;
  withdrawButton.hidden = false;
});

// Подтверждаем отзыв
confirmWithdrawButton.addEventListener('click', async () => {
  if (!checkTelegram()) {
    return;
  }

  confirmWithdrawButton.disabled = true;
  status.textContent = 'Отзываем пожелание…';

  try {
    await apiRequest('/api/withdraw', 'POST');

    // После успешной отмены сразу показываем форму.
    // Не показываем отдельное сообщение об отзыве.
    currentWish = null;

    wishInput.value = '';
    signatureInput.value = '';
    counter.textContent = '0';

    showForm();

  } catch (error) {
    console.error(error);

    status.textContent =
      error.message || 'Не удалось отозвать пожелание.';
  } finally {
    confirmWithdrawButton.disabled = false;
  }
});


// При открытии Mini App загружаем пожелание
loadMyWish();

// После загрузки рукописного шрифта пересчитываем высоту поля
document.fonts?.ready.then(() => {
  if (!wishFormView.hidden) {
    resizeWishInput();
  }
});
