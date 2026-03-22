const router = require('express').Router();
const { auth } = require('../middleware/auth');
const {
  generateCode,
  linkDevice,
  updateLocation,
  getLatestLocation,
  listDevices,
  sendCommand,
  pullCommands,
  updateUsage
} = require('../controllers/deviceController');

router.post('/generate-code', auth('parent'), generateCode);
router.post('/link-device', auth('child'), linkDevice);
router.post('/location/update', auth('child'), updateLocation);
router.get('/location/latest', auth('parent'), getLatestLocation);
router.get('/devices', auth('parent'), listDevices);
router.post('/command', auth('parent'), sendCommand);
router.get('/commands/pull', auth('child'), pullCommands);
router.post('/usage/update', auth('child'), updateUsage);

module.exports = router;
