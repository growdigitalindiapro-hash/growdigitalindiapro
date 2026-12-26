"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck, Building2, CheckCircle2, Download, FileText, LogOut,
  PackagePlus, Pencil, Plus, Save, Search, ShieldCheck, Trash2, Upload,
} from "lucide-react";
import { collection, doc, writeBatch } from "firebase/firestore";
import { createClient } from "../../../lib/firebase/client";
import { db } from "../../../lib/firebase/config";
import {
  deleteUploadedInvoice, uploadImage, uploadInvoice, type ImageFolder,
} from "../../../lib/firebase/storageUpload";

type AdminProfile = {
  id: string;
  role: "buyer" | "seller" | "admin";
  email: string;
  full_name?: string;
  owner_name?: string;
  business_name?: string;
  mobile?: string;
  whatsapp?: string;
  city?: string;
  description?: string;
  gst_number?: string;
  categories?: string[] | string;
  account_status?: string;
  subscription_status?: string;
  profile_photo_url?: string;
  profile_photo_path?: string;
};

type AdminProduct = {
  id: string;
  name: string;
  description?: string;
  price?: string | number;
  wholesalePrice?: string | number;
  moq?: string | number;
  moqUnit?: string;
  category?: string;
  salesType?: "both" | "b2b" | "b2c";
  deliveryTime?: string;
  imageUrl?: string;
  imagePath?: string;
};

type AdminBusiness = {
  id: string;
  seller_id: string;
  business_name: string;
  owner_name?: string;
  email?: string;
  mobile?: string;
  whatsapp?: string;
  city?: string;
  description?: string;
  categories?: string[] | string;
  verification_status?: string;
  trust_tag?: boolean;
  business_photo_url?: string;
  business_photo_path?: string;
  products: AdminProduct[];
};

type SubscriptionPlan = {
  id: string;
  name: string;
  description?: string;
  price: number;
  billing_period: string;
  payment_url?: string | null;
  is_active: boolean;
  sort_order?: number;
};

type Subscription = {
  id: string;
  seller_id: string;
  plan_id: string;
  status: string;
  starts_at?: string;
  expires_at?: string;
};

type PaymentRecord = {
  id: string;
  seller_id: string;
  plan_id: string;
  amount: number;
  payment_reference: string;
  status: string;
  created_at?: string;
  subscription_plans?: { name?: string };
};

type SellerInvoice = {
  id: string;
  seller_id: string;
  invoice_number: string;
  amount: number;
  description?: string;
  file_name: string;
  file_url: string;
  file_path: string;
  issued_at: string;
};

type ProductForm = {
  name: string;
  description: string;
  price: string;
  wholesalePrice: string;
  moq: string;
  moqUnit: string;
  category: string;
  salesType: "both" | "b2b" | "b2c";
  deliveryTime: string;
  imageUrl: string;
  imagePath: string;
};

type PlanForm = {
  name: string;
  description: string;
  price: string;
  billing_period: string;
  payment_url: string;
  is_active: boolean;
};

const emptyProduct: ProductForm = {
  name: "",
  description: "",
  price: "",
  wholesalePrice: "",
  moq: "1",
  moqUnit: "unit",
  category: "",
  salesType: "both",
  deliveryTime: "",
  imageUrl: "",
  imagePath: "",
};

const emptyPlan: PlanForm = {
  name: "",
  description: "",
  price: "",
  billing_period: "year",
  payment_url: "",
  is_active: true,
};

function categoryText(categories?: string[] | string) {
  return Array.isArray(categories) ? categories.join(", ") : categories || "";
}

function categoryList(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function planDurationDays(period: string) {
  if (period === "month") return 30;
  if (period === "2_year") return 730;
  if (period === "3_year") return 1095;
  return 365;
}

export default function AdminDashboard() {
  const router = useRouter();
  const client = createClient();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [businesses, setBusinesses] = useState<AdminBusiness[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [searchText, setSearchText] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<AdminProfile | null>(null);
  const [selectedBusiness, setSelectedBusiness] = useState<AdminBusiness | null>(null);
  const [invoices, setInvoices] = useState<SellerInvoice[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [invoiceDescription, setInvoiceDescription] = useState("");
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlan);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planToAssign, setPlanToAssign] = useState("");

  async function loadDashboard(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!authData?.user) {
        router.replace("/login");
        return;
      }

      const { data: adminProfile, error: roleError } = await client
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();
      if (roleError || adminProfile?.role !== "admin") {
        router.replace("/login");
        return;
      }

      const [profileResult, businessResult, planResult, paymentResult, subscriptionResult] = await Promise.all([
        client.from("profiles").select("*"),
        client.from("businesses").select("*"),
        client.from("subscription_plans").select("*"),
        client.from("payment_records").select("*"),
        client.from("subscriptions").select("*"),
      ]);
      const firstError = profileResult.error || businessResult.error || planResult.error ||
        paymentResult.error || subscriptionResult.error;
      if (firstError) throw new Error(firstError.message);

      setProfiles((profileResult.data || []) as AdminProfile[]);
      setBusinesses((businessResult.data || []).map((business: AdminBusiness) => ({
        ...business,
        products: Array.isArray(business.products) ? business.products : [],
      })));
      setPlans(((planResult.data || []) as SubscriptionPlan[])
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)));
      setPayments((paymentResult.data || []) as PaymentRecord[]);
      setSubscriptions((subscriptionResult.data || []) as Subscription[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Admin dashboard load nahi ho paya.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  const matchingProfiles = useMemo(() => {
    const needle = searchText.trim().toLowerCase();
    if (!needle) return [];

    return profiles
      .filter((profile) => profile.role === "buyer" || profile.role === "seller")
      .filter((profile) => {
        const business = businesses.find((item) => item.seller_id === profile.id);
        const searchable = [
          profile.email,
          profile.full_name,
          profile.owner_name,
          profile.business_name,
          profile.mobile,
          profile.whatsapp,
          profile.city,
          profile.gst_number,
          business?.business_name,
          business?.mobile,
          business?.email,
        ].filter(Boolean).join(" ").toLowerCase();
        return searchable.includes(needle);
      });
  }, [businesses, profiles, searchText]);

  async function selectProfile(profile: AdminProfile) {
    setError("");
    setNotice("");
    setSelectedProfile({ ...profile });
    const business = businesses.find((item) => item.seller_id === profile.id);
    setSelectedBusiness(profile.role === "seller" ? {
      id: business?.id || "",
      seller_id: profile.id,
      business_name: business?.business_name || profile.business_name || "",
      owner_name: business?.owner_name || profile.owner_name || profile.full_name || "",
      email: business?.email || profile.email,
      mobile: business?.mobile || profile.mobile || "",
      whatsapp: business?.whatsapp || profile.whatsapp || "",
      city: business?.city || profile.city || "",
      description: business?.description || profile.description || "",
      categories: business?.categories || profile.categories || [],
      verification_status: business?.verification_status || "pending",
      trust_tag: business?.trust_tag === true,
      business_photo_url: business?.business_photo_url || "",
      business_photo_path: business?.business_photo_path || "",
      products: business?.products || [],
    } : null);
    setPlanToAssign("");
    setProductForm(emptyProduct);
    setEditingProductId(null);
    setInvoices([]);

    if (profile.role === "seller") {
      const result = await client.from("invoices").select("*").eq("seller_id", profile.id);
      if (result.error) {
        setError(`Seller invoices load nahi ho paye: ${result.error.message}`);
      } else {
        setInvoices((result.data || []) as SellerInvoice[]);
      }
    }
  }

  function updateProfile<K extends keyof AdminProfile>(field: K, value: AdminProfile[K]) {
    setSelectedProfile((current) => current ? { ...current, [field]: value } : current);
  }

  function updateBusiness<K extends keyof AdminBusiness>(field: K, value: AdminBusiness[K]) {
    setSelectedBusiness((current) => current ? { ...current, [field]: value } : current);
  }

  async function saveSelectedProfile() {
    if (!selectedProfile) return;
    const gstNumber = (selectedProfile.gst_number || "").trim().toUpperCase();
    if (selectedProfile.role === "seller" && gstNumber &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNumber)) {
      setError("GSTIN valid 15-character format mein hona chahiye.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const profileData = {
        full_name: selectedProfile.role === "seller"
          ? selectedBusiness?.owner_name || selectedProfile.owner_name || selectedProfile.full_name || ""
          : selectedProfile.full_name || "",
        owner_name: selectedProfile.role === "seller"
          ? selectedBusiness?.owner_name || selectedProfile.owner_name || ""
          : selectedProfile.owner_name || "",
        business_name: selectedProfile.role === "seller"
          ? selectedBusiness?.business_name || selectedProfile.business_name || ""
          : selectedProfile.business_name || "",
        mobile: selectedProfile.role === "seller"
          ? selectedBusiness?.mobile || selectedProfile.mobile || ""
          : selectedProfile.mobile || "",
        whatsapp: selectedBusiness?.whatsapp || selectedProfile.whatsapp || "",
        city: selectedProfile.role === "seller"
          ? selectedBusiness?.city || selectedProfile.city || ""
          : selectedProfile.city || "",
        description: selectedBusiness?.description || selectedProfile.description || "",
        gst_number: gstNumber,
        categories: selectedProfile.role === "seller"
          ? categoryList(categoryText(selectedBusiness?.categories))
          : selectedProfile.categories || [],
        account_status: selectedProfile.account_status || "active",
        profile_photo_url: selectedProfile.profile_photo_url || "",
        profile_photo_path: selectedProfile.profile_photo_path || "",
      };

      const batch = writeBatch(db);
      batch.update(doc(db, "profiles", selectedProfile.id), profileData);
      let savedBusinessId = selectedBusiness?.id || "";
      if (selectedProfile.role === "seller" && selectedBusiness) {
        const businessData = {
          seller_id: selectedProfile.id,
          business_name: selectedBusiness.business_name.trim(),
          owner_name: selectedBusiness.owner_name?.trim() || "",
          email: selectedProfile.email,
          mobile: selectedBusiness.mobile?.trim() || "",
          whatsapp: selectedBusiness.whatsapp?.trim() || "",
          city: selectedBusiness.city?.trim() || "",
          description: selectedBusiness.description?.trim() || "",
          categories: categoryList(categoryText(selectedBusiness.categories)),
          products: selectedBusiness.products,
          verification_status: selectedBusiness.verification_status || "pending",
          trust_tag: selectedBusiness.trust_tag === true,
          business_photo_url: selectedBusiness.business_photo_url || "",
          business_photo_path: selectedBusiness.business_photo_path || "",
          updated_at: new Date().toISOString(),
        };

        if (selectedBusiness.id) {
          batch.update(doc(db, "businesses", selectedBusiness.id), businessData);
        } else {
          const businessRef = doc(collection(db, "businesses"));
          savedBusinessId = businessRef.id;
          batch.set(businessRef, {
            ...businessData,
            verification_status: "pending",
            created_at: new Date().toISOString(),
          });
        }
      }
      await batch.commit();

      const savedProfile = { ...selectedProfile, ...profileData, gst_number: gstNumber };
      setSelectedProfile(savedProfile);
      setProfiles((current) => current.map((item) => item.id === savedProfile.id ? savedProfile : item));
      if (selectedProfile.role === "seller" && selectedBusiness) {
        const savedBusiness: AdminBusiness = {
          ...selectedBusiness,
          id: savedBusinessId,
          business_name: selectedBusiness.business_name.trim(),
          categories: categoryList(categoryText(selectedBusiness.categories)),
          verification_status: selectedBusiness.verification_status || "pending",
          trust_tag: selectedBusiness.trust_tag === true,
        };
        setSelectedBusiness(savedBusiness);
        setBusinesses((current) => {
          const exists = current.some((item) => item.id === savedBusinessId);
          return exists
            ? current.map((item) => item.id === savedBusinessId ? savedBusiness : item)
            : [...current, savedBusiness];
        });
      }
      setNotice("Profile aur business details save ho gayi hain.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Profile save nahi ho payi.");
    } finally {
      setSaving(false);
    }
  }

  function editProduct(product: AdminProduct) {
    setEditingProductId(product.id);
    setProductForm({
      name: product.name || "",
      description: product.description || "",
      price: String(product.price ?? ""),
      wholesalePrice: String(product.wholesalePrice ?? ""),
      moq: String(product.moq ?? "1"),
      moqUnit: product.moqUnit || "unit",
      category: product.category || "",
      salesType: product.salesType || "both",
      deliveryTime: product.deliveryTime || "",
      imageUrl: product.imageUrl || "",
      imagePath: product.imagePath || "",
    });
  }

  function addOrUpdateProduct() {
    if (!selectedBusiness || !selectedProfile || !productForm.name.trim()) {
      setError("Product ya service ka naam enter karein.");
      return;
    }
    if (!Number.isInteger(Number(productForm.moq)) || Number(productForm.moq) < 1 || !productForm.moqUnit.trim()) {
      setError("MOQ 1 ya usse zyada poori quantity aur unit ke saath enter karein.");
      return;
    }

    const product: AdminProduct = {
      ...productForm,
      id: editingProductId || crypto.randomUUID(),
      name: productForm.name.trim(),
      moq: Number(productForm.moq),
      moqUnit: productForm.moqUnit.trim(),
    };
    const nextProducts = editingProductId
      ? selectedBusiness.products.map((item) => item.id === editingProductId ? product : item)
      : [...selectedBusiness.products, product];
    updateBusiness("products", nextProducts);
    setProductForm(emptyProduct);
    setEditingProductId(null);
    setError("");
    setNotice("Product list update hui. Changes ko seller profile mein save karna na bhoolein.");
  }

  async function handleProductImage(file?: File) {
    if (!file || !selectedProfile) return;
    setSaving(true);
    setError("");
    try {
      const image = await uploadImage(selectedProfile.id, "product-images", file, setUploadProgress);
      setProductForm((current) => ({ ...current, imageUrl: image.url, imagePath: image.path }));
      setNotice("Product image upload ho gayi. Product add/update karein aur profile save karein.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Product image upload nahi ho payi.");
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  }

  async function handleAccountImage(file: File | undefined, folder: ImageFolder) {
    if (!file || !selectedProfile || (folder !== "profile-images" && folder !== "business-images")) return;
    setSaving(true);
    setError("");
    try {
      const image = await uploadImage(selectedProfile.id, folder, file, setUploadProgress);
      if (folder === "profile-images") {
        setSelectedProfile((current) => current
          ? { ...current, profile_photo_url: image.url, profile_photo_path: image.path }
          : current);
      } else {
        setSelectedBusiness((current) => current
          ? { ...current, business_photo_url: image.url, business_photo_path: image.path }
          : current);
      }
      setNotice("Photo upload ho gayi. Profile save karna na bhoolein.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Photo upload nahi ho payi.");
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  }

  async function addInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProfile || selectedProfile.role !== "seller" || !invoiceFile) {
      setError("Seller select karke invoice PDF choose karein.");
      return;
    }
    if (!invoiceNumber.trim() || !Number.isFinite(Number(invoiceAmount)) || Number(invoiceAmount) < 0) {
      setError("Invoice number aur valid amount enter karein.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    let uploadedPath = "";
    try {
      const uploaded = await uploadInvoice(selectedProfile.id, invoiceFile, setUploadProgress);
      uploadedPath = uploaded.path;
      const result = await client.from("invoices").insert({
        seller_id: selectedProfile.id,
        invoice_number: invoiceNumber.trim(),
        amount: Number(invoiceAmount),
        description: invoiceDescription.trim(),
        file_name: uploaded.fileName,
        file_url: uploaded.url,
        file_path: uploaded.path,
        issued_at: new Date().toISOString(),
        uploaded_by: (await client.auth.getUser()).data?.user?.id || "",
      });
      if (result.error) throw result.error;
      setInvoices((current) => [...(result.data || []), ...current]);
      setInvoiceNumber("");
      setInvoiceAmount("");
      setInvoiceDescription("");
      setInvoiceFile(null);
      setNotice("Invoice seller ke account mein add ho gayi.");
    } catch (invoiceError) {
      const message = invoiceError instanceof Error ? invoiceError.message : "Invoice upload nahi ho payi.";
      if (uploadedPath) {
        try {
          await deleteUploadedInvoice(uploadedPath);
        } catch (cleanupError) {
          const cleanupMessage = cleanupError instanceof Error ? cleanupError.message : "Cleanup failed";
          setError(`${message} PDF upload ho gayi thi, lekin cleanup nahi ho paya: ${cleanupMessage}`);
          return;
        }
      }
      setError(message);
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  }

  function editPlan(plan: SubscriptionPlan) {
    setEditingPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      description: plan.description || "",
      price: String(plan.price),
      billing_period: plan.billing_period,
      payment_url: plan.payment_url || "",
      is_active: plan.is_active,
    });
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!planForm.name.trim() || !Number.isFinite(Number(planForm.price)) || Number(planForm.price) <= 0) {
      setError("Plan name aur zero se zyada price enter karein.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: planForm.name.trim(),
        description: planForm.description.trim(),
        price: Number(planForm.price),
        billing_period: planForm.billing_period,
        payment_url: planForm.payment_url.trim() || null,
        is_active: planForm.is_active,
      };
      if (editingPlanId) {
        const result = await client.from("subscription_plans").update(payload).eq("id", editingPlanId);
        if (result.error) throw result.error;
        setNotice("Plan update ho gaya.");
      } else {
        const sort_order = plans.reduce((highest, plan) => Math.max(highest, plan.sort_order || 0), 0) + 1;
        const result = await client.from("subscription_plans").insert({ ...payload, sort_order });
        if (result.error) throw result.error;
        setNotice("Naya plan add ho gaya.");
      }
      setPlanForm(emptyPlan);
      setEditingPlanId(null);
      await loadDashboard(false);
    } catch (planError) {
      setError(planError instanceof Error ? planError.message : "Plan save nahi ho paya.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePlan(plan: SubscriptionPlan) {
    setSaving(true);
    setError("");
    try {
      const result = await client.from("subscription_plans")
        .update({ is_active: !plan.is_active })
        .eq("id", plan.id);
      if (result.error) throw result.error;
      setPlans((current) => current.map((item) => item.id === plan.id ? { ...item, is_active: !plan.is_active } : item));
      setNotice(`Plan ${plan.is_active ? "inactive" : "active"} kar diya.`);
    } catch (planError) {
      setError(planError instanceof Error ? planError.message : "Plan status update nahi hua.");
    } finally {
      setSaving(false);
    }
  }

  async function assignPlan() {
    if (!selectedProfile || selectedProfile.role !== "seller" || !planToAssign) {
      setError("Seller aur plan select karein.");
      return;
    }
    const plan = plans.find((item) => item.id === planToAssign);
    if (!plan || !plan.is_active) {
      setError("Active plan select karein.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + planDurationDays(plan.billing_period) * 86400000);
      const batch = writeBatch(db);
      subscriptions
        .filter((subscription) => subscription.seller_id === selectedProfile.id && subscription.status === "active")
        .forEach((subscription) => {
          batch.update(doc(db, "subscriptions", subscription.id), {
            status: "superseded",
            superseded_at: now.toISOString(),
          });
        });

      const subscriptionRef = doc(collection(db, "subscriptions"));
      batch.set(subscriptionRef, {
        seller_id: selectedProfile.id,
        plan_id: plan.id,
        status: "active",
        starts_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        approved_by: (await client.auth.getUser()).data?.user?.id || "",
      });
      batch.update(doc(db, "profiles", selectedProfile.id), { subscription_status: "paid" });
      await batch.commit();

      const newSubscription: Subscription = {
        id: subscriptionRef.id,
        seller_id: selectedProfile.id,
        plan_id: plan.id,
        status: "active",
        starts_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      };
      setSubscriptions((current) => [
        ...current.map((item) => item.seller_id === selectedProfile.id && item.status === "active"
          ? { ...item, status: "superseded" }
          : item),
        newSubscription,
      ]);
      setSelectedProfile((current) => current ? { ...current, subscription_status: "paid" } : current);
      setProfiles((current) => current.map((item) => item.id === selectedProfile.id
        ? { ...item, subscription_status: "paid" }
        : item));
      setNotice(`${plan.name} seller account par activate ho gaya. Payment admin ne manually confirm kiya hai.`);
    } catch (assignmentError) {
      setError(assignmentError instanceof Error ? assignmentError.message : "Plan assign/upgrade nahi ho paya.");
    } finally {
      setSaving(false);
    }
  }

  async function decidePayment(payment: PaymentRecord, approved: boolean) {
    setSaving(true);
    setError("");
    try {
      const plan = plans.find((item) => item.id === payment.plan_id);
      if (approved && !plan) throw new Error("Payment ka paid plan nahi mila.");

      const now = new Date();
      const batch = writeBatch(db);
      batch.update(doc(db, "payment_records", payment.id), {
        status: approved ? "verified" : "rejected",
        verified_at: now.toISOString(),
      });
      if (approved && plan) {
        const expiresAt = new Date(now.getTime() + planDurationDays(plan.billing_period) * 86400000);
        subscriptions
          .filter((subscription) => subscription.seller_id === payment.seller_id && subscription.status === "active")
          .forEach((subscription) => {
            batch.update(doc(db, "subscriptions", subscription.id), {
              status: "superseded",
              superseded_at: now.toISOString(),
            });
          });
        const subscriptionRef = doc(collection(db, "subscriptions"));
        batch.set(subscriptionRef, {
          seller_id: payment.seller_id,
          plan_id: payment.plan_id,
          status: "active",
          starts_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
          payment_reference: payment.payment_reference,
          approved_by: (await client.auth.getUser()).data?.user?.id || "",
        });
        batch.update(doc(db, "profiles", payment.seller_id), { subscription_status: "paid" });
      }
      await batch.commit();
      setNotice(approved ? "Payment verify karke plan activate kar diya." : "Payment reject kar diya.");
      await loadDashboard(false);
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Payment status update nahi hua.");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    const { error: logoutError } = await client.auth.signOut();
    if (logoutError) {
      setError(logoutError.message);
      return;
    }
    router.replace("/login");
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-slate-600">Admin dashboard load ho raha hai...</main>;
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Grow Digital India Pro</p>
            <h1 className="mt-1 text-2xl font-bold">Admin Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">Accounts, businesses, invoices aur paid plans manage karein.</p>
          </div>
          <button type="button" onClick={logout} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 font-semibold hover:bg-slate-50">
            <LogOut size={16} /> Logout
          </button>
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

        <section className="grid gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
          <aside className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Buyer / seller search</h2>
            <p className="mt-1 text-sm text-slate-500">Email, phone number ya GSTIN se search karein.</p>
            <label className="mt-4 flex items-center gap-2 rounded-xl border border-slate-300 px-3">
              <Search size={18} className="shrink-0 text-slate-400" />
              <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Email, phone, GSTIN..." className="h-11 min-w-0 flex-1 border-0 text-sm text-slate-900 outline-none" />
            </label>
            <div className="mt-4 max-h-[34rem] space-y-2 overflow-y-auto">
              {matchingProfiles.map((profile) => {
                const business = businesses.find((item) => item.seller_id === profile.id);
                const active = selectedProfile?.id === profile.id;
                return (
                  <button type="button" key={profile.id} onClick={() => { void selectProfile(profile); }} className={`w-full rounded-xl border p-3 text-left ${active ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
                    <span className="flex items-center justify-between gap-2">
                      <strong className="truncate text-sm">{business?.business_name || profile.business_name || profile.full_name || profile.email}</strong>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase">{profile.role}</span>
                    </span>
                    <span className="mt-1 block truncate text-xs text-slate-500">{profile.email} · {profile.mobile || business?.mobile || "No phone"}</span>
                    {profile.gst_number && <span className="mt-1 block text-xs text-slate-500">GSTIN: {profile.gst_number}</span>}
                  </button>
                );
              })}
              {searchText.trim() && matchingProfiles.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Is search se koi buyer/seller nahi mila.</p>}
              {!searchText.trim() && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Account dhoondhne ke liye email, phone ya GSTIN type karein.</p>}
            </div>
          </aside>

          <div className="space-y-6">
            {selectedProfile ? (
              <>
                <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl bg-blue-50 p-3 text-blue-700"><Building2 /></span>
                      <div>
                        <h2 className="text-xl font-bold">{selectedProfile.role === "seller" ? "Seller profile & business" : "Buyer profile"}</h2>
                        <p className="text-sm text-slate-500">{selectedProfile.email} · {selectedProfile.role}</p>
                      </div>
                    </div>
                    <label className="text-sm font-semibold">Account status
                      <select value={selectedProfile.account_status || "active"} onChange={(event) => updateProfile("account_status", event.target.value)} className="ml-2 rounded-lg border border-slate-300 bg-white px-3 py-2">
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-1 text-sm font-semibold">Account name
                      <input value={selectedProfile.role === "seller" ? selectedBusiness?.owner_name || "" : selectedProfile.full_name || ""} onChange={(event) => selectedProfile.role === "seller" ? updateBusiness("owner_name", event.target.value) : updateProfile("full_name", event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                    </label>
                    <label className="grid gap-1 text-sm font-semibold">Login email <span className="text-xs font-normal text-slate-500">Email login is not changed here.</span>
                      <input value={selectedProfile.email} readOnly className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal text-slate-500" />
                    </label>
                    <label className="grid gap-1 text-sm font-semibold">Phone number
                      <input value={selectedProfile.role === "seller" ? selectedBusiness?.mobile || "" : selectedProfile.mobile || ""} onChange={(event) => selectedProfile.role === "seller" ? updateBusiness("mobile", event.target.value) : updateProfile("mobile", event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                    </label>
                    <label className="grid gap-1 text-sm font-semibold">Profile photo
                      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { void handleAccountImage(event.target.files?.[0], "profile-images"); event.target.value = ""; }} className="rounded-lg border px-3 py-2 font-normal" />
                      {selectedProfile.profile_photo_url && <img src={selectedProfile.profile_photo_url} alt="Profile preview" className="h-14 w-14 rounded-full object-cover" />}
                    </label>
                    {selectedProfile.role === "seller" && (
                      <>
                        <label className="grid gap-1 text-sm font-semibold">Business name
                          <input value={selectedBusiness?.business_name || ""} onChange={(event) => updateBusiness("business_name", event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">WhatsApp
                          <input value={selectedBusiness?.whatsapp || ""} onChange={(event) => updateBusiness("whatsapp", event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Business city
                          <input value={selectedBusiness?.city || ""} onChange={(event) => updateBusiness("city", event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">GSTIN
                          <input maxLength={15} value={selectedProfile.gst_number || ""} onChange={(event) => updateProfile("gst_number", event.target.value.toUpperCase())} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal uppercase" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Categories (comma-separated)
                          <input value={categoryText(selectedBusiness?.categories)} onChange={(event) => updateBusiness("categories", categoryList(event.target.value))} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Business description
                          <textarea rows={3} value={selectedBusiness?.description || ""} onChange={(event) => updateBusiness("description", event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Business photo / logo
                          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { void handleAccountImage(event.target.files?.[0], "business-images"); event.target.value = ""; }} className="rounded-lg border px-3 py-2 font-normal" />
                          {selectedBusiness?.business_photo_url && <img src={selectedBusiness.business_photo_url} alt="Business preview" className="h-16 w-16 rounded-lg object-cover" />}
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Verification tag
                          <select value={selectedBusiness?.verification_status || "pending"} onChange={(event) => updateBusiness("verification_status", event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal">
                            <option value="pending">Pending / Listed</option>
                            <option value="approved">Verified</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </label>
                        <label className="flex items-center gap-3 self-end rounded-lg border border-slate-200 p-3 text-sm font-semibold">
                          <input type="checkbox" checked={selectedBusiness?.trust_tag === true} onChange={(event) => updateBusiness("trust_tag", event.target.checked)} className="h-4 w-4 accent-emerald-700" />
                          <ShieldCheck size={18} className="text-emerald-700" /> Show Trust tag
                        </label>
                      </>
                    )}
                  </div>
                  <button type="button" disabled={saving} onClick={() => { void saveSelectedProfile(); }} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-60">
                    <Save size={16} /> {saving ? "Saving..." : "Save profile & business"}
                  </button>
                </section>

                {selectedProfile.role === "seller" && selectedBusiness && (
                  <>
                    <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
                      <div className="mb-5 flex items-center gap-3">
                        <span className="rounded-xl bg-amber-50 p-3 text-amber-700"><PackagePlus /></span>
                        <div><h2 className="text-xl font-bold">Manage seller products</h2><p className="text-sm text-slate-500">Changes are saved with the seller profile.</p></div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm font-semibold">Product / service name
                          <input value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Category
                          <input value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Retail price
                          <input type="number" min="0" step="0.01" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Wholesale price
                          <input type="number" min="0" step="0.01" value={productForm.wholesalePrice} onChange={(event) => setProductForm({ ...productForm, wholesalePrice: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">MOQ
                          <input type="number" min="1" step="1" value={productForm.moq} onChange={(event) => setProductForm({ ...productForm, moq: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">MOQ unit
                          <input value={productForm.moqUnit} onChange={(event) => setProductForm({ ...productForm, moqUnit: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Sell to
                          <select value={productForm.salesType} onChange={(event) => setProductForm({ ...productForm, salesType: event.target.value as ProductForm["salesType"] })} className="rounded-lg border bg-white px-3 py-2.5 font-normal">
                            <option value="both">B2B & B2C</option><option value="b2b">B2B</option><option value="b2c">B2C</option>
                          </select>
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Delivery / service time
                          <input value={productForm.deliveryTime} onChange={(event) => setProductForm({ ...productForm, deliveryTime: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Description
                          <textarea rows={2} value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Product image (PDF not supported; JPG/PNG/WebP, max 5 MB)
                          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { void handleProductImage(event.target.files?.[0]); event.target.value = ""; }} className="rounded-lg border px-3 py-2 font-normal" />
                          {uploadProgress > 0 && <span className="text-xs font-normal text-blue-700">Uploading {uploadProgress}%</span>}
                          {productForm.imageUrl && <img src={productForm.imageUrl} alt="Product preview" className="h-16 w-16 rounded-lg object-cover" />}
                        </label>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" disabled={saving} onClick={addOrUpdateProduct} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">
                          {editingProductId ? <Pencil size={15} /> : <Plus size={15} />}{editingProductId ? "Update product" : "Add product"}
                        </button>
                        {editingProductId && <button type="button" onClick={() => { setEditingProductId(null); setProductForm(emptyProduct); }} className="rounded-lg border px-4 py-2.5 text-sm font-semibold">Cancel edit</button>}
                      </div>
                      <div className="mt-4 divide-y divide-slate-100">
                        {selectedBusiness.products.map((product) => (
                          <div key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="flex items-center gap-3">
                              {product.imageUrl && <img src={product.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" />}
                              <div><p className="font-semibold">{product.name}</p><p className="text-xs text-slate-500">{product.category || "No category"} · MOQ {product.moq || 1} {product.moqUnit || "unit"} · {product.price ? `₹${product.price}` : "Ask price"}</p></div>
                            </div>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => editProduct(product)} aria-label={`Edit ${product.name}`} className="rounded-lg border p-2 text-blue-700"><Pencil size={15} /></button>
                              <button type="button" onClick={() => {
                                if (window.confirm(`Remove ${product.name} from this seller?`)) {
                                  updateBusiness("products", selectedBusiness.products.filter((item) => item.id !== product.id));
                                }
                              }} aria-label={`Remove ${product.name}`} className="rounded-lg border p-2 text-red-600"><Trash2 size={15} /></button>
                            </div>
                          </div>
                        ))}
                        {!selectedBusiness.products.length && <p className="py-4 text-sm text-slate-500">Is seller ka catalogue abhi empty hai.</p>}
                      </div>
                    </section>

                    <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
                      <div className="mb-4 flex items-center gap-3">
                        <span className="rounded-xl bg-violet-50 p-3 text-violet-700"><FileText /></span>
                        <div><h2 className="text-xl font-bold">Seller invoices</h2><p className="text-sm text-slate-500">Admin PDF invoice seller ke My Profile mein add karega.</p></div>
                      </div>
                      <form onSubmit={addInvoice} className="grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm font-semibold">Invoice number
                          <input required value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">Amount (INR)
                          <input required type="number" min="0" step="0.01" value={invoiceAmount} onChange={(event) => setInvoiceAmount(event.target.value)} className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Invoice note
                          <input value={invoiceDescription} onChange={(event) => setInvoiceDescription(event.target.value)} placeholder="Plan / product / service details" className="rounded-lg border px-3 py-2.5 font-normal" />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Invoice PDF (max 15 MB)
                          <input required type="file" accept="application/pdf,.pdf" onChange={(event) => setInvoiceFile(event.target.files?.[0] || null)} className="rounded-lg border px-3 py-2 font-normal" />
                        </label>
                        <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-3 font-bold text-white disabled:opacity-60 sm:col-span-2">
                          <Upload size={16} /> {saving ? `Uploading ${uploadProgress}%...` : "Upload invoice to seller"}
                        </button>
                      </form>
                      <div className="mt-5 divide-y divide-slate-100">
                        {invoices.map((invoice) => (
                          <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div><p className="font-semibold">{invoice.invoice_number} · ₹{Number(invoice.amount).toLocaleString("en-IN")}</p><p className="text-xs text-slate-500">{invoice.description || invoice.file_name} · {new Date(invoice.issued_at).toLocaleDateString("en-IN")}</p></div>
                            <a href={invoice.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold text-blue-700"><Download size={15} /> Open PDF</a>
                          </div>
                        ))}
                        {!invoices.length && <p className="py-4 text-sm text-slate-500">Is seller ke account mein abhi invoice nahi hai.</p>}
                      </div>
                    </section>

                    <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
                      <div className="mb-4">
                        <h2 className="text-xl font-bold">Assign / upgrade paid plan</h2>
                        <p className="mt-1 text-sm text-slate-500">Naya plan active karne par current active plan supersede ho jayega. Payment admin manually confirm kare.</p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <select value={planToAssign} onChange={(event) => setPlanToAssign(event.target.value)} className="min-w-60 rounded-lg border bg-white px-3 py-2.5">
                          <option value="">Select an active plan</option>
                          {plans.filter((plan) => plan.is_active).map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · ₹{Number(plan.price).toLocaleString("en-IN")}</option>)}
                        </select>
                        <button type="button" disabled={saving || !planToAssign} onClick={() => { void assignPlan(); }} className="rounded-lg bg-emerald-700 px-4 py-2.5 font-bold text-white disabled:opacity-50">Activate / upgrade plan</button>
                      </div>
                      <div className="mt-4 space-y-2">
                        {subscriptions.filter((item) => item.seller_id === selectedProfile.id).map((subscription) => (
                          <p key={subscription.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                            {plans.find((plan) => plan.id === subscription.plan_id)?.name || "Plan"} · <b className="capitalize">{subscription.status}</b>
                            {subscription.expires_at && ` · Expires ${new Date(subscription.expires_at).toLocaleDateString("en-IN")}`}
                          </p>
                        ))}
                      </div>
                    </section>
                  </>
                )}
              </>
            ) : (
              <section className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <div><Search className="mx-auto text-slate-400" size={30} /><h2 className="mt-3 text-lg font-bold">Select a buyer or seller</h2><p className="mt-1 text-sm text-slate-500">Search with email, phone number or GSTIN.</p></div>
              </section>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-xl font-bold">Subscription plans</h2><p className="mt-1 text-sm text-slate-500">Add plans, edit prices and payment links, or temporarily deactivate a plan.</p></div>
            <button type="button" onClick={() => { setPlanForm(emptyPlan); setEditingPlanId(null); }} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 font-semibold"><Plus size={16} /> New plan</button>
          </div>
          <form onSubmit={savePlan} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <input required placeholder="Plan name" value={planForm.name} onChange={(event) => setPlanForm({ ...planForm, name: event.target.value })} className="rounded-lg border px-3 py-2.5" />
            <input required type="number" min="1" step="0.01" placeholder="Price (INR)" value={planForm.price} onChange={(event) => setPlanForm({ ...planForm, price: event.target.value })} className="rounded-lg border px-3 py-2.5" />
            <select value={planForm.billing_period} onChange={(event) => setPlanForm({ ...planForm, billing_period: event.target.value })} className="rounded-lg border bg-white px-3 py-2.5">
              <option value="month">Monthly</option><option value="year">Yearly</option><option value="2_year">2 Years</option><option value="3_year">3 Years</option>
            </select>
            <input placeholder="HTTPS payment link (optional)" value={planForm.payment_url} onChange={(event) => setPlanForm({ ...planForm, payment_url: event.target.value })} className="rounded-lg border px-3 py-2.5" />
            <textarea placeholder="Plan details / benefits" value={planForm.description} onChange={(event) => setPlanForm({ ...planForm, description: event.target.value })} className="rounded-lg border px-3 py-2.5 sm:col-span-2" />
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={planForm.is_active} onChange={(event) => setPlanForm({ ...planForm, is_active: event.target.checked })} className="h-4 w-4 accent-blue-700" /> Active and visible to sellers</label>
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 font-bold text-white disabled:opacity-60">
              <Save size={16} /> {saving ? "Saving..." : editingPlanId ? "Save plan changes" : "Add plan"}
            </button>
          </form>
          <div className="mt-4 divide-y divide-slate-100">
            {plans.map((plan) => (
              <div key={plan.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div><p className="font-bold">{plan.name} · ₹{Number(plan.price).toLocaleString("en-IN")} / {plan.billing_period}</p><p className="text-xs text-slate-500">{plan.is_active ? "Active" : "Inactive"} · {plan.description || "No description"}{plan.payment_url ? ` · ${plan.payment_url}` : ""}</p></div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => editPlan(plan)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold"><Pencil size={14} /> Edit</button>
                  <button type="button" disabled={saving} onClick={() => { void togglePlan(plan); }} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50">{plan.is_active ? "Deactivate" : "Activate"}</button>
                </div>
              </div>
            ))}
            {!plans.length && <p className="py-4 text-sm text-slate-500">Abhi koi paid plan nahi hai.</p>}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-4 flex items-center gap-3"><span className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><CheckCircle2 /></span><div><h2 className="text-xl font-bold">Payment verification queue</h2><p className="text-sm text-slate-500">Payment verify karne par seller ka active plan update hota hai.</p></div></div>
          {payments.map((payment) => (
            <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
              <div><b>{payment.subscription_plans?.name || plans.find((plan) => plan.id === payment.plan_id)?.name || "Plan payment"}</b><p className="text-xs text-slate-500">Seller: {profiles.find((item) => item.id === payment.seller_id)?.email || payment.seller_id} · ₹{payment.amount} · Ref: {payment.payment_reference} · {payment.status}</p></div>
              {payment.status === "pending" && <div className="flex gap-2"><button type="button" disabled={saving} onClick={() => { void decidePayment(payment, true); }} className="rounded bg-emerald-700 px-3 py-2 text-xs font-bold text-white">Verify & activate</button><button type="button" disabled={saving} onClick={() => { void decidePayment(payment, false); }} className="rounded bg-red-700 px-3 py-2 text-xs font-bold text-white">Reject</button></div>}
            </div>
          ))}
          {!payments.length && <p className="text-sm text-slate-500">No payment records.</p>}
        </section>

        <p className="pb-4 text-center text-xs text-slate-400"><BadgeCheck className="mr-1 inline" size={14} />Admin updates are recorded in Firebase. Do not share account passwords.</p>
      </div>
    </main>
  );
}
