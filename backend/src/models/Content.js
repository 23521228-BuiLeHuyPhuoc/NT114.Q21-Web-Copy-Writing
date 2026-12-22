const mongoose = require('mongoose');

function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

const specSideSchema = new mongoose.Schema(
  { value: { type: String, default: '' }, condition: { type: String, default: '' } },
  { _id: false },
);

const specExplanationSchema = new mongoose.Schema(
  {
    code: { type: String, default: '' },
    summary: { type: String, default: '' },
    suggestion: { type: String, default: '' },
    ad: { type: specSideSchema, default: null },
    source: { type: specSideSchema, default: null },
  },
  { _id: false },
);

const specResultSchema = new mongoose.Schema(
  {
    claim: { type: String, default: '' },
    attribute: { type: String, default: '' },
    label: { type: String, enum: ['DUNG', 'SAI', 'LECH', 'CHUA_DU'], default: 'CHUA_DU' },
    sources: {
      type: [{ _id: false, id: { type: String, default: '' }, text: { type: String, default: '' } }],
      default: [],
    },
    quote: { type: String, default: '' },
    reason: { type: String, default: '' },
    explanation: { type: specExplanationSchema, default: null },
  },
  { _id: false },
);

const contentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AccountUser',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
      index: true,
    },
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    prompt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 14000,
    },
    outputText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60000,
    },
    type: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      index: true,
    },
    tone: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    language: {
      type: String,
      trim: true,
      maxlength: 40,
      default: 'vi',
    },
    modelUsed: {
      type: String,
      trim: true,
      maxlength: 600,
      default: 'fallback-mvp',
    },
    tags: {
      type: [String],
      default: [],
    },
    isFavorite: {
      type: Boolean,
      default: false,
      index: true,
    },
    isProjectCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    wordCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    plagiarismScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    originalityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    plagiarismRiskLevel: {
      type: String,
      enum: ['safe', 'review', 'high', 'critical'],
      default: 'safe',
    },
    plagiarismCheckStatus: {
      type: String,
      enum: ['not_checked', 'processing', 'completed', 'failed'],
      default: 'not_checked',
    },
    plagiarismReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlagiarismReport',
      default: null,
      index: true,
    },
    plagiarismCheckedAt: {
      type: Date,
      default: null,
    },
    specVerification: {
      type: new mongoose.Schema(
        {
          productId: { type: String, required: true, trim: true },
          results: { type: [specResultSchema], default: [] },
          verifiedAt: { type: Date, default: null },
          verifierVersion: { type: String, default: '' },
        },
        { _id: false },
      ),
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

contentSchema.index({ userId: 1, createdAt: -1 });
contentSchema.index({ userId: 1, isDeleted: 1 });

contentSchema.pre('validate', function setWordCount(next) {
  if (this.isModified('outputText') || !this.wordCount) {
    this.wordCount = countWords(this.outputText);
  }
  next();
});

module.exports = mongoose.model('Content', contentSchema, 'Content');
