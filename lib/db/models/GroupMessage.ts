import { model, models, Schema } from "mongoose";

const GroupMessageSchema = new Schema({
  groupId: { type: Schema.Types.ObjectId, ref: "StudyGroup", required: true, index: true },
  senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  testId: { type: String, default: null },
  imageUrl: { type: String, default: null },
}, { timestamps: true });
GroupMessageSchema.index({ groupId: 1, createdAt: -1, _id: -1 });
const GroupMessageModel = models.GroupMessage || model("GroupMessage", GroupMessageSchema);
if (!GroupMessageModel.schema.path("imageUrl")) GroupMessageModel.schema.add({ imageUrl: { type: String, default: null } });
export default GroupMessageModel;
