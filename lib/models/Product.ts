import mongoose, { Schema, type Model, type Types } from 'mongoose';

export type ProductStatus = 'active' | 'inactive' | 'draft' | 'archived';

export interface IProduct {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  brand: string;
  description: string;
  shortDescription: string;
  images: string[];
  category: Types.ObjectId;
  price: number;
  discountPrice: number | null;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  sizes: string[];
  colors: string[];
  productUrl: string;
  status: ProductStatus;
  featured: boolean;
  soldCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    brand: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 6000,
    },
    shortDescription: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    images: {
      type: [String],
      default: [],
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPrice: {
      type: Number,
      default: null,
      min: 0,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    lowStockThreshold: {
      type: Number,
      default: 10,
      min: 0,
    },
    sizes: {
      type: [String],
      default: [],
    },
    colors: {
      type: [String],
      default: [],
    },
    productUrl: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'draft', 'archived'],
      default: 'active',
    },
    featured: {
      type: Boolean,
      default: false,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: 'products',
  },
);

productSchema.index({ name: 'text', brand: 'text', sku: 'text', shortDescription: 'text' });
productSchema.index({ category: 1, status: 1 });
productSchema.index({ featured: 1, status: 1 });
productSchema.index({ stock: 1 });
productSchema.index({ soldCount: -1 });

export const Product: Model<IProduct> =
  (mongoose.models.Product as Model<IProduct>) ||
  mongoose.model<IProduct>('Product', productSchema);

