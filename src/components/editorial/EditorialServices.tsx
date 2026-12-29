import React, { useState } from 'react';
import { BeautyService, ServiceCategory, CurrencyCode } from '../../types';
import { Clock, ArrowUpRight, Sparkles } from 'lucide-react';
import { formatPrice } from '../../utils/i18n';

interface EditorialServicesProps {
  services: BeautyService[];
  currency: CurrencyCode;
  onSelectService: (service: BeautyService) => void;
  onBookClick: () => void;
}

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  pestañas: 'Cílios',
  cejas: 'Sobrancelhas',
  uñas: 'Unhas',
  cabello: 'Cabelo',
  facial: 'Facial',
  maquillaje: 'Maquiagem',
  depilacion: 'Depilação',
  labios: 'Lábios',
  outro: 'Outros'
};

const DEFAULT_CATEGORIES: ServiceCategory[] = [
  'pestañas',
  'cejas',
  'uñas',
  'facial',
  'maquillaje'
];

export const EditorialServices: React.FC<EditorialServicesProps> = ({
  services,
  currency,
  onSelectService,
  onBookClick
}) => {
  const [activeTab, setActiveTab] = useState<ServiceCategory | 'todos'>('todos');

  const activeServices = services.filter((s) => s.isActive);
  const presentCategories = Array.from(new Set(activeServices.map((s) => s.category)));
  const categoryList = presentCategories.length > 0 ? presentCategories : DEFAULT_CATEGORIES;
  const categoryTabs: { id: ServiceCategory | 'todos'; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    ...categoryList.map((cat) => ({ id: cat, label: CATEGORY_LABELS[cat] || cat }))
  ];

  const filteredServices =
    activeTab === 'todos'
      ? activeServices
      : activeServices.filter((s) => s.category === activeTab);

  const getPortugueseCategory = (cat: ServiceCategory) => {
    return CATEGORY_LABELS[cat] || cat;
  };

  return (
    <section id="servicios" className="py-20 bg-[#F2E9DA] border-t border-[#E4D8C4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <span className="text-xs uppercase tracking-[0.25em] text-[#9A7222] font-semibold block">
              Nossos Procedimentos Exclusivos
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif text-[#11100E] uppercase leading-tight">
              Everything you need for
              <span className="font-script-luxury text-4xl sm:text-6xl text-[#9A7222] lowercase block mt-1">
                complete beauty
              </span>
            </h2>
          </div>

          <div className="max-w-md space-y-4">
            <p className="text-xs sm:text-sm text-[#5A524C] leading-relaxed">
              Extensões de cílios com efeito natural, design de sobrancelhas visagista, unhas em fibra e tratamentos faciais com tecnologia de ponta.
            </p>
            <button
              onClick={onBookClick}
              className="btn-tactile px-6 py-2.5 bg-[#11100E] hover:bg-[#292622] text-[#E6C280] border border-[#C9A24D]/45 text-xs font-semibold uppercase tracking-[0.18em]"
            >
              Ver Horários Disponíveis
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-[#D9CBB4]">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`btn-tactile px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] whitespace-nowrap border-b-2 -mb-[1px] ${activeTab === tab.id
                ? 'border-[#9A7222] text-[#9A7222]'
                : 'border-transparent text-[#7A7169] hover:text-[#11100E]'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Services Grid (Editorial Cards) */}
        {filteredServices.length === 0 ? (
          <div className="py-16 text-center bg-[#FAF6EE] border border-[#D9CBB4] space-y-2">
            <p className="text-sm font-serif text-[#11100E]">
              Nenhum procedimento ativo nesta categoria no momento.
            </p>
            <button
              onClick={() => setActiveTab('todos')}
              className="btn-tactile text-xs font-semibold uppercase tracking-[0.15em] text-[#9A7222] hover:underline"
            >
              Ver todos os procedimentos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredServices.map((service, index) => {
              const indexStr = (index + 1).toString().padStart(2, '0');

              return (
                <div
                  key={service.id}
                  className="card-editorial group bg-[#FAF6EE] border border-[#D9CBB4] flex flex-col justify-between overflow-hidden hover:border-[#9A7222] hover:shadow-lg"
                >
                  {/* Photo & Number Tag */}
                  <div className="relative h-64 w-full overflow-hidden bg-[#E4D8C4]">
                    {service.imageUrl ? (
                      <img
                        src={service.imageUrl}
                        alt={service.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-3xl text-[#C9A24D]">
                        ✨
                      </div>
                    )}

                    {/* Top Tags */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                      <span className="px-3 py-1 bg-white/90 backdrop-blur-md text-[11px] font-semibold tracking-wider text-[#11100E] uppercase">
                        {indexStr} {getPortugueseCategory(service.category)}
                      </span>
                      {service.popular && (
                        <span className="px-2.5 py-1 bg-[#9A7222] text-white text-[10px] font-bold uppercase tracking-widest">
                          Destaque
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-xl font-serif font-semibold text-[#11100E] group-hover:text-[#9A7222] transition-colors">
                        {service.name}
                      </h3>
                      <p className="text-xs text-[#5A524C] line-clamp-3 leading-relaxed">
                        {service.description}
                      </p>
                    </div>

                    {/* Duration, Price & CTA */}
                    <div className="pt-4 border-t border-[#E4D8C4] flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#7A7169] tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{service.durationMinutes} min</span>
                        </div>
                        <div className="text-lg font-serif font-bold text-[#11100E] tabular-nums">
                          {formatPrice(service.price, currency)}
                        </div>
                      </div>

                      <button
                        onClick={() => onSelectService(service)}
                        className="btn-tactile px-4 py-2 bg-[#11100E] group-hover:bg-[#9A7222] text-white text-[11px] font-semibold uppercase tracking-[0.15em] flex items-center gap-1.5"
                      >
                        <span>Agendar</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </section>
  );
};

