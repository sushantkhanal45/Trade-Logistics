import "server-only";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { photoUrl } from "@/lib/cloudinary";
import { escapeRegex, MAX_QUERY_LENGTH, searchTerms, termRegex } from "@/lib/search";
import { leadSearch } from "@/lib/admin/leads";
import { orderSearch } from "@/lib/admin/orders";
import { productTextQuery } from "@/lib/admin/products";
import { CategoryModel, InquiryModel, OrderModel, ProductModel, QuoteRequestModel } from "@/models";
import type { LeadStatus } from "@/models/enums";
import type { InquiryType } from "@/lib/admin/inquiries";
import type { OrderStatus } from "@/lib/admin/order-workflow";

// One search box for the whole admin: records of every kind, plus the admin's own pages.

/** Rows shown per group on the search page; the group links to its full list for the rest. */
const PER_GROUP = 5;
/** Rows per group in the suggestions under the search box. */
export const SUGGEST_PER_GROUP = 3;

export type AdminPageHit = { title: string; description: string; href: string };

/** Admin destinations, found by their title or by the words people use for them. */
const PAGES: (AdminPageHit & { keywords: string })[] = [
  { title: "Dashboard", description: "Today's work at a glance", href: "/admin", keywords: "home overview summary" },
  { title: "Orders needing action", description: "Payments to check and orders to confirm", href: "/admin/orders", keywords: "orders verify payment pending" },
  { title: "Orders waiting for payment", description: "Placed but not paid yet", href: "/admin/orders?view=UNPAID", keywords: "orders unpaid" },
  { title: "Orders to fulfil", description: "Paid orders to pack and deliver", href: "/admin/orders?view=FULFIL", keywords: "orders deliver dispatch ship pack" },
  { title: "All orders", description: "Every order, newest first", href: "/admin/orders?view=ALL", keywords: "orders history closed cancelled" },
  { title: "Quote requests", description: "Buyers asking for a price", href: "/admin/quotes", keywords: "quotes rfq price request" },
  { title: "Enquiries", description: "Contact, import and export messages", href: "/admin/enquiries", keywords: "inquiries messages contact import export" },
  { title: "Products", description: "Edit names, prices, stock and photos", href: "/admin/products", keywords: "catalogue catalog items price stock photos demo" },
  { title: "Add a product", description: "Create one product", href: "/admin/products/new", keywords: "new product create" },
  { title: "Import products", description: "Add or update many products from a CSV file", href: "/admin/products/import", keywords: "bulk upload csv spreadsheet excel" },
  { title: "Export products", description: "Download every product as a CSV file", href: "/admin/products/export", keywords: "download csv spreadsheet excel backup" },
  { title: "Categories", description: "Group products and set their order", href: "/admin/categories", keywords: "category groups" },
  { title: "Add a category", description: "Create one category", href: "/admin/categories/new", keywords: "new category create" },
  { title: "Settings", description: "Phone and WhatsApp numbers, payment QR", href: "/admin/settings", keywords: "whatsapp phone contact numbers payment qr bank" },
];

export type AdminSearchResults = {
  q: string;
  pages: AdminPageHit[];
  products: {
    total: number;
    rows: { id: string; name: string; nameNe: string | null; category: string; status: "DRAFT" | "PUBLISHED"; imageUrl: string | null }[];
  };
  categories: { id: string; name: string; nameNe: string | null }[];
  orders: {
    total: number;
    rows: { id: string; orderNo: string; customerName: string; mobile: string; totalPaisa: number; status: OrderStatus; createdAt: string }[];
  };
  quotes: { total: number; rows: LeadHit[] };
  enquiries: { total: number; rows: (LeadHit & { type: InquiryType })[] };
};

type LeadHit = { id: string; refNo: string; name: string; businessName: string | null; mobile: string; status: LeadStatus; createdAt: string };

/**
 * If the search is exactly an order number or a reference ("pitl-2026-12-00004"), the
 * record it names, so the page can open it straight away instead of listing one result.
 */
export async function findExactRecord(q: string): Promise<string | null> {
  await requireAdmin();
  const text = q.trim();
  if (!/^[a-z]+-\d{4}-\d{2}-\d{3,}$/i.test(text)) return null;
  await connectDb();
  const re = new RegExp(`^${escapeRegex(text)}$`, "i");
  const [order, quote, inquiry] = await Promise.all([
    OrderModel.findOne({ orderNo: re }).select("_id").lean(),
    QuoteRequestModel.findOne({ refNo: re }).select("_id").lean(),
    InquiryModel.findOne({ refNo: re }).select("_id").lean(),
  ]);
  if (order) return `/admin/orders/${order._id.toString()}`;
  if (quote) return `/admin/quotes/${quote._id.toString()}`;
  if (inquiry) return `/admin/enquiries/${inquiry._id.toString()}`;
  return null;
}

const EMPTY: AdminSearchResults = {
  q: "",
  pages: [],
  products: { total: 0, rows: [] },
  categories: [],
  orders: { total: 0, rows: [] },
  quotes: { total: 0, rows: [] },
  enquiries: { total: 0, rows: [] },
};

export async function searchAdmin(query: string, perGroup = PER_GROUP): Promise<AdminSearchResults> {
  await requireAdmin();
  const q = query.trim().slice(0, MAX_QUERY_LENGTH);
  // Each part's own filter is "match everything" when empty, so never run without a query.
  if (!q) return { ...EMPTY, q };
  await connectDb();

  const terms = searchTerms(q);
  const regexes = terms.map(termRegex);
  const pages = PAGES.filter((p) => {
    const text = `${p.title} ${p.keywords}`;
    return regexes.length > 0 && regexes.every((re) => re.test(text));
  })
    .slice(0, perGroup)
    .map(({ title, description, href }) => ({ title, description, href }));

  const productQuery = productTextQuery(q);
  const orderQuery = orderSearch(q);
  const leadQuery = leadSearch(q);
  const categoryQuery =
    regexes.length > 0 ? { $and: regexes.map((re) => ({ $or: [{ nameEn: re }, { nameNe: re }, { slug: re }] })) } : null;

  const newest = { createdAt: -1 as const, _id: -1 as const };
  const [productTotal, productDocs, allCategories, categoryDocs, orderTotal, orderDocs, quoteTotal, quoteDocs, enquiryTotal, enquiryDocs] =
    await Promise.all([
      ProductModel.countDocuments(productQuery),
      ProductModel.find(productQuery)
        .sort({ updatedAt: -1, _id: -1 })
        .limit(perGroup)
        .select({ nameEn: 1, nameNe: 1, categoryId: 1, status: 1, images: { $slice: 1 } })
        .lean(),
      CategoryModel.find().select("nameEn").lean(),
      categoryQuery ? CategoryModel.find(categoryQuery).sort({ sortOrder: 1 }).limit(perGroup).select("nameEn nameNe").lean() : [],
      OrderModel.countDocuments(orderQuery),
      OrderModel.find(orderQuery).sort(newest).limit(perGroup).select("orderNo customerName mobile totalPaisa status createdAt").lean(),
      QuoteRequestModel.countDocuments(leadQuery),
      QuoteRequestModel.find(leadQuery).sort(newest).limit(perGroup).select("refNo name businessName mobile status createdAt").lean(),
      InquiryModel.countDocuments(leadQuery),
      InquiryModel.find(leadQuery).sort(newest).limit(perGroup).select("refNo type name businessName mobile status createdAt").lean(),
    ]);

  const categoryName = new Map(allCategories.map((c) => [c._id.toString(), c.nameEn]));
  type LeadDoc = Pick<(typeof quoteDocs)[number], "_id" | "refNo" | "name" | "businessName" | "mobile" | "status" | "createdAt">;
  const lead = (d: LeadDoc): LeadHit => ({
    id: d._id.toString(),
    refNo: d.refNo,
    name: d.name,
    businessName: d.businessName ?? null,
    mobile: d.mobile,
    status: d.status,
    createdAt: d.createdAt.toISOString(),
  });

  return {
    q,
    pages,
    products: {
      total: productTotal,
      rows: productDocs.map((p) => ({
        id: p._id.toString(),
        name: p.nameEn,
        nameNe: p.nameNe ?? null,
        category: categoryName.get(p.categoryId.toString()) ?? "—",
        status: p.status,
        imageUrl: p.images[0] ? photoUrl(p.images[0].publicId) : null,
      })),
    },
    categories: categoryDocs.map((c) => ({ id: c._id.toString(), name: c.nameEn, nameNe: c.nameNe ?? null })),
    orders: {
      total: orderTotal,
      rows: orderDocs.map((o) => ({
        id: o._id.toString(),
        orderNo: o.orderNo,
        customerName: o.customerName,
        mobile: o.mobile,
        totalPaisa: o.totalPaisa,
        status: o.status,
        createdAt: o.createdAt.toISOString(),
      })),
    },
    quotes: { total: quoteTotal, rows: quoteDocs.map(lead) },
    enquiries: { total: enquiryTotal, rows: enquiryDocs.map((d) => ({ ...lead(d), type: d.type })) },
  };
}
