require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./src/routes/auth');
const deviceRoutes = require('./src/routes/device');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.json({ status: 'ok' }));
app.use('/auth', authRoutes);
app.use('/', deviceRoutes);

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API running on ${port}`));
