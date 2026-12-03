
const tg = window.Telegram?.WebApp;

const API_URL = 'https://club-newyear-backend-production.up.railway.app';

// Позже сюда добавим адреса музыкальных файлов.
// Например: 'music/winter-01.mp3'
const musicTracks = [];

const wishInput = document.getElementById('wish');
const signatureInput = document.getElementById('signature');

const counter = document.getElementById('char-count');
const sendButton = document.getElementById('send-button');

const wishView = document.getElementById('wish-view');
const wishFormView = document.getElementById('wish-form-view');

const wishStatus = document.getElementById('wish-status');
const savedWish = document.getElementById('saved-wish');
const savedSignature = document.getElementById('saved-signature');

const withdrawButton = document.getElementById('withdraw-button');
const withdrawConfirm = document.getElementById('withdraw-confirm');
const confirmWithdrawButton = document.getElementById('confirm-withdraw-button');
const cancelWithdrawButton = document.getElementById('cancel-withdraw-button');
const withdrawNotice = document.getElementById('withdraw-notice');

const formNotice = document.getElementById('form-notice');
const status = document.getElementById('status');

const musicToggle = document.getElementById('music-toggle');
const musicIcon = document.getElementById('music-icon');
const musicLabel = document.getElementById('music-label');
const audio = document.getElementById('background-audio');

let currentTrack = null;
let musicEnabled = false;
let currentWish = null;

// Подготавливаем Mini App к работе внутри Telegram
if (tg) {
  tg.ready();
  tg.expand();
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
      data.detail || 'Не удалось выполнить запрос. Попробуйте позже.'
    );
  }

  return data;
}


// -------------------------
// Фоновая музыка
// -------------------------

function updateMusicButton() {
  musicToggle.setAttribute('aria-pressed', String(musicEnabled));

  if (musicEnabled) {
    musicIcon.textContent = '♫';
    musicLabel.textContent = 'Выключить музыку';
    musicToggle.setAttribute('aria-label', 'Выключить музыку');
    musicToggle.classList.add('is-playing');
  } else {
    musicIcon.textContent = '♪';
    musicLabel.textContent = 'Включить музыку';
    musicToggle.setAttribute('aria-label', 'Включить музыку');
    musicToggle.classList.remove('is-playing');
  }
}

// Выбираем случайную композицию.
// Не повторяем предыдущую, если доступно больше одной.
function chooseRandomTrack() {
  if (musicTracks.length === 0) {
    return null;
  }

  if (musicTracks.length === 1) {
    return musicTracks[0];
  }

  const availableTracks = musicTracks.filter(
    track => track !== currentTrack
  );

  const tracks = availableTracks.length > 0
    ? availableTracks
    : musicTracks;

  return tracks[Math.floor(Math.random() * tracks.length)];
}

// Запускаем следующую случайную композицию
async function playNextTrack() {
  if (!musicEnabled) {
    return;
  }

  const nextTrack = chooseRandomTrack();

  if (!nextTrack) {
    musicEnabled = false;
    updateMusicButton();
    status.textContent = 'Музыкальные композиции пока не добавлены.';
    return;
  }

  currentTrack = nextTrack;
  audio.src = nextTrack;
  audio.load();

  try {
    await audio.play();
    status.textContent = '';
  } catch (error) {
    console.error('Не удалось запустить музыку:', error);

    musicEnabled = false;
    audio.pause();
    updateMusicButton();

    status.textContent =
      'Не удалось включить музыку. Попробуйте ещё раз.';
  }
}

// Включение и выключение музыки
musicToggle.addEventListener('click', async () => {
  if (musicEnabled) {
    musicEnabled = false;
    audio.pause();
    updateMusicButton();
    status.textContent = '';
    return;
  }

  if (musicTracks.length === 0) {
    status.textContent =
      'Музыкальные композиции пока не добавлены.';
    return;
  }

  musicEnabled = true;
  updateMusicButton();

  if (audio.src && audio.paused && currentTrack) {
    try {
      await audio.play();
      status.textContent = '';
    } catch (error) {
      console.error('Не удалось продолжить музыку:', error);

      musicEnabled = false;
      updateMusicButton();

      status.textContent =
        'Не удалось включить музыку. Попробуйте ещё раз.';
    }
  } else {
    await playNextTrack();
  }
});

// Когда композиция заканчивается, запускаем следующую
audio.addEventListener('ended', () => {
  if (musicEnabled) {
    playNextTrack();
  }
});

// Если файл не удалось загрузить
audio.addEventListener('error', () => {
  if (!musicEnabled) {
    return;
  }

  console.error('Ошибка загрузки музыкального файла:', audio.src);

  musicEnabled = false;
  audio.pause();
  updateMusicButton();

  status.textContent =
    'Не удалось загрузить музыкальную композицию.';
});

// При открытии приложения музыка выключена
updateMusicButton();


// -------------------------
// Пожелания
// -------------------------

// Обновление счётчика символов
wishInput.addEventListener('input', () => {
  counter.textContent = wishInput.value.length;
});

// Показываем форму
function showForm(message = '') {
  wishView.hidden = true;
  wishFormView.hidden = false;
  formNotice.textContent = message;
  status.textContent = '';
}

// Показываем сохранённое пожелание
function showWish(wish) {
  currentWish = wish;

  wishFormView.hidden = true;
  wishView.hidden = false;

  savedWish.textContent = wish.text || '';

  savedSignature.textContent = wish.signature
    ? `От кого: ${wish.signature}`
    : 'Подпись не указана';

  const statusNames = {
    pending: 'Ваше пожелание ожидает модерации.',
    approved: 'Ваше пожелание одобрено!'
  };

  wishStatus.textContent =
    statusNames[wish.status] || 'Ваше пожелание сохранено.';

  withdrawButton.hidden = !wish.can_withdraw;
  withdrawConfirm.hidden = true;

  withdrawNotice.hidden = !wish.can_withdraw;

  if (!wish.can_withdraw) {
    wishStatus.textContent +=
      ' Распределение уже зафиксировано, поэтому отозвать пожелание нельзя.';
  }

  status.textContent = '';
}

// Загружаем состояние пользователя
async function loadMyWish() {
  if (!checkTelegram()) {
    showForm();
    return;
  }

  try {
    const data = await apiRequest('/api/my-wish');

    if (!data.wish) {
      showForm();
      return;
    }

    const wish = data.wish;

    if (wish.status === 'pending' || wish.status === 'approved') {
      showWish(wish);
    } else if (wish.status === 'withdrawn') {
      showForm(
        'Предыдущее пожелание отозвано. Если Вы хотите получить открытку 31 декабря, отправьте новое пожелание.'
      );
    } else if (wish.status === 'rejected') {
      showForm(
        'Предыдущее пожелание не прошло модерацию. Вы можете отправить новое.'
      );
    } else {
      showForm();
    }

    status.textContent = '';

  } catch (error) {
    console.error(error);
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

    status.textContent = 'Пожелание успешно отправлено!';

    await loadMyWish();

  } catch (error) {
    console.error(error);
    status.textContent =
      error.message || 'Не удалось отправить пожелание.';
  } finally {
    sendButton.disabled = false;
  }
});


// Показываем подтверждение отзыва
withdrawButton.addEventListener('click', () => {
  withdrawConfirm.hidden = false;
});

// Отменяем отзыв
cancelWithdrawButton.addEventListener('click', () => {
  withdrawConfirm.hidden = true;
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

    status.textContent = 'Пожелание отозвано.';

    await loadMyWish();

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
