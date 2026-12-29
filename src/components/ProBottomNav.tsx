import React from 'react';
import { ProTab, AppLanguage } from '../types';
import { Calendar, Scissors, MessageSquare, Store } from 'lucide-react';
import { TRANSLATIONS } from '../utils/i18n';

interface ProBottomNavProps {
  currentTab: ProTab;
  onSelectTab: (tab: ProTab) => void;
  todayCount?: number;
  pendingAlertsCount?: number;
  lang?: AppLanguage;
}

export const ProBottomNav: React.FC<ProBottomNavProps> = ({
  currentTab,
  onSelectTab,
  todayCount = 0,
  pendingAlertsCount = 0,
  lang = 'pt'
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.pt;

  const NAV_ITEMS: { id: ProTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'agenda',
      label: t.navAgenda,
      icon: <Calendar className="w-5 h-5" />,
      badge: todayCount > 0 ? todayCount : undefined
    },
    {
      id: 'services',
      label: t.navServices,
      icon: <Scissors className="w-5 h-5" />
    },
    {
      id: 'alerts',
      label: t.navAlerts,
      icon: <MessageSquare className="w-5 h-5" />,
      badge: pendingAlertsCount > 0 ? pendingAlertsCount : undefined
    },
    {
      id: 'social_profile',
      label: lang === 'pt' ? 'Meu Estúdio' : lang === 'es' ? 'Mi Estudio' : 'My Studio',
      icon: <Store className="w-5 h-5" />
    }
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FAF6EE]/95 backdrop-blur-md border-t border-[#D9CBB4] pb-safe shadow-lg">
      <div className="max-w-md mx-auto flex items-center justify-around h-16 px-1">
        {NAV_ITEMS.map((item) => {
          const isActive =
            currentTab === item.id ||
            (item.id === 'social_profile' && currentTab === 'share');
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`btn-tactile flex-1 flex flex-col items-center justify-center h-full min-w-[56px] relative ${
                isActive ? 'text-[#9A7222]' : 'text-[#7A7169] hover:text-[#11100E]'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 inset-x-4 h-[2px] bg-[#9A7222]" />
              )}
              <div className="relative">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="tabular-nums absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 bg-[#11100E] text-[#E6C280] border border-[#C9A24D]/45 text-[9px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] mt-1 uppercase tracking-[0.12em] font-semibold truncate max-w-[72px] ${
                  isActive ? 'text-[#9A7222]' : 'text-[#7A7169]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
