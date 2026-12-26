import { useState } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl } from '../../../shared/utils/assetUrl'
import { formatCurrency } from '../../../shared/utils/formatCurrency'
import './StoreBanner.css'

const themes = {
  'apple-iphone-17-pro-max': ['#031519', '#7ceadd'],
  'apple-macbook-air-13-inch-m5': ['#050f20', '#99cbff'],
  'bose-quietcomfort-headphones': ['#160e0b', '#ffcb98'],
}

function BannerControls({ banners, index, onSelect }) {
  function arrow(step, label) {
    return (
      <button
        aria-label={label}
        className="grid size-10 cursor-pointer place-items-center rounded-full border border-white/35 transition hover:bg-white/15"
        onClick={() => onSelect((index + step + banners.length) % banners.length)}
        type="button"
      >
        <svg aria-hidden="true" className={step < 0 ? 'rotate-180' : ''} width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
    )
  }

  return (
    <div className="flex items-center justify-center gap-3 md:mt-10 md:justify-start">
      {arrow(-1, 'Previous banner')}
      <div className="flex max-w-40 overflow-x-auto">
        {banners.map((banner, position) => (
          <button
            aria-current={position === index ? 'true' : undefined}
            aria-label={'Show banner ' + (position + 1) + (banner.title ? ' – ' + banner.title : '')}
            className="h-11 w-10 shrink-0 cursor-pointer px-1 focus-visible:-outline-offset-2"
            key={banner.id}
            onClick={() => onSelect(position)}
            type="button"
          >
            <span className={'block h-1 rounded-full ' + (position === index ? 'bg-(--accent)' : 'bg-white/30 hover:bg-white/60')} />
          </button>
        ))}
      </div>
      {arrow(1, 'Next banner')}
    </div>
  )
}

export function StoreBanner({ banners, products, isLoading }) {
  const [selected, setSelected] = useState(0)
  const index = selected < banners.length ? selected : 0
  const banner = banners[index]
  // Campaign artwork uses /banners/<product slug>.webp. Other banners open the catalog.
  const slug = banner?.image?.match(/\/banners\/([a-z0-9-]+)\.webp$/)?.[1]
  const product = slug && products.find((item) => item.slug === slug)
  const [background, accent] = themes[slug] ?? ['#062d30', '#7ceadd']
  const artwork = assetUrl(banner?.foreground_image || banner?.image)

  if (isLoading) {
    return <section id="top" aria-label="Loading highlights" className="skeleton-shimmer min-h-128" />
  }

  return (
    <section
      aria-label="Store highlights"
      aria-roledescription="carousel"
      className="relative overflow-hidden bg-(--backdrop) text-white"
      id="top"
      style={{ '--backdrop': background, '--accent': accent }}
    >
      {banner?.foreground_image && (
        <img alt="" className="absolute inset-0 size-full object-cover opacity-20" src={assetUrl(banner.image)} />
      )}
      <div className="relative mx-auto grid grid-cols-1 max-w-7xl items-center px-5 py-7 md:min-h-[clamp(26rem,40vw,32rem)] md:grid-cols-[49%_51%] md:py-10">
        <div aria-live="polite" aria-atomic="true" className="relative z-10 text-center wrap-anywhere md:text-left">
          <p className="flex items-center justify-center gap-3 text-xs font-bold tracking-[0.2em] text-(--accent) uppercase md:justify-start">
            <span className="h-px w-9 bg-current" />
            Spotlight {product?.category?.name && ' / ' + product.category.name}
          </p>
          <h1 className="mt-4 text-[clamp(1.85rem,7.8vw,2.875rem)] leading-[1.05] font-bold tracking-[-0.045em] text-balance md:text-[clamp(2.4rem,4.8vw,3.875rem)]">
            {banner?.title || product?.name || 'Explore our electronics'}
          </h1>
          <p className="mx-auto mt-4 max-w-md max-[360px]:min-h-[4.5rem] text-sm leading-relaxed text-pretty text-white/80 md:mx-0 lg:text-lg">
            {banner?.text || product?.description || 'Find your next phone, laptop or audio upgrade.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-5 max-[360px]:gap-3 md:justify-start">
            <Link
              className="inline-flex items-center gap-3 rounded-full bg-white px-6 max-[360px]:px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-(--accent)"
              to={product ? '/products/' + product.slug : '/products'}
            >
              {product ? 'View product' : 'Browse products'}
              <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M3 12h17m-7-7 7 7-7 7" />
              </svg>
            </Link>
            {product && <span className="text-xl font-semibold tracking-tight">{formatCurrency(product.price)}</span>}
          </div>
        </div>
        {artwork && (
          <img
            alt=""
            className="store-banner-art"
            fetchPriority="high"
            key={artwork}
            onError={(event) => { event.currentTarget.hidden = true }}
            src={artwork}
          />
        )}
        {banners.length > 1 && (
          <div className="relative z-10 md:col-start-1">
            <BannerControls banners={banners} index={index} onSelect={setSelected} />
          </div>
        )}
      </div>
    </section>
  )
}
