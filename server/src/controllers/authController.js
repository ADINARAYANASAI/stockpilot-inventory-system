const authService = require('../services/authService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  return ApiResponse.success(res, 201, 'Account registered successfully', result);
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return ApiResponse.success(res, 200, 'Login successful', result);
});

const logout = asyncHandler(async (_req, res) => {
  return ApiResponse.success(res, 200, 'Logged out successfully');
});

const getProfile = asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user._id);
  return ApiResponse.success(res, 200, 'Profile fetched successfully', profile);
});

const updateProfile = asyncHandler(async (req, res) => {
  const profile = await authService.updateProfile(req.user._id, req.body);
  return ApiResponse.success(res, 200, 'Profile updated successfully', profile);
});

const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(req.user._id, req.body);
  return ApiResponse.success(res, 200, result.message);
});

module.exports = {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
  changePassword,
};
