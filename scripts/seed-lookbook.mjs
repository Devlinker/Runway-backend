import { readFileSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/brisk';
const MONGODB_DB = process.env.MONGODB_DB || 'brisk';
const CATALOG_PATH = 'c:/xampp/htdocs/projects/Runway/app/catalog.json';

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

async function main() {
  const raw = readFileSync(path.resolve(CATALOG_PATH), 'utf8');
  const catalog = JSON.parse(raw);

  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB });
  const db = mongoose.connection.db;
  console.log(`Connected to MongoDB database: ${MONGODB_DB}`);

  const now = new Date();

  // 1. Seed default StoreSetting
  await db.collection('storeSettings').updateOne(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        storeName: 'Runway Lookbook',
        supportEmail: '',
        currency: catalog.currency || 'USD',
        defaultBundleDiscount: Math.round((catalog.bundleDiscountRate ?? 0.1) * 100),
        storefrontUrl: 'http://localhost:3001',
        createdAt: now,
      },
      $set: { updatedAt: now },
    },
    { upsert: true },
  );

  // 2. Seed 3 Categories
  const categoryDefs = [
    { name: 'Footwear', slug: 'footwear', description: 'Sneakers and shoes featured in Runway looks.' },
    { name: 'Bottoms', slug: 'bottom', description: 'Denim and track pants featured in Runway looks.' },
    { name: 'Tops', slug: 'top', description: 'Crewnecks, tees, and track tops featured in Runway looks.' },
  ];

  const categoryIds = new Map();
  for (const cat of categoryDefs) {
    const res = await db.collection('categories').findOneAndUpdate(
      { slug: cat.slug },
      {
        $setOnInsert: {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          image: '',
          status: 'active',
          createdAt: now,
        },
        $set: { updatedAt: now },
      },
      { upsert: true, returnDocument: 'after' },
    );
    categoryIds.set(cat.slug, res._id);
  }

  // 3. Seed 10 Products from catalog.json
  const productIds = new Map();
  const productPrices = new Map();
  let prodIdx = 1;
  for (const [, p] of Object.entries(catalog.products)) {
    const catId = categoryIds.get(p.category) || categoryIds.get('top');
    const sku = `RW-${String(prodIdx).padStart(3, '0')}-${p.id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)}`;
    prodIdx += 1;

    const res = await db.collection('products').findOneAndUpdate(
      { slug: p.id },
      {
        $setOnInsert: {
          name: p.name,
          slug: p.id,
          brand: p.vendor,
          description: `${p.vendor} — ${p.name}`,
          shortDescription: p.vendor,
          images: p.thumbnail ? [p.thumbnail] : [],
          category: catId,
          price: p.price,
          discountPrice: null,
          sku,
          stock: 25,
          lowStockThreshold: 5,
          sizes: p.sizes || [],
          colors: [],
          productUrl: p.url || '',
          status: 'active',
          featured: false,
          soldCount: 0,
          createdAt: now,
        },
        $set: { updatedAt: now },
      },
      { upsert: true, returnDocument: 'after' },
    );
    productIds.set(p.id, res._id);
    productPrices.set(p.id, p.price);
  }

  // 4. Seed 6 Lookbooks, 18 interactive LookbookPins, and 6 BundleOffers
  const discountPct = Math.round((catalog.bundleDiscountRate ?? 0.1) * 100);
  for (let i = 0; i < catalog.looks.length; i++) {
    const look = catalog.looks[i];
    const lbSlug = slugify(look.photoId);
    const shoeObjId = productIds.get(look.shoeId);
    const bottomObjId = productIds.get(look.bottomId);
    const topObjId = productIds.get(look.topId);

    const assignedProducts = [
      { product: shoeObjId, position: 1 },
      { product: bottomObjId, position: 2 },
      { product: topObjId, position: 3 },
    ].filter((x) => Boolean(x.product));

    const lbRes = await db.collection('lookbooks').findOneAndUpdate(
      { slug: lbSlug },
      {
        $setOnInsert: {
          stopNumber: look.stop,
          slug: lbSlug,
          title: look.label,
          description: `Curated editorial look ${look.stop}: ${look.label}.`,
          bannerImage: look.figure,
          galleryImages: [],
          displayOrder: i + 1,
          isActive: true,
          isFeatured: i === 0,
          products: assignedProducts,
          createdAt: now,
        },
        $set: { updatedAt: now },
      },
      { upsert: true, returnDocument: 'after' },
    );

    const lbId = lbRes._id;

    // Seed pins only if this lookbook currently has 0 pins (idempotent)
    const existingPinCount = await db.collection('lookbookPins').countDocuments({ lookbook: lbId });
    if (existingPinCount === 0) {
      await db.collection('lookbookPins').insertMany([
        {
          lookbook: lbId,
          product: shoeObjId,
          imageUrl: look.figure,
          pinNumber: 1,
          xPercent: look.shoeX,
          yPercent: 95,
          label: 'Footwear',
          createdAt: now,
          updatedAt: now,
        },
        {
          lookbook: lbId,
          product: bottomObjId,
          imageUrl: look.figure,
          pinNumber: 2,
          xPercent: 44,
          yPercent: 63,
          label: 'Bottom',
          createdAt: now,
          updatedAt: now,
        },
        {
          lookbook: lbId,
          product: topObjId,
          imageUrl: look.figure,
          pinNumber: 3,
          xPercent: 50,
          yPercent: 29,
          label: 'Top',
          createdAt: now,
          updatedAt: now,
        },
      ]);
    }

    // Seed bundle offer only if this lookbook currently has no bundle offer
    const existingBundle = await db.collection('bundleOffers').findOne({ lookbook: lbId });
    if (!existingBundle && assignedProducts.length >= 2) {
      const originalTotal = round2(
        (productPrices.get(look.shoeId) ?? 0) +
          (productPrices.get(look.bottomId) ?? 0) +
          (productPrices.get(look.topId) ?? 0),
      );
      const bundlePrice = round2(originalTotal * (1 - discountPct / 100));
      await db.collection('bundleOffers').insertOne({
        title: 'Complete the Look',
        lookbook: lbId,
        products: assignedProducts.map((x) => x.product),
        originalTotal,
        discountPercentage: discountPct,
        bundlePrice,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  console.log('Seed complete:');
  for (const col of ['categories', 'products', 'lookbooks', 'lookbookPins', 'bundleOffers', 'storeSettings']) {
    console.log(`  ${col}: ${await db.collection(col).countDocuments()}`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

