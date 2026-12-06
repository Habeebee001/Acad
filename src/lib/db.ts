import { sellerCommission } from "./fee-policy";
// Turso/libSQL repository: indexed document tables with atomic request transactions.
import crypto from "crypto";
import { cleanDatabaseSetting } from "./database-config";
import { BUYER_SERVICE_FEE_RATE, BUYER_SERVICE_FEE_MIN } from "./pricing";
export { buyerServiceFee } from "./pricing";
import { refreshSellerLevel } from "./seller-levels";
import { AsyncLocalStorage } from "node:async_hooks";
import { createClient, type Client, type InStatement } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";

export type Role = "BUYER" | "SELLER" | "ADMIN";
export type OrderStatus =
  | "PENDING_PAYMENT" | "QUEUED" | "IN_PROGRESS" | "DELIVERED"
  | "REVISION_REQUESTED" | "COMPLETED" | "CANCELLED" | "DISPUTED" | "LATE";

export interface User {
  id: string; email: string; passwordHash: string; name: string; username: string;
  role: Role; isSuperAdmin?: boolean; avatar: string; bio: string; country: string; languages: string[];
  coverUsage?: { day: string; calls: number };
  guideUsage?: { day: string; calls: number };
  headline?: string; availability?: "AVAILABLE" | "LIMITED" | "UNAVAILABLE";
  portfolio?: { title: string; description: string; category: string; url: string }[];
  skills: string[]; sellerLevel: string; rating: number; ratingCount: number;
  balance: number; earnings: number; pendingClearance: number; isOnline: boolean;
  topRatedApprovedAt?: string | null; isVerified: boolean; suspended?: boolean; tokenVersion?: number; memberSince: string; createdAt: string; updatedAt: string;
}
export interface GigPackage { name: string; price: number; deliveryDays: number; revisions: number; features: string[] }
export interface GigExtra { name: string; price: number; days: number }
export interface Gig {
  id: string; sellerId: string; title: string; category: string; subcategory: string;
  discipline: string; institutionType: string; description: string; tags: string[];
  images: string[]; packages: GigPackage[]; extras: GigExtra[];
  faqs: { q: string; a: string }[]; requirements: string; status: string;
  publishKey?: string; publishFingerprint?: string; moderationHold?: boolean; views: number; ordersCount: number; rating: number; ratingCount: number;
  createdAt: string; updatedAt: string;
}
export interface Order {
  id: string; gigId: string; buyerId: string; sellerId: string;
  customOfferId?: string; customScope?: string; customDeliveryDays?: number; packageTier: number; packageName: string; price: number; extrasTotal: number;
  feePolicyVersion?: string; sellerCommissionRate?: number; sellerCommission?: number; buyerFeeRate?: number; buyerFeeMinimum?: number; serviceFee: number; total: number; status: OrderStatus; requirements: string;
  dueDate: string; deliveredAt: string | null; completedAt: string | null;
  revisionsUsed: number; revisionsAllowed: number; deliveryFiles: string[];
  deliveryNote: string; escrowStatus: string; autoCompleteAt: string | null;
  createdAt: string; updatedAt: string;
}
export interface Conversation {
  id: string; buyerId: string; sellerId: string; gigId: string | null; orderId: string | null;
  lastMessage: string; lastAt: string; unreadBuyer: number; unreadSeller: number; createdAt: string;
}
export interface Message {
  id: string; conversationId: string; senderId: string; receiverId: string;
  gigId: string | null; orderId: string | null; body: string; attachment: string;
  offerId?: string; isRead: boolean; createdAt: string;
}
export interface Review {
  id: string; orderId: string; gigId: string; buyerId: string; sellerId: string;
  rating: number; comment: string; createdAt: string;
}
export interface Transaction {
  id: string; userId: string; type: string; amount: number; balanceAfter: number;
  description: string; orderId: string | null; createdAt: string;
}
export interface Favorite { id: string; userId: string; gigId: string; createdAt: string }
export interface Dispute {
  id: string; orderId: string; raisedBy: string; reason: string; description: string;
  status: string; resolution: string; createdAt: string;
}
export interface Notification {
  id: string; userId: string; title: string; body: string; link: string;
  isRead: boolean; createdAt: string;
}

export interface DB {
  users: User[]; gigs: Gig[]; orders: Order[]; conversations: Conversation[];
  messages: Message[]; reviews: Review[]; transactions: Transaction[];
  favorites: Favorite[]; disputes: Dispute[]; notifications: Notification[];
}

export interface CustomOffer {
  id: string; requestId: string; conversationId: string; gigId: string; sellerId: string; buyerId: string;
  title: string; scope: string; price: number; deliveryDays: number; revisions: number;
  expiresAt: string; createdAt: string; updatedAt: string;
  status: "OPEN" | "ACCEPTED" | "DECLINED" | "WITHDRAWN" | "EXPIRED"; orderId: string | null;
}
export interface RecordEntry { id: string; [key: string]: any }
export const collections = ["users", "gigs", "orders", "conversations", "messages", "reviews", "transactions", "favorites", "disputes", "notifications", "authTokens", "uploads", "orderEvents", "reports", "auditLogs", "outbox", "paymentEvents", "paymentIntents", "withdrawals", "rateLimits", "offers"] as const;
export type Store = DB & { offers: CustomOffer[] } & Record<"authTokens" | "uploads" | "orderEvents" | "reports" | "auditLogs" | "outbox" | "paymentEvents" | "paymentIntents" | "withdrawals" | "rateLimits", RecordEntry[]>;
const context = new AsyncLocalStorage<{ db: Store; dirty: boolean; readOnly?: boolean }>();
let client: Client;
export function database() {
  if (!client) {
    if (process.env.NODE_ENV === "production" && !process.env.TURSO_DATABASE_URL && process.env.ACAD_DEMO !== "true") throw new Error("TURSO_DATABASE_URL is required");
    const url = cleanDatabaseSetting(process.env.TURSO_DATABASE_URL) || "file:data/acad.db";
    if (url.startsWith("file:")) fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
    client = createClient({ url, authToken: cleanDatabaseSetting(process.env.TURSO_AUTH_TOKEN) || undefined });
  }
  return client;
}
let initialized: Promise<void> | undefined;
export function migrate() {
  return initialized ||= (async () => {
    const folder = path.join(process.cwd(), "migrations");
    for (const file of fs.readdirSync(folder).filter(name => /^\d+.*\.sql$/.test(name)).sort()) {
      await database().executeMultiple(fs.readFileSync(path.join(folder, file), "utf8"));
    }
  })().catch(error => { initialized = undefined; throw error; });
}
export function loadDB(): Store {
  const ctx = context.getStore();
  if (!ctx) throw new Error("Database access must run inside withDatabase()");
  return ctx.db;
}
export function saveDB() { const ctx = context.getStore(); if (!ctx) throw new Error("No database context"); if (ctx.readOnly) throw new Error("Read-only database context"); ctx.dirty = true; }
export function resetDB() { const db = loadDB(); for (const table of collections) (db[table] as any[]) = []; saveDB(); }
export async function withDatabase<T>(fn: () => Promise<T>, options: { readOnly?: boolean; tables?: readonly (typeof collections[number])[] } = {}): Promise<T> {
  if (context.getStore()) return fn();
  await migrate();
  const tx = await database().transaction(options.readOnly ? "read" : "write");
  try {
    const db = Object.fromEntries(collections.map(table => [table, []])) as unknown as Store;
    const tables = options.readOnly ? options.tables || collections : collections;
    const before = new Map<string, Map<string, string>>();
    const results = await tx.batch(tables.map(table => `SELECT id, document FROM ${table}`));
    for (const [index, table] of tables.entries()) {
      const result = results[index];
      const entries = new Map(result.rows.map(row => [String(row.id), String(row.document)]));
      before.set(table, entries);
      (db[table] as any[]) = [...entries.values()].map(raw => JSON.parse(raw));
    }
    const ctx = { db, dirty: false, readOnly: options.readOnly };
    const result = await context.run(ctx, fn);
    if (ctx.dirty) {
      const statements: InStatement[] = [];
      for (const table of collections) {
        const old = before.get(table)!;
        for (const entry of db[table]) {
          const raw = JSON.stringify(entry);
          if (old.get(entry.id) !== raw) statements.push({ sql: `INSERT INTO ${table}(id, document) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET document=excluded.document`, args: [entry.id, raw] });
          old.delete(entry.id);
        }
        for (const id of old.keys()) statements.push({ sql: `DELETE FROM ${table} WHERE id=?`, args: [id] });
      }
      if (statements.length) await tx.batch(statements);
    }
    await tx.commit();
    return result;
  } catch (error) { await tx.rollback(); throw error; }
  finally { tx.close(); }
}

export const uid = () => crypto.randomUUID();
export const nowISO = () => new Date().toISOString();

// ---- Acad policy constants (see /policies) ----
export const POLICIES = {
  SELLER_FEE_RATE: 0.20,          // 20% platform fee deducted from seller on completion
  BUYER_SERVICE_FEE_RATE,   // 5% buyer service fee (min $2)
  BUYER_SERVICE_FEE_MIN,
  AUTO_COMPLETE_DAYS: 3,          // order auto-completes 3 days after delivery if buyer inactive
  CLEARANCE_DAYS: 14,             // seller funds clear 14 days after completion
  MAX_REVISIONS_DEFAULT: 2,
};


export function notify(db: DB, userId: string, title: string, body: string, link = "/dashboard") {
  const id = uid();
  db.notifications.unshift({ id, userId, title, body, link, isRead: false, createdAt: nowISO() });
  const user = db.users.find(x => x.id === userId);
  if (user && (db as Store).outbox) (db as Store).outbox.push({ id: uid(), key: id, to: user.email, subject: title, text: body, status: "PENDING", attempts: 0, createdAt: nowISO() });
}

export function addTransaction(db: DB, userId: string, type: string, amount: number, description: string, orderId: string | null = null) {
  const u = db.users.find((x) => x.id === userId);
  if (!u) return;
  u.balance = Math.round((u.balance + amount) * 100) / 100;
  db.transactions.unshift({ id: uid(), userId, type, amount, balanceAfter: u.balance, description, orderId, createdAt: nowISO() });
}

export function releaseEscrow(db: DB, order: Order) {
  if (db.transactions.some(x => x.orderId === order.id && ["PENDING_EARNING", "EARNING"].includes(x.type))) return;
  const sellerGross = order.price + order.extrasTotal;
  const fee = sellerCommission(order);
  const sellerNet = Math.round((sellerGross - fee) * 100) / 100;
  const seller = db.users.find((u) => u.id === order.sellerId);
  if (seller) {
    seller.pendingClearance = Math.round((seller.pendingClearance + sellerNet) * 100) / 100;
    seller.earnings = Math.round((seller.earnings + sellerNet) * 100) / 100;
    db.transactions.unshift({ id: uid(), userId: seller.id, type: "PENDING_EARNING", amount: sellerNet, balanceAfter: seller.balance, description: "Earnings pending clearance", orderId: order.id, createdAt: nowISO() });
    refreshSellerLevel(db, seller);
  }
  notify(db, order.sellerId, "Payment released ", `You earned ${sellerNet.toFixed(2)} from a completed order (clears in ${POLICIES.CLEARANCE_DAYS} days).`, "/dashboard");
  notify(db, order.buyerId, "Order completed ", "Your order was completed. Funds released from escrow. Please leave a review!", "/orders");
}
