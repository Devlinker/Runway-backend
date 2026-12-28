import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface ILookbookPin {
  _id: Types.ObjectId;
  lookbook: Types.ObjectId;
  product: Types.ObjectId;
  imageUrl: string;
  pinNumber: number;
  xPercent: number;
  yPercent: number;
  label: string;
  createdAt: Date;
  updatedAt: Date;
}

const lookbookPinSchema = new Schema<ILookbookPin>(
  {
    lookbook: {
      type: Schema.Types.ObjectId,
      ref: 'Lookbook',
      required: true,
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    pinNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    xPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    yPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    label: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
  },
  {
    timestamps: true,
    collection: 'lookbookPins',
  },
);

lookbookPinSchema.index({ lookbook: 1, pinNumber: 1 });
lookbookPinSchema.index({ lookbook: 1, imageUrl: 1 });

export const LookbookPin: Model<ILookbookPin> =
  (mongoose.models.LookbookPin as Model<ILookbookPin>) ||
  mongoose.model<ILookbookPin>('LookbookPin', lookbookPinSchema);

