// State Management
const state = {
  currentRole: 'client', // 'client' | 'barber'
  currentClientId: 1,    // Default to 'Дев'
  currentClient: null,
  services: [],
  selectedService: null,
  selectedDate: null,
  selectedSlot: null,
  slots: [],
  todayBookings: [],
  allClients: [],
  activeBookingId: null,
  isRecording: false,
  recognition: null
};

// DOM Elements
const el = {
  // Roles & Nav
  btnRoleClient: document.getElementById('btnRoleClient'),
  btnRoleBarber: document.getElementById('btnRoleBarber'),
  clientNav: document.getElementById('clientNav'),
  barberNav: document.getElementById('barberNav'),
  btnNotifications: document.getElementById('btnNotifications'),
  unreadBadge: document.getElementById('unreadBadge'),
  btnResetDemo: document.getElementById('btnResetDemo'),
  tgToastContainer: document.getElementById('tgToastContainer'),

  // Client Profile
  clientAvatarImg: document.getElementById('clientAvatarImg'),
  clientNameDisplay: document.getElementById('clientNameDisplay'),
  clientUsernameDisplay: document.getElementById('clientUsernameDisplay'),
  clientMetricsDisplay: document.getElementById('clientMetricsDisplay'),
  inputClientHairstyle: document.getElementById('inputClientHairstyle'),
  selectClientHairLength: document.getElementById('selectClientHairLength'),
  selectClientHairStructure: document.getElementById('selectClientHairStructure'),
  inputClientRefPhoto: document.getElementById('inputClientRefPhoto'),
  inputClientBeverage: document.getElementById('inputClientBeverage'),
  selectClientVibe: document.getElementById('selectClientVibe'),
  interestsChipsContainer: document.getElementById('interestsChipsContainer'),
  btnSaveClientProfile: document.getElementById('btnSaveClientProfile'),

  // Client Booking
  servicesListContainer: document.getElementById('servicesListContainer'),
  dateChipsContainer: document.getElementById('dateChipsContainer'),
  slotsGridContainer: document.getElementById('slotsGridContainer'),
  inputBookingNotes: document.getElementById('inputBookingNotes'),
  btnSubmitBooking: document.getElementById('btnSubmitBooking'),

  // Client History
  activeBookingCard: document.getElementById('activeBookingCard'),
  activeBookingBadge: document.getElementById('activeBookingBadge'),
  activeBookingDetails: document.getElementById('activeBookingDetails'),
  clientVisitsList: document.getElementById('clientVisitsList'),

  // Barber Queue
  spotlightAvatar: document.getElementById('spotlightAvatar'),
  spotlightName: document.getElementById('spotlightName'),
  spotlightTime: document.getElementById('spotlightTime'),
  spotlightBeverage: document.getElementById('spotlightBeverage'),
  spotlightVibe: document.getElementById('spotlightVibe'),
  spotlightTech: document.getElementById('spotlightTech'),
  spotlightConversation: document.getElementById('spotlightConversation'),
  spotlightHook: document.getElementById('spotlightHook'),
  btnQuickFinishCut: document.getElementById('btnQuickFinishCut'),
  btnOpenFullDossier: document.getElementById('btnOpenFullDossier'),
  todayBookingsCount: document.getElementById('todayBookingsCount'),
  barberQueueList: document.getElementById('barberQueueList'),

  // Barber Post-Cut
  selectPostCutClient: document.getElementById('selectPostCutClient'),
  btnMicRecord: document.getElementById('btnMicRecord'),
  micIcon: document.getElementById('micIcon'),
  micStatusText: document.getElementById('micStatusText'),
  btnVoiceDemoPreset: document.getElementById('btnVoiceDemoPreset'),
  inputVoiceTranscript: document.getElementById('inputVoiceTranscript'),
  btnParseVoiceAI: document.getElementById('btnParseVoiceAI'),
  inputPostCutTech: document.getElementById('inputPostCutTech'),
  inputPostCutConversation: document.getElementById('inputPostCutConversation'),
  inputPostCutNextVisit: document.getElementById('inputPostCutNextVisit'),
  selectPostCutRating: document.getElementById('selectPostCutRating'),
  inputPostCutPhoto: document.getElementById('inputPostCutPhoto'),
  btnSaveVisit: document.getElementById('btnSaveVisit'),

  // Barber CRM
  crmTotalClientsCount: document.getElementById('crmTotalClientsCount'),
  inputCrmSearch: document.getElementById('inputCrmSearch'),
  crmClientsList: document.getElementById('crmClientsList'),

  // Modals
  dossierModal: document.getElementById('dossierModal'),
  dossierModalBody: document.getElementById('dossierModalBody'),
  btnCloseDossierModal: document.getElementById('btnCloseDossierModal'),
  notificationsModal: document.getElementById('notificationsModal'),
  notificationsModalBody: document.getElementById('notificationsModalBody'),
  btnCloseNotificationsModal: document.getElementById('btnCloseNotificationsModal')
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', async () => {
  setupSpeechRecognition();
  bindEvents();
  await loadServices();
  await loadClientData();
  await loadBarberData();
  initBookingDates();
  checkNotifications();
});

// Setup Web Speech API for voice note
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    state.recognition = new SpeechRecognition();
    state.recognition.continuous = true;
    state.recognition.interimResults = true;
    state.recognition.lang = 'ru-RU';

    state.recognition.onresult = (event) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        finalTranscript += event.results[i][0].transcript;
      }
      if (finalTranscript) {
        el.inputVoiceTranscript.value = finalTranscript;
      }
    };

    state.recognition.onerror = (e) => {
      console.warn('Speech recognition error:', e);
      stopRecording();
    };

    state.recognition.onend = () => {
      stopRecording();
    };
  }
}

function startRecording() {
  if (!state.recognition) {
    showToast('⚠️ Микрофон', 'Браузер не поддерживает прямое распознавание. Используйте кнопку «Тестовая фраза».');
    return;
  }
  try {
    state.recognition.start();
    state.isRecording = true;
    el.btnMicRecord.classList.add('recording');
    el.micStatusText.textContent = 'Идет запись...';
    el.micIcon.textContent = '⏹️';
  } catch (err) {
    console.error(err);
  }
}

function stopRecording() {
  if (state.recognition && state.isRecording) {
    try {
      state.recognition.stop();
    } catch (e) {}
  }
  state.isRecording = false;
  el.btnMicRecord.classList.remove('recording');
  el.micStatusText.textContent = 'Записать голос';
  el.micIcon.textContent = '🎙️';
}

// --- EVENT BINDINGS ---
function bindEvents() {
  // Role Switcher
  el.btnRoleClient.addEventListener('click', () => switchRole('client'));
  el.btnRoleBarber.addEventListener('click', () => switchRole('barber'));

  // Nav Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      const nav = btn.closest('nav');
      nav.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      showTab(tabId);
    });
  });

  // Client Profile Chips
  document.querySelectorAll('.hair-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      el.inputClientHairstyle.value = chip.dataset.val;
      highlightSingleChip('.hair-chip', chip);
    });
  });

  document.querySelectorAll('.bev-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      el.inputClientBeverage.value = chip.dataset.val;
      highlightSingleChip('.bev-chip', chip);
    });
  });

  document.querySelectorAll('.interest-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
    });
  });

  // Photo chips in Post-Cut
  document.querySelectorAll('.photo-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      el.inputPostCutPhoto.value = chip.dataset.url;
      highlightSingleChip('.photo-chip', chip);
    });
  });

  // Save Client Profile
  el.btnSaveClientProfile.addEventListener('click', saveClientProfile);

  // Submit Booking
  el.btnSubmitBooking.addEventListener('click', submitBooking);

  // Barber Voice Recognition
  el.btnMicRecord.addEventListener('click', () => {
    if (state.isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  });

  // Voice Demo Preset Button
  el.btnVoiceDemoPreset.addEventListener('click', () => {
    el.inputVoiceTranscript.value = 
      'Постригли шегги, на макушке убрали 2 см ножницами, виски оставили мягкими и слегка закрывающими уши. Челку не трогали. Нанесли текстурирующий солевой спрей. Дев рассказывал, что почти собрал конвейер для Shorts, купил виниловый проигрыватель и на выходных выбирал эндуро мотик. Спросить в следующий раз, как покатался на мотике.';
    showToast('🎙️ Заметка загружена', 'Нажмите «ИИ-разбор», чтобы разложить на технику и факты!');
  });

  // AI Voice Parser
  el.btnParseVoiceAI.addEventListener('click', parseVoiceTranscript);

  // Save Visit
  el.btnSaveVisit.addEventListener('click', saveVisit);

  // Quick Action from Spotlight to Post-Cut
  el.btnQuickFinishCut.addEventListener('click', () => {
    switchRole('barber');
    const postCutTabBtn = el.barberNav.querySelector('[data-tab="barber-postcut"]');
    if (postCutTabBtn) postCutTabBtn.click();
  });

  // Open Full Dossier from Spotlight
  el.btnOpenFullDossier.addEventListener('click', () => {
    if (state.currentClientId) {
      openClientDossier(state.currentClientId);
    }
  });

  // CRM Search
  el.inputCrmSearch.addEventListener('input', (e) => {
    filterCrmClients(e.target.value);
  });

  // Post-cut client selector change
  el.selectPostCutClient.addEventListener('change', (e) => {
    const cId = parseInt(e.target.value, 10);
    const client = state.allClients.find(c => c.id === cId);
    if (client && client.hair_style) {
      el.inputPostCutTech.placeholder = `Текущий стиль: ${client.hair_style}. Что изменили сегодня?`;
    }
  });

  // Modals close
  el.btnCloseDossierModal.addEventListener('click', () => el.dossierModal.classList.remove('active'));
  el.btnCloseNotificationsModal.addEventListener('click', () => el.notificationsModal.classList.remove('active'));
  el.btnNotifications.addEventListener('click', openNotificationsModal);

  // Reset Demo Data
  el.btnResetDemo.addEventListener('click', async () => {
    if (confirm('Сбросить данные к исходному демо-состоянию?')) {
      await fetch('/api/reset-demo', { method: 'POST' });
      showToast('🔄 Сброс базы', 'База очищена и заполнена свежими демо-записями!');
      await loadServices();
      await loadClientData();
      await loadBarberData();
    }
  });
}

function highlightSingleChip(selector, targetChip) {
  document.querySelectorAll(selector).forEach(c => c.classList.remove('active'));
  targetChip.classList.add('active');
}

// Switch between Client & Barber UI
function switchRole(role) {
  state.currentRole = role;
  if (role === 'client') {
    el.btnRoleClient.classList.add('active');
    el.btnRoleBarber.classList.remove('active');
    el.clientNav.classList.remove('hidden');
    el.barberNav.classList.add('hidden');
    
    // Activate first client tab
    const activeBtn = el.clientNav.querySelector('.tab-btn.active') || el.clientNav.querySelector('.tab-btn');
    activeBtn.click();
    loadClientData();
  } else {
    el.btnRoleBarber.classList.add('active');
    el.btnRoleClient.classList.remove('active');
    el.barberNav.classList.remove('hidden');
    el.clientNav.classList.add('hidden');

    // Activate first barber tab
    const activeBtn = el.barberNav.querySelector('.tab-btn.active') || el.barberNav.querySelector('.tab-btn');
    activeBtn.click();
    loadBarberData();
  }
}

// Tab Switching
function showTab(tabId) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
  const target = document.getElementById(`tab-${tabId}`);
  if (target) {
    target.classList.remove('hidden');
  }
}

// --- DATA FETCHING ---

async function loadServices() {
  try {
    const res = await fetch('/api/services');
    state.services = await res.json();
    renderServicesList();
  } catch (err) {
    console.error('Error loading services:', err);
  }
}

async function loadClientData() {
  try {
    const res = await fetch(`/api/clients/${state.currentClientId}`);
    const client = await res.json();
    state.currentClient = client;

    // Populate Client Profile Form
    el.clientNameDisplay.textContent = client.name;
    el.clientUsernameDisplay.textContent = client.username || '@client';
    el.clientAvatarImg.src = client.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
    
    const visitCount = client.visits ? client.visits.length : 0;
    const lastDate = client.latest_visit ? client.latest_visit.date : 'Еще не было';
    el.clientMetricsDisplay.textContent = `${visitCount} визита • Последний: ${lastDate}`;

    el.inputClientHairstyle.value = client.hair_style || '';
    el.selectClientHairLength.value = client.hair_length || 'Средняя (до мочек ушей)';
    el.selectClientHairStructure.value = client.hair_structure || 'Прямые, густые';
    el.inputClientRefPhoto.value = client.reference_photo || '';
    el.inputClientBeverage.value = client.beverage || '';
    el.selectClientVibe.value = client.vibe || 'Под настроение (любит обсудить интересные проекты и железо)';

    // Update Interests chips
    const userInterests = Array.isArray(client.interests) ? client.interests : [];
    document.querySelectorAll('.interest-chip').forEach(chip => {
      if (userInterests.includes(chip.dataset.val)) {
        chip.classList.add('active');
      } else {
        chip.classList.remove('active');
      }
    });

    // Render Client History
    renderClientHistory(client);

  } catch (err) {
    console.error('Error loading client:', err);
  }
}

async function loadBarberData() {
  try {
    // 1. Load all clients for dropdown & CRM
    const resClients = await fetch('/api/clients');
    state.allClients = await resClients.json();
    renderCrmClients(state.allClients);
    populatePostCutClientSelect(state.allClients);

    // 2. Load today's bookings
    const resBookings = await fetch('/api/bookings');
    state.todayBookings = await resBookings.json();
    renderBarberQueue(state.todayBookings);

  } catch (err) {
    console.error('Error loading barber data:', err);
  }
}

// --- RENDERERS ---

function renderServicesList() {
  el.servicesListContainer.innerHTML = '';
  state.services.forEach((s, idx) => {
    const item = document.createElement('div');
    item.className = `service-card ${idx === 0 ? 'selected' : ''}`;
    if (idx === 0) state.selectedService = s;

    item.innerHTML = `
      <div class="service-info">
        <div class="service-title">${s.icon || '✂️'} ${s.title}</div>
        <div class="service-desc">${s.description}</div>
      </div>
      <div class="service-meta">
        <div class="service-price">${s.price.toLocaleString('ru-RU')} ₽</div>
        <div class="service-duration">${s.duration_min} мин</div>
      </div>
    `;

    item.addEventListener('click', () => {
      document.querySelectorAll('.service-card').forEach(c => c.classList.remove('selected'));
      item.classList.add('selected');
      state.selectedService = s;
      validateBookingForm();
    });

    el.servicesListContainer.appendChild(item);
  });
}

function initBookingDates() {
  const dates = [];
  const today = new Date();

  for (let i = 0; i < 4; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    let label = '';
    if (i === 0) label = 'Сегодня';
    else if (i === 1) label = 'Завтра';
    else if (i === 2) label = 'Послезавтра';
    else {
      label = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
    }
    dates.push({ iso, label });
  }

  el.dateChipsContainer.innerHTML = '';
  dates.forEach((d, idx) => {
    const chip = document.createElement('span');
    chip.className = `chip ${idx === 0 ? 'active' : ''}`;
    chip.textContent = d.label;
    chip.dataset.iso = d.iso;

    if (idx === 0) {
      state.selectedDate = d.iso;
      loadSlotsForDate(d.iso);
    }

    chip.addEventListener('click', () => {
      document.querySelectorAll('#dateChipsContainer .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.selectedDate = d.iso;
      loadSlotsForDate(d.iso);
    });

    el.dateChipsContainer.appendChild(chip);
  });
}

async function loadSlotsForDate(dateStr) {
  try {
    const res = await fetch(`/api/slots?date=${dateStr}`);
    const data = await res.json();
    state.slots = data.slots;
    renderSlots(data.slots);
  } catch (err) {
    console.error('Error fetching slots:', err);
  }
}

function renderSlots(slots) {
  el.slotsGridContainer.innerHTML = '';
  state.selectedSlot = null;
  validateBookingForm();

  slots.forEach(slot => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'slot-btn';
    btn.textContent = slot.time;
    btn.disabled = !slot.available;

    if (slot.available) {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.selectedSlot = slot.time;
        validateBookingForm();
      });
    }

    el.slotsGridContainer.appendChild(btn);
  });
}

function validateBookingForm() {
  if (state.selectedService && state.selectedDate && state.selectedSlot) {
    el.btnSubmitBooking.disabled = false;
    el.btnSubmitBooking.textContent = `⚡ Записаться на ${state.selectedSlot} (${state.selectedService.price} ₽)`;
  } else {
    el.btnSubmitBooking.disabled = true;
    el.btnSubmitBooking.textContent = '⚡ Выберите время для записи';
  }
}

function renderClientHistory(client) {
  // 1. Upcoming booking
  if (client.upcoming_bookings && client.upcoming_bookings.length > 0) {
    const up = client.upcoming_bookings[0];
    el.activeBookingCard.classList.remove('hidden');
    el.activeBookingDetails.innerHTML = `
      <div style="font-weight: 700; color: #fff; font-size: 15px;">${up.service_title}</div>
      <div style="color: var(--accent-gold); font-weight: 700;">📅 ${up.date} в ${up.time_slot}</div>
      <div style="color: var(--text-muted); font-size: 12px; margin-top: 4px;">
        Мастер: Макс «Бритва» • ${up.service_price} ₽ • Досье синхронизировано
      </div>
    `;
    if (up.status === 'in_chair') {
      el.activeBookingBadge.className = 'badge badge-gold';
      el.activeBookingBadge.textContent = 'В КРЕСЛЕ СЕЙЧАС';
    } else {
      el.activeBookingBadge.className = 'badge badge-emerald';
      el.activeBookingBadge.textContent = 'ПОДТВЕРЖДЕНО';
    }
  } else {
    el.activeBookingCard.classList.add('hidden');
  }

  // 2. Visits Timeline
  el.clientVisitsList.innerHTML = '';
  if (!client.visits || client.visits.length === 0) {
    el.clientVisitsList.innerHTML = `<div style="color: var(--text-dim); font-size: 13px;">История визитов пока пуста.</div>`;
    return;
  }

  client.visits.forEach(v => {
    const item = document.createElement('div');
    item.className = 'queue-item';
    item.innerHTML = `
      <div class="queue-header">
        <span style="font-size: 13px; font-weight: 800; color: #fff;">🗓️ ${v.date}</span>
        <span class="badge badge-emerald">Оценка: ${'⭐'.repeat(v.rating || 5)}</span>
      </div>

      <div style="display: flex; gap: 12px; align-items: flex-start;">
        ${v.photo_url ? `
          <img src="${v.photo_url}" style="width: 70px; height: 70px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--border-color); flex-shrink: 0;">
        ` : ''}
        <div style="display: flex; flex-direction: column; gap: 4px; font-size: 12px;">
          <div style="color: #cbd5e1;"><strong class="text-gold">Формула мастера:</strong> ${v.technical_notes}</div>
          ${v.conversation_notes ? `<div style="color: var(--text-dim);"><strong>О чем трепались:</strong> ${v.conversation_notes}</div>` : ''}
          <div style="color: var(--accent-emerald); font-size: 11px;"><strong>Рекомендация:</strong> ${v.next_visit_recommendation || 'Повторить через месяц'}</div>
        </div>
      </div>
    `;
    el.clientVisitsList.appendChild(item);
  });
}

function renderBarberQueue(bookings) {
  el.todayBookingsCount.textContent = `${bookings.length} записей`;
  el.barberQueueList.innerHTML = '';

  if (bookings.length === 0) {
    el.barberQueueList.innerHTML = `<div style="color: var(--text-dim); font-size: 13px;">На сегодня записей нет.</div>`;
    return;
  }

  // Find active or first upcoming booking for spotlight
  const activeBooking = bookings.find(b => b.status === 'in_chair') || bookings[0];
  if (activeBooking) {
    state.activeBookingId = activeBooking.id;
    updateSpotlightCheatSheet(activeBooking);
  }

  bookings.forEach(b => {
    const item = document.createElement('div');
    item.className = `queue-item ${b.id === activeBooking?.id ? 'active' : ''}`;

    const isCurrent = b.status === 'in_chair';
    const isCompleted = b.status === 'completed';

    item.innerHTML = `
      <div class="queue-header">
        <div class="queue-client">
          <img src="${b.client_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'}" class="queue-avatar">
          <div class="queue-details">
            <span class="queue-name">${b.client_name} <span style="color: var(--accent-gold); font-size: 12px;">${b.client_username || ''}</span></span>
            <span style="font-size: 11px; color: var(--text-muted);">${b.service_title} • ${b.service_price} ₽</span>
          </div>
        </div>
        <div style="text-align: right;">
          <div class="queue-time">${b.time_slot}</div>
          <span class="badge ${isCurrent ? 'badge-gold' : isCompleted ? 'badge-dim' : 'badge-emerald'}">
            ${isCurrent ? 'В КРЕСЛЕ' : isCompleted ? 'ЗАВЕРШЕН' : 'ОЖИДАЕТСЯ'}
          </span>
        </div>
      </div>

      <div style="display: flex; gap: 8px; margin-top: 4px;">
        <button class="btn btn-secondary btn-sm" style="flex: 1; font-size: 11px; padding: 6px;" onclick="selectQueueBooking(${b.id})">
          👁️ Шпаргалка
        </button>
        ${!isCompleted ? `
          <button class="btn ${isCurrent ? 'btn-emerald' : 'btn-primary'} btn-sm" style="flex: 1; font-size: 11px; padding: 6px;" onclick="toggleSeatClient(${b.id}, '${b.status}')">
            ${isCurrent ? '✂️ Завершить' : '💺 В кресло'}
          </button>
        ` : ''}
      </div>
    `;

    el.barberQueueList.appendChild(item);
  });
}

function updateSpotlightCheatSheet(booking) {
  el.spotlightName.textContent = `${booking.client_name} (${booking.client_username || ''})`;
  el.spotlightTime.textContent = `${booking.status === 'in_chair' ? 'СЕЙЧАС В КРЕСЛЕ' : 'ЗАПИСЬ'} • ${booking.date} в ${booking.time_slot}`;
  el.spotlightAvatar.src = booking.client_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
  
  el.spotlightBeverage.textContent = booking.client_beverage ? `${booking.client_beverage} (налить сразу!)` : 'Спросить пожелания по кофе/воде';
  el.spotlightVibe.textContent = booking.client_vibe || 'Обычный дружеский вайб';

  if (booking.latest_visit) {
    el.spotlightTech.textContent = booking.latest_visit.technical_notes || 'Технических пометок нет';
    el.spotlightConversation.textContent = booking.latest_visit.conversation_notes || 'Обычный разговор';
  } else {
    el.spotlightTech.textContent = `Желаемый стиль: ${booking.client_hair_style || 'Уточнить при встрече'}`;
    el.spotlightConversation.textContent = 'Новый клиент или первый визит в системе.';
  }

  // Pre-set Post-Cut client selector to match spotlight
  el.selectPostCutClient.value = booking.client_id;

  // Custom hook extraction
  const conv = (booking.latest_visit?.conversation_notes || '').toLowerCase();
  let hook = '«Здорова! Как дела, как настроение?»';
  if (conv.includes('мотоцикл') || conv.includes('эндуро') || conv.includes('тачк')) {
    hook = '«Ну что, как техника на ходу? Успел выкатиться на днях?»';
  } else if (conv.includes('проект') || conv.includes('видео') || conv.includes('стартап')) {
    hook = '«Как там твой проект двигается? Есть свежие запуски?»';
  } else if (conv.includes('винил') || conv.includes('музык')) {
    hook = '«Что нового из музыки послушал за это время? Пластинку взял?»';
  }
  el.spotlightHook.innerHTML = `💡 <strong>Крючок для начала диалога:</strong> ${hook}`;
}

window.selectQueueBooking = function(bookingId) {
  const b = state.todayBookings.find(item => item.id === bookingId);
  if (b) {
    updateSpotlightCheatSheet(b);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('💈 Шпаргалка открыта', `Загружено досье клиента: ${b.client_name}`);
  }
};

window.toggleSeatClient = async function(bookingId, currentStatus) {
  const nextStatus = currentStatus === 'in_chair' ? 'completed' : 'in_chair';
  
  if (nextStatus === 'completed') {
    // Switch to post-cut tab
    const b = state.todayBookings.find(item => item.id === bookingId);
    if (b) {
      el.selectPostCutClient.value = b.client_id;
    }
    const postCutTabBtn = el.barberNav.querySelector('[data-tab="barber-postcut"]');
    if (postCutTabBtn) postCutTabBtn.click();
    showToast('✂️ Фиксация стрижки', 'Заполните или наговорите в микрофон, что сделали руками!');
    return;
  }

  await fetch(`/api/bookings/${bookingId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: nextStatus })
  });

  await loadBarberData();
  showToast('💺 Клиент в кресле', 'Статус обновлен, досье на экране!');
};

function populatePostCutClientSelect(clients) {
  el.selectPostCutClient.innerHTML = '';
  clients.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.name} (${c.username || c.phone})`;
    el.selectPostCutClient.appendChild(opt);
  });
}

function renderCrmClients(clients) {
  el.crmTotalClientsCount.textContent = `${clients.length} клиентов`;
  el.crmClientsList.innerHTML = '';

  clients.forEach(c => {
    const item = document.createElement('div');
    item.className = 'queue-item';
    item.innerHTML = `
      <div class="queue-header">
        <div class="queue-client">
          <img src="${c.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'}" class="queue-avatar">
          <div class="queue-details">
            <span class="queue-name">${c.name} <span style="color: var(--accent-gold); font-size: 12px;">${c.username || ''}</span></span>
            <span style="font-size: 11px; color: var(--text-dim);">Стиль: ${c.hair_style || 'Не указан'}</span>
          </div>
        </div>
        <div style="text-align: right;">
          <span class="badge badge-gold">${c.total_visits || 0} визитов</span>
          <div style="font-size: 10px; color: var(--text-dim); margin-top: 2px;">Посл: ${c.last_visit_date || 'нет'}</div>
        </div>
      </div>

      <div style="font-size: 12px; color: #cbd5e1; background: rgba(0,0,0,0.25); padding: 8px; border-radius: var(--radius-sm);">
        <div><strong>☕ Напиток:</strong> ${c.beverage || 'Не указан'}</div>
        <div><strong>💬 Вайб:</strong> ${c.vibe || 'Обычный'}</div>
        ${c.latest_visit ? `<div style="margin-top: 4px; color: #94a3b8;"><strong>Посл. стрижка:</strong> ${c.latest_visit.technical_notes}</div>` : ''}
      </div>

      <button class="btn btn-secondary btn-sm" style="font-size: 11px; padding: 6px;" onclick="openClientDossier(${c.id})">
        📂 Открыть полную историю досье
      </button>
    `;
    el.crmClientsList.appendChild(item);
  });
}

function filterCrmClients(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderCrmClients(state.allClients);
    return;
  }
  const filtered = state.allClients.filter(c => 
    c.name.toLowerCase().includes(q) ||
    (c.username && c.username.toLowerCase().includes(q)) ||
    (c.hair_style && c.hair_style.toLowerCase().includes(q))
  );
  renderCrmClients(filtered);
}

// Open Complete Client Dossier Modal
window.openClientDossier = async function(clientId) {
  try {
    const res = await fetch(`/api/clients/${clientId}`);
    const client = await res.json();

    el.dossierModalBody.innerHTML = `
      <div style="display: flex; gap: 14px; align-items: center; border-bottom: 1px solid var(--border-color); padding-bottom: 12px;">
        <img src="${client.avatar}" style="width: 64px; height: 64px; border-radius: var(--radius-sm); border: 2px solid var(--accent-gold); object-fit: cover;">
        <div>
          <div style="font-size: 17px; font-weight: 800; color: #fff;">${client.name}</div>
          <div style="font-size: 13px; color: var(--accent-gold);">${client.username || ''} • ${client.phone || ''}</div>
          <div style="font-size: 12px; color: var(--text-dim);">${client.age || 25} лет • ${client.visits?.length || 0} стрижек в базе</div>
        </div>
      </div>

      <div class="cheat-field">
        <div class="cheat-label">💇 Форма & Волосы</div>
        <div class="cheat-value">${client.hair_style || 'Не указана'} (${client.hair_length || ''}, ${client.hair_structure || ''})</div>
      </div>

      <div class="cheat-field">
        <div class="cheat-label">☕ Любимый напиток</div>
        <div class="cheat-value">${client.beverage || 'Не указан'}</div>
      </div>

      <div class="cheat-field">
        <div class="cheat-label">💬 Вайб общения</div>
        <div class="cheat-value">${client.vibe || 'Обычный'}</div>
      </div>

      <div class="cheat-field">
        <div class="cheat-label">🎯 Интересы клиента</div>
        <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px;">
          ${(client.interests || []).map(i => `<span class="badge badge-dim">${i}</span>`).join('')}
        </div>
      </div>

      <div style="border-top: 1px solid var(--border-color); padding-top: 10px;">
        <div style="font-size: 14px; font-weight: 800; color: #fff; margin-bottom: 8px;">📜 Хронология всех стрижек мастера:</div>
        <div style="display: flex; flex-direction: column; gap: 10px;">
          ${(client.visits || []).map(v => `
            <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 10px;">
              <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: var(--accent-gold);">
                <span>🗓️ ${v.date}</span>
                <span>⭐ ${v.rating}/5</span>
              </div>
              <div style="font-size: 12px; color: #f3f4f6; margin-top: 4px;"><strong>Техника:</strong> ${v.technical_notes}</div>
              ${v.conversation_notes ? `<div style="font-size: 11px; color: var(--text-dim); margin-top: 2px;"><strong>О чем говорили:</strong> ${v.conversation_notes}</div>` : ''}
              <div style="font-size: 11px; color: var(--accent-emerald); margin-top: 4px;"><strong>Рекомендация:</strong> ${v.next_visit_recommendation}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    el.dossierModal.classList.add('active');
  } catch (err) {
    console.error('Error opening dossier:', err);
  }
};

// --- ACTIONS & API CALLS ---

async function saveClientProfile() {
  const selectedInterests = [];
  document.querySelectorAll('#interestsChipsContainer .interest-chip.active').forEach(c => {
    selectedInterests.push(c.dataset.val);
  });

  const payload = {
    hair_style: el.inputClientHairstyle.value,
    hair_length: el.selectClientHairLength.value,
    hair_structure: el.selectClientHairStructure.value,
    reference_photo: el.inputClientRefPhoto.value,
    beverage: el.inputClientBeverage.value,
    vibe: el.selectClientVibe.value,
    interests: selectedInterests
  };

  try {
    const res = await fetch(`/api/clients/${state.currentClientId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      showToast('✅ Анкета сохранена', 'Мастер мгновенно увидит твои обновления перед следующей стрижкой!');
      await loadClientData();
      await loadBarberData();
    }
  } catch (err) {
    console.error('Error saving profile:', err);
  }
}

async function submitBooking() {
  if (!state.selectedService || !state.selectedDate || !state.selectedSlot) {
    return;
  }

  const payload = {
    clientId: state.currentClientId,
    serviceId: state.selectedService.id,
    date: state.selectedDate,
    timeSlot: state.selectedSlot,
    notes: el.inputBookingNotes.value
  };

  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (res.ok) {
      showToast(
        '💈 Ты записан к мастеру!', 
        `Дата: ${payload.date} в ${payload.timeSlot}. Шпаргалка с твоим шегги и кофе отправлена барберу в Telegram!`
      );

      // Trigger Telegram Toast Notification Simulation for Barber
      setTimeout(() => {
        showTelegramPush({
          title: `💈 Новая запись: Дев (@dev_customs)`,
          message: `${payload.date} в ${payload.timeSlot} • ${state.selectedService.title}`,
          cheatSheet: data.cheat_sheet
        });
      }, 1000);

      // Switch to history tab
      const histTabBtn = el.clientNav.querySelector('[data-tab="client-history"]');
      if (histTabBtn) histTabBtn.click();

      await loadClientData();
      await loadBarberData();
      checkNotifications();
    } else {
      showToast('⚠️ Ошибка', data.error || 'Не удалось оформить запись');
    }
  } catch (err) {
    console.error('Error submitting booking:', err);
  }
}

async function parseVoiceTranscript() {
  const transcript = el.inputVoiceTranscript.value.trim();
  if (!transcript) {
    showToast('⚠️ Заметка пуста', 'Нажмите микрофон или кнопку «Тестовая фраза»!');
    return;
  }

  try {
    el.btnParseVoiceAI.textContent = '⏳ ИИ анализирует аудио...';
    const res = await fetch('/api/ai/parse-voice-note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript })
    });

    const data = await res.json();
    el.btnParseVoiceAI.textContent = '⚡ ИИ-разбор: разложить на технику и факты';

    if (data.success && data.parsed) {
      el.inputPostCutTech.value = data.parsed.technical_notes;
      el.inputPostCutConversation.value = data.parsed.conversation_notes;
      el.inputPostCutNextVisit.value = data.parsed.suggested_next_visit;
      showToast('✨ ИИ всё разложил!', 'Технические параметры и темы для разговора разложены по полям.');
    }
  } catch (err) {
    console.error('Error parsing voice note:', err);
    el.btnParseVoiceAI.textContent = '⚡ ИИ-разбор: разложить на технику и факты';
  }
}

async function saveVisit() {
  const clientId = parseInt(el.selectPostCutClient.value, 10);
  const techNotes = el.inputPostCutTech.value.trim();
  const convNotes = el.inputPostCutConversation.value.trim();
  const nextVisit = el.inputPostCutNextVisit.value.trim();
  const rating = parseInt(el.selectPostCutRating.value, 10);
  const photoUrl = el.inputPostCutPhoto.value.trim();

  if (!techNotes) {
    showToast('⚠️ Внимание', 'Заполните технические заметки (что делали руками).');
    return;
  }

  // Find if there was a booking for this client today
  const activeBooking = state.todayBookings.find(b => b.client_id === clientId && b.status !== 'completed');

  const payload = {
    bookingId: activeBooking ? activeBooking.id : null,
    clientId,
    technicalNotes: techNotes,
    conversationNotes: convNotes,
    nextVisitRecommendation: nextVisit,
    rating,
    photoUrl
  };

  try {
    const res = await fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (data.success) {
      showToast('🎉 Стрижка зафиксирована!', 'Досье клиента обновлено. В следующий визит мастер будет помнить каждую мелочь!');
      
      // Clear post-cut inputs
      el.inputVoiceTranscript.value = '';
      el.inputPostCutTech.value = '';
      el.inputPostCutConversation.value = '';

      // Switch back to queue tab
      const queueTabBtn = el.barberNav.querySelector('[data-tab="barber-queue"]');
      if (queueTabBtn) queueTabBtn.click();

      await loadBarberData();
      await loadClientData();
      checkNotifications();
    }
  } catch (err) {
    console.error('Error saving visit:', err);
  }
}

// --- TELEGRAM NOTIFICATIONS & TOASTS ---

function showToast(title, message) {
  const toast = document.createElement('div');
  toast.className = 'tg-toast';
  toast.innerHTML = `
    <div class="tg-toast-icon">💈</div>
    <div class="tg-toast-content">
      <div class="tg-toast-title">${title}</div>
      <div class="tg-toast-text">${message}</div>
    </div>
  `;
  el.tgToastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function showTelegramPush({ title, message, cheatSheet }) {
  const toast = document.createElement('div');
  toast.className = 'tg-toast';
  toast.style.borderColor = 'var(--accent-gold)';
  toast.innerHTML = `
    <div class="tg-toast-icon">⚡</div>
    <div class="tg-toast-content">
      <div class="tg-toast-title" style="color: var(--accent-gold);">${title}</div>
      <div class="tg-toast-text">${message}</div>
      ${cheatSheet ? `<div class="tg-toast-cheat">${cheatSheet}</div>` : ''}
    </div>
  `;
  el.tgToastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 7000);
}

async function checkNotifications() {
  try {
    const res = await fetch('/api/notifications');
    const notes = await res.json();
    const unread = notes.filter(n => !n.is_read);

    if (unread.length > 0) {
      el.unreadBadge.textContent = unread.length;
      el.unreadBadge.classList.remove('hidden');
    } else {
      el.unreadBadge.classList.add('hidden');
    }
  } catch (e) {}
}

async function openNotificationsModal() {
  try {
    const res = await fetch('/api/notifications');
    const notes = await res.json();

    el.notificationsModalBody.innerHTML = '';
    if (notes.length === 0) {
      el.notificationsModalBody.innerHTML = '<div style="color: var(--text-dim);">Уведомлений пока нет.</div>';
    } else {
      notes.forEach(n => {
        const item = document.createElement('div');
        item.style.background = 'var(--bg-card-inner)';
        item.style.border = '1px solid var(--border-color)';
        item.style.borderRadius = 'var(--radius-sm)';
        item.style.padding = '10px';
        item.innerHTML = `
          <div style="font-size: 13px; font-weight: 800; color: #60a5fa;">${n.title}</div>
          <div style="font-size: 12px; color: #f3f4f6; margin-top: 2px;">${n.message}</div>
          ${n.cheat_sheet ? `<div class="tg-toast-cheat" style="margin-top: 6px;">${n.cheat_sheet}</div>` : ''}
          <div style="font-size: 10px; color: var(--text-dim); margin-top: 4px;">${n.created_at}</div>
        `;
        el.notificationsModalBody.appendChild(item);
      });
    }

    el.notificationsModal.classList.add('active');
    el.unreadBadge.classList.add('hidden');
  } catch (err) {
    console.error(err);
  }
}
