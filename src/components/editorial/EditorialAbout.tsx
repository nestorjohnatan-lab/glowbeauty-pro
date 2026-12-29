import React from 'react';
import { BeautyProProfile } from '../../types';
import { Sparkles, Coffee, Shield, Heart, Award, UserCheck, MapPin } from 'lucide-react';

interface EditorialAboutProps {
  profile: BeautyProProfile;
  onBookClick: () => void;
}

const PILLARS = [
  {
    icon: Sparkles,
    title: 'Serviço Premium & Materiais de Alta Linha',
    desc: 'Produtos importados da mais alta qualidade cosmética e hipoalergênicos.'
  },
  {
    icon: Coffee,
    title: 'Bebidas & Mimos de Cortesia',
    desc: 'Café expresso, água aromatizada ou uma taça de espumante para seu total conforto.'
  },
  {
    icon: Shield,
    title: 'Procedimentos 100% Estéreis & Biossegurança',
    desc: 'Biossegurança rigorosa, autoclave hospitalar e materiais 100% descartáveis.'
  },
  {
    icon: Heart,
    title: 'Ambiente Acolhedor & Sofisticado',
    desc: 'Espaço boutique planejado para você relaxar e renovar suas energias.'
  },
  {
    icon: Award,
    title: 'Profissionais Altamente Qualificadas',
    desc: 'Certificação nas principais técnicas internacionais de beleza e olhar.'
  },
  {
    icon: UserCheck,
    title: 'Atendimento Personalizado & Visagismo',
    desc: 'Mapeamento facial e visagismo sob medida para realçar sua beleza natural.'
  }
];

export const EditorialAbout: React.FC<EditorialAboutProps> = ({ profile, onBookClick }) => {
  return (
    <section id="sobre-nosotros" className="py-24 bg-[#FAF6EE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column: Story & Pillars */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-2">
              <span className="text-xs uppercase tracking-[0.25em] text-[#9A7222] font-semibold block">
                Nossa Filosofia
              </span>
              <h2 className="text-3xl sm:text-5xl font-serif text-[#11100E] uppercase leading-tight">
                More than a beauty
                <span className="font-script-luxury text-4xl sm:text-6xl text-[#9A7222] lowercase block mt-1">
                  salon
                </span>
              </h2>
            </div>

            <p className="text-sm text-[#5A524C] leading-relaxed max-w-xl">
              {profile.bio?.trim() ||
                'Cada atendimento é pensado para ser um momento de autocuidado, tranquilidade e sofisticação, onde a excelência técnica se une ao carinho de um serviço exclusivo.'}
            </p>

            {/* 6 Pillars Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
              {PILLARS.map((p, i) => {
                const IconComponent = p.icon;
                return (
                  <div key={i} className="flex items-start gap-3.5">
                    <div className="p-2.5 rounded-full bg-[#F2E9DA] border border-[#D9CBB4] text-[#9A7222] shrink-0">
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#11100E]">
                        {p.title}
                      </h4>
                      <p className="text-xs text-[#7A7169] leading-snug">
                        {p.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4">
              <button
                onClick={onBookClick}
                className="px-8 py-3.5 bg-[#9A7222] hover:bg-[#7D5B18] text-white text-xs font-semibold uppercase tracking-[0.18em] transition-colors"
              >
                Conheça Nossos Horários
              </button>
            </div>
          </div>

          {/* Right Column: Studio Interior Atmosphere */}
          <div className="lg:col-span-5 relative">
            <div className="relative overflow-hidden rounded-2xl shadow-xl border border-[#D9CBB4] aspect-[4/5] bg-[#E4D8C4]">
              <img
                src={
                  profile.workspacePhotoUrl ||
                  profile.salonPhotos?.[0]?.url ||
                  profile.coverUrl ||
                  'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=900&auto=format&fit=crop&q=80'
                }
                alt={profile.businessName || 'Studio Interior'}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              
              {/* Studio Address Pill */}
              <div className="absolute bottom-6 inset-x-6 bg-white/90 backdrop-blur-md p-4 rounded-xl border border-white/80 space-y-1">
                <div className="flex items-center gap-2 text-[#9A7222]">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#11100E]">
                    {profile.businessName || 'Estúdio Exclusivo'}
                  </span>
                </div>
                <p className="text-xs text-[#5A524C] pl-6">
                  {profile.address || 'Atendimento exclusivo com hora marcada'}
                  {profile.city ? ` · ${profile.city}` : ''}
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

