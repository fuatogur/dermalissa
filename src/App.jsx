import { useState, useEffect, useCallback, useRef } from "react";
import {
  useNavigate,
  useLocation,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import ProductNav from "./components/ProductNav";
import ProductSlider from "./components/ProductSlider";
import ProductDetail from "./components/ProductDetail";
import EnterButton from "./components/EnterButton";
import HomeSlider from "./components/HomeSlider";
import Blog from "./components/Blog";
import BlogDetail from "./components/BlogDetail";
import Contact from "./components/Contact";
import WhatsAppFloat from "./components/WhatsAppFloat";
import Seo from "./components/Seo";
import { products } from "./data/products";
import { blogPosts } from "./data/blogPosts";

const SUPPORTED_LANGS = ["tr", "en", "de", "fr", "es", "it", "pt", "ru", "ar"];

// Ana sayfada görsel içerik (slider/enter butonu) olduğu için görünür bir H1 yok;
// SEO/erişilebilirlik adına dile göre gizli (sr-only) tek H1 sunuyoruz.
const HOME_H1 = {
  tr: "Dermalissa Aktif Kozmetik — Dermokozmetik Cilt Bakımı Ürünleri",
  en: "Dermalissa Active Cosmetics — Dermocosmetic Skincare Products",
  de: "Dermalissa Aktive Kosmetik — Dermokosmetische Hautpflegeprodukte",
  fr: "Dermalissa Cosmétiques Actifs — Produits Dermocosmétiques de Soin",
  es: "Dermalissa Cosméticos Activos — Productos Dermocosméticos para la Piel",
  it: "Dermalissa Cosmetici Attivi — Prodotti Dermocosmetici per la Pelle",
  pt: "Dermalissa Cosméticos Ativos — Produtos Dermocosméticos para a Pele",
  ru: "Dermalissa Активная косметика — дермокосметические средства по уходу за кожей",
  ar: "Dermalissa مستحضرات تجميل فعّالة — منتجات ديرموكوزمتيك للعناية بالبشرة",
};

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sliderIndex, setSliderIndex] = useState(0);
  const [showEnter, setShowEnter] = useState(true);

  const pathParts = location.pathname.split("/").filter(Boolean);

  // Legacy / prefix-less URLs (e.g. /cream-for-acne-prone-skin indexed before
  // URL-based i18n existed) land here with a non-language first segment and would
  // otherwise fall back to the home page. Redirect them to the tr-prefixed path so
  // the correct product/blog/contact view opens. vercel.json issues a real 301 for
  // known slugs; this is the client-side safety net for anything it misses.
  const needsLangRedirect =
    pathParts.length > 0 && !SUPPORTED_LANGS.includes(pathParts[0]);

  useEffect(() => {
    if (needsLangRedirect) {
      navigate(`/tr/${pathParts.join("/")}`, { replace: true });
    }
  }, [needsLangRedirect, location.pathname, navigate]);

  const currentLang = pathParts[0] || "tr";

  const isBlogList = pathParts.length >= 2 && pathParts[1] === "blog" && !pathParts[2];
  const isBlogDetail = pathParts.length >= 3 && pathParts[1] === "blog" && pathParts[2];
  const isContact = pathParts.length >= 2 && pathParts[1] === "contact";
  const blogSlug = isBlogDetail ? pathParts[2] : null;
  const currentBlogPost = isBlogDetail ? blogPosts.find((p) => p.slug === blogSlug) || null : null;

  const currentProduct = (() => {
    if (isBlogList || isBlogDetail || isContact) return null;
    if (pathParts.length >= 2) {
      const slug = pathParts[pathParts.length - 1];
      return products.find((p) => p.slug === slug) || null;
    }
    return null;
  })();

  // Ürün listesi (menü overlay / HomeSlider) URL'de değil state'te tutuluyor.
  // Listeden ürüne geçerken bulunduğumuz history kaydına `productList` yazıyoruz;
  // tarayıcıda geri gelindiğinde "Ürünleri İncele" yerine aynı liste açılsın.
  const returnToList = location.state?.productList;
  const returnIndex = location.state?.productIndex;

  useEffect(() => {
    if (returnToList) {
      if (typeof returnIndex === "number") setSliderIndex(returnIndex);
      setShowEnter(false);
      setMenuOpen(returnToList === "menu");
      return;
    }
    if (pathParts.length <= 1 && !isBlogList && !isBlogDetail && !isContact) {
      setShowEnter(true);
      setMenuOpen(false);
    }
    if (isBlogList || isBlogDetail || isContact) {
      setShowEnter(false);
      setMenuOpen(false);
    }
  }, [location.key]);

  useEffect(() => {
    if (currentProduct && !returnToList) {
      setShowEnter(false);
      setMenuOpen(false);
    }
  }, [currentProduct]);

  const toggleMenu = useCallback(() => {
    setMenuOpen((prev) => !prev);
  }, []);

  const handleEnterClick = useCallback(() => {
    setShowEnter(false);
    setMenuOpen(true);
  }, []);

  const handleProductsClick = useCallback(() => {
    setMenuOpen(true);
    setShowEnter(false);
  }, []);

  const handleSelectCenter = useCallback(
    (product) => {
      // Geri tuşunda liste tekrar açılsın diye mevcut kaydı işaretle.
      navigate(location.pathname, {
        replace: true,
        state: { productList: "menu", productIndex: products.indexOf(product) },
      });
      setMenuOpen(false);
      navigate(`/${currentLang}/${product.slug}`);
    },
    [navigate, currentLang, location.pathname]
  );

  const navAnimRef = useRef(null);
  const overlayRef = useRef(null);
  const sliderIndexRef = useRef(sliderIndex);
  useEffect(() => { sliderIndexRef.current = sliderIndex; }, [sliderIndex]);
  useEffect(() => { return () => clearTimeout(navAnimRef.current); }, []);

  const handleNavSelect = useCallback((targetIndex) => {
    clearTimeout(navAnimRef.current);

    const currentIndex = sliderIndexRef.current;
    if (targetIndex === currentIndex) return;

    const total = products.length;
    const fwd = (targetIndex - currentIndex + total) % total;
    const bwd = (currentIndex - targetIndex + total) % total;
    const dir = fwd <= bwd ? 1 : -1;
    const steps = Math.min(fwd, bwd);

    if (steps <= 1) {
      overlayRef.current?.classList.remove("menu-overlay--stepping");
      setSliderIndex(targetIndex);
      return;
    }

    overlayRef.current?.classList.add("menu-overlay--stepping");

    const delay = Math.max(150, Math.min(280, 560 / steps));
    let done = 0;

    const tick = () => {
      done++;
      if (done >= steps) {
        setSliderIndex(targetIndex);
        navAnimRef.current = setTimeout(() => {
          overlayRef.current?.classList.remove("menu-overlay--stepping");
        }, 350);
      } else {
        setSliderIndex((prev) => (prev + dir + total) % total);
        navAnimRef.current = setTimeout(tick, delay);
      }
    };

    tick();
  }, []);

  const pageType = isBlogDetail
    ? "blogDetail"
    : isBlogList
      ? "blog"
      : isContact
        ? "contact"
        : currentProduct
          ? "product"
          : "home";

  if (needsLangRedirect) return null;

  return (
    <div className="app">
      <Seo
        lang={currentLang}
        page={pageType}
        slug={currentProduct?.slug || blogSlug}
        product={currentProduct}
        blogPost={currentBlogPost}
      />
      <Header
        menuOpen={menuOpen}
        onToggleMenu={toggleMenu}
        currentLang={currentLang}
      />

      <ProductNav
        open={menuOpen}
        activeIndex={sliderIndex}
        onSelect={handleNavSelect}
      />

      <div ref={overlayRef} className={`menu-overlay ${menuOpen ? "open" : ""}`}>
        <ProductSlider
          onSelectCenter={handleSelectCenter}
          activeIndex={sliderIndex}
          setActiveIndex={setSliderIndex}
        />
      </div>

      <main className="main">
        {!menuOpen && !currentProduct && !isBlogList && !isBlogDetail && !isContact && showEnter && (
          <div className="home">
            <h1 className="sr-only">{HOME_H1[currentLang] || HOME_H1.tr}</h1>
            <EnterButton onClick={handleEnterClick} currentLang={currentLang} />
          </div>
        )}

        {!menuOpen && !currentProduct && !isBlogList && !isBlogDetail && !isContact && !showEnter && (
          <div className="home">
            <h1 className="sr-only">{HOME_H1[currentLang] || HOME_H1.tr}</h1>
            <HomeSlider />
          </div>
        )}

        {!menuOpen && currentProduct && (
          <div
            style={{
              animation: "fadeSlideIn 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <ProductDetail key={currentProduct.slug} product={currentProduct} lang={currentLang} />
          </div>
        )}

        {!menuOpen && isBlogList && (
          <div
            style={{
              animation: "fadeSlideIn 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <Blog />
          </div>
        )}

        {!menuOpen && isBlogDetail && (
          <div
            style={{
              animation: "fadeSlideIn 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <BlogDetail />
          </div>
        )}

        {!menuOpen && isContact && (
          <div
            style={{
              animation: "fadeSlideIn 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <Contact />
          </div>
        )}
      </main>

      {!menuOpen && <Footer onProductsClick={handleProductsClick} currentLang={currentLang} />}

      {!menuOpen && <WhatsAppFloat currentLang={currentLang} />}

      <style>{`
        @keyframes fadeSlideIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/tr" replace />} />
      <Route path="/:lang" element={<AppContent />} />
      <Route path="/:lang/blog" element={<AppContent />} />
      <Route path="/:lang/blog/:slug" element={<AppContent />} />
      <Route path="/:lang/contact" element={<AppContent />} />
      <Route path="/:lang/:slug" element={<AppContent />} />
      <Route path="*" element={<Navigate to="/tr" replace />} />
    </Routes>
  );
}
