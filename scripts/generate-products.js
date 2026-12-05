
const fs = require("node:fs");
const path = require("node:path");

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

const SITE_URL = "https://hooman-shop.github.io/hooman-shop1";
const OUTPUT_DIR = path.join(process.cwd(), "products");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function slugify(name, id) {
  const slug = String(name || "product")
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 55);

  const safeId = String(id).replace(/[^a-zA-Z0-9]/g, "").slice(-8);
  return `${slug || "product"}-${safeId}`;
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("SUPABASE_URL یا SUPABASE_KEY تنظیم نشده است.");
  }

  const endpoint =
    `${SUPABASE_URL}/rest/v1/products` +
    "?select=id,name,description,price,image_url,category,is_active" +
    "&is_active=eq.true";

  const response = await fetch(endpoint, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`
    }
  });

  if (!response.ok) {
    throw new Error(`خطای دریافت محصولات: ${response.status} ${await response.text()}`);
  }

  const products = await response.json();

  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const sitemapUrls = [
    `${SITE_URL}/`
  ];

  for (const product of products) {
    const slug = slugify(product.name, product.id);
    const pageUrl = `${SITE_URL}/products/${slug}/`;
    const folder = path.join(OUTPUT_DIR, slug);

    fs.mkdirSync(folder, { recursive: true });

    const name = escapeHTML(product.name);
    const description = escapeHTML(product.description || "محصول خانگی با کیفیت");
    const category = escapeHTML(product.category || "محصولات خانگی");
    const image = escapeHTML(product.image_url || "");
    const price = Number(product.price || 0);
    const formattedPrice = price.toLocaleString("fa-IR");

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description || "",
      category: product.category || "محصولات خانگی",
      ...(product.image_url ? { image: [product.image_url] } : {})
    };

    const safeJsonLd = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

    const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} | محصولات خانگی هومن</title>
<meta name="description" content="${description}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${pageUrl}">
<meta property="og:type" content="product">
<meta property="og:title" content="${name} | محصولات خانگی هومن">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${pageUrl}">
${image ? `<meta property="og:image" content="${image}">` : ""}
<script type="application/ld+json">${safeJsonLd}</script>
<style>
*{box-sizing:border-box}
body{margin:0;background:#fbf8f0;color:#30271e;font-family:Tahoma,Arial,sans-serif}
header{background:#493626;color:white;text-align:center;padding:22px}
main{max-width:850px;margin:30px auto;padding:18px}
article{background:white;border-radius:14px;padding:22px;box-shadow:0 2px 12px #0001}
img{width:100%;max-height:420px;object-fit:contain;border-radius:10px;background:#f5f5f5}
h1{font-size:25px}
.price{font-size:22px;color:#795331;font-weight:bold}
button{border:0;border-radius:9px;padding:12px 20px;background:#805b3c;color:white;cursor:pointer;font:inherit}
a{color:inherit;text-decoration:none}
footer{text-align:center;padding:25px;color:#766b60}
</style>
</head>
<body>
<header>
<h2>محصولات خانگی هومن</h2>
<p>محصولات خانگی با کیفیت</p>
</header>
<main>
<article>
${image ? `<img src="${image}" alt="${name}">` : ""}
<h1>${name}</h1>
<p>${description}</p>
<p><b>دسته‌بندی:</b> ${category}</p>
<p class="price">${formattedPrice} تومان</p>
<a href="${SITE_URL}/"><button>ورود به فروشگاه و ثبت سفارش</button></a>
</article>
</main>
<footer>محصولات خانگی هومن</footer>
</body>
</html>`;

    fs.writeFileSync(path.join(folder, "index.html"), html, "utf8");
    sitemapUrls.push(pageUrl);

    console.log(`Created: ${pageUrl}`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map(url => `  <url><loc>${escapeHTML(url)}</loc></url>`).join("\n")}
</urlset>`;

  fs.writeFileSync(
    path.join(process.cwd(), "sitemap.xml"),
    sitemap,
    "utf8"
  );

  console.log(`Generated ${products.length} product pages.`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
