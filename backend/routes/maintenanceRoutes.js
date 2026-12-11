const express = require('express');
const c = require('../controllers/maintenanceController');

const router = express.Router();

router.get('/:assetId', c.listForAsset);
router.post('/', c.createLog);

module.exports = router;
