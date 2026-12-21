import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Home } from '@/pages/Home'
import { Products } from '@/pages/Products'
import { Solutions } from '@/pages/Solutions'
import { Community } from '@/pages/Community'
import { Resources } from '@/pages/Resources'
import { Pricing } from '@/pages/Pricing'
import { Login } from '@/pages/Login'
import { Signup } from '@/pages/Signup'
import { Design } from '@/pages/Design'
import { Make } from '@/pages/Make'
import { Contact } from '@/pages/Contact'
import { NotFound } from '@/pages/NotFound'

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-neutral-0 text-neutral-900 flex flex-col">
        <Header />
        <main className="flex-1 pt-16">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/solutions" element={<Solutions />} />
            <Route path="/community" element={<Community />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/design" element={<Design />} />
            <Route path="/make" element={<Make />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  )
}

export default App