import cron from 'node-cron';
import {
  runSafeBootTalkOfTheTown,
  runTalkOfTheTownRankingPipeline,
} from './talkOfTheTownService.js';

let cronJob = null;

export function initTalkOfTheTownCron() {
  console.log('[TALK OF THE TOWN CRON] Initializing background scheduler (every 6 hours)...');

  // 1. Run safe boot guard on server startup (checks if results are < 6h fresh)
  runSafeBootTalkOfTheTown().catch((err) => {
    console.error('[TALK OF THE TOWN CRON] Initial safe boot check failed:', err.message);
  });

  // 2. Schedule recurring execution every 6 hours (at minute 0 of hours 0, 6, 12, 18)
  cronJob = cron.schedule('0 */6 * * *', async () => {
    console.log('[TALK OF THE TOWN CRON] Triggering scheduled 6-hour ranking cycle...');
    try {
      await runTalkOfTheTownRankingPipeline();
    } catch (err) {
      console.error('[TALK OF THE TOWN CRON] Scheduled execution error:', err.message);
    }
  });

  return cronJob;
}
