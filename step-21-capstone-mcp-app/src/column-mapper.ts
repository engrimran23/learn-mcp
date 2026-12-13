/**
 * Fuzzy column mapper — detects which spreadsheet column maps to which
 * standard Stockroom field, regardless of what the business named their columns.
 */

export const STANDARD_FIELDS = ["name", "sku", "unit_cost", "unit", "reorder_level", "supplier_name", "category", "image_url"] as const;
export type StandardField = typeof STANDARD_FIELDS[number];

// Keywords for each standard field — includes English, common abbreviations, and Urdu
const FIELD_KEYWORDS: Record<StandardField, string[]> = {
  name:          ["name", "itemname", "productname", "description", "title", "article", "goods", "detail", "product", "item", "naam", "مصنوع", "نام"],
  sku:           ["sku", "code", "barcode", "itemcode", "articleno", "partno", "partnumber", "model", "styleno", "ref", "reference", "productcode", "id", "کوڈ", "نمبر"],
  unit_cost:     ["unitcost", "cost", "price", "rate", "buyingprice", "purchaseprice", "unitprice", "mrp", "cp", "amount", "value", "purchaserate", "قیمت", "لاگت", "ریٹ"],
  unit:          ["unit", "uom", "measure", "pack", "packaging", "uofm", "unitofmeasure", "یونٹ", "پیکنگ"],
  reorder_level: ["reorderlevel", "reorder", "minimum", "minqty", "minstock", "threshold", "lowalert", "minimumstock", "minlevel", "کم", "کم از کم"],
  supplier_name: ["suppliername", "supplier", "vendor", "distributor", "company", "brand", "manufacturer", "party", "vendorname", "سپلائر", "وینڈر", "فراہم کنندہ"],
  category:      ["category", "categoryname", "type", "group", "class", "section", "dept", "department", "قسم", "زمرہ"],
  image_url:     ["imageurl", "image", "photo", "picture", "img", "pic", "photourl", "تصویر"],
};

function normalize(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, "");
}

function score(header: string, keywords: string[]): number {
  const h = normalize(header);
  if (!h) return 0;
  let best = 0;
  for (const kw of keywords) {
    const k = normalize(kw);
    if (h === k) return 100;                                      // exact — can't do better
    if (h.startsWith(k) || k.startsWith(h)) best = Math.max(best, 85); // prefix
    else if (h.includes(k) || k.includes(h)) best = Math.max(best, 70); // substring
  }
  return best;
}

/**
 * Given an array of column headers from any spreadsheet, returns a mapping
 * of standardField → actualColumnName.
 *
 * Example:
 *   mapColumns(["Item Name", "Code", "Buying Price", "Min Qty", "Vendor"])
 *   → { name: "Item Name", sku: "Code", unit_cost: "Buying Price", reorder_level: "Min Qty", supplier_name: "Vendor" }
 */
export function mapColumns(headers: string[]): Record<StandardField, string | null> {
  const result = {} as Record<StandardField, string | null>;
  const usedHeaders = new Set<string>();

  for (const field of STANDARD_FIELDS) {
    let bestHeader: string | null = null;
    let bestScore = 0;

    for (const header of headers) {
      if (usedHeaders.has(header)) continue;
      const s = score(header, FIELD_KEYWORDS[field]);
      if (s > bestScore) {
        bestScore = s;
        bestHeader = header;
      }
    }

    if (bestScore >= 70) {
      result[field] = bestHeader;
      if (bestHeader) usedHeaders.add(bestHeader);
    } else {
      result[field] = null;
    }
  }

  return result;
}

/**
 * Apply a column mapping to a raw row object, returning a normalized product.
 */
export function applyMapping(
  row: Record<string, string>,
  mapping: Record<StandardField, string | null>
): Record<string, string | number | null> {
  const get = (field: StandardField): string => {
    const col = mapping[field];
    return col ? String(row[col] ?? "").trim() : "";
  };

  return {
    name:          get("name"),
    sku:           get("sku").toUpperCase(),
    unit:          get("unit") || "unit",
    unit_cost:     parseFloat(get("unit_cost").replace(/[^0-9.]/g, "")) || 0,
    reorder_level: parseInt(get("reorder_level").replace(/[^0-9]/g, "")) || 5,
    supplier_name: get("supplier_name"),
    category:      get("category"),
    image_url:     get("image_url") || null,
  };
}

/** Human-readable label for each standard field */
export const FIELD_LABELS: Record<StandardField, string> = {
  name:          "Product Name ✱",
  sku:           "SKU / Code ✱",
  unit_cost:     "Unit Cost / Price",
  unit:          "Unit (pair, box, kg...)",
  reorder_level: "Reorder Level",
  supplier_name: "Supplier Name",
  category:      "Category",
  image_url:     "Image URL",
};
