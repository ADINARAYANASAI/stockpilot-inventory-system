const reportService = require('../services/reportService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getReport = asyncHandler(async (req, res) => {
  const report = await reportService.generateReport(req.params.type, req.query);
  return ApiResponse.success(res, 200, 'Report generated successfully', report);
});

const exportReportCsv = asyncHandler(async (req, res) => {
  const { filename, csv } = await reportService.exportReportCsv(req.params.type, req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
});

module.exports = {
  getReport,
  exportReportCsv,
};
