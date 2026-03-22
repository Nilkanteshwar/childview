const crypto = require('crypto');
const { supabase } = require('../config/supabase');

function toDeviceDto(row) {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    lastSeen: row.last_seen
  };
}

async function generateCode(req, res) {
  const code = crypto.randomBytes(4).toString('hex').toUpperCase();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();

  const { error } = await supabase
    .from('pairing_codes')
    .insert({ code, parent_id: req.user.id, expires_at: expiresAt, used: false });

  if (error) return res.status(500).json({ message: error.message });
  res.json({ code });
}

async function linkDevice(req, res) {
  const { code, deviceInfo } = req.body;
  const nowIso = new Date().toISOString();

  const { data: pairing, error } = await supabase
    .from('pairing_codes')
    .select('*')
    .eq('code', code)
    .eq('used', false)
    .gt('expires_at', nowIso)
    .single();

  if (error || !pairing) return res.status(400).json({ message: 'Invalid or expired code' });

  const { data: device, error: deviceErr } = await supabase
    .from('devices')
    .insert({
      parent_id: pairing.parent_id,
      child_id: req.user.id,
      name: deviceInfo?.name || 'Child Device',
      platform: deviceInfo?.platform || 'android',
      status: 'online',
      last_seen: nowIso
    })
    .select()
    .single();

  if (deviceErr) return res.status(500).json({ message: deviceErr.message });

  await supabase.from('pairing_codes').update({ used: true }).eq('id', pairing.id);

  res.json({ deviceId: device.id });
}

async function updateLocation(req, res) {
  const { deviceId, lat, lng } = req.body;

  const { error } = await supabase
    .from('locations')
    .insert({ device_id: deviceId, lat, lng, ts: new Date().toISOString() });

  if (error) return res.status(500).json({ message: error.message });

  await supabase.from('devices').update({ last_seen: new Date().toISOString() }).eq('id', deviceId);

  res.json({ ok: true });
}

async function getLatestLocation(req, res) {
  const { deviceId } = req.query;
  const { data, error } = await supabase
    .from('locations')
    .select('*')
    .eq('device_id', deviceId)
    .order('ts', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return res.status(500).json({ message: error.message });
  if (!data) return res.json({});
  res.json({ lat: data.lat, lng: data.lng, ts: data.ts });
}

async function listDevices(req, res) {
  const { data, error } = await supabase
    .from('devices')
    .select('*')
    .eq('parent_id', req.user.id)
    .order('updated_at', { ascending: false });

  if (error) return res.status(500).json({ message: error.message });
  res.json({ devices: (data || []).map(toDeviceDto) });
}

async function sendCommand(req, res) {
  const { deviceId, command, payload } = req.body;
  const { data, error } = await supabase
    .from('commands')
    .insert({ device_id: deviceId, command, payload, status: 'pending' })
    .select()
    .single();

  if (error) return res.status(500).json({ message: error.message });
  res.json({ commandId: data.id });
}

async function pullCommands(req, res) {
  const { deviceId } = req.query;
  const { data, error } = await supabase
    .from('commands')
    .select('*')
    .eq('device_id', deviceId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error) return res.status(500).json({ message: error.message });

  const ids = (data || []).map(c => c.id);
  if (ids.length) {
    await supabase.from('commands').update({ status: 'sent' }).in('id', ids);
  }

  res.json({ commands: data || [] });
}

async function updateUsage(req, res) {
  const { deviceId, apps } = req.body;
  const payload = (apps || []).map(app => ({
    device_id: deviceId,
    package_name: app.packageName,
    minutes: app.minutes
  }));

  if (!payload.length) return res.json({ ok: true });

  const { error } = await supabase.from('app_usage').insert(payload);
  if (error) return res.status(500).json({ message: error.message });
  res.json({ ok: true });
}

module.exports = {
  generateCode,
  linkDevice,
  updateLocation,
  getLatestLocation,
  listDevices,
  sendCommand,
  pullCommands,
  updateUsage
};
