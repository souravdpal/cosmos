import { model, models, Schema } from "mongoose";

const SocialConnectionSchema = new Schema({
  requesterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  status: { type: String, enum: ["pending", "accepted"], default: "pending", index: true },
}, { timestamps: true });
SocialConnectionSchema.index({ requesterId: 1, recipientId: 1 }, { unique: true });
SocialConnectionSchema.index({ recipientId: 1, status: 1 });
export default models.SocialConnection || model("SocialConnection", SocialConnectionSchema);
