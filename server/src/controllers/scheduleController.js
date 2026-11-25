import { getScheduleForDate, getScheduleForDates, formatDateYMD } from '../services/scheduleService.js';

/**
 * GET /api/movies/schedule/day?date=YYYY-MM-DD&type=all|movies|shows&filter=all|in_theatres|on_ott
 */
export async function handleGetScheduleDay(req, res) {
  try {
    const dateStr = req.query.date || formatDateYMD(new Date());
    const contentType = req.query.type || 'all';
    const subFilter = req.query.filter || 'all';

    const result = await getScheduleForDate(dateStr, contentType, subFilter);

    return res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('[SCHEDULE CONTROLLER] getScheduleDay error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch schedule for date',
    });
  }
}

/**
 * GET /api/movies/schedule/feed
 * Query params:
 * - tab: 'released' | 'today' | 'upcoming'
 * - cursor: 'YYYY-MM-DD' (date anchor to paginate from)
 * - limit: number of days to fetch (default: 5)
 * - type: 'all' | 'movies' | 'shows'
 * - filter: 'all' | 'in_theatres' | 'on_ott'
 * - year: optional number
 * - month: optional number (1..12)
 */
export async function handleGetScheduleFeed(req, res) {
  try {
    const tab = req.query.tab || 'today';
    const contentType = req.query.type || 'all';
    const subFilter = req.query.filter || 'all';
    const limitDays = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 10);
    const cursor = req.query.cursor;
    const year = req.query.year ? parseInt(req.query.year, 10) : null;
    const month = req.query.month ? parseInt(req.query.month, 10) : null;

    const today = new Date();
    const todayStr = formatDateYMD(today);

    let dateList = [];

    if (tab === 'today') {
      // Today tab is strictly today only
      dateList = [todayStr];
    } else if (year && month) {
      // Month selection mode: generate days for that month or continue cursor inside that month
      // month is 1-indexed (1=Jan, 12=Dec)
      if (cursor) {
        // Continue from cursor
        const cursorDate = new Date(cursor + 'T00:00:00Z');
        for (let i = 1; i <= limitDays; i++) {
          const nextD = new Date(cursorDate);
          if (tab === 'released') {
            nextD.setUTCDate(nextD.getUTCDate() - i);
          } else {
            nextD.setUTCDate(nextD.getUTCDate() + i);
          }
          dateList.push(formatDateYMD(nextD));
        }
      } else {
        // Start from either the beginning of the month (if upcoming) or end of the month (if released)
        if (tab === 'released') {
          // Backward from end of that month
          const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
          for (let day = lastDay; day >= Math.max(1, lastDay - limitDays + 1); day--) {
            const d = new Date(Date.UTC(year, month - 1, day));
            dateList.push(formatDateYMD(d));
          }
        } else {
          // Forward from 1st of that month
          const maxDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
          for (let day = 1; day <= Math.min(limitDays, maxDays); day++) {
            const d = new Date(Date.UTC(year, month - 1, day));
            dateList.push(formatDateYMD(d));
          }
        }
      }
    } else if (tab === 'released') {
      // Backward date navigation starting yesterday
      if (cursor) {
        const cursorDate = new Date(cursor + 'T00:00:00Z');
        for (let i = 1; i <= limitDays; i++) {
          const prevD = new Date(cursorDate);
          prevD.setUTCDate(prevD.getUTCDate() - i);
          dateList.push(formatDateYMD(prevD));
        }
      } else {
        // Start from yesterday
        for (let i = 1; i <= limitDays; i++) {
          const prevD = new Date(today);
          prevD.setDate(prevD.getDate() - i);
          dateList.push(formatDateYMD(prevD));
        }
      }
    } else if (tab === 'upcoming') {
      // Forward date navigation starting tomorrow
      if (cursor) {
        const cursorDate = new Date(cursor + 'T00:00:00Z');
        for (let i = 1; i <= limitDays; i++) {
          const nextD = new Date(cursorDate);
          nextD.setUTCDate(nextD.getUTCDate() + i);
          dateList.push(formatDateYMD(nextD));
        }
      } else {
        // Start from tomorrow
        for (let i = 1; i <= limitDays; i++) {
          const nextD = new Date(today);
          nextD.setDate(nextD.getDate() + i);
          dateList.push(formatDateYMD(nextD));
        }
      }
    }

    const scheduleGroups = await getScheduleForDates(dateList, contentType, subFilter);

    const nextCursor = dateList.length > 0 ? dateList[dateList.length - 1] : null;

    return res.json({
      success: true,
      data: {
        tab,
        contentType,
        subFilter,
        nextCursor,
        groups: scheduleGroups,
      },
    });
  } catch (error) {
    console.error('[SCHEDULE CONTROLLER] getScheduleFeed error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch schedule feed',
    });
  }
}
