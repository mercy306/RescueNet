import mongoose, { Schema } from "mongoose";

const incidentSchema = new Schema({
    title: {
        type: String,
        required: [true, "Incident title is required"],
        trim: true,
        minlength: 3
    },
    description: {
        type: String,
        required: [true, "Incident description is required"],
        trim: true,
        minlength: 10
    },
    category: {
        type: String,
        required: [true, "Incident category is required"],
        enum: [
            "FIRE",
            "ROAD_ACCIDENT",
            "MEDICAL",
            "CRIME",
            "NATURAL_DISASTER",
            "OTHER"
        ]
    },
    status: {
        type: String,
        enum: [
    "REPORTED",
    "UNDER_REVIEW",
    "VERIFIED",
    "REJECTED",
    "ASSIGNED",
    "IN_PROGRESS",
    "RESOLVED"
],
        default: "REPORTED"
    },
    
reportedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
},

assignedTo: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null
},    location: {
        latitude: {
            type: Number,
            required: true,
            min: -90,
            max: 90
        },
        longitude: {
            type: Number,
            required: true,
            min: -180,
            max: 180
        }
    },

    duplicateStatus: {
        type: String,
        enum: ["NONE", "PENDING_REVIEW", "CONFIRMED", "NOT_DUPLICATE"],
        default: "NONE"
    },

    duplicateOf: {
        type: Schema.Types.ObjectId,
        ref: "Incident",
        default: null
    },

    possibleDuplicateOf: {
    type: Schema.Types.ObjectId,
    ref: "Incident",
    default: null
},
    evidenceImage: {
        type: String,
        default: null
    }
}, 



{
    timestamps: true
});



const Incident = mongoose.model("Incident", incidentSchema);

export default Incident;