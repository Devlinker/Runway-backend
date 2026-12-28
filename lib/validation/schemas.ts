import { z } from 'zod';
import { slugify } from '@/lib/utils/format';

const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/') ||
      val.startsWith('https://') ||
      val.startsWith('http://'),
    'Must be an uploaded path or valid http(s) URL.',
  );

const slugField = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val ? slugify(val) : ''));

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Admin name must be at least 2 characters.').max(80),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(false),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(100),
  slug: slugField,
  description: z.string().trim().max(1000).optional().default(''),
  image: imageUrlSchema.optional().default(''),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(2, 'Product name must be at least 2 characters.').max(160),
    slug: slugField,
    brand: z.string().trim().max(120).optional().default(''),
    shortDescription: z.string().trim().max(300).optional().default(''),
    description: z.string().trim().max(6000).optional().default(''),
    images: z.array(imageUrlSchema.refine((v) => v !== '')).max(12).optional().default([]),
    category: z.string().trim().min(1, 'Please select a category.'),
    price: z.coerce.number().min(0, 'Price must be 0 or greater.'),
    discountPrice: z
      .union([z.literal(''), z.null(), z.coerce.number().min(0)])
      .optional()
      .transform((val) =>
        val === '' || val === undefined || val === null ? null : Number(val),
      ),
    sku: z.string().trim().min(2, 'SKU is required.').max(50),
    stock: z.coerce.number().int('Stock must be a whole number.').min(0),
    lowStockThreshold: z.coerce.number().int().min(0).optional().default(10),
    sizes: z.array(z.string().trim().min(1).max(24)).max(30).optional().default([]),
    colors: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
    productUrl: imageUrlSchema.optional().default(''),
    status: z.enum(['active', 'inactive', 'draft', 'archived']).optional().default('active'),
    featured: z.boolean().optional().default(false),
  })
  .refine(
    (data) => data.discountPrice === null || data.discountPrice <= data.price,
    {
      message: 'Sale price cannot exceed the regular price.',
      path: ['discountPrice'],
    },
  );

export const lookbookProductItemSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required.'),
  position: z.coerce.number().int().min(1),
});

export const lookbookSchema = z.object({
  stopNumber: z.string().trim().min(1, 'Look number is required (e.g. 01).').max(12),
  slug: slugField,
  title: z.string().trim().min(2, 'Lookbook title must be at least 2 characters.').max(140),
  description: z.string().trim().max(1500).optional().default(''),
  bannerImage: imageUrlSchema.refine(
    (val) => val !== '',
    'Center banner / model image is required.',
  ),
  galleryImages: z.array(imageUrlSchema.refine((v) => v !== '')).max(12).optional().default([]),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  products: z.array(lookbookProductItemSchema).optional().default([]),
});

export const lookbookPinSchema = z.object({
  productId: z.string().trim().min(1, 'Please select a product.'),
  imageUrl: imageUrlSchema.optional().default(''),
  pinNumber: z.coerce.number().int().min(1, 'Pin number must be at least 1.'),
  xPercent: z.coerce.number().min(0).max(100),
  yPercent: z.coerce.number().min(0).max(100),
  label: z.string().trim().max(120).optional().default(''),
});

export const bundleOfferSchema = z.object({
  title: z.string().trim().min(2).max(140).optional().default('Complete the Look'),
  lookbookId: z.string().trim().min(1, 'Please select a Lookbook.'),
  productIds: z
    .array(z.string().trim().min(1))
    .min(2, 'Select at least 2 products for a bundle offer.'),
  discountPercentage: z.coerce.number().min(0).max(100),
  bundlePrice: z
    .union([z.literal(''), z.null(), z.coerce.number().min(0)])
    .optional()
    .transform((val) =>
      val === '' || val === undefined || val === null ? null : Number(val),
    ),
  isActive: z.boolean().optional().default(true),
});

export const settingsSchema = z.object({
  storeName: z.string().trim().min(2).max(120),
  supportEmail: z
    .union([z.literal(''), z.string().trim().toLowerCase().pipe(z.email())])
    .optional()
    .default(''),
  currency: z.string().trim().toUpperCase().min(3).max(6),
  defaultBundleDiscount: z.coerce.number().min(0).max(100),
  storefrontUrl: z.string().trim().max(300).optional().default('http://localhost:3001'),
});

