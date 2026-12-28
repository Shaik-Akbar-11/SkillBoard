import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true },
    credentialVersion: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  {
    collection: 'refresh_tokens',
    versionKey: false,
  }
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
