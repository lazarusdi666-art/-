const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

const DB_PATH = path.join(__dirname, 'database.sqlite');
const db = new DatabaseSync(DB_PATH);

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT,
      phone TEXT,
      avatar TEXT,
      age INTEGER,
      hair_style TEXT,
      hair_length TEXT,
      hair_structure TEXT,
      interests TEXT,
      vibe TEXT,
      beverage TEXT,
      reference_photo TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      price INTEGER NOT NULL,
      duration_min INTEGER NOT NULL,
      description TEXT,
      icon TEXT
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      status TEXT DEFAULT 'confirmed',
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES clients(id),
      FOREIGN KEY (service_id) REFERENCES services(id)
    );

    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER,
      client_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      technical_notes TEXT,
      conversation_notes TEXT,
      photo_url TEXT,
      rating INTEGER DEFAULT 5,
      next_visit_recommendation TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES clients(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      cheat_sheet TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  seedDefaultData();
}

function seedDefaultData() {
  const serviceCount = db.prepare('SELECT COUNT(*) as count FROM services').get().count;
  if (serviceCount === 0) {
    const insertService = db.prepare(`
      INSERT INTO services (title, price, duration_min, description, icon)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertService.run(
      'Мужская авторская стрижка',
      2000,
      50,
      'Мытье головы, подбор формы, стрижка ножницами и машинкой, укладка премиум-стайлингом',
      '✂️'
    );
    insertService.run(
      'Стрижка + Моделирование бороды',
      2800,
      80,
      'Комплексный уход: авторская стрижка, распаривание горячим полотенцем, контуринг опасной бритвой, масло',
      '✂️🧔'
    );
    insertService.run(
      'Моделирование бороды & усов',
      1400,
      40,
      'Архитектура бороды, распаривание, бритье шейвером и лезвием, уход и фиксация бальзамом',
      '🧔'
    );
    insertService.run(
      'Камуфляж седины (борода или голова)',
      1600,
      35,
      'Естественное тонирование без эффекта парика, мягкое закрашивание седины за 15 минут',
      '🖤'
    );
  }

  const clientCount = db.prepare('SELECT COUNT(*) as count FROM clients').get().count;
  if (clientCount === 0) {
    const insertClient = db.prepare(`
      INSERT INTO clients (name, username, phone, avatar, age, hair_style, hair_length, hair_structure, interests, vibe, beverage, reference_photo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Client #1: Дев
    insertClient.run(
      'Дев',
      '@dev_customs',
      '+7 (999) 000-77-88',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      25,
      'Шегги (текстурированная стрижка средней длины)',
      'Средняя (до мочек ушей)',
      'Прямые, густые, склонны к объему',
      JSON.stringify(['IT / Разработка', 'Мотоциклы', 'Винил / Музыка', 'Качалка', 'Нейросети']),
      'Под настроение (любит обсудить интересные проекты и железо)',
      '☕ Американо без сахара (горячий)',
      'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=600&q=80'
    );

    // Client #2: Артем
    insertClient.run(
      'Артём Воронов',
      '@artem_voron',
      '+7 (914) 222-33-44',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      29,
      'Low Skin Fade + Crop',
      'Короткая',
      'Жесткие, прямые',
      JSON.stringify(['Кроссфит', 'Кофе', 'Сноуборд']),
      'Любит помолчать и отдохнуть в кресле',
      '💧 Холодная вода с газом и лимоном',
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80'
    );

    // Client #3: Марк
    insertClient.run(
      'Марк Левин',
      '@mark_lev',
      '+7 (924) 888-99-00',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      32,
      'Классический Side Part (пробор набок)',
      'Средняя',
      'Волнистые, послушные',
      JSON.stringify(['Автомобили', 'Крипта', 'Татуировки']),
      'Обожает поговорить, всегда шутит',
      '🥃 Виски или крепкий эспрессо',
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80'
    );

    // Past Visits for Client #1 (Дев)
    const insertVisit = db.prepare(`
      INSERT INTO visits (client_id, date, technical_notes, conversation_notes, photo_url, rating, next_visit_recommendation)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertVisit.run(
      1,
      getRelativeDateString(-24),
      'Шегги: убрали 2 см с макушки для легкости, сохранили удлиненные виски за ушами. Текстура рваная, челку филировать не стали (оставили плотной). Укладка: солевой спрей на влажные + матовая глина Morgan’s.',
      'Рассказывал, что собирается автоматизировать конвейер коротких видео. Выбирал эндуро-мотоцикл к новому сезону. Планировал покупку винилового проигрывателя Pro-Ject.',
      'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=600&q=80',
      5,
      'Повторить через 3-4 недели, освежить текстуру макушки'
    );

    insertVisit.run(
      1,
      getRelativeDateString(-52),
      'Переход с длинных волос на шегги. Задали общую форму, сняли массу по бокам. Виски мягкие, бритвой подчистили только шею.',
      'Первый визит Дева. Разговорились про татуировки, музыку и японские тачки.',
      'https://images.unsplash.com/photo-1517832606589-7629c33971a6?auto=format&fit=crop&w=600&q=80',
      5,
      'Отрастить челку еще на 1 см'
    );

    // Bookings for Today & Tomorrow
    const insertBooking = db.prepare(`
      INSERT INTO bookings (client_id, service_id, date, time_slot, status, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const today = getTodayString();
    const tomorrow = getRelativeDateString(1);

    insertBooking.run(1, 1, today, '15:30', 'in_chair', 'Освежить шегги перед важным питчем');
    insertBooking.run(2, 2, today, '17:00', 'confirmed', 'Стрижка + борода, фейд почистить');
    insertBooking.run(3, 1, tomorrow, '13:00', 'confirmed', 'Классика к встрече');

    // Notification for barber about Dev's booking
    const insertNotification = db.prepare(`
      INSERT INTO notifications (target, title, message, cheat_sheet, is_read)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertNotification.run(
      'barber',
      '⚡ Клиент в кресле: Дев (@dev_customs)',
      'Запись на 15:30 (Мужская авторская стрижка). Напоминаем досье клиента!',
      '✂️ Стрижка: Шегги (не филировать челку, макушку рваной ножницами)\n☕ Напиток: Американо без сахара\n🗣️ О чем говорили: Покупка мотоцикла, фабрика видео, винил\n💡 Вопрос в кресле: "Дев, здорова! Ну что, взял в итоге вертушку для винила?"',
      0
    );
  }
}

function getTodayString() {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function getRelativeDateString(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
}

module.exports = {
  db,
  initDatabase,
  getTodayString,
  getRelativeDateString
};
