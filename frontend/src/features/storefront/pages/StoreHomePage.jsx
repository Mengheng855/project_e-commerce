import { useEffect, useMemo, useState } from 'react'
import { getProducts } from '../../products/api/productApi'
import { getCategories } from '../../categories/api/categoryApi'
import { getBanners } from '../api/bannerApi'
import { ProductCard } from '../components/ProductCard'
import { StoreBanner } from '../components/StoreBanner'
import { Seo } from '../../../shared/seo/Seo'
import { seoConfig } from '../../../shared/seo/config'

function isFeaturedProduct(product) {
  return product.is_featured === true || product.is_featured === 1 || product.is_featured === '1'
}

function ProductCardSkeleton() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="h-44 skeleton-shimmer rounded-md" />
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="h-5 w-2/3 skeleton-shimmer rounded" />
        <div className="h-7 w-20 skeleton-shimmer rounded-md" />
      </div>
      <div className="mt-3 h-4 w-full skeleton-shimmer rounded" />
      <div className="mt-2 h-4 w-4/5 skeleton-shimmer rounded" />
      <div className="mt-5 flex items-end justify-between">
        <div className="grid gap-2">
          <div className="h-5 w-24 skeleton-shimmer rounded" />
          <div className="h-4 w-16 skeleton-shimmer rounded" />
        </div>
        <div className="h-4 w-20 skeleton-shimmer rounded" />
      </div>
    </div>
  )
}

function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => <ProductCardSkeleton key={index} />)}
    </div>
  )
}

export function StoreHomePage() {
  const [products, setProducts] = useState([])
  const [banners, setBanners] = useState([])
  const [categories, setCategories] = useState([])
  const [activeCategory, setActiveCategory] = useState('All')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function loadHomeData() {
      try {
        const [apiProducts, apiBanners, apiCategories] = await Promise.all([
          getProducts({ per_page: 50 }),
          getBanners(),
          getCategories({ has_products: true, per_page: 50 }),
        ])
        if (active) {
          setProducts(apiProducts)
          setBanners(apiBanners)
          setCategories(apiCategories.filter((category) => category.is_active !== false))
        }
      } catch {
        if (active) {
          setProducts([])
          setBanners([])
          setCategories([])
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadHomeData()

    return () => {
      active = false
    }
  }, [])

  const featuredProducts = useMemo(() => {
    return products.filter(isFeaturedProduct)
  }, [products])

  const categoryOptions = useMemo(() => {
    const apiCategoryNames = categories.map((category) => category.name).filter(Boolean)
    const productCategoryNames = products.map((product) => product.category?.name).filter(Boolean)
    return [...new Set(apiCategoryNames.length ? apiCategoryNames : productCategoryNames)]
  }, [categories, products])

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'All') {
      return featuredProducts
    }

    return featuredProducts.filter((product) => product.category?.name === activeCategory)
  }, [activeCategory, featuredProducts])

  return (
    <>
      <Seo
        canonical="/"
        description={seoConfig.defaultDescription}
        image="/logo.png"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Store',
          name: seoConfig.siteName,
          alternateName: seoConfig.brandAliases.filter((name) => name !== seoConfig.siteName),
          url: seoConfig.siteUrl + '/',
          logo: seoConfig.siteUrl + '/logo.png',
          description: seoConfig.defaultDescription,
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: 'Electronics catalog',
            itemListElement: categoryOptions.map((category) => ({
              '@type': 'OfferCatalog',
              name: category,
            })),
          },
        }}
        title="Tos Tinh Computers, Phones, and Electronics"
      />
      <StoreBanner banners={banners} products={products} isLoading={isLoading} />

      <section className="mx-auto max-w-7xl px-5 py-10" id="products">
        <div className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <h2 className="text-3xl font-black tracking-tight text-teal-950">Featured products</h2>
          <div className="flex flex-wrap gap-2">
            {['All', ...categoryOptions].map((category) => (
              <button
                className={(activeCategory === category ? 'bg-teal-800 text-white ' : 'bg-white text-teal-900 ') + 'rounded-md border border-teal-800 px-3 py-2 text-sm font-black'}
                key={category}
                onClick={() => setActiveCategory(category)}
                type="button"
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <ProductGridSkeleton />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id ?? product.slug} product={product} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
