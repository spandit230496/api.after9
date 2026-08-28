import { config } from '../config/env.js';

export function isCurrentlyOperating(startStr = config.operatingHours.start, endStr = config.operatingHours.end) {
  // During local development or testing, we can permit continuous operation or accurately check time in IST
  const now = new Date();
  
  // Convert to IST (UTC + 5:30)
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const istDate = new Date(utc + 3600000 * 5.5);
  
  const currentHours = istDate.getHours();
  const currentMinutes = istDate.getMinutes();
  const currentTotalMinutes = currentHours * 60 + currentMinutes;

  const [startH, startM] = startStr.split(':').map(Number);
  const [endH, endM] = endStr.split(':').map(Number);

  const startTotalMinutes = startH * 60 + (startM || 0);
  const endTotalMinutes = endH * 60 + (endM || 0);

  // Overnight window: e.g. 21:00 (1260 mins) to 06:00 (360 mins)
  if (startTotalMinutes > endTotalMinutes) {
    return currentTotalMinutes >= startTotalMinutes || currentTotalMinutes < endTotalMinutes;
  }

  // Standard same-day window
  return currentTotalMinutes >= startTotalMinutes && currentTotalMinutes < endTotalMinutes;
}
