"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/firebase/client";
import { Search, MapPin, Send, Heart, LogOut, RefreshCw, Building2, UserRound } from "lucide-react";

type Business = {
  id: string;
  business_name: string;
  verification_status?: string;
  owner_name: string;
  mobile: string;
  city: string;
  description: string | null;
  categories: string[];
  business_photo_url?: string;
  products?: {
    id: string;
    name: string;
    price?: string | number;
    wholesalePrice?: string | number;
    moq?: string | number;
    moqUnit?: string;
    salesType?: "both" | "b2b" | "b2c";
    imageUrl?: string;
    deliveryTime?: string;
    category?: string;
  }[];
};
type Lead = {
  id: string;
  message: string;
  status: string;
  seller_reply: string | null;
  created_at: string;
  businesses: { business_name: string } | null;
};

export default function BuyerDashboard({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [buyerName, setBuyerName] = useState("Buyer");
  const [buyerId, setBuyerId] = useState("");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) { router.replace("/login"); return; }
      const { data: profile, error: profileError } = await supabase.from("profiles").select("role, account_status").eq("id", auth.user.id).maybeSingle();
      if (profileError) throw profileError;
      const role = profile?.role || auth.user.user_metadata?.role;
      if (role === "seller" && !embedded) { router.replace("/my-profile"); return; }
      if (role === "admin") { router.replace("/admin/dashboard"); return; }
      if (role !== "buyer") throw new Error("Buyer account nahi mila. Buyer email se login karein.");
      if (profile?.account_status && profile.account_status !== "active") throw new Error("Aapka account filhaal active nahi hai.");
      setBuyerId(auth.user.id);
      setBuyerName(auth.user.user_metadata?.full_name || auth.user.email || "Buyer");

      const [businessResult, leadResult, savedResult] = await Promise.all([
        supabase.from("businesses").select("*").order("created_at", { ascending: false }),
        supabase.from("buyer_leads").select("id,message,status,seller_reply,created_at,businesses(business_name)").eq("buyer_id", auth.user.id).order("created_at", { ascending: false }).limit(50),
        supabase.from("saved_businesses").select("business_id").eq("buyer_id", auth.user.id)
      ]);
      if (businessResult.error) throw businessResult.error;
      if (leadResult.error) throw leadResult.error;
      if (savedResult.error) throw savedResult.error;
      setBusinesses(((businessResult.data || []) as Business[]).filter(
        (business) => business.verification_status !== "rejected" && Boolean(business.business_name?.trim())
      ));
      setLeads((leadResult.data || []) as unknown as Lead[]);
      setSavedIds((savedResult.data || []).map((x: { business_id: string }) => x.business_id));
    } catch (e) { setError(e instanceof Error ? e.message : "Dashboard load nahi hua."); }
    finally { setLoading(false); }
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);

  const filtered = businesses.filter((b) => {
    const haystack = `${b.business_name} ${b.owner_name} ${b.city} ${b.description || ""} ${(b.categories || []).join(" ")}`.toLowerCase();
    return haystack.includes(search.toLowerCase()) && (!city || b.city.toLowerCase().includes(city.toLowerCase())) && (!category || (b.categories || []).some((x) => x.toLowerCase() === category.toLowerCase()));
  });
  const allCategories = Array.from(new Set(businesses.flatMap((b) => b.categories || []))).sort();

  async function sendEnquiry(business: Business) {
    const message = (messages[business.id] || "").trim();
    if (!message) { setNotice("Enquiry message likhein."); return; }
    setBusyId(business.id); setNotice("");
    const { error: insertError } = await supabase.from("buyer_leads").insert({ buyer_id: buyerId, business_id: business.id, message, status: "new" });
    setBusyId(null);
    if (insertError) { setError(insertError.message); return; }
    setMessages((old) => ({ ...old, [business.id]: "" }));
    setNotice("Enquiry seller ko bhej di gayi hai.");
    await load();
  }

  async function toggleSaved(id: string) {
    setError("");
    if (savedIds.includes(id)) {
      const { error: e } = await supabase.from("saved_businesses").delete().eq("buyer_id", buyerId).eq("business_id", id);
      if (e) { setError(e.message); return; }
      setSavedIds((old) => old.filter((x) => x !== id));
    } else {
      const { error: e } = await supabase.from("saved_businesses").insert({ buyer_id: buyerId, business_id: id });
      if (e) { setError(e.message); return; }
      setSavedIds((old) => [...old, id]);
    }
  }

  async function logout() { await supabase.auth.signOut(); router.replace("/login"); router.refresh(); }

  if (loading) return embedded
    ? <div className="grid min-h-40 place-items-center text-slate-600">Buyer workspace load ho raha hai...</div>
    : <main className="min-h-screen grid place-items-center bg-slate-50 text-slate-600">Buyer dashboard load ho raha hai...</main>;

  return <div className={embedded ? "space-y-7 text-slate-900" : "min-h-screen bg-slate-50 text-slate-900"}>
    {!embedded && <header className="bg-slate-950 text-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5"><div><p className="font-bold tracking-wide">GROW DIGITAL INDIA PRO</p><p className="text-xs text-slate-300">Buyer Dashboard</p></div><div className="flex gap-2"><button onClick={() => router.push("/my-profile")} className="rounded-lg border border-slate-600 px-3 py-2 text-sm"><UserRound size={15} className="inline mr-1"/>My Profile</button><button onClick={() => void load()} className="rounded-lg border border-slate-600 px-3 py-2 text-sm"><RefreshCw size={15} className="inline mr-1"/>Refresh</button><button onClick={logout} className="rounded-lg bg-white/10 px-3 py-2 text-sm"><LogOut size={15} className="inline mr-1"/>Logout</button></div></div></header>}
    <div className={`mx-auto max-w-7xl space-y-7 ${embedded ? "px-0 py-0" : "px-4 py-8"}`}>
      <section><p className="text-sm font-semibold text-blue-700">BUYER ACCOUNT · FREE</p><h1 className="mt-1 text-3xl font-bold">Welcome, {buyerName}</h1><p className="mt-2 text-slate-600">Businesses dhoondhein, enquiry bhejein aur apne leads track karein.</p></section>
      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}{notice && <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      <section id="buyer-discover" className="scroll-mt-24 rounded-2xl border bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2 font-semibold"><Search size={18}/> Find businesses</div><div className="grid gap-3 md:grid-cols-3"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Business, product or service" className="rounded-xl border px-3 py-3"/><input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City / location" className="rounded-xl border px-3 py-3"/><select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border px-3 py-3"><option value="">All categories</option>{allCategories.map((c) => <option key={c}>{c}</option>)}</select></div></section>
      <section><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Explore listed businesses</h2><span className="text-sm text-slate-500">{filtered.length} results</span></div>{filtered.length === 0 ? <div className="rounded-2xl border bg-white p-8 text-center text-slate-500">Abhi matching business listings nahi mili.</div> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((b) => <article key={b.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="flex gap-3">      <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-blue-50 p-3 text-blue-700">{b.business_photo_url ? <img src={b.business_photo_url} alt="" className="h-full w-full object-cover"/> : <Building2/>}</div><div><h3 className="font-bold">{b.business_name}</h3><p className="mt-1 text-sm text-slate-500">{b.categories?.join(" · ") || "Business"}</p></div></div><button onClick={() => void toggleSaved(b.id)} title="Save business" className="rounded-lg border p-2"><Heart size={18} fill={savedIds.includes(b.id) ? "currentColor" : "none"}/></button></div><p className="mt-3 flex items-center gap-1 text-sm text-slate-500"><MapPin size={15}/>{b.city}</p><p className="mt-3 min-h-10 text-sm text-slate-600">{b.description || "Business details available nahi hain."}</p>{b.products?.length ? <div className="mt-3 rounded-xl bg-slate-50 p-3"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Products & services</p><div className="space-y-2">{b.products.slice(0, 3).map((product) =>       <div key={product.id} className="flex justify-between gap-2 text-sm"><span className="flex min-w-0 items-center gap-2">{product.imageUrl && <img src={product.imageUrl} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover"/>}<span className="min-w-0"><span className="block truncate">{product.name}</span>      <small className="block text-slate-500">MOQ {product.moq || "1"} {product.moqUnit || "unit"}{product.salesType && product.salesType !== "both" ? ` · ${product.salesType.toUpperCase()}` : ""}{product.deliveryTime ? ` · ${product.deliveryTime}` : ""}</small></span></span><b className="whitespace-nowrap">{product.price ? `₹${Number(product.price).toLocaleString("en-IN")}` : product.wholesalePrice ? `Bulk ₹${Number(product.wholesalePrice).toLocaleString("en-IN")}` : "On request"}</b></div>)}</div></div> : null}<textarea value={messages[b.id] || ""} onChange={(e) => setMessages((old) => ({ ...old, [b.id]: e.target.value }))} rows={2} placeholder="Apni requirement / enquiry likhein" className="mt-4 w-full rounded-xl border p-3 text-sm"/><button disabled={busyId === b.id} onClick={() => void sendEnquiry(b)} className="mt-2 w-full rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-60"><Send size={15} className="mr-2 inline"/>{busyId === b.id ? "Sending..." : "Send Enquiry"}</button></article>)}</div>}</section>
      <section id="buyer-leads" className="scroll-mt-24"><h2 className="mb-4 text-xl font-bold">My Leads & Enquiries</h2><div className="overflow-hidden rounded-2xl border bg-white">{leads.length === 0 ? <p className="p-6 text-sm text-slate-500">Abhi aapne koi enquiry nahi bheji.</p> : <div className="divide-y">{leads.map((lead) => <div key={lead.id} className="p-4"><div className="flex flex-wrap items-center justify-between gap-2"><b>{lead.businesses?.business_name || "Business"}</b><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-blue-700">{lead.status}</span></div><p className="mt-2 text-sm text-slate-600">{lead.message}</p>{lead.seller_reply && <p className="mt-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"><b>Seller reply:</b> {lead.seller_reply}</p>}<p className="mt-2 text-xs text-slate-400">{new Date(lead.created_at).toLocaleString()}</p></div>)}</div>}</div></section>
      <section id="buyer-saved" className="scroll-mt-24"><h2 className="mb-3 text-xl font-bold">Saved Businesses</h2><p className="text-sm text-slate-500">Aapke saved businesses: {savedIds.length}. Kisi business card par heart icon dabakar save ya remove karein.</p></section>
    </div>
  </div>;
}
