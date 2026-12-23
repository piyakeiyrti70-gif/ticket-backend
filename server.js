import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const topups = new Map();
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'change-this-secret';

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'ticket-backend' });
});

// 1) หน้าเว็บเรียกตอนสร้าง QR เพื่อลงทะเบียนรายการรอจ่าย
app.post('/api/create-topup', (req, res) => {
  const { ref, user, amount } = req.body || {};
  if (!ref || !user || Number(amount) <= 0) {
    return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  }

  topups.set(ref, {
    ref,
    user,
    amount: Number(amount),
    paid: false,
    createdAt: Date.now()
  });

  return res.json({ ok: true, ref });
});

// 2) Webhook จากระบบตรวจเงินเข้า/ผู้ดูแล (ต้องส่ง Header x-webhook-secret)
app.post('/api/webhook/payment', (req, res) => {
  const secret = req.headers['x-webhook-secret'];
  if (secret !== WEBHOOK_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { ref, amount, status } = req.body || {};
  const item = topups.get(ref);
  if (!item) {
    return res.status(404).json({ error: 'ไม่พบรหัสอ้างอิง' });
  }

  if (status === 'PAID' && Number(amount) === item.amount) {
    item.paid = true;
    topups.set(ref, item);
  }

  return res.json({ ok: true });
});

// 3) หน้าเว็บเรียกตอนกดปุ่ม "ตรวจสอบยอดเงินเข้า"
app.get('/api/check-payment', (req, res) => {
  const ref = String(req.query.ref || '');
  const item = topups.get(ref);
  if (!item) {
    return res.json({ paid: false, amount: 0 });
  }
  return res.json({ paid: item.paid, amount: item.amount });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
