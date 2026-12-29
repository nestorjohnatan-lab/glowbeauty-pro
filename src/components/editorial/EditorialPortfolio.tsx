import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SalonPhoto } from '../../types';

interface EditorialPortfolioProps {
  photos?: SalonPhoto[];
  onBookClick: () => void;
}

const BENTO_SPANS = [
  'col-span-1 row-span-2',
  'col-span-1 row-span-1',
  'col-span-1 row-span-1',
  'col-span-1 md:col-span-2 row-span-1'
];

const GALLERY_ITEMS = [
  {
    title: 'Extensão Clássica Fio a Fio',
    category: 'Cílios',
    imageUrl: 'https://images.unsplash.com/photo-1583001809873-a128495da465?w=600&auto=format&fit=crop&q=80',
    span: 'col-span-1 row-span-2'
  },
  {
    title: 'Design Visagista & Brow Lamination',
    category: 'Sobrancelhas',
    imageUrl: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&auto=format&fit=crop&q=80',
    span: 'col-span-1 row-span-1'
  },
  {
    title: 'Alongamento em Fibra de Vidro',
    category: 'Unhas',
    imageUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=600&auto=format&fit=crop&q=80',
    span: 'col-span-1 row-span-1'
  },
  {
    title: 'Volume Russo & Efeito Fox Eyes',
    category: 'Cílios',
    imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600&auto=format&fit=crop&q=80',
    span: 'col-span-1 md:col-span-2 row-span-1'
  }
];

const PHOTO_CATEGORY_LABEL: Record<string, string> = {
  espaco: 'O Estúdio',
  resultados: 'Resultados',
  detalhes: 'Detalhes'
};

export const EditorialPortfolio: React.FC<EditorialPortfolioProps> = ({ photos, onBookClick }) => {
  const items =
    photos && photos.length > 0
      ? photos.map((p, idx) => ({
          title: p.title || 'Estúdio & Resultados',
          category: (p.category && PHOTO_CATEGORY_LABEL[p.category]) || 'Resultados',
          imageUrl: p.url,
          span: BENTO_SPANS[idx % BENTO_SPANS.length]
        }))
      : GALLERY_ITEMS;

  return (
    <section id="galeria" className="py-24 bg-[#F2E9DA] border-t border-[#E4D8C4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <span className="text-xs uppercase tracking-[0.25em] text-[#9A7222] font-semibold block">
              Galeria de Trabalhos
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif text-[#11100E] uppercase leading-tight">
              Nosso trabalho
              <span className="font-script-luxury text-4xl sm:text-6xl text-[#9A7222] lowercase block mt-1">
                resultados reais
              </span>
            </h2>
          </div>

          <div className="max-w-md space-y-4">
            <p className="text-xs sm:text-sm text-[#5A524C] leading-relaxed">
              Cada detalhe importa e cada olhar é único. Veja como realçamos a beleza natural de nossas clientes com técnicas modernas, seguras e precisas.
            </p>
            <button
              onClick={onBookClick}
              className="btn-tactile px-6 py-2.5 bg-[#11100E] hover:bg-[#292622] text-[#E6C280] border border-[#C9A24D]/45 text-xs font-semibold uppercase tracking-[0.18em]"
            >
              Agendar Atendimento Online
            </button>
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 auto-rows-[260px]">
          {items.map((item, idx) => (
            <div
              key={idx}
              className={`card-editorial relative overflow-hidden group bg-[#E4D8C4] border border-[#D9CBB4] hover:border-[#C9A24D]/60 shadow-xs hover:shadow-lg ${item.span}`}
            >
              <img
                src={item.imageUrl}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />

              <div className="absolute bottom-5 inset-x-5 text-white flex items-end justify-between">
                <div>
                  <span className="text-[10px] tracking-widest uppercase font-semibold text-[#E6C280] block mb-1">
                    {item.category}
                  </span>
                  <h4 className="text-base font-serif font-bold text-white">
                    {item.title}
                  </h4>
                </div>
                <div className="p-2 rounded-full bg-white/20 backdrop-blur-md group-hover:bg-[#9A7222] transition-colors">
                  <ArrowUpRight className="w-4 h-4 text-white" />
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

