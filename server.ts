import express, { Request, Response } from 'express';
import crypto from 'node:crypto';
import path from 'path';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import {
  BeautyProProfile,
  BeautyService,
  Appointment,
  AppointmentStatus,
  ClientTechnicalNote,
  DaySchedule
} from './src/types.ts';
import {
  INITIAL_PRO_PROFILE,
  INITIAL_SERVICES,
  INITIAL_TEMPLATES
} from './src/data/initialData.ts';
import {
  getProfileFromDb,
  saveProfileToDb,
  getServicesFromDb,
  createServiceInDb,
  updateServiceInDb,
  deleteServiceFromDb,
  getAppointmentsFromDb,
  insertNewAppointmentTransactional,
  updateAppointmentInDb,
  deleteAppointmentFromDb,
  getTemplatesFromDb,
  updateTemplateInDb,
  getClientTechnicalNotesFromDb,
  saveClientTechnicalNoteToDb,
  verifyAdminLogin,
  getAdminEmail,
  updateAdminCredentials,
  initAdminCredentialsIfEmpty,
  seedDatabaseIfEmpty,
  timeToMinutes
} from './src/db/queries.ts';
import { requireAuth, optionalAuth, signJwt, assertAuthConfig, AuthRequest } from './src/middleware/auth.ts';

dotenv.config();

assertAuthConfig();
initAdminCredentialsIfEmpty();
seedDatabaseIfEmpty();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: isProduction
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
            imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com', 'https:'],
            mediaSrc: ["'self'", 'data:', 'blob:'],
            connectSrc: ["'self'"]
          }
        }
      : false
  })
);

app.use(express.json({ limit: '10mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de autenticación. Intenta de nuevo en 15 minutos.' }
});

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes de reserva. Intenta de nuevo más tarde.' }
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Límite de consultas al asistente IA alcanzado. Intenta en unos minutos.' }
});

const VALID_APPOINTMENT_STATUSES: AppointmentStatus[] = ['confirmed', 'pending', 'completed', 'cancelled'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function getScheduleForDay(profile: BeautyProProfile, dayOfWeek: number): DaySchedule {
  if (Array.isArray(profile.weeklySchedule) && profile.weeklySchedule.length === 7) {
    const found = profile.weeklySchedule.find((s) => s.dayOfWeek === dayOfWeek);
    if (found) return found;
  }
  const isWorkingDay = profile.workingDays ? profile.workingDays.includes(dayOfWeek) : dayOfWeek !== 0;
  return {
    dayOfWeek,
    isOpen: isWorkingDay,
    openTime: profile.workingHours?.start || '09:00',
    closeTime: profile.workingHours?.end || '19:00',
    hasBreak: false
  };
}

function sanitizePublicProfile(profile: BeautyProProfile): BeautyProProfile {
  const { clientTechnicalNotes: _notes, bankPaymentDetails, ...rest } = profile;
  if (!bankPaymentDetails) {
    return rest;
  }
  const { accountHolderDocument: _doc, ...safeBankDetails } = bankPaymentDetails;
  return {
    ...rest,
    bankPaymentDetails: safeBankDetails
  };
}

// ----------------------------------------------------
// Health Endpoint
// ----------------------------------------------------
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    const [profile, appts, srvs] = await Promise.all([
      getProfileFromDb(),
      getAppointmentsFromDb(),
      getServicesFromDb()
    ]);

    res.json({
      status: 'healthy',
      database: 'SQLite (native node:sqlite WAL mode)',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      pro: profile.name,
      appointmentsCount: appts.length,
      servicesCount: srvs.length
    });
  } catch (error: any) {
    res.status(503).json({
      status: 'degraded',
      error: error?.message || 'Error checking status',
      timestamp: new Date().toISOString()
    });
  }
});

// ----------------------------------------------------
// Auth Endpoints (Professional Admin Login)
// ----------------------------------------------------
app.post('/api/auth/login', authLimiter, (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email y contraseña requeridos' });
    return;
  }

  const isValid = verifyAdminLogin(email, password);
  if (!isValid) {
    res.status(401).json({ error: 'Credenciales inválidas. Revisa tu email o contraseña.' });
    return;
  }

  const token = signJwt(email);
  res.json({
    token,
    user: {
      email,
      role: 'pro'
    }
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({
    authenticated: true,
    user: req.user
  });
});

app.put('/api/auth/credentials', requireAuth, authLimiter, (req: AuthRequest, res: Response) => {
  const rawCurrentPassword = req.body?.currentPassword;
  const rawEmail = req.body?.email;
  const rawNewPassword = req.body?.newPassword;

  if (typeof rawCurrentPassword !== 'string' || !rawCurrentPassword) {
    res.status(400).json({ error: 'Debes ingresar tu contraseña actual para confirmar cambios.' });
    return;
  }

  const trimmedEmail = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  const hasNewPassword = typeof rawNewPassword === 'string' && rawNewPassword.length > 0;

  if (!trimmedEmail && !hasNewPassword) {
    res.status(400).json({ error: 'Debes indicar un nuevo email o una nueva contraseña.' });
    return;
  }

  if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    res.status(400).json({ error: 'El formato del email es inválido.' });
    return;
  }

  if (hasNewPassword && rawNewPassword.length < 8) {
    res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    return;
  }

  const currentEmail = req.user?.email || getAdminEmail();
  if (!verifyAdminLogin(currentEmail, rawCurrentPassword)) {
    res.status(403).json({ error: 'Contraseña actual incorrecta.' });
    return;
  }

  updateAdminCredentials(trimmedEmail || undefined, hasNewPassword ? rawNewPassword : undefined);
  const updatedEmail = trimmedEmail || currentEmail;
  const newToken = signJwt(updatedEmail);

  res.json({
    success: true,
    message: 'Credenciales actualizadas exitosamente.',
    token: newToken,
    email: updatedEmail
  });
});

// ----------------------------------------------------
// Professional Profile Endpoints
// ----------------------------------------------------
// Public endpoint for clients to view salon info
app.get('/api/public/profile', async (_req: Request, res: Response) => {
  try {
    const [profile, allServices] = await Promise.all([
      getProfileFromDb(),
      getServicesFromDb()
    ]);
    res.json({
      profile: sanitizePublicProfile(profile),
      services: allServices.filter((s) => s.isActive)
    });
  } catch (error: any) {
    res.json({
      profile: sanitizePublicProfile(INITIAL_PRO_PROFILE),
      services: INITIAL_SERVICES.filter((s) => s.isActive)
    });
  }
});

// Admin Profile Endpoints (protected)
app.get('/api/profile', requireAuth, async (_req: Request, res: Response) => {
  try {
    const profile = await getProfileFromDb();
    res.json(profile);
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Error cargando perfil' });
  }
});

app.put('/api/profile', requireAuth, async (req: Request, res: Response) => {
  try {
    const updated = await saveProfileToDb(req.body);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error guardando perfil' });
  }
});

// ----------------------------------------------------
// Services Catalog Endpoints
// ----------------------------------------------------
app.get('/api/services', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const list = await getServicesFromDb();
    res.json(req.user ? list : list.filter((s) => s.isActive));
  } catch (error: any) {
    res.json(req.user ? INITIAL_SERVICES : INITIAL_SERVICES.filter((s) => s.isActive));
  }
});

app.post('/api/services', requireAuth, async (req: Request, res: Response) => {
  try {
    const newService: BeautyService = {
      id: req.body.id || `srv-${Date.now()}`,
      category: req.body.category || 'outro',
      name: req.body.name || 'Novo Serviço',
      description: req.body.description || '',
      durationMinutes: Number(req.body.durationMinutes) || 60,
      price: Number(req.body.price) || 120,
      imageUrl: req.body.imageUrl || '',
      galleryUrls: Array.isArray(req.body.galleryUrls) ? req.body.galleryUrls : [],
      suggestedMaintenanceDays: Number(req.body.suggestedMaintenanceDays) || 21,
      maintenanceNote: req.body.maintenanceNote || '',
      prepInstructions: req.body.prepInstructions || '',
      careInstructions: req.body.careInstructions || '',
      isActive: req.body.isActive ?? true,
      popular: req.body.popular ?? false
    };

    const saved = await createServiceInDb(newService);
    res.status(201).json(saved);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error creando servicio' });
  }
});

app.put('/api/services/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updated = await updateServiceInDb(id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Servicio no encontrado' });
      return;
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error actualizando servicio' });
  }
});

app.delete('/api/services/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await deleteServiceFromDb(id);
    res.json({ success: true, message: 'Servicio eliminado' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error eliminando servicio' });
  }
});

// ----------------------------------------------------
// Appointments Endpoints
// ----------------------------------------------------
// Clients can create appointments publicly (with strict server-side validation)
app.post('/api/appointments', bookingLimiter, optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const clientName = typeof body.clientName === 'string' ? body.clientName.trim() : '';
    const clientWhatsapp = typeof body.clientWhatsapp === 'string' ? body.clientWhatsapp.trim() : '';
    const clientNotes = typeof body.clientNotes === 'string' ? body.clientNotes.trim().slice(0, 500) : '';
    const serviceId = typeof body.serviceId === 'string' ? body.serviceId.trim() : '';
    const date = typeof body.date === 'string' ? body.date.trim() : '';
    const time = typeof body.time === 'string' ? body.time.trim() : '';

    if (!clientName || clientName.length > 120) {
      res.status(400).json({ error: 'Nombre de cliente inválido.' });
      return;
    }

    const phoneDigits = clientWhatsapp.replace(/\D/g, '');
    if (phoneDigits.length < 8 || phoneDigits.length > 20) {
      res.status(400).json({ error: 'Número de WhatsApp inválido.' });
      return;
    }

    if (!serviceId) {
      res.status(400).json({ error: 'Debes seleccionar un servicio.' });
      return;
    }

    if (!DATE_REGEX.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
      res.status(400).json({ error: 'Formato de fecha inválido (YYYY-MM-DD).' });
      return;
    }

    if (!TIME_REGEX.test(time)) {
      res.status(400).json({ error: 'Formato de hora inválido (HH:mm).' });
      return;
    }

    const [allServices, currentProfile] = await Promise.all([
      getServicesFromDb(),
      getProfileFromDb()
    ]);

    const matchedService = allServices.find((s) => s.id === serviceId);
    if (!matchedService || (!req.user && !matchedService.isActive)) {
      res.status(400).json({ error: 'Servicio no disponible.' });
      return;
    }

    const durationMinutes = Number(matchedService.durationMinutes) || 60;

    if (!req.user) {
      const dateObj = new Date(`${date}T00:00:00`);
      const daySchedule = getScheduleForDay(currentProfile, dateObj.getDay());
      if (!daySchedule.isOpen) {
        res.status(400).json({ error: 'El estudio no atiende en la fecha seleccionada.' });
        return;
      }

      const startMin = timeToMinutes(time);
      const endMin = startMin + durationMinutes;
      const openMin = timeToMinutes(daySchedule.openTime || '09:00');
      const closeMin = timeToMinutes(daySchedule.closeTime || '19:00');

      if (startMin < openMin || endMin > closeMin) {
        res.status(400).json({ error: 'El horario elegido está fuera del horario de atención.' });
        return;
      }

      if (daySchedule.hasBreak && daySchedule.breakStart && daySchedule.breakEnd) {
        const breakStartMin = timeToMinutes(daySchedule.breakStart);
        const breakEndMin = timeToMinutes(daySchedule.breakEnd);
        if (breakEndMin > breakStartMin && startMin < breakEndMin && endMin > breakStartMin) {
          res.status(400).json({ error: 'El horario elegido coincide con el horario de descanso.' });
          return;
        }
      }

      const now = new Date();
      const todayIso = now.toISOString().split('T')[0];
      if (date < todayIso) {
        res.status(400).json({ error: 'No se pueden agendar citas en fechas pasadas.' });
        return;
      }
      if (date === todayIso) {
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        if (startMin <= nowMinutes) {
          res.status(400).json({ error: 'No se pueden agendar horarios que ya pasaron.' });
          return;
        }
      }
    }

    const authoritativeDeposit =
      currentProfile.bankPaymentDetails?.depositAmount ?? currentProfile.depositFixedAmount;

    const newAppointment: Appointment = {
      id: `apt-${crypto.randomUUID()}`,
      clientName,
      clientWhatsapp,
      clientNotes,
      serviceId: matchedService.id,
      serviceName: matchedService.name,
      serviceCategory: matchedService.category,
      date,
      time,
      durationMinutes,
      price: Number(matchedService.price),
      currency: currentProfile.currency || 'BRL',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      depositPaid: false,
      depositAmount: authoritativeDeposit !== undefined ? Number(authoritativeDeposit) : undefined,
      reminder24hSent: false,
      reminderTodaySent: false,
      maintenanceAlertSent: false
    };

    const result = insertNewAppointmentTransactional(newAppointment);
    if (result.ok === false) {
      res.status(409).json({ error: result.message });
      return;
    }

    res.status(201).json(result.appointment);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error creando cita' });
  }
});

// Pro dashboard reads and updates appointments
app.get('/api/appointments', requireAuth, async (req: Request, res: Response) => {
  try {
    const { date, status } = req.query;
    const list = await getAppointmentsFromDb(date as string, status as string);
    res.json(list);
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Error obteniendo citas' });
  }
});

// Public read-only booked slots for clients to know which hours are taken
app.get('/api/public/occupied-slots', async (req: Request, res: Response) => {
  try {
    const { date } = req.query;
    if (!date) {
      res.json([]);
      return;
    }
    if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
      res.status(400).json({ error: 'Formato de fecha inválido (YYYY-MM-DD).' });
      return;
    }
    const list = await getAppointmentsFromDb(date);
    const occupied = list
      .filter((a) => a.status !== 'cancelled')
      .map((a) => ({ time: a.time, durationMinutes: a.durationMinutes }));
    res.json(occupied);
  } catch {
    res.status(500).json({ error: 'Error consultando horarios ocupados' });
  }
});

app.patch('/api/appointments/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updated = await updateAppointmentInDb(id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Cita no encontrada' });
      return;
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error actualizando cita' });
  }
});

app.patch('/api/appointments/:id/status', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!VALID_APPOINTMENT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Estado de cita inválido.' });
      return;
    }
    const updated = await updateAppointmentInDb(id, { status });
    if (!updated) {
      res.status(404).json({ error: 'Cita no encontrada' });
      return;
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error actualizando estado' });
  }
});

app.delete('/api/appointments/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await deleteAppointmentFromDb(id);
    res.json({ success: true, message: 'Cita eliminada' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error eliminando cita' });
  }
});

// ----------------------------------------------------
// WhatsApp Templates Endpoints (Protected)
// ----------------------------------------------------
app.get('/api/templates', requireAuth, async (_req: Request, res: Response) => {
  try {
    const list = await getTemplatesFromDb();
    res.json(list);
  } catch (error: any) {
    res.json(INITIAL_TEMPLATES);
  }
});

app.put('/api/templates/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { template, title } = req.body;
    const updated = await updateTemplateInDb(id, template, title);
    if (!updated) {
      res.status(404).json({ error: 'Plantilla no encontrada' });
      return;
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error actualizando plantilla' });
  }
});

// ----------------------------------------------------
// Client Technical Notes Endpoints (Protected)
// ----------------------------------------------------
app.get('/api/technical-notes', requireAuth, async (req: Request, res: Response) => {
  try {
    const phone = req.query.phone as string | undefined;
    const notes = await getClientTechnicalNotesFromDb(phone);
    res.json(notes);
  } catch (error: any) {
    res.json([]);
  }
});

app.post('/api/technical-notes', requireAuth, async (req: Request, res: Response) => {
  try {
    const note: ClientTechnicalNote = {
      id: req.body.id || `note-${Date.now()}`,
      clientPhone: req.body.clientPhone,
      clientName: req.body.clientName,
      serviceCategory: req.body.serviceCategory,
      lastUpdated: req.body.lastUpdated || new Date().toISOString().split('T')[0],
      ...req.body
    };
    const saved = await saveClientTechnicalNoteToDb(note);
    res.status(201).json(saved);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error guardando ficha técnica' });
  }
});

// ----------------------------------------------------
// AI Beauty Assistant / Copilot (Gemini API with Fallback)
// ----------------------------------------------------
app.post('/api/support/chat', requireAuth, aiLimiter, async (req: Request, res: Response) => {
  const { message } = req.body;
  if (!message) {
    res.status(400).json({ error: 'Mensaje requerido' });
    return;
  }

  const currentProfile = await getProfileFromDb().catch(() => INITIAL_PRO_PROFILE);
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const systemInstruction = `
Eres la Asistente Inteligente y Consultora de Negocios de Belleza para ${currentProfile.name} (${currentProfile.businessName}).
Ayudas a la profesional a:
1. Redactar mensajes persuasivos de WhatsApp para confirmaciones, recordatorios y alertas de retoque.
2. Consejos para evitar inasistencias (no-shows) cobrando depósitos o enviando recordatorios con tiempo.
3. Fijación de precios y márgenes de ganancia para servicios de belleza.
Sé cordial, concisa, práctica y usa emojis bonitos.
      `;

      const aiResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: message,
        config: { systemInstruction, temperature: 0.7 }
      });

      res.json({ reply: aiResponse.text || 'Respuesta generada.' });
      return;
    } catch (err) {
      console.error('Gemini call error:', err);
    }
  }

  // Fallback
  res.json({
    reply: `¡Hola! Como asistente de ${currentProfile.businessName}, te sugiero enviar recordatorios por WhatsApp 24 horas antes y agendar los retoques a los 21 días para fidelizar a tus clientas.`
  });
});

app.post('/api/ai/reply-client', requireAuth, aiLimiter, async (req: Request, res: Response) => {
  try {
    const {
      clientMessage = '',
      scenario = 'free_inquiry',
      clientName = '',
      clientPhone = '',
      serviceId = '',
      tone = 'warm_friendly',
      customInstructions = ''
    } = req.body;

    const [currentProfile, allServices] = await Promise.all([
      getProfileFromDb().catch(() => INITIAL_PRO_PROFILE),
      getServicesFromDb().catch(() => INITIAL_SERVICES)
    ]);

    const activeServices = allServices.filter((s) => s.isActive);
    const targetService = activeServices.find((s) => s.id === serviceId);
    const bookingUrl = currentProfile.customShareLink || `https://${req.headers.host || 'tudominio.com'}`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const systemInstruction = `
Eres el Agente de IA para responder clientes de ${currentProfile.name} (${currentProfile.businessName}).
Redacta la respuesta lista para copiar y pegar por WhatsApp.
Enlace de reservas: ${bookingUrl}
Moneda: ${currentProfile.currency}
        `;
        const userPrompt = `Clienta: ${clientName || 'Clienta'}, Escenario: ${scenario}, Mensaje: "${clientMessage}". Instrucción: "${customInstructions}".`;

        const aiResponse = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: userPrompt,
          config: { systemInstruction, temperature: 0.7 }
        });

        if (aiResponse.text) {
          res.json({ reply: aiResponse.text, suggestions: ['Confirmar turno', 'Enviar datos de seña'] });
          return;
        }
      } catch (err) {
        console.warn('Gemini reply fallback triggered:', err);
      }
    }

    // Dynamic fallback
    const greeting = clientName ? `¡Hola ${clientName}! 🌸` : '¡Hola bella! 🌸';
    let reply = `${greeting} Con gusto te atiendo en *${currentProfile.businessName}*.\n\nPuedes consultar mis horarios disponibles y reservar tu cita directamente en:\n👉 ${bookingUrl}\n\n¡Cualquier duda avísame con confianza! ✨`;
    if (targetService) {
      reply = `${greeting} Con gusto te cuento sobre *${targetService.name}* ✨\n\nTiene un valor de *${currentProfile.currency} ${targetService.price}* y duración de aprox. *${targetService.durationMinutes} min*.\n\nPuedes reservar tu turno aquí:\n👉 ${bookingUrl}\n\n¿Qué día te queda mejor? 💖`;
    }

    res.json({
      reply,
      suggestions: ['Enviar catálogo', 'Ofrecer un turno concreto']
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error en respuesta de IA' });
  }
});

// ----------------------------------------------------
// Vite Middleware / Static Production Server
// ----------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist', 'client');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`✨ GlowBeauty Pro running on http://0.0.0.0:${PORT}`);
    console.log(`🔐 Admin account configured: ${getAdminEmail()}`);
  });
}

startServer();
