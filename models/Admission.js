const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema({
  name: String,
  email: String,
  age: Number,
  address: String,
  phone: Number,
  course: String,
  caste: String,
  admissionDate: Date,

  studentImage: String,
  sslcMarkCard: String,
  pucMarkCard: String,

  pdfDocument: String // ✅ New field for uploaded PDF
});

const AdmissionModel = mongoose.model('Admission', admissionSchema, 'admissionDetails');
module.exports = AdmissionModel;
