import http from 'http';
import express from 'express';

const app = express();
const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || '';

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, x-webhook-secret');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json());

const topups = new Map();

app.get('/', (req, res) => res.json({ ok: true, service: 'ticket-backend' }));

app.post('/api/create-topup', (req, res) => {
  const { ref, user, amount } = req.body || {};
  if (!ref || !amount) return res.status(400).json({ ok: false, error: 'missing_ref_or_amount' });
  const record = { ref: String(ref), user: String(user || 'user'), amount: Number(amount), paid: false };
  topups.set(record.ref, record);
  return res.json({ ok: true, topup: record });
});

app.get('/api/check-payment', (req, res) => {
  const ref = String(req.query.ref || '');
  const record = topups.get(ref);
  if (!record) return res.status(404).json({ ok: false, paid: false, error: 'ref_not_found' });
  return res.json({ ok: true, ref: record.ref, paid: Boolean(record.paid), amount: Number(record.amount) });
});

app.post('/api/webhook/payment', (req, res) => {
  const secret = req.header('x-webhook-secret') || '';
  if (WEBHOOK_SECRET && secret !== WEBHOOK_SECRET) return res.status(401).json({ ok: false, error: 'unauthorized' });
  const { ref, amount, status } = req.body || {};
  if (!ref) return res.status(400).json({ ok: false, error: 'missing_ref' });
  const record = topups.get(String(ref));
  if (!record) return res.status(404).json({ ok: false, error: 'ref_not_found' });
  if (status === 'PAID' || req.body?.paid === true) record.paid = true;
  if (amount !== undefined) record.amount = Number(amount);
  topups.set(record.ref, record);
  return res.json({ ok: true, ref: record.ref, paid: record.paid, amount: record.amount });
});

app.post('/api/demo/confirm-topup', (req, res) => {
  const { ref, amount } = req.body || {};
  if (!ref) return res.status(400).json({ ok: false, error: 'missing_ref' });
  const record = topups.get(String(ref));
  if (!record) return res.status(404).json({ ok: false, error: 'ref_not_found' });
  record.paid = true;
  if (amount !== undefined) record.amount = Number(amount);
  topups.set(record.ref, record);
  return res.json({ ok: true, ref: record.ref, paid: true, amount: record.amount });
});

http.createServer(app).listen(PORT, () => console.log(`Backend running on port ${PORT}`));
