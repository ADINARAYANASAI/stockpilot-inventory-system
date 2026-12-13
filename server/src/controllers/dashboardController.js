const dashboardService = require('../services/dashboardService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getSummary = asyncHandler(async (_req, res) => {
  const summary = await dashboardService.getDashboardSummary();
  return ApiResponse.success(res, 200, 'Dashboard summary fetched successfully', summary);
});

const getCharts = asyncHandler(async (req, res) => {
  const charts = await dashboardService.getDashboardCharts(req.query);
  return ApiResponse.success(res, 200, 'Dashboard charts fetched successfully', charts);
});

module.exports = {
  getSummary,
  getCharts,
};
