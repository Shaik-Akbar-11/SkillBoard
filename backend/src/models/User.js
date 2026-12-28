import mongoose from 'mongoose';
import crypto from 'node:crypto';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    rollNumber: { type: String, unique: true, sparse: true, uppercase: true, trim: true, index: true },
    branch: { type: String, uppercase: true, trim: true, default: null, index: true },
    fullName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    credentialVersion: { type: String, required: true, default: () => crypto.randomUUID() },
    role: { type: String, enum: ['STUDENT', 'HOD', 'ADMIN'], required: true, default: 'STUDENT' },
    status: { type: String, enum: ['ACTIVE', 'DISABLED'], required: true, default: 'ACTIVE' },
  },
  {
    collection: 'users',
    timestamps: { createdAt: true, updatedAt: false },
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    fullName: this.fullName,
    email: this.email,
    rollNumber: this.rollNumber || null,
    branch: this.branch || null,
    role: this.role,
  };
};

export const User = mongoose.model('User', userSchema);
