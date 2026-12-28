import mongoose from 'mongoose';

const systemSettingSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    defaultStudentPasswordHash: { type: String, required: true },
    updatedBy: { type: String, default: 'system' },
  },
  {
    collection: 'system_settings',
    timestamps: true,
  }
);

export const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
