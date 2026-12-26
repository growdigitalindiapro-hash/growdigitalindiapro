// Firebase compatibility client for Grow Digital India Pro.
// Keeps existing Supabase-style page calls working with Firebase Auth + Firestore.

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile,
  onAuthStateChanged,
  type User,
} from "firebase/auth";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
  documentId,
  type QueryConstraint,
} from "firebase/firestore";

// IMPORTANT: config.ts must be in this same lib/firebase folder.
import { auth, db } from "./config";

async function profileFor(user: User) {
  const snapshot = await getDoc(doc(db, "profiles", user.uid));
  return snapshot.exists() ? snapshot.data() : {};
}

function userShape(user: User, metadata: any = {}) {
  return {
    id: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    user_metadata: metadata,
  };
}

class QueryBuilder {
  table: string;
  filters: any[] = [];
  sort: any = null;
  max: number | undefined;
  operation: "select" | "insert" | "update" | "delete" = "select";
  payload: any;

  constructor(table: string) {
    this.table = table;
  }

  select(_fields?: string) {
    this.operation = "select";
    return this;
  }

  eq(field: string, value: any) {
    this.filters.push(
      where(field === "id" ? documentId() : field, "==", value)
    );
    return this;
  }

  order(field: string, options: any = {}) {
    this.sort = orderBy(
      field,
      options.ascending === false ? "desc" : "asc"
    );
    return this;
  }

  limit(count: number) {
    this.max = count;
    return this;
  }

  insert(data: any) {
    this.operation = "insert";
    this.payload = data;
    return this.execute();
  }

  update(data: any) {
    this.operation = "update";
    this.payload = data;
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  async single() {
    const result: any = await this.execute();
    return {
      data: Array.isArray(result.data) ? result.data[0] || null : result.data,
      error: result.error,
    };
  }

  async maybeSingle() {
    return this.single();
  }

  then(resolve: any, reject: any) {
    return this.execute().then(resolve, reject);
  }

  async execute(): Promise<any> {
    try {
      const firestoreCollection = collection(db, this.table);

      if (this.operation === "insert") {
        const rows = Array.isArray(this.payload)
          ? this.payload
          : [this.payload];
        const inserted = [];

        for (const row of rows) {
          const data = {
            ...row,
            created_at: row.created_at || new Date().toISOString(),
          };
          const reference = await addDoc(firestoreCollection, data);
          inserted.push({ id: reference.id, ...data });
        }

        return { data: inserted, error: null };
      }

      const constraints: QueryConstraint[] = [...this.filters];
      if (this.sort) constraints.push(this.sort);
      if (this.max) constraints.push(firestoreLimit(this.max));

      const snapshot = await getDocs(
        query(firestoreCollection, ...constraints)
      );
      const rows = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));

      if (this.operation === "update" || this.operation === "delete") {
        for (const row of rows) {
          const reference = doc(db, this.table, row.id);
          if (this.operation === "delete") {
            await deleteDoc(reference);
          } else {
            await updateDoc(reference, this.payload);
          }
        }
        return { data: null, error: null };
      }

      return { data: rows, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: { message: error?.message || "Firebase request failed" },
      };
    }
  }
}

export function createClient() {
  return {
    auth: {
      async getUser() {
        const user = auth.currentUser;
        if (!user) return { data: { user: null }, error: null };

        const metadata = await profileFor(user);
        return {
          data: { user: userShape(user, metadata) },
          error: null,
        };
      },

      async signUp(args: any) {
        try {
          const credential = await createUserWithEmailAndPassword(
            auth,
            args.email,
            args.password
          );

          const metadata = args.options?.data || { role: "buyer" };
          const profile = {
            ...metadata,
            email: credential.user.email,
            role: metadata.role || "buyer",
            account_status: "active",
            subscription_status: "free",
            created_at: new Date().toISOString(),
          };

          await setDoc(
            doc(db, "profiles", credential.user.uid),
            profile
          );

          if (profile.role === "seller") {
            await setDoc(doc(db, "businesses", credential.user.uid), {
              seller_id: credential.user.uid,
              business_name: profile.business_name || "",
              owner_name: profile.owner_name || profile.full_name || "",
              email: profile.email || "",
              mobile: profile.mobile || "",
              city: profile.city || "",
              description: profile.description || "",
              categories: profile.categories || [],
              products: [],
              verification_status: "pending",
              created_at: profile.created_at,
            });
          }

          await updateProfile(credential.user, {
            displayName:
              metadata.full_name || metadata.owner_name || "",
          });

          await sendEmailVerification(credential.user);

          return {
            data: {
              user: userShape(credential.user, profile),
              session: null,
            },
            error: null,
          };
        } catch (error: any) {
          return {
            data: { user: null, session: null },
            error: { message: error?.message || "Registration failed" },
          };
        }
      },

      async signInWithPassword(args: any) {
        try {
          const credential = await signInWithEmailAndPassword(
            auth,
            args.email,
            args.password
          );

          const metadata = await profileFor(credential.user);
          return {
            data: {
              user: userShape(credential.user, metadata),
              session: { user: userShape(credential.user, metadata) },
            },
            error: null,
          };
        } catch (error: any) {
          return {
            data: { user: null, session: null },
            error: { message: error?.message || "Login failed" },
          };
        }
      },

      async signOut() {
        try {
          await firebaseSignOut(auth);
          return { error: null };
        } catch (error: any) {
          return {
            error: { message: error?.message || "Sign out failed" },
          };
        }
      },

      async updateUser(args: any) {
        try {
          const user = auth.currentUser;
          if (!user) throw new Error("Not logged in");

          if (args.password) await updatePassword(user, args.password);

          if (args.data) {
            await setDoc(
              doc(db, "profiles", user.uid),
              args.data,
              { merge: true }
            );
          }

          return {
            data: { user: userShape(user, await profileFor(user)) },
            error: null,
          };
        } catch (error: any) {
          return {
            error: { message: error?.message || "Profile update failed" },
          };
        }
      },

      async resetPasswordForEmail(email: string) {
        try {
          await sendPasswordResetEmail(auth, email);
          return { error: null };
        } catch (error: any) {
          return {
            error: { message: error?.message || "Password reset failed" },
          };
        }
      },

      onAuthStateChange(callback: any) {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
          if (!user) {
            callback("SIGNED_OUT", null);
            return;
          }

          const metadata = await profileFor(user);
          callback("SIGNED_IN", {
            user: userShape(user, metadata),
          });
        });

        return {
          data: {
            subscription: {
              unsubscribe,
            },
          },
        };
      },
    },

    from: (table: string) => new QueryBuilder(table),
  } as any;
}