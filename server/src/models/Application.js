const mongoose = require('mongoose');

// The stages a job application moves through. Kept in one place so the
// controller, the stats endpoint and the tests all agree on the same list.
const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'];

const URL_PATTERN = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const applicationSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      maxlength: [100, 'Company must be at most 100 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      maxlength: [100, 'Role must be at most 100 characters'],
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'Status must be one of: ' + STATUSES.join(', ') },
      default: 'applied',
    },
    location: {
      type: String,
      trim: true,
      maxlength: [100, 'Location must be at most 100 characters'],
      default: '',
    },
    jobUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        // Empty is allowed (the field is optional); anything else must look like a URL.
        validator: (value) => value === '' || URL_PATTERN.test(value),
        message: 'Job URL must be a valid http(s) URL',
      },
    },
    appliedDate: {
      type: Date,
      required: [true, 'Applied date is required'],
      default: Date.now,
    },
    followUpDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes must be at most 2000 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

// A follow-up reminder before the application date makes no sense.
applicationSchema.path('followUpDate').validate(function (value) {
  if (!value || !this.appliedDate) return true;
  return value >= this.appliedDate;
}, 'Follow-up date cannot be before the applied date');

// Speeds up the most common query: filter by status, newest first.
applicationSchema.index({ status: 1, appliedDate: -1 });

const Application = mongoose.model('Application', applicationSchema);

module.exports = { Application, STATUSES };
