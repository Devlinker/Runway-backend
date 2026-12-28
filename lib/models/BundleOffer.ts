import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface IBundleOffer {
  _id: Types.ObjectId;
  title: string;
  lookbook: Types.ObjectId;
  products: Types.ObjectId[];
  originalTotal: number;
  discountPercentage: number;
  bundlePrice: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bundleOfferSchema = new Schema<IBundleOffer>(
  {
    title: {
      type: String,
      default: 'Complete the Look',
      trim: true,
      maxlength: 140,
    },
    lookbook: {
      type: Schema.Types.ObjectId,
      ref: 'Lookbook',
      required: true,
    },
    products: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Product', required: true }],
      validate: [
        (arr: Types.ObjectId[]) => arr.length >= 2,
        'Bundle offer must include at least 2 products.',
      ],
    },
    originalTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    bundlePrice: {
      type: Number,
      required: true,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'bundleOffers',
  },
);

bundleOfferSchema.index({ lookbook: 1, isActive: 1 });

export const BundleOffer: Model<IBundleOffer> =
  (mongoose.models.BundleOffer as Model<IBundleOffer>) ||
  mongoose.model<IBundleOffer>('BundleOffer', bundleOfferSchema);

