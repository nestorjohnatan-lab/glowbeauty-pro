import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import {
  BeautyProProfile,
  BeautyService,
  Appointment,
  WhatsAppTemplate,
  AppViewMode,
  ProTab,
  AppointmentStatus,
  AppLanguage,
  BookingNotification,
  ClientTechnicalNote
} from './types';
import {
  INITIAL_PRO_PROFILE,
  INITIAL_SERVICES,
  INITIAL_APPOINTMENTS,
  INITIAL_TEMPLATES,
  INITIAL_CLIENT_TECHNICAL_NOTES
} from './data/initialData';
import { ClientPublicPortal } from './components/ClientPublicPortal';
import { ProHeader } from './components/ProHeader';
import { ProBottomNav } from './components/ProBottomNav';
import { BookingNotificationToast } from './components/BookingNotificationToast';
import { AdminLoginModal } from './components/AdminLoginModal';

const AppointmentsManager = lazy(() =>
  import('./components/AppointmentsManager').then((m) => ({ default: m.AppointmentsManager }))
);
const ServiceCatalogManager = lazy(() =>
  import('./components/ServiceCatalogManager').then((m) => ({ default: m.ServiceCatalogManager }))
);
const WhatsAppAlertsCenter = lazy(() =>
  import('./components/WhatsAppAlertsCenter').then((m) => ({ default: m.WhatsAppAlertsCenter }))
);
const ProfileAndShareManager = lazy(() =>
  import('./components/ProfileAndShareManager').then((m) => ({ default: m.ProfileAndShareManager }))
);
const AiClientAssistantModal = lazy(() =>
  import('./components/AiClientAssistantModal').then((m) => ({ default: m.AiClientAssistantModal }))
);
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  playNotificationSound,
  triggerBrowserNotification,
  broadcastNewBooking,
  subscribeToBookingBroadcasts
} from './utils/browserNotifications';
import { cleanPhoneNumber } from './utils/whatsapp';

// Local storage keys
const STORAGE_KEYS = {
  profile: 'glow_pro_profile_v3',
  services: 'glow_pro_services_v3',
  appointments: 'glow_pro_appointments_v3',
  templates: 'glow_pro_templates_v3',
  lang: 'glow_app_lang_v3',
  notifications: 'glow_pro_notifications_v3',
  clientNotes: 'glow_pro_client_notes_v3',
  authToken: 'glow_pro_auth_token_v3',
  authEmail: 'glow_pro_auth_email_v3'
};

export default function App() {
  // Authentication & View State
  const [authToken, setAuthToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.authToken);
  });
  const [authEmail, setAuthEmail] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.authEmail);
  });

  // Default view is client (public) unless authenticated or explicitly visiting /admin
  const [viewMode, setViewMode] = useState<AppViewMode>(() => {
    if (typeof window === 'undefined') return 'client';
    const params = new URLSearchParams(window.location.search);
    const hasToken = !!localStorage.getItem(STORAGE_KEYS.authToken);
    if (params.get('panel') === 'pro' && hasToken) {
      return 'pro';
    }
    return 'client';
  });

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const hasToken = !!localStorage.getItem(STORAGE_KEYS.authToken);
    return !hasToken && (params.get('panel') === 'pro' || params.get('admin') === 'true');
  });
  const [proTab, setProTab] = useState<ProTab>('agenda');
  const [lang, setLang] = useState<AppLanguage>('pt');

  // Core Data State
  const [profile, setProfile] = useState<BeautyProProfile>(INITIAL_PRO_PROFILE);
  const [services, setServices] = useState<BeautyService[]>(INITIAL_SERVICES);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>(INITIAL_TEMPLATES);
  const [notifications, setNotifications] = useState<BookingNotification[]>([]);
  const [clientTechnicalNotes, setClientTechnicalNotes] = useState<Record<string, ClientTechnicalNote>>(INITIAL_CLIENT_TECHNICAL_NOTES);
  const [activeToasts, setActiveToasts] = useState<BookingNotification[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(getBrowserNotificationPermission);

  // AI Assistant Modal State
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState<boolean>(false);
  const [aiAssistantPreselectedAppointment, setAiAssistantPreselectedAppointment] = useState<Appointment | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleUnauthorized = useCallback((message?: string) => {
    setAuthToken(null);
    setAuthEmail(null);
    localStorage.removeItem(STORAGE_KEYS.authToken);
    localStorage.removeItem(STORAGE_KEYS.authEmail);
    setViewMode('client');
    setIsLoginModalOpen(true);
    setApiError(message || 'Tu sesión expiró. Inicia sesión nuevamente.');
  }, []);

  const authorizedRequest = useCallback(
    async (url: string, init: RequestInit = {}): Promise<Response> => {
      if (!authToken) {
        handleUnauthorized('Debes iniciar sesión para realizar esta acción.');
        throw new Error('No autorizado');
      }

      const headers: Record<string, string> = {
        ...(init.headers as Record<string, string> | undefined),
        Authorization: `Bearer ${authToken}`
      };

      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        handleUnauthorized('Sesión expirada o inválida. Vuelve a iniciar sesión.');
        throw new Error('Sesión expirada o inválida.');
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.error || `Error del servidor (${res.status})`);
      }

      return res;
    },
    [authToken, handleUnauthorized]
  );

  const handleOpenAiAssistant = useCallback((apt?: Appointment | null) => {
    setAiAssistantPreselectedAppointment(apt || null);
    setIsAiAssistantOpen(true);
  }, []);

  // Sync data with backend API
  const refreshDataFromServer = useCallback(async (token: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Public profile & services are always available
      const [pubRes, srvRes] = await Promise.all([
        fetch('/api/public/profile').then((r) => r.json()).catch(() => null),
        fetch('/api/services', { headers }).then((r) => r.json()).catch(() => null)
      ]);

      if (pubRes && pubRes.profile) {
        setProfile(pubRes.profile);
      }
      if (Array.isArray(srvRes) && srvRes.length > 0) {
        setServices(srvRes);
      }

      // If authenticated, also fetch full profile, appointments, templates and notes
      if (token) {
        const [fullProfileRes, aptRes, tplRes, notesRes] = await Promise.all([
          fetch('/api/profile', { headers }),
          fetch('/api/appointments', { headers }),
          fetch('/api/templates', { headers }),
          fetch('/api/technical-notes', { headers })
        ]);

        if (fullProfileRes.status === 401 || aptRes.status === 401) {
          handleUnauthorized('Tu sesión ha expirado. Inicia sesión nuevamente.');
          return;
        }

        const [fullProfile, aptData, tplData, notesData] = await Promise.all([
          fullProfileRes.ok ? fullProfileRes.json().catch(() => null) : null,
          aptRes.ok ? aptRes.json().catch(() => null) : null,
          tplRes.ok ? tplRes.json().catch(() => null) : null,
          notesRes.ok ? notesRes.json().catch(() => null) : null
        ]);

        if (fullProfile && fullProfile.name) {
          setProfile(fullProfile);
        }

        if (Array.isArray(aptData)) {
          setAppointments(aptData);
        }
        if (Array.isArray(tplData) && tplData.length > 0) {
          setTemplates(tplData);
        }
        if (Array.isArray(notesData) && notesData.length > 0) {
          const notesMap: Record<string, ClientTechnicalNote> = {};
          notesData.forEach((n: ClientTechnicalNote) => {
            const cleanPhone = cleanPhoneNumber(n.clientPhone);
            const key = cleanPhone ? `+${cleanPhone}` : (n.clientPhone || n.clientName || n.id);
            notesMap[key] = n;
          });
          setClientTechnicalNotes(notesMap);
        }
      }
    } catch (err) {
      console.warn('Error refreshing data from server:', err);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    refreshDataFromServer(authToken);
  }, [authToken, refreshDataFromServer]);

  // Auth Handlers
  const handleLoginSuccess = (token: string, email: string) => {
    setApiError(null);
    setAuthToken(token);
    setAuthEmail(email);
    localStorage.setItem(STORAGE_KEYS.authToken, token);
    localStorage.setItem(STORAGE_KEYS.authEmail, email);
    setViewMode('pro');
    refreshDataFromServer(token);
  };

  const handleCredentialsUpdated = (token: string, email: string) => {
    setApiError(null);
    setAuthToken(token);
    setAuthEmail(email);
    localStorage.setItem(STORAGE_KEYS.authToken, token);
    localStorage.setItem(STORAGE_KEYS.authEmail, email);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuthEmail(null);
    localStorage.removeItem(STORAGE_KEYS.authToken);
    localStorage.removeItem(STORAGE_KEYS.authEmail);
    setViewMode('client');
  };

  const handleRequestProView = () => {
    if (authToken) {
      setViewMode('pro');
    } else {
      setIsLoginModalOpen(true);
    }
  };

  const handleToggleViewMode = (mode: AppViewMode) => {
    if (mode === 'pro') {
      handleRequestProView();
    } else {
      setViewMode('client');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeLanguage = (newLang: AppLanguage) => {
    setLang(newLang);
  };

  // Notification trigger & cross-tab sync
  const triggerNotificationAlert = useCallback((apt: Appointment, isOriginTab: boolean = true) => {
    const newNotif: BookingNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      appointmentId: apt.id,
      clientName: apt.clientName,
      clientWhatsapp: apt.clientWhatsapp,
      serviceName: apt.serviceName,
      date: apt.date,
      time: apt.time,
      price: apt.price,
      currency: apt.currency || profile.currency,
      createdAt: new Date().toISOString(),
      read: false
    };

    playNotificationSound();

    triggerBrowserNotification(apt, profile, lang, () => {
      if (authToken) {
        setViewMode('pro');
        setProTab('agenda');
      }
      setNotifications((prev) =>
        prev.map((n) => (n.appointmentId === apt.id ? { ...n, read: true } : n))
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    setNotifications((prev) => [newNotif, ...prev.slice(0, 49)]);
    setActiveToasts((prev) => [newNotif, ...prev.slice(0, 2)]);

    if (isOriginTab) {
      broadcastNewBooking(apt);
    }
  }, [profile, lang, authToken]);

  useEffect(() => {
    const unsubscribe = subscribeToBookingBroadcasts((incomingApt) => {
      triggerNotificationAlert(incomingApt, false);
    });
    return unsubscribe;
  }, [triggerNotificationAlert]);

  const handleDismissToast = (id: string) => {
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Client Technical Notes
  const handleSaveClientTechnicalNote = useCallback(async (note: ClientTechnicalNote) => {
    const cleanPhone = cleanPhoneNumber(note.clientPhone);
    const key = cleanPhone ? `+${cleanPhone}` : (note.clientPhone || note.clientName || note.id);
    const previousNotes = clientTechnicalNotes;

    setApiError(null);
    setClientTechnicalNotes((prev) => ({
      ...prev,
      [key]: note
    }));

    try {
      await authorizedRequest('/api/technical-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note)
      });
    } catch (err: any) {
      setClientTechnicalNotes(previousNotes);
      setApiError(err?.message || 'No se pudo guardar la ficha técnica.');
    }
  }, [clientTechnicalNotes, authorizedRequest]);

  // Appointment Actions
  const handleBookAppointment = async (newAptData: Partial<Appointment>): Promise<Appointment> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers,
      body: JSON.stringify(newAptData)
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(errData?.error || 'Error al agendar cita');
    }

    const created: Appointment = await res.json();
    setAppointments((prev) => [created, ...prev]);
    triggerNotificationAlert(created, true);
    return created;
  };

  const handleUpdateAppointmentStatus = async (id: string, status: AppointmentStatus) => {
    const previousAppointments = appointments;
    setApiError(null);
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status } : a))
    );

    try {
      await authorizedRequest(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
    } catch (err: any) {
      setAppointments(previousAppointments);
      setApiError(err?.message || 'No se pudo actualizar el estado de la cita.');
    }
  };

  const handleDeleteAppointment = async (id: string) => {
    const previousAppointments = appointments;
    setApiError(null);
    setAppointments((prev) => prev.filter((a) => a.id !== id));
    try {
      await authorizedRequest(`/api/appointments/${id}`, {
        method: 'DELETE'
      });
    } catch (err: any) {
      setAppointments(previousAppointments);
      setApiError(err?.message || 'No se pudo eliminar la cita.');
    }
  };

  // Service Actions
  const handleCreateService = async (newService: Partial<BeautyService>) => {
    const previousServices = services;
    const createdItem: BeautyService = {
      id: `srv-${Date.now()}`,
      name: newService.name || 'Novo Procedimento',
      category: newService.category || 'outro',
      description: newService.description || '',
      durationMinutes: newService.durationMinutes || 60,
      price: newService.price || 120,
      suggestedMaintenanceDays: newService.suggestedMaintenanceDays || 21,
      imageUrl: newService.imageUrl,
      prepInstructions: newService.prepInstructions,
      careInstructions: newService.careInstructions,
      popular: newService.popular,
      isActive: true
    };

    setApiError(null);
    setServices((prev) => [createdItem, ...prev]);

    try {
      const res = await authorizedRequest('/api/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createdItem)
      });
      const saved: BeautyService = await res.json();
      if (saved && saved.id) {
        setServices((prev) => prev.map((s) => (s.id === createdItem.id ? saved : s)));
      }
    } catch (err: any) {
      setServices(previousServices);
      setApiError(err?.message || 'No se pudo crear el servicio.');
    }
  };

  const handleUpdateService = async (id: string, patch: Partial<BeautyService>) => {
    const previousServices = services;
    setApiError(null);
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );

    try {
      await authorizedRequest(`/api/services/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
    } catch (err: any) {
      setServices(previousServices);
      setApiError(err?.message || 'No se pudo actualizar el servicio.');
    }
  };

  const handleDeleteService = async (id: string) => {
    const previousServices = services;
    setApiError(null);
    setServices((prev) => prev.filter((s) => s.id !== id));
    try {
      await authorizedRequest(`/api/services/${id}`, {
        method: 'DELETE'
      });
    } catch (err: any) {
      setServices(previousServices);
      setApiError(err?.message || 'No se pudo eliminar el servicio.');
    }
  };

  // Profile Action
  const handleUpdateProfile = async (updated: Partial<BeautyProProfile>) => {
    const previousProfile = profile;
    const merged = { ...profile, ...updated };
    setApiError(null);
    setProfile(merged);

    try {
      const res = await authorizedRequest('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged)
      });
      const saved = await res.json();
      if (saved && saved.name) setProfile(saved);
    } catch (err: any) {
      setProfile(previousProfile);
      setApiError(err?.message || 'No se pudo guardar el perfil.');
    }
  };

  // Template Action
  const handleUpdateTemplate = async (id: string, newText: string) => {
    const previousTemplates = templates;
    setApiError(null);
    setTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, template: newText } : t))
    );

    try {
      await authorizedRequest(`/api/templates/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: newText })
      });
    } catch (err: any) {
      setTemplates(previousTemplates);
      setApiError(err?.message || 'No se pudo actualizar la plantilla.');
    }
  };

  // Indicators
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todayCount = useMemo(() => {
    return appointments.filter((a) => a.date === todayIso && a.status !== 'cancelled').length;
  }, [appointments, todayIso]);

  const pendingAlertsCount = useMemo(() => {
    return appointments.filter((a) => {
      if (a.status === 'cancelled') return false;
      const aptDate = new Date(a.date + 'T12:00:00');
      const diffDays = Math.floor((Date.now() - aptDate.getTime()) / (1000 * 60 * 60 * 24));
      return diffDays >= 17 && diffDays <= 45;
    }).length;
  }, [appointments]);

  const unreadNotificationsCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900 font-sans selection:bg-amber-400 selection:text-zinc-950">
      {/* Toast Notifications */}
      <BookingNotificationToast
        notifications={activeToasts}
        onDismiss={handleDismissToast}
        onViewAppointment={(appointmentId) => {
          if (authToken) {
            setViewMode('pro');
            setProTab('agenda');
          } else {
            setIsLoginModalOpen(true);
          }
        }}
        lang={lang}
      />

      {/* Admin Login Modal */}
      <AdminLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* CLIENT PUBLIC PORTAL (Default) */}
      {viewMode === 'client' ? (
        <ClientPublicPortal
          profile={profile}
          services={services}
          existingAppointments={appointments}
          onBookAppointment={handleBookAppointment}
          onSwitchToProView={handleRequestProView}
          isStandaloneClient={!authToken}
          lang={lang}
        />
      ) : (
        /* PRO MANAGEMENT DASHBOARD (Protected by Auth) */
        <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#11100E] selection:bg-[#9A7222] selection:text-white">
          <ProHeader
            profile={profile}
            todayCount={todayCount}
            pendingAlertsCount={pendingAlertsCount}
            onPreviewClientView={() => handleToggleViewMode('client')}
            lang={lang}
            onChangeLang={handleChangeLanguage}
            currentTab={proTab}
            onSelectTab={setProTab}
            notifications={notifications}
            unreadNotificationsCount={unreadNotificationsCount}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={async () => {
              const res = await requestBrowserNotificationPermission();
              setNotificationPermission(res);
            }}
            onMarkAllNotificationsRead={() => {
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            }}
            onViewAppointment={(appointmentId) => {
              setProTab('agenda');
              setNotifications((prev) =>
                prev.map((n) => (n.appointmentId === appointmentId ? { ...n, read: true } : n))
              );
            }}
            onOpenAiAssistant={() => handleOpenAiAssistant(null)}
            onLogout={handleLogout}
          />

          <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 pb-24 md:pb-12">
            {apiError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
                <span>{apiError}</span>
                <button
                  type="button"
                  onClick={() => setApiError(null)}
                  className="px-2 py-0.5 rounded-md bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold"
                >
                  ✕
                </button>
              </div>
            )}
            <Suspense
              fallback={
                <div className="py-16 text-center text-xs font-medium text-[#9A7222]">
                  Carregando painel...
                </div>
              }
            >
              {proTab === 'agenda' && (
                <AppointmentsManager
                  appointments={appointments}
                  profile={profile}
                  services={services}
                  onUpdateStatus={handleUpdateAppointmentStatus}
                  onDeleteAppointment={handleDeleteAppointment}
                  onManualCreateAppointment={handleBookAppointment}
                  clientTechnicalNotes={clientTechnicalNotes}
                  onSaveClientTechnicalNote={handleSaveClientTechnicalNote}
                  onOpenAiAssistantForAppointment={(apt) => handleOpenAiAssistant(apt)}
                  lang={lang}
                />
              )}

              {proTab === 'services' && (
                <ServiceCatalogManager
                  services={services}
                  profile={profile}
                  onCreateService={handleCreateService}
                  onUpdateService={handleUpdateService}
                  onDeleteService={handleDeleteService}
                  lang={lang}
                />
              )}

              {proTab === 'alerts' && (
                <WhatsAppAlertsCenter
                  appointments={appointments}
                  profile={profile}
                  services={services}
                  templates={templates}
                  onUpdateTemplate={handleUpdateTemplate}
                  lang={lang}
                />
              )}

              {(proTab === 'social_profile' || proTab === 'share') && (
                <ProfileAndShareManager
                  profile={profile}
                  onUpdateProfile={handleUpdateProfile}
                  onPreviewClientView={() => handleToggleViewMode('client')}
                  onNavigateTab={setProTab}
                  lang={lang}
                  authEmail={authEmail}
                  authToken={authToken}
                  onCredentialsUpdated={handleCredentialsUpdated}
                  onLogout={handleLogout}
                />
              )}
            </Suspense>
          </main>

          <ProBottomNav
            currentTab={proTab}
            onSelectTab={setProTab}
            todayCount={todayCount}
            pendingAlertsCount={pendingAlertsCount}
            lang={lang}
          />
        </div>
      )}

      {/* AI Client Assistant Modal */}
      {isAiAssistantOpen && (
        <Suspense fallback={null}>
          <AiClientAssistantModal
            isOpen={isAiAssistantOpen}
            onClose={() => setIsAiAssistantOpen(false)}
            profile={profile}
            services={services}
            preselectedAppointment={aiAssistantPreselectedAppointment}
            lang={lang}
          />
        </Suspense>
      )}
    </div>
  );
}
