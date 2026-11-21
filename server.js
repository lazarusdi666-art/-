const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');
const { db, initDatabase, getTodayString, getRelativeDateString } = require('./db.js');

initDatabase();

const PORT = process.env.PORT || 3030;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJSON(res, data, statusCode = 200) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function buildCheatSheet(client, latestVisit) {
  const parts = [];
  parts.push(`✂️ Прическа: ${client.hair_style || 'Не указана'} (${client.hair_length || 'длина не указана'})`);
  
  if (client.beverage) {
    parts.push(`☕ Напиток: ${client.beverage}`);
  }
  
  if (client.vibe) {
    parts.push(`💬 Вайб общения: ${client.vibe}`);
  }

  if (latestVisit) {
    if (latestVisit.technical_notes) {
      parts.push(`🔧 В прошлый раз (${latestVisit.date}): ${latestVisit.technical_notes}`);
    }
    if (latestVisit.conversation_notes) {
      parts.push(`🗣️ О чем говорили: ${latestVisit.conversation_notes}`);
      
      // Auto-extract a conversation hook
      const notes = latestVisit.conversation_notes.toLowerCase();
      let hook = '«Как дела, как настрой?»';
      if (notes.includes('мотоцикл') || notes.includes('тачк') || notes.includes('машин')) {
        hook = '«Ну что, как техника на ходу? Выкатывался недавно?»';
      } else if (notes.includes('проект') || notes.includes('работ') || notes.includes('стартап')) {
        hook = '«Как там твой проект двигается? Дожали запуск?»';
      } else if (notes.includes('отпуск') || notes.includes('поездк') || notes.includes('сочи') || notes.includes('тай')) {
        hook = '«Как съездил? Кайфанул на отдыхе?»';
      } else if (notes.includes('винил') || notes.includes('музык')) {
        hook = '«Что нового из музыки послушал за это время?»';
      }
      parts.push(`💡 Крючок для начала диалога: ${hook}`);
    }
  } else {
    parts.push('🆕 Это первый визит клиента! Уточнить пожелания по форме и длине.');
  }

  return parts.join('\n');
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Handle CORS Preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  try {
    // API ROUTES
    if (pathname.startsWith('/api/')) {
      // 1. Status
      if (pathname === '/api/status' && method === 'GET') {
        return sendJSON(res, {
          status: 'ok',
          name: 'Blade & Memory Barber CRM',
          time: new Date().toISOString()
        });
      }

      // 2. Services
      if (pathname === '/api/services' && method === 'GET') {
        const services = db.prepare('SELECT * FROM services ORDER BY id ASC').all();
        return sendJSON(res, services);
      }

      // 3. Clients List
      if (pathname === '/api/clients' && method === 'GET') {
        const clients = db.prepare('SELECT * FROM clients ORDER BY id ASC').all();
        const enriched = clients.map(c => {
          let interests = [];
          try {
            interests = JSON.parse(c.interests || '[]');
          } catch (e) {
            interests = (c.interests || '').split(',').map(s => s.trim());
          }

          const visitStats = db.prepare(`
            SELECT COUNT(*) as total_visits, MAX(date) as last_visit_date 
            FROM visits WHERE client_id = ?
          `).get(c.id);

          const latestVisit = db.prepare(`
            SELECT * FROM visits WHERE client_id = ? ORDER BY date DESC LIMIT 1
          `).get(c.id);

          return {
            ...c,
            interests,
            total_visits: visitStats ? visitStats.total_visits : 0,
            last_visit_date: visitStats ? visitStats.last_visit_date : null,
            latest_visit: latestVisit || null,
            cheat_sheet: buildCheatSheet(c, latestVisit)
          };
        });

        return sendJSON(res, enriched);
      }

      // 4. Single Client Details
      if (pathname.startsWith('/api/clients/') && method === 'GET') {
        const clientId = parseInt(pathname.split('/')[3], 10);
        const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);

        if (!client) {
          return sendJSON(res, { error: 'Клиент не найден' }, 404);
        }

        let interests = [];
        try {
          interests = JSON.parse(client.interests || '[]');
        } catch (e) {
          interests = (client.interests || '').split(',').map(s => s.trim());
        }

        const visits = db.prepare('SELECT * FROM visits WHERE client_id = ? ORDER BY date DESC').all(clientId);
        const upcomingBookings = db.prepare(`
          SELECT b.*, s.title as service_title, s.price as service_price, s.duration_min
          FROM bookings b
          JOIN services s ON b.service_id = s.id
          WHERE b.client_id = ? AND b.status IN ('confirmed', 'in_chair')
          ORDER BY b.date ASC, b.time_slot ASC
        `).all(clientId);

        const latestVisit = visits.length > 0 ? visits[0] : null;

        return sendJSON(res, {
          ...client,
          interests,
          visits,
          upcoming_bookings: upcomingBookings,
          latest_visit: latestVisit,
          cheat_sheet: buildCheatSheet(client, latestVisit)
        });
      }

      // 5. Update Client Profile (Client side or Barber side)
      if (pathname.startsWith('/api/clients/') && method === 'POST') {
        const clientId = parseInt(pathname.split('/')[3], 10);
        const body = await parseBody(req);

        const current = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
        if (!current) {
          return sendJSON(res, { error: 'Клиент не найден' }, 404);
        }

        const name = body.name !== undefined ? body.name : current.name;
        const username = body.username !== undefined ? body.username : current.username;
        const phone = body.phone !== undefined ? body.phone : current.phone;
        const age = body.age !== undefined ? body.age : current.age;
        const hairStyle = body.hair_style !== undefined ? body.hair_style : current.hair_style;
        const hairLength = body.hair_length !== undefined ? body.hair_length : current.hair_length;
        const hairStructure = body.hair_structure !== undefined ? body.hair_structure : current.hair_structure;
        const interests = body.interests !== undefined 
          ? (typeof body.interests === 'string' ? body.interests : JSON.stringify(body.interests))
          : current.interests;
        const vibe = body.vibe !== undefined ? body.vibe : current.vibe;
        const beverage = body.beverage !== undefined ? body.beverage : current.beverage;
        const avatar = body.avatar !== undefined ? body.avatar : current.avatar;
        const refPhoto = body.reference_photo !== undefined ? body.reference_photo : current.reference_photo;

        db.prepare(`
          UPDATE clients SET 
            name = ?, username = ?, phone = ?, age = ?, hair_style = ?, 
            hair_length = ?, hair_structure = ?, interests = ?, vibe = ?, 
            beverage = ?, avatar = ?, reference_photo = ?
          WHERE id = ?
        `).run(
          name, username, phone, age, hairStyle, 
          hairLength, hairStructure, interests, vibe, 
          beverage, avatar, refPhoto, clientId
        );

        const updated = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
        return sendJSON(res, { success: true, client: updated });
      }

      // 6. Slots availability for a date
      if (pathname === '/api/slots' && method === 'GET') {
        const reqDate = parsedUrl.searchParams.get('date') || getTodayString();
        const allSlots = ['10:00', '11:30', '13:00', '14:30', '16:00', '17:30', '19:00', '20:30'];

        const bookedSlots = db.prepare(`
          SELECT time_slot, status FROM bookings 
          WHERE date = ? AND status IN ('confirmed', 'in_chair')
        `).all(reqDate).map(b => b.time_slot);

        const slots = allSlots.map(time => ({
          time,
          available: !bookedSlots.includes(time)
        }));

        return sendJSON(res, { date: reqDate, slots });
      }

      // 7. Bookings List
      if (pathname === '/api/bookings' && method === 'GET') {
        const reqDate = parsedUrl.searchParams.get('date');
        let query = `
          SELECT 
            b.*, 
            c.name as client_name, 
            c.username as client_username,
            c.phone as client_phone,
            c.avatar as client_avatar,
            c.hair_style as client_hair_style,
            c.hair_length as client_hair_length,
            c.beverage as client_beverage,
            c.vibe as client_vibe,
            c.interests as client_interests,
            s.title as service_title, 
            s.price as service_price, 
            s.duration_min as service_duration
          FROM bookings b
          JOIN clients c ON b.client_id = c.id
          JOIN services s ON b.service_id = s.id
        `;
        const params = [];

        if (reqDate) {
          query += ` WHERE b.date = ?`;
          params.push(reqDate);
        }

        query += ` ORDER BY b.date ASC, b.time_slot ASC`;

        const bookings = db.prepare(query).all(...params);

        const enriched = bookings.map(b => {
          const client = {
            id: b.client_id,
            name: b.client_name,
            hair_style: b.client_hair_style,
            hair_length: b.client_hair_length,
            beverage: b.client_beverage,
            vibe: b.client_vibe
          };

          const latestVisit = db.prepare(`
            SELECT * FROM visits WHERE client_id = ? ORDER BY date DESC LIMIT 1
          `).get(b.client_id);

          return {
            ...b,
            latest_visit: latestVisit || null,
            cheat_sheet: buildCheatSheet(client, latestVisit)
          };
        });

        return sendJSON(res, enriched);
      }

      // 8. Create Booking (Client Side)
      if (pathname === '/api/bookings' && method === 'POST') {
        const body = await parseBody(req);
        const { clientId, serviceId, date, timeSlot, notes } = body;

        if (!clientId || !serviceId || !date || !timeSlot) {
          return sendJSON(res, { error: 'Не все поля заполнены' }, 400);
        }

        // Check slot conflict
        const existing = db.prepare(`
          SELECT id FROM bookings WHERE date = ? AND time_slot = ? AND status IN ('confirmed', 'in_chair')
        `).get(date, timeSlot);

        if (existing) {
          return sendJSON(res, { error: 'Этот слот уже занят другим клиентом' }, 409);
        }

        const insert = db.prepare(`
          INSERT INTO bookings (client_id, service_id, date, time_slot, status, notes)
          VALUES (?, ?, ?, ?, 'confirmed', ?)
        `);
        const result = insert.run(clientId, serviceId, date, timeSlot, notes || '');
        const bookingId = result.lastInsertRowid;

        // Fetch client & service info for notification
        const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
        const service = db.prepare('SELECT * FROM services WHERE id = ?').get(serviceId);
        const latestVisit = db.prepare('SELECT * FROM visits WHERE client_id = ? ORDER BY date DESC LIMIT 1').get(clientId);

        const cheatSheet = buildCheatSheet(client, latestVisit);

        // Push notification to barber
        db.prepare(`
          INSERT INTO notifications (target, title, message, cheat_sheet, is_read)
          VALUES ('barber', ?, ?, ?, 0)
        `).run(
          `💈 Новая запись: ${client.name} (${timeSlot}, ${date})`,
          `Услуга: ${service.title} (${service.price} ₽). Досье и шпаргалка готовы к визиту!`,
          cheatSheet
        );

        return sendJSON(res, {
          success: true,
          booking_id: bookingId,
          cheat_sheet: cheatSheet
        });
      }

      // 9. Update Booking Status
      if (pathname.startsWith('/api/bookings/') && method === 'PATCH') {
        const bookingId = parseInt(pathname.split('/')[3], 10);
        const body = await parseBody(req);
        const { status } = body;

        if (!status) {
          return sendJSON(res, { error: 'Статус не передан' }, 400);
        }

        db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, bookingId);
        return sendJSON(res, { success: true, booking_id: bookingId, status });
      }

      // 10. Record Completed Visit (Barber Post-Cut Form)
      if (pathname === '/api/visits' && method === 'POST') {
        const body = await parseBody(req);
        const {
          bookingId,
          clientId,
          technicalNotes,
          conversationNotes,
          photoUrl,
          rating,
          nextVisitRecommendation,
          updateClientHairstyle
        } = body;

        if (!clientId || !technicalNotes) {
          return sendJSON(res, { error: 'Укажите клиента и технические заметки' }, 400);
        }

        const date = body.date || getTodayString();

        const insert = db.prepare(`
          INSERT INTO visits (booking_id, client_id, date, technical_notes, conversation_notes, photo_url, rating, next_visit_recommendation)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const result = insert.run(
          bookingId || null,
          clientId,
          date,
          technicalNotes,
          conversationNotes || '',
          photoUrl || 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=600&q=80',
          rating || 5,
          nextVisitRecommendation || 'Повторить через 3-4 недели'
        );

        // If there was an active booking, set it to completed
        if (bookingId) {
          db.prepare("UPDATE bookings SET status = 'completed' WHERE id = ?").run(bookingId);
        }

        // Optionally update client hairstyle if provided
        if (updateClientHairstyle) {
          db.prepare("UPDATE clients SET hair_style = ? WHERE id = ?").run(updateClientHairstyle, clientId);
        }

        const client = db.prepare('SELECT name FROM clients WHERE id = ?').get(clientId);

        // Notify client
        db.prepare(`
          INSERT INTO notifications (target, title, message, is_read)
          VALUES ('client', ?, ?, 0)
        `).run(
          `✂️ Стрижка сохранена в твое досье!`,
          `Спасибо за визит, ${client.name}! Мастер зафиксировал форму и детали стрижки. Ждем тебя снова через 3-4 недели.`
        );

        return sendJSON(res, { success: true, visit_id: result.lastInsertRowid });
      }

      // 11. AI Voice Note Parser
      if (pathname === '/api/ai/parse-voice-note' && method === 'POST') {
        const body = await parseBody(req);
        const transcript = body.transcript || '';

        if (!transcript.trim()) {
          return sendJSON(res, { error: 'Транскрипт пуст' }, 400);
        }

        // Smart semantic parser
        const text = transcript;
        const sentences = text.split(/(?<=[.!?])\s+|[\n]+/);

        const techKeywords = [
          'шегги', 'фейд', 'fade', 'кроп', 'crop', 'бока', 'виски', 'макушк', 'насадк', 
          'ножниц', 'филиров', 'срез', 'длин', 'см', 'мм', 'глина', 'паста', 'воск', 
          'стайлинг', 'спрей', 'пробор', 'текстур', 'бороду', 'контур', 'шейвер', 'бритв', 'мытье'
        ];

        const convKeywords = [
          'рассказывал', 'говорил', 'купил', 'тачк', 'машин', 'мотоцикл', 'эндуро', 
          'проект', 'работ', 'бизнес', 'стартап', 'отпуск', 'девушк', 'жен', 'собак', 
          'кот', 'сочи', 'тайланд', 'музык', 'винил', 'зал', 'качалк', 'квартир', 'ремонт'
        ];

        const techSentences = [];
        const convSentences = [];

        sentences.forEach(s => {
          const lower = s.toLowerCase();
          const hasTech = techKeywords.some(kw => lower.includes(kw));
          const hasConv = convKeywords.some(kw => lower.includes(kw));

          if (hasTech && !hasConv) {
            techSentences.push(s.trim());
          } else if (hasConv && !hasTech) {
            convSentences.push(s.trim());
          } else if (hasTech && hasConv) {
            // Mixed sentence, add to both or intelligently split
            techSentences.push(s.trim());
            convSentences.push(s.trim());
          } else {
            // Default heuristics: if mentions centimeters/cuts -> tech, else conv
            if (/\d+\s*(см|мм)/i.test(s)) {
              techSentences.push(s.trim());
            } else {
              convSentences.push(s.trim());
            }
          }
        });

        const technicalNotes = techSentences.length > 0 
          ? techSentences.join(' ') 
          : 'Стрижка по форме, освежили контур и текстуру.';

        const conversationNotes = convSentences.length > 0 
          ? convSentences.join(' ') 
          : 'Обсуждали текущие дела и планы на выходные.';

        let suggestedNext = 'Через 3–4 недели';
        if (text.toLowerCase().includes('быстро раст') || text.toLowerCase().includes('фейд')) {
          suggestedNext = 'Через 2–3 недели (освежить фейд)';
        }

        let hook = '«Как поживаешь, что нового?»';
        const lowerAll = text.toLowerCase();
        if (lowerAll.includes('мотоцикл') || lowerAll.includes('эндуро')) {
          hook = '«Ну что, как эндуро? Гонял уже на выходных?»';
        } else if (lowerAll.includes('проект') || lowerAll.includes('стартап')) {
          hook = '«Как твой проект поживает? Есть первые результаты?»';
        } else if (lowerAll.includes('отпуск') || lowerAll.includes('тайланд') || lowerAll.includes('сочи')) {
          hook = '«Как поездка, всё успел посмотреть?»';
        } else if (lowerAll.includes('винил')) {
          hook = '«Какие пластинки новые урвал в коллекцию?»';
        }

        return sendJSON(res, {
          success: true,
          parsed: {
            technical_notes: technicalNotes,
            conversation_notes: conversationNotes,
            suggested_next_visit: suggestedNext,
            conversation_hook: hook
          }
        });
      }

      // 12. Notifications
      if (pathname === '/api/notifications' && method === 'GET') {
        const target = parsedUrl.searchParams.get('target');
        let query = 'SELECT * FROM notifications';
        const params = [];
        if (target) {
          query += ' WHERE target = ?';
          params.push(target);
        }
        query += ' ORDER BY id DESC LIMIT 20';
        const notes = db.prepare(query).all(...params);
        return sendJSON(res, notes);
      }

      if (pathname.startsWith('/api/notifications/') && pathname.endsWith('/read') && method === 'POST') {
        const id = parseInt(pathname.split('/')[3], 10);
        db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
        return sendJSON(res, { success: true });
      }

      // 13. Reset Demo Data
      if (pathname === '/api/reset-demo' && method === 'POST') {
        db.exec(`
          DELETE FROM visits;
          DELETE FROM bookings;
          DELETE FROM clients;
          DELETE FROM services;
          DELETE FROM notifications;
        `);
        const { initDatabase } = require('./db.js');
        initDatabase();
        return sendJSON(res, { success: true, message: 'Демо-база сброшена и заполнена заново!' });
      }

      return sendJSON(res, { error: 'Маршрут API не найден' }, 404);
    }

    // STATIC FILE SERVING
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);

    // Prevent directory traversal
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Access denied');
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        // Fallback to index.html for SPA feel
        filePath = path.join(PUBLIC_DIR, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      fs.readFile(filePath, (readErr, content) => {
        if (readErr) {
          res.writeHead(500);
          return res.end('Server Error');
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      });
    });
  } catch (error) {
    console.error('Server error:', error);
    sendJSON(res, { error: error.message || 'Внутренняя ошибка сервера' }, 500);
  }
});

server.listen(PORT, () => {
  console.log(`💈 Blade & Memory Barber CRM запущен на http://localhost:${PORT}`);
});
