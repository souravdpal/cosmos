import { model, models, Schema } from "mongoose";

const CommentSchema = new Schema({
  authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true, trim: true, maxlength: 1200 },
  parentCommentId: { type: Schema.Types.ObjectId, default: null },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const SocialPostSchema = new Schema({
  authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  text: { type: String, trim: true, maxlength: 2000, default: "" },
  imageUrl: { type: String, default: null },
  aiSummary: { type: String, default: "" },
  likes: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
  comments: { type: [CommentSchema], default: [] },
}, { timestamps: true });

SocialPostSchema.index({ createdAt: -1, _id: -1 });
const SocialPostModel = models.SocialPost || model("SocialPost", SocialPostSchema);
if (!SocialPostModel.schema.path("aiSummary")) SocialPostModel.schema.add({ aiSummary: { type: String, default: "" } });
if (!SocialPostModel.schema.path("comments.parentCommentId")) SocialPostModel.schema.path("comments")?.schema?.add({ parentCommentId: { type: Schema.Types.ObjectId, default: null } });
export default SocialPostModel;
