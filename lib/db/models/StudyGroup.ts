import { model, models, Schema } from "mongoose";

const GroupMemberSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  joinedAt: { type: Date, default: Date.now },
}, { _id: false });

const StudyGroupSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  inviteCode: { type: String, required: true, unique: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  members: { type: [GroupMemberSchema], default: [] },
  sharedTests: { type: [String], default: [] },
}, { timestamps: true });

const StudyGroupModel = models.StudyGroup || model("StudyGroup", StudyGroupSchema);
if (!StudyGroupModel.schema.path("description")) StudyGroupModel.schema.add({ description: { type: String, trim: true, maxlength: 500, default: "" } });
if (!StudyGroupModel.schema.path("sharedTests")) StudyGroupModel.schema.add({ sharedTests: { type: [String], default: [] } });

export default StudyGroupModel;
