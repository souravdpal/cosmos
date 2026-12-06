import { model, models, Schema } from "mongoose";

const DirectMessageSchema = new Schema({
  senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now, index: true },
}, { versionKey: false });
DirectMessageSchema.index({ senderId: 1, recipientId: 1, createdAt: -1 });
DirectMessageSchema.index({ recipientId: 1, senderId: 1, createdAt: -1 });
export default models.DirectMessage || model("DirectMessage", DirectMessageSchema);
