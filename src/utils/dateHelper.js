const moment = require('moment');

// Format date to MySQL date format
const toMySQLDate = (date) => {
  return moment(date).format('YYYY-MM-DD');
};

// Format date to MySQL datetime format
const toMySQLDateTime = (date) => {
  return moment(date).format('YYYY-MM-DD HH:mm:ss');
};

// Get current date in MySQL format
const getCurrentDate = () => {
  return moment().format('YYYY-MM-DD');
};

// Get current datetime in MySQL format
const getCurrentDateTime = () => {
  return moment().format('YYYY-MM-DD HH:mm:ss');
};

// Calculate difference in days between two dates
const getDaysDifference = (startDate, endDate) => {
  const start = moment(startDate);
  const end = moment(endDate);
  return end.diff(start, 'days') + 1; // +1 to include both start and end date
};

// Get month and year from date
const getMonthYear = (date) => {
  const m = moment(date);
  return {
    month: m.month() + 1, // moment months are 0-indexed
    year: m.year()
  };
};

// Get first and last day of month
const getMonthRange = (month, year) => {
  const firstDay = moment([year, month - 1, 1]).format('YYYY-MM-DD');
  const lastDay = moment([year, month - 1, 1]).endOf('month').format('YYYY-MM-DD');
  return { firstDay, lastDay };
};

// Calculate working days between two dates (excluding weekends)
const getWorkingDays = (startDate, endDate, excludeWeekends = true) => {
  let count = 0;
  let currentDate = moment(startDate);
  const end = moment(endDate);

  while (currentDate.isSameOrBefore(end)) {
    if (!excludeWeekends || (currentDate.day() !== 0 && currentDate.day() !== 6)) {
      count++;
    }
    currentDate.add(1, 'days');
  }

  return count;
};

// Check if date is weekend
const isWeekend = (date) => {
  const day = moment(date).day();
  return day === 0 || day === 6; // Sunday or Saturday
};

// Add days to date
const addDays = (date, days) => {
  return moment(date).add(days, 'days').format('YYYY-MM-DD');
};

// Subtract days from date
const subtractDays = (date, days) => {
  return moment(date).subtract(days, 'days').format('YYYY-MM-DD');
};

module.exports = {
  toMySQLDate,
  toMySQLDateTime,
  getCurrentDate,
  getCurrentDateTime,
  getDaysDifference,
  getMonthYear,
  getMonthRange,
  getWorkingDays,
  isWeekend,
  addDays,
  subtractDays
};
