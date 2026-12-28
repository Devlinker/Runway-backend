import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface IStoreSetting {
  _id: Types.ObjectId;
  key: string;
  storeName: string;
  supportEmail: string;
  currency: string;
  defaultBundleDiscount: number;
  storefrontUrl: string;
  updatedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const storeSettingSchema = new Schema<IStoreSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    storeName: { type: String, default: 'Runway Lookbook', trim: true, maxlength: 120 },
    supportEmail: { type: String, default: '', trim: true, lowercase: true },
    currency: { type: String, default: 'USD', uppercase: true, trim: true, maxlength: 6 },
    defaultBundleDiscount: { type: Number, default: 10, min: 0, max: 100 },
    storefrontUrl: { type: String, default: 'http://localhost:3001', trim: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true, collection: 'storeSettings' },
);

export const StoreSetting: Model<IStoreSetting> =
  (mongoose.models.StoreSetting as Model<IStoreSetting>) ||
  mongoose.model<IStoreSetting>('StoreSetting', storeSettingSchema);

