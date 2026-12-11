const express = require('express');
const c = require('../controllers/reportController');

const router = express.Router();

router.get('/summary', c.summary);
router.get('/warranty-expiring', c.warrantyExpiring);
router.get('/repair-costs', c.repairCosts);
router.get('/unassigned', c.unassigned);
router.get('/by-department', c.byDepartment);

module.exports = router;
