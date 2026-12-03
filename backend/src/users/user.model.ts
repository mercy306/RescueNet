import mongoose, { Schema } from "mongoose";

const userSchema = new Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true,
        minlength: 8,
        select: false
    },
    role: {
        type: String,
       enum: ["CITIZEN", "DISPATCHER", "RESPONSE_TEAM", "ADMIN"],
        default: "CITIZEN"
    }
}, {
    timestamps: true
});

const User = mongoose.model("User", userSchema);

export default User;