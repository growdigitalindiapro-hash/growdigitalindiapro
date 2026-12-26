import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { storage } from "./config";

export type ImageFolder = "profile-images" | "business-images" | "product-images";

export async function uploadImage(
  ownerId: string,
  folder: ImageFolder,
  file: File,
  onProgress: (progress: number) => void,
) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("JPG, PNG ya WebP format ki image upload karein.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image 5 MB se chhoti honi chahiye.");
  }

  const imageRef = ref(storage, `${folder}/${ownerId}/${crypto.randomUUID()}`);
  const uploadTask = uploadBytesResumable(imageRef, file, { contentType: file.type });
  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)),
      reject,
      resolve,
    );
  });

  return {
    url: await getDownloadURL(uploadTask.snapshot.ref),
    path: imageRef.fullPath,
  };
}

export async function uploadInvoice(
  sellerId: string,
  file: File,
  onProgress: (progress: number) => void,
) {
  if (file.type !== "application/pdf") {
    throw new Error("Invoice ke liye PDF file upload karein.");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Invoice PDF 15 MB se chhoti honi chahiye.");
  }

  const invoiceRef = ref(storage, `seller-invoices/${sellerId}/${crypto.randomUUID()}.pdf`);
  const uploadTask = uploadBytesResumable(invoiceRef, file, { contentType: file.type });
  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)),
      reject,
      resolve,
    );
  });

  return {
    url: await getDownloadURL(uploadTask.snapshot.ref),
    path: invoiceRef.fullPath,
    fileName: file.name,
  };
}

export async function deleteUploadedInvoice(path: string) {
  await deleteObject(ref(storage, path));
}
