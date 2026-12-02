
const tg = window.Telegram?.WebApp;

const wishInput = document.getElementById('wish');
const signatureInput = document.getElementById('signature');
const trackSelect = document.getElementById('track');
const counter = document.getElementById('char-count');
const sendButton = document.getElementById('send-button');
const status = document.getElementById('status');

// Подготавливаем Mini App к работе внутри Telegram
if (tg) {
  tg.ready();
  tg.expand();
}

// Счётчик символов
wishInput.addEventListener('input', () => {
  counter.textContent = wishInput.value.length;
});

// Отправка пожелания
sendButton.addEventListener('click', () => {
  const text = wishInput.value.trim();
  const signature = signatureInput.value.trim();
  const trackId = trackSelect.value;

  // Проверка текста
  if (!text) {
    status.textContent = 'Сначала напишите пожелание';
    return;
  }

  if (text.length > 300) {
    status.textContent = 'Пожелание должно быть не длиннее 300 символов.';
    return;
  }

  // Проверка доступного трека
  const allowedTracks = ['track1', 'track2', 'track3'];

  if (!allowedTracks.includes(trackId)) {
    status.textContent = 'Пожалуйста, выберите музыку.';
    return;
  }

  // Mini App должен быть открыт внутри Telegram
  if (!tg) {
    status.textContent =
      'Для отправки откройте приложение внутри Telegram.';
    return;
  }

  const payload = {
    text: text,
    signature: signature || null,
    track_id: trackId
  };

  try {
    sendButton.disabled = true;
    status.textContent = 'Отправляем пожелание…';

    tg.sendData(JSON.stringify(payload));

    // Telegram закроет Mini App после отправки.
    // Подтверждение приёма покажет бот.
  } catch (error) {
    sendButton.disabled = false;
    status.textContent =
      'Не удалось отправить пожелание. Попробуйте ещё раз.';
    console.error(error);
  }
});
