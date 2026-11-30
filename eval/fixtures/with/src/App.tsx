// Fixture for the "demo" suite: a page that follows the harness. Not AI-generated.
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"

type Product = { id: string; name: string; category: string; colors: number; price: number; sale?: number; badge?: string }

const PRODUCTS: Product[] = [
  { id: "1", name: "Pace Run 3", category: "Men's running shoes", colors: 4, price: 159.99, badge: "Just In" },
  { id: "2", name: "Pace Run 3", category: "Women's running shoes", colors: 3, price: 159.99, sale: 111.97 },
  { id: "3", name: "Trail Grip GTX", category: "Trail running shoes", colors: 2, price: 219.99 },
  { id: "4", name: "Street Court Low", category: "Casual shoes", colors: 6, price: 129.99 },
  { id: "5", name: "Pace Run 3", category: "Kids' running shoes", colors: 2, price: 89.99, sale: 62.97 },
  { id: "6", name: "Tempo Fly", category: "Women's running shoes", colors: 5, price: 179.99 },
]

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const SORTS = { featured: "Featured", low: "Price: Low-High", high: "Price: High-Low" } as const

export default function App() {
  const [sort, setSort] = useState<keyof typeof SORTS>("featured")
  const [saleOnly, setSaleOnly] = useState(false)
  const list = useMemo(() => {
    const base = saleOnly ? PRODUCTS.filter((p) => p.sale) : PRODUCTS
    const price = (p: Product) => p.sale ?? p.price
    if (sort === "low") return [...base].sort((a, b) => price(a) - price(b))
    if (sort === "high") return [...base].sort((a, b) => price(b) - price(a))
    return base
  }, [sort, saleOnly])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center justify-between border-b border-border px-6 lg:px-gutter">
        <span className="type-heading font-display uppercase">Brand</span>
        <nav aria-label="Categories" className="hidden gap-6 md:flex">
          {["New & Featured", "Men", "Women", "Kids", "Sale"].map((c) => (
            <a key={c} href="#" className="type-subheading hover:text-muted-foreground">{c}</a>
          ))}
        </nav>
        <Button variant="secondary" size="sm">Bag</Button>
      </header>

      <main className="mx-auto max-w-page px-6 pb-24 lg:px-gutter">
        <div className="flex flex-wrap items-center justify-between gap-4 py-6">
          <h1 className="type-heading">Running shoes ({list.length})</h1>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Sort by">
            {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
              <Button key={k} size="sm" variant={sort === k ? "default" : "secondary"} aria-pressed={sort === k} onClick={() => setSort(k)}>
                {SORTS[k]}
              </Button>
            ))}
            <Button size="sm" variant={saleOnly ? "default" : "secondary"} aria-pressed={saleOnly} onClick={() => setSaleOnly((v) => !v)}>
              Sale
            </Button>
          </div>
        </div>

        {list.length === 0 ? (
          <p className="type-body text-muted-foreground">No products found.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
            {list.map((p) => (
              <li key={p.id}>
                <a href="#" className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <div role="img" aria-label={`${p.name}, ${p.category}`} className="aspect-square rounded-card bg-muted" />
                  <div className="mt-3 space-y-0.5">
                    {p.badge && <p className="type-subheading text-highlight">{p.badge}</p>}
                    <h2 className="type-subheading">{p.name}</h2>
                    <p className="type-body text-muted-foreground">{p.category}</p>
                    <p className="type-body text-muted-foreground">{p.colors} colors</p>
                    <p className="type-subheading mt-2 flex flex-wrap gap-x-2">
                      {p.sale ? (
                        <>
                          <span className="text-sale">{usd.format(p.sale)}</span>
                          <s className="type-body text-muted-foreground">{usd.format(p.price)}</s>
                        </>
                      ) : (
                        usd.format(p.price)
                      )}
                    </p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
