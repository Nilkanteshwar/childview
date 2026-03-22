const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { supabase } = require('../config/supabase');

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'dev_secret', { expiresIn: '7d' });
}

async function register(req, res) {
  const { email, password, role } = req.body;
  if (!email || !password || !role) return res.status(400).json({ message: 'Missing fields' });

  const { data: existing, error: existsErr } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (existsErr) return res.status(500).json({ message: existsErr.message });
  if (existing) return res.status(400).json({ message: 'Email already used' });

  const passwordHash = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from('users')
    .insert({ email, password_hash: passwordHash, role })
    .select()
    .single();

  if (error) return res.status(500).json({ message: error.message });

  const token = signToken(data);
  res.json({ token, role: data.role });
}

async function login(req, res) {
  const { email, password } = req.body;
  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .single();

  if (error || !user) return res.status(400).json({ message: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(400).json({ message: 'Invalid credentials' });

  const token = signToken(user);
  res.json({ token, role: user.role });
}

module.exports = { register, login };
