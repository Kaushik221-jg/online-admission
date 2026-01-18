const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');
const Admission = require('./models/Admission');
const Admin = require('./models/Admin'); // ✅ You must have this schema


dotenv.config(); // ✅ Load environment variables

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


// MongoDB connection
mongoose.connect('mongodb://localhost:27017/Admission_DB', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ MongoDB connected'))
  .catch((err) => console.error('❌ MongoDB connection error:', err));

// Nodemailer transporter setup
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Multer storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});

const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'application/pdf'];
  allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only images and PDFs allowed'), false);
};

const upload = multer({ storage, fileFilter });

const otpStore = {};

// ✅ Admin OTP: Send
app.post('/admin/send-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const admin = await Admin.findOne({ email: email.toLowerCase().trim() });
  if (!admin) return res.status(404).json({ error: 'Admin not found' });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStore[email] = { otp, expiresAt: Date.now() + 5 * 60 * 1000 };

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Admin OTP Login',
      text: `Your OTP is: ${otp} (valid for 5 minutes)`
    });
    res.json({ message: 'OTP sent successfully' });
  } catch (error) {
    console.error('❌ Email error:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// ✅ Admin OTP: Verify
app.post('/admin/verify-otp', async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ error: 'Email and OTP required' });

  const record = otpStore[email];
  if (!record) return res.status(400).json({ error: 'No OTP found for this email' });
  if (Date.now() > record.expiresAt) return res.status(401).json({ error: 'OTP expired' });
  if (record.otp !== otp) return res.status(401).json({ error: 'Invalid OTP' });

  delete otpStore[email];
  const admin = await Admin.findOne({ email: email.toLowerCase().trim() });

  res.json({ message: 'Admin login successful', adminId: admin._id });
});

// ✅ Send admission email
const sendAdmissionEmail = async (email, name, course) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: 'Admission Confirmation',
    html: `<h3>Dear ${name},</h3>
           <p>Your admission for <b>${course}</b> has been successfully completed.</p>
           <p>Thank you!</p>`
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`📧 Admission email sent to: ${email}`);
  } catch (error) {
    console.error('❌ Error sending admission email:', error);
  }
};

// ✅ Create Student
app.post('/createUser', upload.fields([
  { name: 'studentImage', maxCount: 1 },
  { name: 'sslcMarkCard', maxCount: 1 },
  { name: 'pucMarkCard', maxCount: 1 }
]), async (req, res) => {
  try {
    const { name, email, phone, age, address, course, caste, admissionDate } = req.body;
    const files = req.files;

    const countData = await Admission.find({ course })
    if (countData.length == 2) {
      return res.status(400).json({ error: ' ❌Student full' });
    }

    const newStudent = new Admission({
      name,
      email,
      phone,
      age,
      address,
      course,
      caste,
      admissionDate,
      studentImage: files?.studentImage?.[0]?.filename || '',
      sslcMarkCard: files?.sslcMarkCard?.[0]?.filename || '',
      pucMarkCard: files?.pucMarkCard?.[0]?.filename || ''
    });

    await newStudent.save();
    await sendAdmissionEmail(email, name, course);
    res.status(201).json(newStudent);
  } catch (err) {
    console.error('❌ Error creating student:', err);
    res.status(500).json({ error: 'Failed to create student' });
  }
});

// ✅ Get All Students
app.get('/getUsers', async (req, res) => {
  try {
    const students = await Admission.find();
    res.json(students);
  } catch (err) {
    console.error('❌ Error fetching students:', err);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

// ✅ Update Student
app.put('/updateUser/:id', upload.fields([
  { name: 'studentImage', maxCount: 1 },
  { name: 'sslcMarkCard', maxCount: 1 },
  { name: 'pucMarkCard', maxCount: 1 }
]), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const files = req.files;

    if (files.studentImage) updates.studentImage = files.studentImage[0].filename;
    if (files.sslcMarkCard) updates.sslcMarkCard = files.sslcMarkCard[0].filename;
    if (files.pucMarkCard) updates.pucMarkCard = files.pucMarkCard[0].filename;

    const updatedStudent = await Admission.findByIdAndUpdate(id, updates, { new: true });
    if (!updatedStudent) return res.status(404).json({ error: 'Student not found' });

    res.json(updatedStudent);
  } catch (err) {
    console.error('❌ Error updating student:', err);
    res.status(500).json({ error: 'Failed to update student' });
  }
});

// ✅ Delete Student
app.delete('/deleteUser/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deletedStudent = await Admission.findByIdAndDelete(id);
    if (!deletedStudent) return res.status(404).json({ error: 'Student not found' });

    res.json({ message: 'Student deleted successfully' });
  } catch (err) {
    console.error('❌ Error deleting student:', err);
    res.status(500).json({ error: 'Failed to delete student' });
  }
});

// ✅ Start Server
const PORT = 3001;
app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
