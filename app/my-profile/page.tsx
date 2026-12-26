"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Building2, CircleUserRound, LayoutDashboard,
  LogOut, MapPin, PackagePlus, Pencil, RefreshCw, Save, Search, ShieldCheck, Trash2
} from "lucide-react";
import { createClient } from "../../lib/firebase/client";
import { uploadImage, type ImageFolder } from "../../lib/firebase/storageUpload";
import BuyerWorkspace from "../buyer/dashboard/BuyerWorkspace";

type Product = {
  id: string;
  name: string;
  description: string;
  price: string;
  category: string;
  imageUrl?: string;
  imagePath?: string;
  wholesalePrice?: string | number;
  moq?: string | number;
  moqUnit?: string;
  salesType?: "both" | "b2b" | "b2c";
  deliveryTime?: string;
};

type ProductForm = {
  name: string;
  description: string;
  price: string;
  wholesalePrice: string;
  moq: string;
  moqUnit: string;
  salesType: "both" | "b2b" | "b2c";
  deliveryTime: string;
  category: string;
  imageUrl: string;
  imagePath: string;
};

type Profile = {
  id: string;
  email: string;
  role: "buyer" | "seller" | "admin";
  full_name: string;
  owner_name: string;
  business_name: string;
  mobile: string;
  whatsapp: string;
  city: string;
  description: string;
  gst_number: string;
  profile_photo_url: string;
  profile_photo_path: string;
  business_photo_url: string;
  business_photo_path: string;
  categories: string[];
  account_status: string;
  subscription_status: string;
  verification_status: string;
};

type BusinessPlan = {
  id: string;
  name: string;
  description?: string;
  price: number | string;
  billing_period: string;
  payment_url?: string | null;
  is_active?: boolean;
  sort_order?: number;
};

type SellerInvoice = {
  id: string;
  invoice_number: string;
  amount: number;
  description?: string;
  file_name: string;
  file_url: string;
  issued_at: string;
};

const planBenefits = [
  "Verified Profile tag",
  "Trust tag",
  "Lead management system",
  "Higher visibility on the website",
];

const defaultPaidPlans: BusinessPlan[] = [
  { id: "annual-ecs", name: "1-Year Plan · Monthly ECS", price: 1000, billing_period: "month", description: "₹1,000 per month for 12 months · ₹12,000 total · ECS payment" },
  { id: "annual-one-time", name: "1-Year Plan · One-time", price: 12000, billing_period: "year", description: "One-time payment for 12 months" },
  { id: "two-year-one-time", name: "2-Year Plan · One-time", price: 24000, billing_period: "2_year", description: "One-time payment for 2 years" },
  { id: "three-year-one-time", name: "3-Year Plan · One-time", price: 36000, billing_period: "3_year", description: "One-time payment for 3 years" },
];

function billingPeriodLabel(period: string) {
  const labels: Record<string, string> = { month: "month", year: "year", "2_year": "2 years", "3_year": "3 years" };
  return labels[period] || period.replace(/_/g, " ");
}

function safePaymentUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const emptyProduct: ProductForm = {
  name: "", description: "", price: "", wholesalePrice: "", moq: "1",
  moqUnit: "unit", salesType: "both" as const, deliveryTime: "", category: "",
  imageUrl: "", imagePath: "",
};

export default function MyProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [businessId, setBusinessId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<SellerInvoice[]>([]);
  const [plans, setPlans] = useState<BusinessPlan[]>(defaultPaidPlans);
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct);
  const [editingProduct, setEditingProduct] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"buyer" | "seller">("buyer");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<ImageFolder | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [plansError, setPlansError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const firebase = createClient();
        const { data: authData, error: authError } = await firebase.auth.getUser();
        if (authError) throw authError;
        const user = authData?.user;

        if (!user) {
          router.replace("/login");
          return;
        }

        const { data, error: profileError } = await firebase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!data) throw new Error("Profile details nahi mile. Support se sampark karein.");

        const role = data.role || user.user_metadata?.role;
        if (role === "admin") {
          router.replace("/admin/dashboard");
          return;
        }
        if (role !== "buyer" && role !== "seller") {
          throw new Error("Account role nahi mila. Support se sampark karein.");
        }
        if (data.account_status && data.account_status !== "active") {
          await firebase.auth.signOut();
          router.replace("/login");
          return;
        }

        let business: Record<string, any> = {};
        if (role === "seller") {
          const result = await firebase
            .from("businesses")
            .select("*")
            .eq("seller_id", user.id)
            .limit(1)
            .single();
          if (result.error) throw result.error;
          business = result.data || {};
        }

        if (!active) return;
        setProfile({
          id: user.id,
          email: data.email || user.email || "",
          role,
          full_name: data.full_name || "",
          owner_name: business.owner_name || data.owner_name || data.full_name || "",
          business_name: business.business_name || data.business_name || "",
          mobile: business.mobile || data.mobile || "",
          whatsapp: business.whatsapp || data.whatsapp || "",
          city: business.city || data.city || "",
          description: business.description || data.description || "",
          gst_number: data.gst_number || "",
          profile_photo_url: data.profile_photo_url || "",
          profile_photo_path: data.profile_photo_path || "",
          business_photo_url: business.business_photo_url || data.business_photo_url || "",
          business_photo_path: business.business_photo_path || data.business_photo_path || "",
          categories: Array.isArray(business.categories)
            ? business.categories
            : Array.isArray(data.categories)
              ? data.categories
              : typeof data.categories === "string"
                ? data.categories.split(",").map((item: string) => item.trim()).filter(Boolean)
                : [],
          account_status: data.account_status || "active",
          subscription_status: business.subscription_status || data.subscription_status || "free",
          verification_status: business.verification_status || data.verification_status || "pending",
        });
        setMode(role === "seller" ? "seller" : "buyer");
        setBusinessId(business.id || "");
        setProducts(Array.isArray(business.products) ? business.products : []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Profile load nahi ho payi.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!profile || profile.role !== "seller") {
      setInvoices([]);
      return;
    }

    let active = true;
    async function loadInvoices() {
      const { data, error: invoiceError } = await createClient()
        .from("invoices")
        .select("*")
        .eq("seller_id", profile.id);
      if (!active) return;
      if (invoiceError) {
        setError(`Invoices load nahi ho paye: ${invoiceError.message}`);
        return;
      }
      setInvoices((data || []) as SellerInvoice[]);
    }

    void loadInvoices();
    return () => { active = false; };
  }, [profile?.id, profile?.role]);

  useEffect(() => {
    if (mode !== "seller") return;
    let active = true;

    async function loadPlans() {
      try {
        const { data, error: planError } = await createClient().from("subscription_plans").select("*");
        if (planError) throw planError;

        const activePlans = ((data || []) as BusinessPlan[])
          .filter((plan) => plan.is_active === true && Number(plan.price) > 0)
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
        if (active) {
          setPlans(activePlans.length ? activePlans : defaultPaidPlans);
          setPlansError("");
        }
      } catch (err) {
        if (active) setPlansError(err instanceof Error ? err.message : "Admin-configured plans load nahi ho paye.");
      }
    }

    void loadPlans();
    return () => { active = false; };
  }, [mode]);

  function updateProfileField(field: keyof Profile, value: string) {
    setProfile((current) => current ? { ...current, [field]: value } : current);
  }

  function updateCategories(value: string) {
    setProfile((current) => current
      ? { ...current, categories: value.split(",").map((item) => item.trim()).filter(Boolean) }
      : current);
  }

  function switchToSeller() {
    setProfile((current) => current
      ? { ...current, owner_name: current.owner_name || current.full_name }
      : current);
    setMode("seller");
  }

  function handleProductSubmit() {
    const item = {
      ...productForm,
      name: productForm.name.trim(),
      moqUnit: productForm.moqUnit.trim(),
    };
    if (!item.name) {
      setError("Product ya service ka naam enter karein.");
      return;
    }
    if (!Number.isInteger(Number(item.moq)) || Number(item.moq) < 1 || !item.moqUnit) {
      setError("MOQ 1 ya usse zyada poori quantity ho aur unit bhi enter karein.");
      return;
    }
    if ([item.price, item.wholesalePrice].some((price) => price !== "" && (!Number.isFinite(Number(price)) || Number(price) < 0))) {
      setError("Retail aur wholesale price zero ya usse zyada honi chahiye.");
      return;
    }
    setError("");

    if (editingProduct) {
      setProducts((current) => current.map((product) =>
        product.id === editingProduct ? { ...product, ...item } : product
      ));
      setEditingProduct(null);
    } else {
      setProducts((current) => [...current, { id: `${Date.now()}`, ...item }]);
    }
    setProductForm(emptyProduct);
  }

  async function handleImageChange(file: File | undefined, folder: ImageFolder) {
    if (!file || !profile) return;
    setError("");
    setUploadingImage(folder);
    setUploadProgress(0);
    try {
      const image = await uploadImage(profile.id, folder, file, setUploadProgress);
      if (folder === "product-images") {
        setProductForm((current) => ({ ...current, imageUrl: image.url, imagePath: image.path }));
      } else {
        const urlField = folder === "profile-images" ? "profile_photo_url" : "business_photo_url";
        const pathField = folder === "profile-images" ? "profile_photo_path" : "business_photo_path";
        setProfile((current) => current
          ? { ...current, [urlField]: image.url, [pathField]: image.path }
          : current);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload nahi ho payi.");
    } finally {
      setUploadingImage(null);
    }
  }

  function editProduct(product: Product) {
    setEditingProduct(product.id);
    setProductForm({
      name: product.name,
      description: product.description || "",
      price: product.price || "",
      wholesalePrice: String(product.wholesalePrice ?? ""),
      moq: String(product.moq ?? "1"),
      moqUnit: product.moqUnit || "unit",
      salesType: product.salesType || "both",
      deliveryTime: product.deliveryTime || "",
      category: product.category || "",
      imageUrl: product.imageUrl || "",
      imagePath: product.imagePath || "",
    });
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const gstNumber = profile.gst_number.trim().toUpperCase();
    if (isSeller && gstNumber && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNumber)) {
      setError("GSTIN valid 15-character format mein enter karein.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const firebase = createClient();
      const { data: authData, error: authError } = await firebase.auth.getUser();
      if (authError) throw authError;
      if (!authData?.user) throw new Error("Session expire ho gayi. Dobara login karein.");

      const accountUpdates = {
        ...(isSeller ? { role: "seller" } : {}),
        full_name: isSeller ? profile.owner_name.trim() : profile.full_name.trim(),
        profile_photo_url: profile.profile_photo_url,
        profile_photo_path: profile.profile_photo_path,
        ...(isSeller ? {
          owner_name: profile.owner_name.trim(),
          business_name: profile.business_name.trim(),
          mobile: profile.mobile.trim(),
          whatsapp: profile.whatsapp.trim(),
          city: profile.city.trim(),
          description: profile.description.trim(),
          gst_number: gstNumber,
          business_photo_url: profile.business_photo_url,
          business_photo_path: profile.business_photo_path,
          categories: profile.categories,
        } : {
          mobile: profile.mobile.trim(),
          city: profile.city.trim(),
        }),
      };

      if (isSeller) {
        const businessData = {
          seller_id: profile.id,
          business_name: profile.business_name.trim(),
          owner_name: profile.owner_name.trim(),
          email: profile.email,
          mobile: profile.mobile.trim(),
          whatsapp: profile.whatsapp.trim(),
          city: profile.city.trim(),
          description: profile.description.trim(),
          business_photo_url: profile.business_photo_url,
          business_photo_path: profile.business_photo_path,
          categories: profile.categories,
          products,
          updated_at: new Date().toISOString(),
        };

        if (businessId) {
          const { error: businessError } = await firebase
            .from("businesses")
            .update(businessData)
            .eq("id", businessId);
          if (businessError) throw businessError;
        } else {
          const { data, error: businessError } = await firebase
            .from("businesses")
            .insert({
              ...businessData,
              verification_status: "pending",
              created_at: new Date().toISOString(),
            });
          if (businessError) throw businessError;
          setBusinessId(data?.[0]?.id || "");
        }
      }

      const { error: accountError } = await firebase.auth.updateUser({
        data: accountUpdates,
        ...(password ? { password } : {}),
      });
      if (accountError) throw accountError;

      if (isSeller && profile.role !== "seller") {
        setProfile((current) => current ? { ...current, role: "seller" } : current);
      }
      setPassword("");
      setNotice("Aapki profile aur business details successfully update ho gayi hain.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Profile save nahi ho payi.");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    const firebase = createClient();
    const { error: signOutError } = await firebase.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 text-slate-600">
        <div className="flex items-center gap-3"><RefreshCw className="animate-spin text-blue-700" /> My Profile load ho rahi hai...</div>
      </main>
    );
  }

  if (error && !profile) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
        <section className="w-full max-w-md rounded-2xl border bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">My Profile</h1>
          <p className="mt-3 text-red-700">{error}</p>
          <button onClick={() => router.replace("/login")} className="mt-5 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Login Again</button>
        </section>
      </main>
    );
  }

  if (!profile) return null;
  const sellerEnabled = profile.role === "seller";
  const isSeller = mode === "seller";
  const isPaidPlan = ["paid", "active"].includes(profile.subscription_status.toLowerCase());

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 text-slate-900 no-underline">
            <img src="/logo.jpg" alt="Grow Digital India Pro" className="h-11 w-11 rounded-lg object-contain" />
            <span><b className="block text-sm tracking-wide">GROW DIGITAL INDIA PRO</b><small className="text-xs text-slate-500">My Account</small></span>
          </Link>
          <div className="flex gap-2">
            {sellerEnabled ? (
              <>
                <button onClick={() => setMode("buyer")} className={`rounded-xl px-3 py-2 text-sm font-semibold ${!isSeller ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-700"}`}>Buyer mode</button>
                <button onClick={() => setMode("seller")} className={`rounded-xl px-3 py-2 text-sm font-semibold ${isSeller ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-700"}`}>Seller mode</button>
              </>
            ) : (
              <button onClick={switchToSeller} className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">
                <LayoutDashboard size={16} /> Start selling
              </button>
            )}
            <button onClick={() => void logout()} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
              <LogOut size={16} /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-blue-950 to-blue-800 p-6 text-white sm:p-9">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-blue-100 no-underline"><ArrowLeft size={15} /> Back to home</Link>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-emerald-300">{isSeller ? "SELLER WORKSPACE" : "BUYER ACCOUNT"}</p>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{isSeller ? "My Business" : "My Profile"}</h1>
              <p className="mt-2 text-sm text-blue-100">{isSeller ? "Business details, products aur prices ek jagah manage karein." : "Apni profile, saved businesses aur enquiries manage karein."}</p>
            </div>
            {isSeller && sellerEnabled && <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm capitalize">Listing: {profile.verification_status}</span>}
          </div>
        </section>

        <nav aria-label="My Profile menu" className="sticky top-2 z-20 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur">
          <a href="#account-profile" className="whitespace-nowrap rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 no-underline">My Profile</a>
          {isSeller ? (
            <>
              <a href="#business-dashboard" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800"><Building2 size={15} className="mr-1 inline" />My Business</a>
              <a href="#seller-products" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800"><PackagePlus size={15} className="mr-1 inline" />Products & Services</a>
              <a href="#seller-plans" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800">Paid Plans</a>
              <a href="#seller-invoices" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800">Invoices</a>
            </>
          ) : (
            <>
              <a href="#buyer-discover" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800"><Search size={15} className="mr-1 inline" />Find Businesses</a>
              <a href="#buyer-leads" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800">My Enquiries</a>
              <a href="#buyer-saved" className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 no-underline hover:bg-blue-50 hover:text-blue-800">Saved Businesses</a>
            </>
          )}
        </nav>

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{notice}</p>}
        {isSeller && !sellerEnabled && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900">
            <b>Isi account se selling shuru karein</b>
            <p className="mt-1">Company details bhar kar save karein. Aapka email login same rahega; seller workspace aur buyer options dono My Profile mein milenge.</p>
          </div>
        )}

        <form onSubmit={saveProfile} className="space-y-6">
          <section id="account-profile" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-5">
              <span className="rounded-xl bg-blue-50 p-3 text-blue-700"><CircleUserRound /></span>
              <div><h2 className="text-xl font-bold">Account profile</h2><p className="text-sm text-slate-500">Account ki basic information aur password update karein.</p></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold text-slate-700">Email address
                <input value={profile.email} readOnly className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-slate-500" />
                <span className="text-xs font-normal text-slate-500">Email login ID hai; ise yahan se change nahi kiya ja sakta.</span>
              </label>
              {isSeller ? (
                <label className="grid gap-2 text-sm font-semibold text-slate-700">Owner name
                  <input required value={profile.owner_name} onChange={(event) => updateProfileField("owner_name", event.target.value)} className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
              ) : (
                <label className="grid gap-2 text-sm font-semibold text-slate-700">Full name
                  <input required value={profile.full_name} onChange={(event) => updateProfileField("full_name", event.target.value)} className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
              )}
              <label className="grid gap-2 text-sm font-semibold text-slate-700">Mobile number
                <input type="tel" value={profile.mobile} onChange={(event) => updateProfileField("mobile", event.target.value)} placeholder="Enter mobile number" className="rounded-xl border border-slate-300 px-3 py-3" />
              </label>
              {!isSeller && <label className="grid gap-2 text-sm font-semibold text-slate-700">City
                <input value={profile.city} onChange={(event) => updateProfileField("city", event.target.value)} placeholder="Your city" className="rounded-xl border border-slate-300 px-3 py-3" />
              </label>}
              <div className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
                <span>Profile photo <span className="font-normal text-slate-500">(optional · JPG, PNG, WebP · max 5 MB)</span></span>
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3">
                  {profile.profile_photo_url
                    ? <img src={profile.profile_photo_url} alt="Profile photo preview" className="h-16 w-16 rounded-full border object-cover" />
                    : <span className="grid h-16 w-16 place-items-center rounded-full bg-blue-50 text-blue-700"><CircleUserRound size={28} /></span>}
                  <div className="min-w-0 flex-1">
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage !== null} onChange={(event) => { void handleImageChange(event.target.files?.[0], "profile-images"); event.target.value = ""; }} className="w-full rounded-lg border bg-white px-3 py-2 font-normal file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
                    {uploadingImage === "profile-images" && <span role="status" className="mt-1 block text-xs text-blue-700">Uploading... {uploadProgress}%</span>}
                  </div>
                  {profile.profile_photo_url && <button type="button" onClick={() => { updateProfileField("profile_photo_url", ""); updateProfileField("profile_photo_path", ""); }} className="text-sm font-semibold text-red-600 hover:text-red-800">Remove photo</button>}
                </div>
              </div>
              <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">Change password <span className="font-normal text-slate-500">(optional)</span>
                <input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Leave blank to keep your current password" className="rounded-xl border border-slate-300 px-3 py-3" />
              </label>
            </div>
          </section>

          {isSeller && (
            <section id="business-dashboard" className="scroll-mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-5">
                <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><Building2 /></span>
                <div><h2 className="text-xl font-bold">Business dashboard</h2><p className="text-sm text-slate-500">Company profile, contact details, categories aur listing manage karein.</p></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-semibold text-slate-700">Business / company name
                  <input required value={profile.business_name} onChange={(event) => updateProfileField("business_name", event.target.value)} placeholder="Registered business name" className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">Business email
                  <input value={profile.email} readOnly className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-slate-500" />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">WhatsApp number
                  <input type="tel" value={profile.whatsapp} onChange={(event) => updateProfileField("whatsapp", event.target.value)} placeholder="WhatsApp contact number" className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">Business city
                  <input required value={profile.city} onChange={(event) => updateProfileField("city", event.target.value)} placeholder="City" className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">GSTIN <span className="font-normal text-slate-500">(optional)</span>
                  <input value={profile.gst_number} maxLength={15} onChange={(event) => updateProfileField("gst_number", event.target.value.toUpperCase())} placeholder="15-character GST number" className="rounded-xl border border-slate-300 px-3 py-3 uppercase" />
                  <span className="text-xs font-normal text-slate-500">Agar aap GST-registered hain to apna GSTIN enter karein.</span>
                </label>
                <div className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
                  <span>Business photo / logo <span className="font-normal text-slate-500">(optional · JPG, PNG, WebP · max 5 MB)</span></span>
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3">
                    {profile.business_photo_url
                      ? <img src={profile.business_photo_url} alt="Business photo preview" className="h-16 w-16 rounded-xl border object-cover" />
                      : <span className="grid h-16 w-16 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Building2 size={26} /></span>}
                    <div className="min-w-0 flex-1">
                      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage !== null} onChange={(event) => { void handleImageChange(event.target.files?.[0], "business-images"); event.target.value = ""; }} className="w-full rounded-lg border bg-white px-3 py-2 font-normal file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-emerald-700" />
                      {uploadingImage === "business-images" && <span role="status" className="mt-1 block text-xs text-blue-700">Uploading... {uploadProgress}%</span>}
                    </div>
                    {profile.business_photo_url && <button type="button" onClick={() => { updateProfileField("business_photo_url", ""); updateProfileField("business_photo_path", ""); }} className="text-sm font-semibold text-red-600 hover:text-red-800">Remove photo</button>}
                  </div>
                </div>
                <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">Categories <span className="font-normal text-slate-500">(comma-separated)</span>
                  <input value={profile.categories.join(", ")} onChange={(event) => updateCategories(event.target.value)} placeholder="For example: Manufacturing, Wholesale" className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">Company details / description
                  <textarea rows={4} value={profile.description} onChange={(event) => updateProfileField("description", event.target.value)} placeholder="Describe your company, services and what makes it stand out" className="rounded-xl border border-slate-300 px-3 py-3" />
                </label>
              </div>
              <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-2 capitalize"><ShieldCheck size={14} /> Account {profile.account_status}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-2 capitalize"><BadgeCheck size={14} /> Verification {profile.verification_status}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-2 capitalize"><MapPin size={14} /> Plan {profile.subscription_status}</span>
              </div>
            </section>
          )}

          {isSeller && (
            <section id="seller-plans" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
                <div>
                  <h2 className="text-xl font-bold">Business paid plans</h2>
                  <p className="mt-1 text-sm text-slate-500">Choose a plan for your business listing. All prices include GST.</p>
                </div>
                <span className={`rounded-full px-3 py-2 text-sm font-semibold ${isPaidPlan ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
                  {isPaidPlan ? "Paid plan active" : "Current plan: Free listing"}
                </span>
              </div>

              {plansError && <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Admin-configured plans load nahi ho paye; standard plans dikh rahe hain. Details: {plansError}</p>}

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {plans.map((plan) => {
                  const paymentUrl = safePaymentUrl(plan.payment_url);
                  return (
                    <article key={plan.id} className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-5">
                      <h3 className="font-bold text-slate-900">{plan.name}</h3>
                      <p className="mt-3 flex items-baseline gap-2">
                        <strong className="text-2xl text-slate-950">₹{Number(plan.price).toLocaleString("en-IN")}</strong>
                        <span className="text-sm text-slate-500">/ {billingPeriodLabel(plan.billing_period)}</span>
                      </p>
                      <p className="mt-3 min-h-12 whitespace-pre-line text-sm leading-6 text-slate-600">{plan.description || "Seller plan. GST included."}</p>
                      <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-700">
                        {planBenefits.map((benefit) => <li key={benefit} className="flex gap-2"><BadgeCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />{benefit}</li>)}
                      </ul>
                      {paymentUrl ? (
                        <a href={paymentUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white no-underline hover:bg-emerald-700">
                          Choose plan <ArrowRight size={16} />
                        </a>
                      ) : (
                        <Link href="/contact" className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white no-underline hover:bg-blue-800">
                          Request plan <ArrowRight size={16} />
                        </Link>
                      )}
                    </article>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="font-bold text-slate-900">Professional business website add-on · ₹10,000 one-time</p>
                  <p className="mt-1 text-sm text-slate-600">1-year plan ke saath total ₹22,000. GST included; no extra charges.</p>
                </div>
                <Link href="/contact" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white no-underline hover:bg-blue-800">
                  Add website service <ArrowRight size={16} />
                </Link>
              </div>
              <p className="mt-4 text-xs text-slate-500">ECS aur one-time payment setup team ke through hoga. Paid features, Verified tag aur Trust tag admin ke payment verification ke baad activate honge.</p>
            </section>
          )}

          {isSeller && (
            <section id="seller-products" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6 flex items-center gap-3">
                <span className="rounded-xl bg-amber-50 p-3 text-amber-700"><PackagePlus /></span>
                <div><h2 className="text-xl font-bold">Products & services</h2><p className="text-sm text-slate-500">Add offerings, descriptions and current prices to your business catalogue.</p></div>
              </div>
              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-semibold">Product / service name
                  <input required value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} placeholder="Item name" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Retail / single-item price (INR)
                  <input type="number" min="0" step="0.01" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} placeholder="e.g. 1200" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Wholesale / bulk price (INR)
                  <input type="number" min="0" step="0.01" value={productForm.wholesalePrice} onChange={(event) => setProductForm({ ...productForm, wholesalePrice: event.target.value })} placeholder="Bulk order price" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Minimum order quantity (MOQ)
                  <input type="number" min="1" step="1" required value={productForm.moq} onChange={(event) => setProductForm({ ...productForm, moq: event.target.value })} placeholder="1" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">MOQ unit
                  <input required value={productForm.moqUnit} onChange={(event) => setProductForm({ ...productForm, moqUnit: event.target.value })} placeholder="piece, kg, box, service" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Sell to
                  <select value={productForm.salesType} onChange={(event) => setProductForm({ ...productForm, salesType: event.target.value as ProductForm["salesType"] })} className="rounded-lg border bg-white px-3 py-2.5 font-normal">
                    <option value="both">Both businesses and consumers</option>
                    <option value="b2b">Businesses (B2B)</option>
                    <option value="b2c">Consumers (B2C)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold">Delivery / service duration <span className="font-normal text-slate-500">(optional)</span>
                  <input value={productForm.deliveryTime} onChange={(event) => setProductForm({ ...productForm, deliveryTime: event.target.value })} placeholder="e.g. 3-5 business days" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Category
                  <input value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value })} placeholder="Product or service category" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Short description
                  <input value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} placeholder="Key details / specifications" className="rounded-lg border bg-white px-3 py-2.5 font-normal" />
                </label>
                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[1fr_auto] sm:items-end">
                  <label className="grid gap-1 text-sm font-semibold">
                    Product image <span className="font-normal text-slate-500">(JPG, PNG, WebP · max 5 MB)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingImage !== null}
                      onChange={(event) => {
                        void handleImageChange(event.target.files?.[0], "product-images");
                        event.target.value = "";
                      }}
                      className="w-full rounded-lg border bg-white px-3 py-2 font-normal file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700"
                    />
                    {uploadingImage === "product-images" && <span role="status" className="text-xs text-blue-700">Uploading image... {uploadProgress}%</span>}
                  </label>
                  {productForm.imageUrl && (
                    <div className="flex items-center gap-3">
                      <img src={productForm.imageUrl} alt="Product image preview" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                      <button type="button" onClick={() => setProductForm((current) => ({ ...current, imageUrl: "", imagePath: "" }))} className="text-sm font-semibold text-red-600 hover:text-red-800">Remove image</button>
                    </div>
                  )}
                </div>
                <button type="button" disabled={uploadingImage !== null} onClick={handleProductSubmit} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2">
                  {editingProduct ? <Pencil size={16} /> : <PackagePlus size={16} />}
                  {editingProduct ? "Update product in list" : "Add product to list"}
                </button>
              </div>

              <div className="mt-4 divide-y divide-slate-100">
                {products.map((product) => (
                  <article key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      {product.imageUrl && <img src={product.imageUrl} alt={product.name} className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover" />}
                      <div className="min-w-0">
                        <h3 className="font-bold">{product.name}</h3>
                        <p className="mt-1 text-sm text-slate-500">{[product.category, product.description].filter(Boolean).join(" · ") || "No description"}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          MOQ: {product.moq || "1"} {product.moqUnit || "unit"}
                          {product.salesType && product.salesType !== "both" ? ` · ${product.salesType.toUpperCase()}` : " · B2B & B2C"}
                          {product.deliveryTime ? ` · ${product.deliveryTime}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        {product.price && <strong className="block">₹{Number(product.price).toLocaleString("en-IN")}</strong>}
                        {product.wholesalePrice && <span className="block text-xs text-slate-500">Bulk ₹{Number(product.wholesalePrice).toLocaleString("en-IN")}</span>}
                        {!product.price && !product.wholesalePrice && <strong>Price on request</strong>}
                      </div>
                      <button type="button" onClick={() => editProduct(product)} aria-label={`Edit ${product.name}`} className="rounded-lg border p-2 text-blue-700"><Pencil size={16} /></button>
                      <button type="button" onClick={() => setProducts((current) => current.filter((item) => item.id !== product.id))} aria-label={`Remove ${product.name}`} className="rounded-lg border p-2 text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </article>
                ))}
                {products.length === 0 && <p className="py-5 text-sm text-slate-500">Abhi catalogue empty hai. Upar se pehla product ya service add karein.</p>}
              </div>
            </section>
          )}

          {isSeller && (
            <section id="seller-invoices" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
                <span className="rounded-xl bg-violet-50 p-3 text-violet-700"><ShieldCheck /></span>
                <div><h2 className="text-xl font-bold">My invoices</h2><p className="text-sm text-slate-500">Admin se mile invoices yahan dekh aur download kar sakte hain.</p></div>
              </div>
              <div className="divide-y divide-slate-100">
                {invoices.map((invoice) => (
                  <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div>
                      <p className="font-semibold">{invoice.invoice_number} · ₹{Number(invoice.amount).toLocaleString("en-IN")}</p>
                      <p className="mt-1 text-sm text-slate-500">{invoice.description || invoice.file_name} · {new Date(invoice.issued_at).toLocaleDateString("en-IN")}</p>
                    </div>
                    <a href={invoice.file_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-700 no-underline hover:bg-blue-50">View invoice PDF</a>
                  </div>
                ))}
                {!invoices.length && <p className="py-5 text-sm text-slate-500">Abhi admin ne aapke account mein koi invoice add nahi ki hai.</p>}
              </div>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">Changes live karne ke liye Save Changes dabayein.</p>
            <button disabled={saving || uploadingImage !== null} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
              <Save size={17} /> {saving ? "Saving changes..." : uploadingImage ? "Uploading image..." : isSeller && !sellerEnabled ? "Create Seller Workspace" : "Save Changes"}
            </button>
          </div>
        </form>

        {!isSeller && <BuyerWorkspace embedded />}
        <p className="pb-4 text-center text-xs text-slate-400">Grow Digital India Pro · Secure account workspace</p>
      </div>
    </main>
  );
}
