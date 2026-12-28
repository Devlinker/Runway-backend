import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface ILookbookProductItem {
  product: Types.ObjectId;
  position: number;
}

export interface ILookbook {
  _id: Types.ObjectId;
  stopNumber: string;
  slug: string;
  title: string;
  description: string;
  bannerImage: string;
  galleryImages: string[];
  displayOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  products: ILookbookProductItem[];
  createdAt: Date;
  updatedAt: Date;
}

const lookbookProductItemSchema = new Schema<ILookbookProductItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    position: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false },
);

const lookbookSchema = new Schema<ILookbook>(
  {
    stopNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 12,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500,
    },
    bannerImage: {
      type: String,
      required: true,
      trim: true,
    },
    galleryImages: {
      type: [String],
      default: [],
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    products: {
      type: [lookbookProductItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'lookbooks',
  },
);

lookbookSchema.index({ displayOrder: 1, createdAt: 1 });
lookbookSchema.index({ isActive: 1, isFeatured: 1 });

export const Lookbook: Model<ILookbook> =
  (mongoose.models.Lookbook as Model<ILookbook>) ||
  mongoose.model<ILookbook>('Lookbook', lookbookSchema);

