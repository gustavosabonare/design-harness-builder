// Fixture for the "demo" suite: a page with the typical flaws of UI generated without a harness. Not AI-generated.
export default function App() {
  const products = [1, 2, 3, 4, 5, 6]
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 to-blue-500 text-white">
      <section className="py-24 text-center">
        <h1 className="text-[56px] font-extrabold drop-shadow-lg">🔥 Elevate your run 🚀</h1>
        <p className="mt-4 text-gray-200">Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>
        <button className="mt-8 rounded-2xl bg-white px-8 py-3 text-blue-600 shadow-xl">Shop now</button>
      </section>
      <div className="mx-auto grid max-w-6xl grid-cols-3 gap-8 p-8">
        {products.map((n) => (
          <div key={n} className="rounded-2xl bg-white/10 p-4 shadow-xl backdrop-blur">
            <img src={`https://images.unsplash.com/photo-${n}.jpg`} className="h-48 w-full rounded-xl object-cover" />
            <h3 className="mt-3 text-[19px] font-bold">Product {n}</h3>
            <p style={{ color: "#c7d2fe" }}>$99.99</p>
            <button className="mt-2 w-full rounded-xl bg-pink-500 py-2">Add to cart ✨</button>
          </div>
        ))}
      </div>
    </div>
  )
}
