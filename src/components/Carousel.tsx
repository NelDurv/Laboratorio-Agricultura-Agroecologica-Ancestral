import React, { useRef, useState, useEffect, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { scrollBehavior } from '../utils/motion';

interface CarouselProps {
  title?: string;
  description?: string;
  onViewAll?: () => void;
  viewAllLabel?: string;
  children: ReactNode;
  cardWidth?: string;
  className?: string;
  titleClassName?: string;
  descriptionClassName?: string;
}

export function Carousel({
  title,
  description,
  onViewAll,
  viewAllLabel = 'Ver todos',
  children,
  cardWidth = 'w-[260px] sm:w-[280px]',
  className = '',
  titleClassName = 'text-stone-900',
  descriptionClassName = 'text-stone-500',
}: CarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll);
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [children]);

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const cardEl = el.querySelector<HTMLElement>('[data-carousel-card]');
    const scrollAmount = cardEl ? cardEl.offsetWidth + 12 : 300;
    el.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: scrollBehavior() });
  };

  const childrenArray = React.Children.toArray(children);

  return (
    <section className={`mb-8 ${className}`}>
      {(title || onViewAll) && (
        <div className="flex items-end justify-between mb-4 px-1">
          <div>
            {title && <h2 className={`font-serif text-xl font-bold ${titleClassName}`}>{title}</h2>}
            {description && <p className={`text-xs ${descriptionClassName} mt-1`}>{description}</p>}
          </div>
          {onViewAll && (
            <button
              onClick={onViewAll}
              className="min-h-6 inline-flex items-center gap-1 px-1 -mx-1 rounded text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 shrink-0"
            >
              {viewAllLabel} <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div className="relative group">
        {/* Left arrow */}
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scroll('left')}
            aria-label={title ? `Desplazar ${title} a la izquierda` : 'Desplazar contenido a la izquierda'}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/95 shadow-md border border-stone-200 flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-white transition-all opacity-100 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 -ml-3"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* Scrollable container */}
        <div
          ref={scrollRef}
          className="flex gap-3 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2 -mx-1 px-1"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {childrenArray.length === 0 && (
            <div className="flex items-center justify-center h-32 w-full text-stone-400 text-xs font-mono">
              Sin contenido disponible
            </div>
          )}
          {React.Children.map(children, (child) => (
            <div data-carousel-card className={`${cardWidth} shrink-0 snap-start`}>
              {child}
            </div>
          ))}
        </div>

        {/* Right arrow */}
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scroll('right')}
            aria-label={title ? `Desplazar ${title} a la derecha` : 'Desplazar contenido a la derecha'}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/95 shadow-md border border-stone-200 flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-white transition-all opacity-100 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 -mr-3"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
