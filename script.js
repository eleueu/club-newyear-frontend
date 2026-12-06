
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
const wishFormView = document.getElementById('wish-form-view');
const approvedView = document.getElementById('approved-view');
const postcardWrap = document.getElementById('postcard-wrap');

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

const rejectedModal = document.getElementById('rejected-modal');

let currentTrack = null;
let musicEnabled = false;
let currentWish = null;

// Подготавливаем Mini App к работе внутри Telegram
if (tg) {
  tg.ready();
  tg.expand();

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

function updateMusicButton() {
  const label = musicEnabled ? 'Выключить музыку' : 'Включить музыку';

  musicToggle.setAttribute('aria-pressed', String(musicEnabled));
  musicToggle.setAttribute('aria-label', label);
  musicToggle.classList.toggle('is-playing', musicEnabled);
}

function showMusicMessage(message) {
  clearTimeout(musicMessageTimer);
  musicMessage.textContent = message;

  musicMessageTimer = setTimeout(() => {
    musicMessage.textContent = '';
  }, 4000);
}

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

function prepareTrack(track) {
  if (!track) {
    return;
  }

  currentTrack = track;
  audio.src = track;
  audio.load();
}

function preloadFirstTrack() {
  const firstTrack = chooseRandomTrack();

  if (!firstTrack) {
    return;
  }

  prepareTrack(firstTrack);
}

async function resumeCurrentTrack() {
  if (!musicEnabled || !currentTrack) {
    return;
  }

  try {
    await audio.play();
    musicMessage.textContent = '';
  } catch (error) {
    if (error.name === 'AbortError' || !musicEnabled) {
      return;
    }

    console.warn('Не удалось запустить музыку:', error);

    showMusicMessage(
      'Не удалось запустить музыку. Попробуйте ещё раз.'
    );

    musicEnabled = false;
    audio.pause();
    updateMusicButton();
  }
}

async function playNextTrack() {
  if (!musicEnabled || musicTracks.length === 0) {
    return;
  }

  if (triedTracks.size >= musicTracks.length) {
    triedTracks.clear();
  }

  let nextTrack = null;

  const availableTracks = musicTracks.filter(
    track => track !== currentTrack && !triedTracks.has(track)
  );

  if (availableTracks.length > 0) {
    nextTrack = availableTracks[
      Math.floor(Math.random() * availableTracks.length)
    ];
  } else {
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

musicToggle.addEventListener('click', () => {
  if (musicEnabled) {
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

  if (!currentTrack || !audio.src) {
    prepareTrack(chooseRandomTrack());
  }

  resumeCurrentTrack();
});

audio.addEventListener('ended', () => {
  if (musicEnabled) {
    playNextTrack();
  }
});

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

updateMusicButton();
preloadFirstTrack();


// -------------------------
// Модальные окна
// -------------------------

function showSuccessModal() {
  successModal.hidden = false;

  try {
    tg?.HapticFeedback?.notificationOccurred('success');
  } catch (error) {
    console.warn(error);
  }

  successClose.focus();
}

function hideSuccessModal() {
  successModal.hidden = true;
}

function showRejectedModal() {
  rejectedModal.hidden = false;
  newButton.focus();
}

function hideRejectedModal() {
  rejectedModal.hidden = true;
}

successClose.addEventListener('click', hideSuccessModal);

successModal.addEventListener('click', (event) => {
  if (event.target === successModal) {
    hideSuccessModal();
  }
});

rejectedModal.addEventListener('click', (event) => {
  if (event.target === rejectedModal) {
    hideRejectedModal();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!successModal.hidden) {
      hideSuccessModal();
    }

    if (!rejectedModal.hidden) {
      hideRejectedModal();
    }
  }
});


// -------------------------
// Пожелания
// -------------------------

function resizeWishInput() {
  const style = getComputedStyle(wishInput);
  const row = parseFloat(style.lineHeight);
  const padding =
    parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

  wishInput.style.height = '';
  const rows = Math.ceil((wishInput.scrollHeight - padding - 1) / row);
  wishInput.style.height = `${Math.max(7, rows) * row + padding}px`;
}

wishInput.addEventListener('input', () => {
  counter.textContent = wishInput.value.length;
  resizeWishInput();
});

function resetScreen() {
  loading.hidden = true;
  wishView.hidden = true;
  wishFormView.hidden = true;
  approvedView.hidden = true;
  postcardWrap.hidden = false;

  wishBadge.hidden = true;
  sendButton.hidden = true;
  withdrawButton.hidden = true;
  newButton.disabled = false;
  withdrawConfirm.hidden = true;

  formNotice.textContent = '';
  status.textContent = '';
}

function showForm(message = '') {
  resetScreen();

  postcardWrap.hidden = false;
  wishFormView.hidden = false;
  sendButton.hidden = false;

  formNotice.textContent = message;

  resizeWishInput();
}

function showWish(wish) {
  currentWish = wish;
  resetScreen();

  if (wish.status === 'approved') {
    postcardWrap.hidden = true;
    approvedView.hidden = false;

    if (wish.can_withdraw) {
      withdrawButton.hidden = false;
    } else {
      formNotice.textContent =
        'Распределение уже зафиксировано, поэтому отменить его нельзя.';
    }

    return;
  }

  postcardWrap.hidden = false;
  wishView.hidden = false;

  savedWish.textContent = wish.text || '';

  savedSignature.textContent = wish.signature ||
    'От анонимного участника Клуба классической музыки МГУ';

  savedSignature.classList.toggle(
    'is-signed',
    Boolean(wish.signature)
  );

  if (wish.status === 'pending') {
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

  if (wish.status === 'rejected') {
    // Бумага с пожеланием остаётся видимой.
    // Уведомление об отклонении открывается отдельно.
    wishBadge.hidden = true;
  }
}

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
      showForm();
    } else if (['pending', 'approved', 'rejected'].includes(wish.status)) {
      showWish(wish);

      if (wish.status === 'rejected') {
        showRejectedModal();
      }
    } else if (wish.status === 'withdrawn') {
      showForm();
    } else {
      showForm();
    }

  } catch (error) {
    console.error(error);
    loading.hidden = true;
    status.textContent =
      error.message || 'Не удалось загрузить пожелание. Попробуйте позже.';
  }
}


// -------------------------
// Отправка нового пожелания
// -------------------------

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

    showSuccessModal();

  } catch (error) {
    console.error(error);
    status.textContent =
      error.message || 'Не удалось отправить пожелание.';
  } finally {
    sendButton.disabled = false;
  }
});


// -------------------------
// Новое пожелание после отклонения
// -------------------------

newButton.addEventListener('click', async () => {
  if (!checkTelegram()) {
    return;
  }

  newButton.disabled = true;
  status.textContent = 'Загружаем почту…';

  try {
    await apiRequest('/api/replacement-started', 'POST');

    hideRejectedModal();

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


// -------------------------
// Отмена отправки
// -------------------------

withdrawButton.addEventListener('click', () => {
  withdrawButton.hidden = true;
  withdrawConfirm.hidden = false;
  withdrawConfirm.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
});

cancelWithdrawButton.addEventListener('click', () => {
  withdrawConfirm.hidden = true;
  withdrawButton.hidden = false;
});

confirmWithdrawButton.addEventListener('click', async () => {
  if (!checkTelegram()) {
    return;
  }

  confirmWithdrawButton.disabled = true;
  status.textContent = 'Отзываем пожелание…';

  try {
    await apiRequest('/api/withdraw', 'POST');

    // После успешного отзыва сразу показываем форму.
    // Отдельное сообщение об отзыве не показываем.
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


// -------------------------
// Первоначальная загрузка
// -------------------------

loadMyWish();

document.fonts?.ready.then(() => {
  if (!wishFormView.hidden) {
    resizeWishInput();
  }
});
