import React, { useState, useRef, useEffect } from 'react';
import { BeautyProProfile, AppLanguage, BookingNotification, ProTab } from '../types';
import {
  Eye,
  Bell,
  BellRing,
  Check,
  Sparkles,
  MessageSquare,
  Volume2,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  ChevronDown,
  X,
  LogOut
} from 'lucide-react';
import { TRANSLATIONS, formatPrice } from '../utils/i18n';
import { buildWhatsAppUrl } from '../utils/whatsapp';

interface ProHeaderProps {
  profile: BeautyProProfile;
  todayCount: number;
  pendingAlertsCount: number;
  onPreviewClientView: () => void;
  lang: AppLanguage;
  onChangeLang: (l: AppLanguage) => void;
  currentTab?: ProTab;
  onSelectTab?: (tab: ProTab) => void;
  notifications?: BookingNotification[];
  unreadNotificationsCount?: number;
  notificationPermission?: 'granted' | 'denied' | 'default' | 'unsupported';
  onRequestNotificationPermission?: () => Promise<void>;
  onTestNotification?: () => void;
  onMarkAllNotificationsRead?: () => void;
  onViewAppointment?: (appointmentId: string) => void;
  onOpenTutorial?: (tab?: 'pro' | 'client') => void;
  onOpenAiAssistant?: () => void;
  onLogout?: () => void;
}

const LANGUAGES: { code: AppLanguage; flag: string; label: string; short: string }[] = [
  { code: 'pt', flag: '🇧🇷', label: 'Português', short: 'PT' },
  { code: 'es', flag: '🇪🇸', label: 'Español', short: 'ES' },
  { code: 'en', flag: '🇺🇸', label: 'English', short: 'EN' }
];

export const ProHeader: React.FC<ProHeaderProps> = ({
  profile,
  todayCount,
  pendingAlertsCount,
  onPreviewClientView,
  lang,
  onChangeLang,
  currentTab,
  onSelectTab,
  notifications = [],
  unreadNotificationsCount = 0,
  notificationPermission = 'default',
  onRequestNotificationPermission,
  onTestNotification,
  onMarkAllNotificationsRead,
  onViewAppointment,
  onOpenTutorial,
  onOpenAiAssistant,
  onLogout
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.pt;
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setShowNotifMenu(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(target)) {
        setShowLangMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const currentLangObj = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  const navItems: { id: ProTab; label: string; badge?: number }[] = [
    { id: 'agenda', label: t.navAgenda, badge: todayCount > 0 ? todayCount : undefined },
    { id: 'services', label: t.navServices },
    { id: 'alerts', label: t.navAlerts, badge: pendingAlertsCount > 0 ? pendingAlertsCount : undefined },
    {
      id: 'social_profile',
      label: lang === 'pt' ? 'Meu Estúdio' : lang === 'es' ? 'Mi Estudio' : 'My Studio'
    }
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur-md border-b border-[#E4D8C4]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-0 sm:h-20 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        {/* Brand Identity (Editorial, non-social) */}
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 border border-[#C9A24D] bg-[#F2E9DA] overflow-hidden shrink-0">
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="font-serif font-semibold text-base sm:text-xl text-[#11100E] truncate block leading-tight tracking-tight">
                {profile.businessName || profile.name}
              </span>
              <span className="block text-[10px] tracking-[0.22em] uppercase text-[#8C827A] font-sans font-medium truncate">
                {lang === 'pt' ? 'Painel do Estúdio · PRO' : lang === 'es' ? 'Panel del Estudio · PRO' : 'Studio Panel · PRO'}
              </span>
            </div>
          </div>

          {/* Mobile Quick Catalog Preview */}
          <button
            onClick={onPreviewClientView}
            className="btn-tactile sm:hidden h-8 px-3 rounded-none bg-[#11100E] hover:bg-[#292622] text-[#E6C280] border border-[#C9A24D]/45 text-[11px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 shrink-0"
            title={t.previewClientBtn}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'pt' ? 'Catálogo' : lang === 'es' ? 'Catálogo' : 'Catalog'}</span>
          </button>
        </div>

        {/* Desktop Editorial Navigation Links */}
        {onSelectTab && (
          <nav className="hidden md:flex items-center gap-6 lg:gap-8 h-full">
            {navItems.map((item) => {
              const isActive =
                currentTab === item.id ||
                (item.id === 'social_profile' && currentTab === 'share');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`btn-tactile h-full inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] uppercase border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-[#9A7222] text-[#9A7222]'
                      : 'border-transparent text-[#5A524C] hover:text-[#11100E]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="tabular-nums px-1.5 py-0.5 bg-[#11100E] text-[#E6C280] text-[10px] font-bold leading-none">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right Action Tools */}
        <div className="flex items-center justify-between sm:justify-end gap-2 pt-1.5 sm:pt-0 border-t border-[#E4D8C4] sm:border-t-0 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#7A7169] min-w-0 flex-1 sm:hidden">
            <span className="truncate font-medium uppercase tracking-[0.14em] text-[10px]">
              {profile.name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {onOpenAiAssistant && (
              <button
                onClick={onOpenAiAssistant}
                className="btn-tactile h-8 sm:h-9 px-2.5 sm:px-3 rounded-none bg-[#F2E9DA] hover:bg-[#E4D8C4] border border-[#D9CBB4] text-[#9A7222] text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1.5 shrink-0"
                title={lang === 'pt' ? 'Assistente IA para responder clientes' : 'Asistente IA para responder clientas'}
                aria-label="Asistente IA"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#9A7222] shrink-0" />
                <span className="hidden xl:inline">{lang === 'pt' ? 'Assistente IA' : 'Asistente IA'}</span>
                <span className="xl:hidden">IA</span>
              </button>
            )}

            {onOpenTutorial && (
              <button
                onClick={() => onOpenTutorial('pro')}
                className="btn-tactile h-8 sm:h-9 px-2.5 rounded-none bg-[#F2E9DA] hover:bg-[#E4D8C4] border border-[#D9CBB4] text-[#11100E] text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1.5 shrink-0"
                title={t.tutorialTitle || 'Guía y Tutoriales'}
                aria-label="Tutorial"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#9A7222] shrink-0" />
                <span className="hidden lg:inline">{t.tutorialBtn || 'Tutorial'}</span>
              </button>
            )}

            {/* Notification Bell Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => {
                  setShowNotifMenu((prev) => !prev);
                  if (!showNotifMenu && unreadNotificationsCount > 0 && onMarkAllNotificationsRead) {
                    onMarkAllNotificationsRead();
                  }
                }}
                className={`relative h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-none transition-colors border shrink-0 ${
                  unreadNotificationsCount > 0
                    ? 'bg-[#F2E9DA] border-[#9A7222] text-[#9A7222]'
                    : 'bg-[#F2E9DA] hover:bg-[#E4D8C4] border-[#D9CBB4] text-[#5A524C]'
                }`}
                title={t.notifCenterTitle || 'Notificaciones de Reservas'}
                aria-label="Notificaciones"
              >
                {unreadNotificationsCount > 0 ? (
                  <BellRing className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#9A7222]" />
                ) : (
                  <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5A524C]" />
                )}
                {unreadNotificationsCount > 0 && (
                  <span className="tabular-nums absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 bg-[#11100E] text-[#E6C280] text-[9px] font-bold flex items-center justify-center border border-[#C9A24D]">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <>
                  <div
                    className="fixed inset-0 bg-[#11100E]/35 backdrop-blur-xs z-40 sm:hidden"
                    onClick={() => setShowNotifMenu(false)}
                  />

                  <div className="modal-enter fixed inset-x-3 top-20 sm:top-full sm:absolute sm:right-0 sm:inset-x-auto sm:mt-2 w-auto sm:w-96 max-w-md mx-auto sm:mx-0 bg-[#FAF6EE] border border-[#D9CBB4] shadow-2xl p-4 z-50 flex flex-col max-h-[80vh] sm:max-h-[520px]">
                    <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#E4D8C4] shrink-0">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-[#F2E9DA] border border-[#D9CBB4] text-[#9A7222] flex items-center justify-center">
                          <Bell className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-serif font-bold text-sm text-[#11100E]">
                          {t.notifCenterTitle || 'Notificaciones de Reservas'}
                        </span>
                        {notifications.length > 0 && (
                          <span className="tabular-nums text-[10px] px-1.5 py-0.5 bg-[#F2E9DA] text-[#9A7222] font-bold border border-[#D9CBB4]">
                            {notifications.length}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {notifications.length > 0 && onMarkAllNotificationsRead && (
                          <button
                            onClick={onMarkAllNotificationsRead}
                            className="text-[11px] text-[#9A7222] hover:text-[#7D5B18] font-semibold uppercase tracking-wider"
                          >
                            {t.notifMarkAllRead || 'Marcar leídas'}
                          </button>
                        )}
                        <button
                          onClick={() => setShowNotifMenu(false)}
                          className="p-1 hover:bg-[#F2E9DA] text-[#7A7169] hover:text-[#11100E] transition-colors"
                          title="Cerrar"
                          aria-label="Cerrar notificaciones"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#F2E9DA] border border-[#D9CBB4] p-3 mb-3 shrink-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {notificationPermission === 'granted' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          ) : notificationPermission === 'denied' ? (
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          ) : (
                            <Bell className="w-4 h-4 text-[#9A7222] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-[#11100E] block truncate leading-tight">
                              {notificationPermission === 'granted'
                                ? (t.notifEnabled || 'Notificaciones Activas')
                                : notificationPermission === 'denied'
                                ? (t.notifBlocked || 'Notificaciones Bloqueadas')
                                : (t.notifEnableBtn || 'Activar Alertas Web')}
                            </span>
                            <span className="text-[10px] text-[#5A524C] block truncate leading-tight mt-0.5">
                              {notificationPermission === 'granted'
                                ? (lang === 'es'
                                    ? 'Avisos sonoros y emergentes al recibir citas'
                                    : lang === 'en'
                                    ? 'Sound & popup alerts enabled for new bookings'
                                    : 'Avisos sonoros e popups ativos para agendamentos')
                                : notificationPermission === 'denied'
                                ? (lang === 'es'
                                    ? 'Permisos bloqueados en tu navegador'
                                    : lang === 'en'
                                    ? 'Permissions blocked in browser'
                                    : 'Permissões bloqueadas no navegador')
                                : (lang === 'es'
                                    ? 'Recibe avisos inmediatos en tu pantalla'
                                    : lang === 'en'
                                    ? 'Get instant alerts on screen when clients book'
                                    : 'Receba alertas instantâneos ao agendar')}
                            </span>
                          </div>
                        </div>

                        {notificationPermission === 'granted' && onTestNotification && (
                          <button
                            onClick={onTestNotification}
                            className="px-2.5 py-1 bg-[#11100E] hover:bg-[#292622] text-[#E6C280] border border-[#C9A24D]/45 text-[10px] font-bold uppercase tracking-wider shrink-0 flex items-center gap-1"
                            title="Probar sonido y notificación"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>{t.notifTestBtn || 'Test'}</span>
                          </button>
                        )}

                        {notificationPermission === 'default' && onRequestNotificationPermission && (
                          <button
                            onClick={onRequestNotificationPermission}
                            className="px-2.5 py-1 bg-[#9A7222] hover:bg-[#7D5B18] text-white text-[10px] font-bold uppercase tracking-wider shrink-0"
                          >
                            {lang === 'es' ? 'Permitir' : lang === 'en' ? 'Allow' : 'Permitir'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="overflow-y-auto space-y-2 pr-1 flex-1 min-h-0">
                      {notifications.length === 0 ? (
                        <div className="py-7 text-center">
                          <Sparkles className="w-7 h-7 text-[#C9A24D] mx-auto mb-1.5 opacity-70" />
                          <p className="text-xs font-semibold text-[#11100E]">
                            {t.notifEmpty || 'No hay citas nuevas por el momento'}
                          </p>
                          <p className="text-[10px] text-[#7A7169] mt-0.5">
                            {lang === 'es'
                              ? 'Las reservas de tus clientas aparecerán aquí al instante.'
                              : lang === 'en'
                              ? 'Bookings from your clients will appear here instantly.'
                              : 'Os agendamentos das suas clientes aparecerão aqui na hora.'}
                          </p>
                        </div>
                      ) : (
                        notifications.map((notif) => {
                          const clientWa = notif.clientWhatsapp
                            ? buildWhatsAppUrl(
                                notif.clientWhatsapp,
                                `Olá ${notif.clientName}! Confirmando seu horário para ${notif.serviceName} no dia ${notif.date} às ${notif.time}hs.`
                              )
                            : '';

                          return (
                            <div
                              key={notif.id}
                              className={`p-3 border text-left transition-colors ${
                                !notif.read
                                  ? 'bg-[#F2E9DA] border-[#9A7222]/50'
                                  : 'bg-white hover:bg-[#F2E9DA]/50 border-[#D9CBB4]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1.5 mb-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-bold text-[#11100E] truncate">
                                    {notif.clientName}
                                  </span>
                                  {!notif.read && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#9A7222] shrink-0" />
                                  )}
                                </div>
                                <span className="tabular-nums text-[10px] font-bold text-[#9A7222] shrink-0 bg-[#FAF6EE] px-1.5 py-0.5 border border-[#D9CBB4]">
                                  {formatPrice(notif.price, notif.currency, lang)}
                                </span>
                              </div>

                              <p className="text-[11px] text-[#5A524C] font-medium truncate mb-1.5">
                                {notif.serviceName}
                              </p>

                              <div className="flex items-center justify-between text-[10px] text-[#7A7169] pt-1.5 border-t border-[#E4D8C4]">
                                <span className="tabular-nums font-medium">
                                  {notif.date} · {notif.time}h
                                </span>

                                <div className="flex items-center gap-1.5">
                                  {onViewAppointment && (
                                    <button
                                      onClick={() => {
                                        onViewAppointment(notif.appointmentId);
                                        setShowNotifMenu(false);
                                      }}
                                      className="px-2 py-0.5 bg-[#11100E] hover:bg-[#292622] text-[#E6C280] text-[10px] font-bold uppercase tracking-wider"
                                    >
                                      {t.notifViewInAgenda || 'Ver'}
                                    </button>
                                  )}
                                  {clientWa && (
                                    <a
                                      href={clientWa}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1 border border-emerald-200"
                                      title="WhatsApp"
                                    >
                                      <MessageSquare className="w-2.5 h-2.5" />
                                      <span>WA</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {notifications.length > 0 && (
                      <div className="pt-2.5 mt-2.5 border-t border-[#E4D8C4] flex items-center justify-between text-[11px] text-[#7A7169] shrink-0">
                        <span>
                          {unreadNotificationsCount > 0
                            ? `${unreadNotificationsCount} ${lang === 'pt' ? 'não lidas' : 'sin leer'}`
                            : (lang === 'pt' ? 'Todas lidas' : 'Todas leídas')}
                        </span>
                        <button
                          onClick={() => setShowNotifMenu(false)}
                          className="font-bold text-[#9A7222] hover:text-[#7D5B18] uppercase tracking-wider text-[10px]"
                        >
                          {lang === 'pt' ? 'Fechar' : lang === 'en' ? 'Close' : 'Cerrar'}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Language Selector Dropdown */}
            <div className="relative" ref={langDropdownRef}>
              <button
                onClick={() => setShowLangMenu((prev) => !prev)}
                className="btn-tactile h-8 sm:h-9 px-2 sm:px-2.5 rounded-none bg-[#F2E9DA] hover:bg-[#E4D8C4] border border-[#D9CBB4] text-[#11100E] text-xs font-semibold flex items-center gap-1 shrink-0"
                title="Cambiar idioma / Idioma"
                aria-label="Idioma"
              >
                <span className="text-xs sm:text-sm leading-none">{currentLangObj.flag}</span>
                <span className="text-[11px] font-bold text-[#5A524C] hidden sm:inline">
                  {currentLangObj.short}
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-[#7A7169] transition-transform ${
                    showLangMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showLangMenu && (
                <div className="absolute right-0 mt-2 w-36 bg-[#FAF6EE] border border-[#D9CBB4] shadow-xl py-1 z-50">
                  {LANGUAGES.map((item) => (
                    <button
                      key={item.code}
                      onClick={() => {
                        onChangeLang(item.code);
                        setShowLangMenu(false);
                      }}
                      className={`w-full px-3 py-2 text-xs font-medium flex items-center justify-between text-left transition-colors ${
                        lang === item.code
                          ? 'bg-[#F2E9DA] font-bold text-[#9A7222]'
                          : 'text-[#5A524C] hover:bg-[#F2E9DA]/60 hover:text-[#11100E]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-sm">{item.flag}</span>
                        <span>{item.label}</span>
                      </span>
                      {lang === item.code && (
                        <Check className="w-3.5 h-3.5 text-[#9A7222] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Desktop Catalog Preview CTA */}
            <button
              onClick={onPreviewClientView}
              className="btn-tactile hidden sm:flex h-9 px-4 rounded-none bg-[#11100E] hover:bg-[#292622] text-[#E6C280] border border-[#C9A24D]/45 text-[11px] font-semibold uppercase tracking-[0.15em] items-center gap-2 shrink-0"
              title={t.previewClientBtn}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{t.previewClientBtn}</span>
              <span className="inline lg:hidden">
                {lang === 'pt' ? 'Catálogo' : lang === 'es' ? 'Catálogo' : 'Catalog'}
              </span>
            </button>

            {/* Logout Button */}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="btn-tactile h-8 w-8 sm:h-9 sm:w-9 rounded-none bg-[#F2E9DA] hover:bg-rose-50 border border-[#D9CBB4] hover:border-rose-300 text-[#5A524C] hover:text-rose-700 flex items-center justify-center shrink-0"
                title={lang === 'pt' ? 'Sair do painel' : lang === 'es' ? 'Cerrar sesión' : 'Log out'}
                aria-label={lang === 'pt' ? 'Sair do painel' : lang === 'es' ? 'Cerrar sesión' : 'Log out'}
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
