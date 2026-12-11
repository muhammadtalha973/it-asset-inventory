const express = require('express');
const c = require('../controllers/assetController');

const router = express.Router();

// NOTE: '/import' must come before '/:id' routes so it is not read as an id
router.post('/import', c.importAssets);

router.get('/', c.listAssets);
router.post('/', c.createAsset);
router.get('/:id', c.getAsset);
router.put('/:id', c.updateAsset);
router.delete('/:id', c.deleteAsset);
router.put('/:id/assign', c.assignAsset);
router.put('/:id/unassign', c.unassignAsset);

module.exports = router;
