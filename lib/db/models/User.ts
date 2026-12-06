import { model, models, Schema } from "mongoose";

const UserSchema = new Schema(
    {
        userid: {
            type: String,
            required: true,
        },
        username: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },
        name: {
            type: String,
            required: true
        },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },

        key: {
            type: String,
            required: true,
        },
        emailVerified: {
            type: Boolean,
            default: false,
        },
        bio: {
            type: String,
            trim: true,
            maxlength: 180,
            default: "",
        },
        profileImageUrl: {
            type: String,
            default: "",
        },
        discoverable: {
            type: Boolean,
            default: false,
        },
        hiddenTestIds: {
            type: [String],
            default: [],
        },
        isVerfied: {
            type: Boolean,
        }
    },
    { timestamps: true }
)

UserSchema.index(
    { username: 1 },
    { unique: true, partialFilterExpression: { username: { $type: "string" } } }
)
UserSchema.index(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: "string" } } }
)

const UserModel = models.User || model("User", UserSchema)

// Extend the hot-reloaded model too, so adding profile fields does not require
// clearing the Mongo model registry during local development.
if (!UserModel.schema.path("bio")) {
    UserModel.schema.add({
        bio: { type: String, trim: true, maxlength: 180, default: "" },
        discoverable: { type: Boolean, default: false },
    })
}
if (!UserModel.schema.path("hiddenTestIds")) UserModel.schema.add({ hiddenTestIds: { type: [String], default: [] } });
if (!UserModel.schema.path("profileImageUrl")) UserModel.schema.add({ profileImageUrl: { type: String, default: "" } });

export default UserModel
