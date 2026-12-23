const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || '';

app.use(cors());
app.use(express.json());

// เก็บรายการเติมเงินชั่วคราวในหน่วยความจำ (ถ้าเซิร์ฟเวอร์รีสตาร์ทข้อมูลจะหาย)
const topups = new Map();

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'ticket-backend' });
});

// 1. สร้างรายการรอเติมเงินตอนเปิด QR
app.post('/api/create-topup', (req, res) => {
  const { ref, user, amount } = req.body || {};
  if (!ref || !amount) {
    return res.status(400).json({ ok: false, error: 'missing_ref_or_amount' });
  }

  const record = {
    ref: String(ref),
    user: String(user || 'user'),
    amount: Number(amount),
    paid: false,
    createdAt: Date.now()
  };

  topups.set(record.ref, record);
  return res.json({ ok: true, topup: record });
});

// 2. หน้าเว็บเรียกตรวจสถานะยอดเงิน
app.get('/api/check-payment', (req, res) => {
  const ref = String(req.query.ref || '');
  const record = topups.get(ref);

  if (!record) {
    return res.status(404).json({ ok: false, paid: false, error: 'ref_not_found' });
  }

  return res.json({
    ok: true,
    ref: record.ref,
    paid: Boolean(record.paid),
    amount: Number(record.amount)
  });
});

// 3. รับ Webhook จริง (ตรวจ x-webhook-secret)
app.post('/api/webhook/payment', (req, res) => {
  const secret = req.header('x-webhook-secret') || '';
  if (WEBHOOK_SECRET && secret !== WEBHOOK_SECRET) {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }

  const { ref, amount, status } = req.body || {};
  if (!ref) {
    return res.status(400).json({ ok: false, error: 'missing_ref' });
  }

  const record = topups.get(String(ref));
  if (!record) {
    return res.status(404).json({ ok: false, error: 'ref_not_found' });
  }

  if (status === 'PAID' || req.body?.paid === true) {
    record.paid = true;
  }
  if (amount !== undefined) {
    record.amount = Number(amount);
  }
  topups.set(record.ref, record);

  return res.json({ ok: true, ref: record.ref, paid: record.paid, amount: record.amount });
});

// 4. ปุ่มจำลองโอนสำเร็จสำหรับเดโมส่งอาจารย์
app.post('/api/demo/confirm-topup', (req, res) => {
  const { ref, amount } = req.body || {};
  if (!ref) {
    return res.status(400).json({ ok: false, error: 'missing_ref' });
  }

  const record = topups.get(String(ref));
  if (!record) {
    return res.status(404).json({ ok: false, error: 'ref_not_found' });
  }

  record.paid = true;
  if (amount !== undefined) {
    record.amount = Number(amount);
  }
  topups.set(record.ref, record);

  return res.json({ ok: true, ref: record.ref, paid: true, amount: record.amount });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
