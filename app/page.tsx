"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection, doc, getDoc, getDocs
} from "firebase/firestore";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Building2, CircleUserRound,
  LogOut, MapPin, Search, ShoppingBag, ShieldCheck, Store
} from "lucide-react";
import { auth, db } from "../lib/firebase/config";

const categories = [
  { name: "Doctors & Clinics", image: "photo-1638202993928-7267aad84c31" },
  { name: "Home Services", image: "photo-1581783898377-1c85bf937427" },
  { name: "Education & Coaching", image: "photo-1509062522246-3755977927d7" },
  { name: "Hotels & Restaurants", image: "photo-1517248135467-4c7edcad34c4" },
  { name: "Automobile Services", image: "photo-1615906655593-ad0386982a0f" },
  { name: "Real Estate", image: "photo-1721815693498-cc28507c0ba2" },
  { name: "Digital Marketing", image: "photo-1460925895917-afdab827c52f" },
  { name: "Beauty & Salons", image: "photo-1634449571010-02389ed0f9b0" },
  { name: "Legal Services", image: "photo-1687289133469-b2a07a13b78b" },
  { name: "Travel & Tourism", image: "photo-1433838552652-f9a46b332c40" },
  { name: "Shopping & Retail", image: "photo-1441984904996-e0b6ba687e04" },
  { name: "Fitness & Gym", image: "photo-1534438327276-14e5300c3a48" },
  { name: "Construction", image: "photo-1541888946425-d81bb19240f5" },
  { name: "Financial Services", image: "photo-1628348068343-c6a848d2b6dd" },
  { name: "Manufacturers", image: "photo-1717386255773-1e3037c81788" },
  { name: "Wholesalers & Distributors", image: "photo-1587293852726-70cdb56c2866" },
  { name: "Agriculture & Farming", image: "photo-1560493676-04071c5f467b" },
  { name: "IT & Software", image: "photo-1488590528505-98d2b5aba04b" },
];

type Product = {
  id: string;
  name: string;
  description?: string;
  price?: string | number;
  category?: string;
  imageUrl?: string;
  wholesalePrice?: string | number;
  moq?: string | number;
  moqUnit?: string;
  salesType?: "both" | "b2b" | "b2c";
  deliveryTime?: string;
};

type Business = {
  id: string;
  business_name: string;
  owner_name?: string;
  city?: string;
  business_photo_url?: string;
  categories?: string[] | string;
  description?: string;
  verification_status?: string;
  trust_tag?: boolean;
  products?: Product[];
  created_at?: string;
};

type CurrentUser = {
  name: string;
};

function businessCategories(business: Business) {
  if (Array.isArray(business.categories)) return business.categories;
  if (typeof business.categories === "string") {
    return business.categories.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

export default function Home() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState("");
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [logoutError, setLogoutError] = useState("");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }

      try {
        const snapshot = await getDoc(doc(db, "profiles", user.uid));
        const profile = snapshot.exists() ? snapshot.data() : {};
        setCurrentUser({
          name: String(
            profile.full_name ||
            profile.owner_name ||
            profile.business_name ||
            user.displayName ||
            user.email ||
            "My Profile"
          ),
        });
      } catch {
        setCurrentUser({ name: user.displayName || user.email || "My Profile" });
      } finally {
        setAuthLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;

    async function loadBusinesses() {
      setBusinessesLoading(true);
      setBusinessesError("");
      try {
        const result = await getDocs(collection(db, "businesses"));
        if (!active) return;

        const listedBusinesses = result.docs
          .map((item) => ({ id: item.id, ...item.data() } as Business))
          .filter((business) => business.verification_status !== "rejected" && Boolean(business.business_name?.trim()))
          .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
        setBusinesses(listedBusinesses);
      } catch (error) {
        if (active) {
          setBusinessesError(
            error instanceof Error
              ? error.message
              : "Businesses load nahi ho paye. Dobara try karein."
          );
        }
      } finally {
        if (active) setBusinessesLoading(false);
      }
    }

    void loadBusinesses();
    return () => { active = false; };
  }, []);

  const filteredBusinesses = useMemo(() => {
    const searchTerms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const cityTerms = city.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return businesses.filter((business) => {
      const businessTags = businessCategories(business);
      const productText = (business.products || [])
        .map((product) => `${product.name} ${product.category || ""} ${product.description || ""}`)
        .join(" ");
      const searchable = [
        business.business_name,
        business.owner_name || "",
        business.city || "",
        business.description || "",
        ...businessTags,
        productText,
      ].join(" ").toLowerCase();

      return searchTerms.every((term) => searchable.includes(term)) &&
        cityTerms.every((term) => (business.city || "").toLowerCase().includes(term)) &&
        (!category || businessTags.some((tag) => tag.toLowerCase() === category.toLowerCase()));
    });
  }, [businesses, category, city, search]);

  async function handleLogout() {
    setLogoutError("");
    try {
      await signOut(auth);
      setCurrentUser(null);
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Logout nahi ho paya. Dobara try karein.");
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    document.getElementById("business-listings")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-3 no-underline">
            <img src="/logo.jpg" alt="Grow Digital India Pro" className="h-12 w-12 rounded-lg object-contain" />
            <b className="block min-w-0 truncate text-sm font-extrabold tracking-wide text-slate-900 sm:text-base">GROW DIGITAL INDIA PRO</b>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
            <a href="#business-listings" className="text-sm font-medium text-slate-600 no-underline hover:text-blue-700">Find businesses</a>
            <a href="#categories" className="text-sm font-medium text-slate-600 no-underline hover:text-blue-700">Categories</a>
            <a href="#for-businesses" className="text-sm font-medium text-slate-600 no-underline hover:text-blue-700">For businesses</a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {currentUser ? (
              <>
                <Link href="/my-profile" className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 no-underline hover:border-blue-300 sm:flex">
                  <CircleUserRound size={17} /> My Profile
                </Link>
                <Link href="/my-profile" aria-label={`My Profile: ${currentUser.name}`} className="rounded-lg border border-slate-200 p-2 text-slate-700 sm:hidden">
                  <CircleUserRound size={18} />
                </Link>
                <button onClick={() => void handleLogout()} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700">
                  <LogOut size={16} /><span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-700 no-underline hover:border-blue-300 hover:text-blue-700 sm:text-sm">
                  {authLoading ? "Please wait..." : "Buyer Login"}
                </Link>
                <Link href="/login" className="hidden rounded-lg bg-blue-700 px-3 py-2.5 text-xs font-bold text-white no-underline hover:bg-blue-800 sm:inline-flex sm:text-sm">
                  Seller Login
                </Link>
              </>
            )}
          </div>
        </div>
        {logoutError && <p role="alert" className="mx-auto max-w-7xl px-4 pb-3 text-sm text-red-700 sm:px-6 lg:px-8">{logoutError}</p>}
      </header>

      <section className="relative isolate overflow-hidden border-b border-blue-950 bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 text-white">
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.05fr_.95fr] md:py-16 lg:px-8">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-blue-100">
              <BadgeCheck size={15} className="text-emerald-300" /> Local businesses. Real connections.
            </p>
            <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              Find the right business, <span className="text-emerald-300">right here.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-blue-100">
              Discover listed businesses, compare services and contact the people who can help your business grow.
            </p>

            <form onSubmit={submitSearch} className="mt-7 grid gap-2 rounded-2xl border border-white/50 bg-white p-2 shadow-xl shadow-slate-950/20 sm:grid-cols-[1fr_.7fr_auto]">
              <label className="flex min-w-0 items-center gap-2 px-3">
                <Search size={19} className="shrink-0 text-slate-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Business, product or service" className="h-11 w-full min-w-0 border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" />
              </label>
              <label className="flex min-w-0 items-center gap-2 border-t border-slate-100 px-3 sm:border-l sm:border-t-0">
                <MapPin size={18} className="shrink-0 text-slate-400" />
                <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="City or location" className="h-11 w-full min-w-0 border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" />
              </label>
              <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">
                Search <ArrowRight size={16} />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-blue-100">
              <span className="mr-1 font-semibold text-white">Popular:</span>
              {["Doctors & Clinics", "Home Services", "Manufacturers", "Restaurants"].map((item) => (
                <button key={item} onClick={() => { setSearch(""); setCategory(item === "Restaurants" ? "Hotels & Restaurants" : item); document.getElementById("business-listings")?.scrollIntoView({ behavior: "smooth" }); }} className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-blue-50 hover:border-white/50 hover:bg-white/15">
                  {item}
                </button>
              ))}
            </div>
            {(search.trim() || city.trim()) && (
              <p aria-live="polite" className="mt-3 text-sm text-blue-100">
                {businessesLoading
                  ? "Searching business listings..."
                  : businessesError
                    ? "Business listings load nahi ho payi. Neeche error details dekhein."
                    : filteredBusinesses.length
                      ? `${filteredBusinesses.length} matching ${filteredBusinesses.length === 1 ? "business" : "businesses"} found. Search button dabakar results dekhein.`
                      : businesses.length
                        ? "No matching business mila. Business, product ya city ka doosra keyword try karein."
                        : "Abhi koi business listing available nahi hai."}
                <button type="button" onClick={() => { setSearch(""); setCity(""); }} className="ml-2 font-semibold underline underline-offset-2 hover:text-white">
                  Clear search
                </button>
              </p>
            )}
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-white/50 bg-white p-6 text-slate-900 shadow-2xl shadow-slate-950/25 sm:p-8">
            <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-blue-50" />
            <div className="relative flex items-start justify-between gap-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">One connected platform</p>
                <h2 className="mt-3 text-2xl font-bold leading-snug text-slate-950">Discover. Connect. Grow.</h2>
                <p className="mt-3 max-w-sm text-sm leading-6 text-slate-600">Find trusted local services, source products and build lasting business connections.</p>
              </div>
              <span className="relative rounded-2xl bg-blue-50 p-3 text-blue-800"><Store size={25} /></span>
            </div>
            <div className="relative mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-blue-50 p-3">
                <Search size={18} className="text-blue-700" />
                <p className="mt-2 text-sm font-bold text-slate-900">Find businesses</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">Search by service, product and city.</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <Store size={18} className="text-emerald-700" />
                <p className="mt-2 text-sm font-bold text-slate-900">Grow your reach</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">Showcase your company and catalogue.</p>
              </div>
            </div>
            <Link href={currentUser ? "/my-profile" : "/register"} className="relative mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white no-underline hover:bg-emerald-700">
              {currentUser ? "Open My Profile" : "List your business"} <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-slate-200 px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 py-5 sm:px-5 sm:first:pl-0">
            <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><BadgeCheck size={20} /></span>
            <div><b className="block text-sm text-slate-900">Seller business listings</b><span className="text-xs text-slate-500">New listings appear on the main website</span></div>
          </div>
          <div className="flex items-center gap-3 py-5 sm:px-5">
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><Search size={20} /></span>
            <div><b className="block text-sm text-slate-900">Easy local discovery</b><span className="text-xs text-slate-500">Search services, products and locations</span></div>
          </div>
          <div className="flex items-center gap-3 py-5 sm:px-5 sm:last:pr-0">
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><ShoppingBag size={20} /></span>
            <div><b className="block text-sm text-slate-900">Direct buyer enquiries</b><span className="text-xs text-slate-500">Connect with businesses in one place</span></div>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">Explore the directory</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Browse all categories</h2>
          </div>
          <span className="text-sm text-slate-500">{categories.length} categories</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((item, index) => {
            const icons = [Building2, Store, ShoppingBag, MapPin, Search, BadgeCheck];
            const CategoryIcon = icons[index % icons.length];
            const selected = category === item.name;
            return (
              <button key={item.name} title={`Browse ${item.name}`} onClick={() => { setCategory(selected ? "" : item.name); document.getElementById("business-listings")?.scrollIntoView({ behavior: "smooth" }); }} className={`group relative h-36 overflow-hidden rounded-2xl border text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${selected ? "border-blue-500 ring-2 ring-blue-500" : "border-slate-200"}`}>
                <img src={`https://images.unsplash.com/${item.image}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=NHwxMjA3fDA&ixlib=rb-4.1.0&q=80&w=720`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                <span className="absolute left-3 top-3 rounded-lg bg-white/90 p-2 text-blue-800"><CategoryIcon size={17} /></span>
                <span className="absolute bottom-3 left-3 right-10 text-sm font-bold leading-5 text-white">{item.name}</span>
                <ArrowUpRight size={16} className="absolute bottom-3 right-3 text-white transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-right text-xs text-slate-400">Category photos from Unsplash</p>
      </section>

      <section id="business-listings" className="scroll-mt-24 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-11 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">Business directory</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Businesses you can connect with</h2>
              <p className="mt-2 text-sm text-slate-600">Businesses listed on Grow Digital India Pro.</p>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-600">{filteredBusinesses.length} results</span>
          </div>

          {businessesError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{businessesError}</p>}

          {businessesLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
            </div>
          ) : filteredBusinesses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <Building2 className="mx-auto text-slate-400" size={30} />
              <h3 className="mt-3 font-bold text-slate-800">{businesses.length ? "No matching businesses found" : "Business listings are coming soon"}</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {businesses.length ? "Search with another keyword, city or category." : "Seller business listings will appear here. Are you a business owner? Create your free listing."}
              </p>
              {!businesses.length && <Link href="/register" className="mt-4 inline-flex items-center gap-2 font-semibold text-blue-700 no-underline hover:text-blue-900">List your business <ArrowRight size={15} /></Link>}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBusinesses.map((business) => {
                const tags = businessCategories(business);
                return (
                  <article key={business.id} className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-blue-50 text-lg font-bold text-blue-800">
                          {business.business_photo_url
                            ? <img src={business.business_photo_url} alt={`${business.business_name} photo`} className="h-full w-full object-cover" />
                            : business.business_name?.charAt(0).toUpperCase() || "B"}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate font-bold text-slate-900">{business.business_name}</h3>
                          <p className="mt-1 truncate text-xs text-slate-500">{tags.slice(0, 2).join(" · ") || "Business"}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${business.verification_status === "approved" ? "bg-emerald-50 text-emerald-800" : "bg-blue-50 text-blue-800"}`}>
                          {business.verification_status === "approved" ? <BadgeCheck size={13} /> : <Store size={13} />}
                          {business.verification_status === "approved" ? "Verified" : "Listed"}
                        </span>
                        {business.trust_tag === true && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"><ShieldCheck size={13} />Trust</span>}
                      </div>
                    </div>
                    <p className="mt-4 flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={15} />{business.city || "India"}</p>
                    <p className="mt-3 line-clamp-3 min-h-[3.75rem] text-sm leading-5 text-slate-600">{business.description || "Contact this business to learn more about its products and services."}</p>
                    {business.products?.length ? (
                      <div className="mt-3 rounded-xl bg-slate-50 p-3">
                        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Products & services</p>
                        <div className="space-y-2">
                          {business.products.slice(0, 2).map((product) => (
                            <div key={product.id} className="flex justify-between gap-2 text-sm">
                              <span className="flex min-w-0 items-center gap-2 text-slate-700">
                                {product.imageUrl && <img src={product.imageUrl} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" />}
                                <span className="min-w-0">
                                  <span className="block truncate">{product.name}</span>
                                  <span className="block text-[11px] text-slate-500">
                                    MOQ {product.moq || "1"} {product.moqUnit || "unit"}
                                    {product.salesType && product.salesType !== "both" ? ` · ${product.salesType.toUpperCase()}` : ""}
                                  </span>
                                  {product.wholesalePrice && <span className="block text-[11px] text-slate-500">Bulk ₹{Number(product.wholesalePrice).toLocaleString("en-IN")}</span>}
                                  {product.deliveryTime && <span className="block text-[11px] text-slate-500">Delivery: {product.deliveryTime}</span>}
                                </span>
                              </span>
                              <b className="shrink-0 text-slate-900">{product.price ? `₹${Number(product.price).toLocaleString("en-IN")}` : product.wholesalePrice ? "Bulk price" : "Ask price"}</b>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <Link href={currentUser ? "/my-profile" : "/login"} className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 px-4 py-3 mt-4 text-sm font-bold text-blue-800 no-underline hover:bg-blue-50">
                      {currentUser ? "Open My Profile" : "Login to enquire"} <ArrowRight size={15} />
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section id="for-businesses" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 rounded-3xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="flex items-start gap-4">
            <span className="rounded-2xl bg-emerald-50 p-3 text-emerald-700"><Store size={24} /></span>
            <div>
              <h2 className="text-xl font-bold text-slate-950">Are you a business owner?</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Add your company profile and catalogue so buyers can discover and contact you.</p>
            </div>
          </div>
          <Link href={currentUser ? "/my-profile" : "/register"} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white no-underline hover:bg-emerald-700">
            {currentUser ? "Manage your listing" : "Create free listing"} <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <Link href="/" className="flex items-center gap-3 no-underline">
            <img src="/logo.jpg" alt="" className="h-10 w-10 rounded-md object-contain" />
            <span><b className="block text-sm text-slate-900">Grow Digital India Pro</b><small className="text-xs text-slate-500">Find. Connect. Grow.</small></span>
          </Link>
          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600" aria-label="Footer navigation">
            <Link href="/login" className="no-underline hover:text-blue-700">Buyer Login</Link>
            <Link href="/login" className="no-underline hover:text-blue-700">Seller Login</Link>
            <Link href="/login" className="no-underline hover:text-blue-700">Admin Login</Link>
            <Link href="/contact" className="no-underline hover:text-blue-700">Contact</Link>
            <Link href="/privacy-policy" className="no-underline hover:text-blue-700">Privacy</Link>
            <Link href="/terms-of-use" className="no-underline hover:text-blue-700">Terms</Link>
            <Link href="/refund-policy" className="no-underline hover:text-blue-700">Refund policy</Link>
          </nav>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Grow Digital India Pro</p>
        </div>
      </footer>
    </main>
  );
}
