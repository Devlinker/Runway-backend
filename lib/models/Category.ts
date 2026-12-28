import mongoose, { Schema, type Model, type Types } from 'mongoose';

export type CategoryStatus = 'active' | 'inactive';

export interface ICategory {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  image: string;
  status: CategoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    image: { type: String, default: '', trim: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true, collection: 'categories' },
);

categorySchema.index({ name: 1 });
categorySchema.index({ status: 1 });

export const Category: Model<ICategory> =
  (mongoose.models.Category as Model<ICategory>) ||
  mongoose.model<ICategory>('Category', categorySchema);

