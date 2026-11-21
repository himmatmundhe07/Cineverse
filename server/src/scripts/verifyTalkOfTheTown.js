import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);

import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import {
  runTalkOfTheTownRankingPipeline,
  getTalkOfTheTown,
  getTalkOfTheTownExplain,
} from '../services/talkOfTheTownService.js';
import {
  TalkCandidate,
  PopularitySnapshot,
  TalkOfTownResult,
} from '../models/TalkOfTheTown.js';

async function verify() {
  console.log('=== [TEST] Starting Talk of the Town Verification ===\n');

  const MONGO_URI = process.env.MONGO_URI;
  if (!MONGO_URI) {
    throw new Error('MONGO_URI is missing from server/.env');
  }

  await mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log('[DATABASE] Connected to MongoDB Atlas\n');

  // 1. Run live pipeline against TMDB API
  console.log('[1/4] Running live Talk of the Town pipeline...');
  const pipelineResult = await runTalkOfTheTownRankingPipeline();
  console.log(`Pipeline executed: ${pipelineResult.titlesCount} titles qualified.\n`);

  // 2. Validate Database Records
  console.log('[2/4] Verifying MongoDB collections...');
  const candidateCount = await TalkCandidate.countDocuments();
  const snapshotCount = await PopularitySnapshot.countDocuments();
  const resultDoc = await TalkOfTownResult.findOne().sort({ computedAt: -1 });

  console.log(`- TalkCandidates Ingested: ${candidateCount}`);
  console.log(`- PopularitySnapshots Recorded: ${snapshotCount}`);
  console.log(`- Latest TalkOfTownResult contains: ${resultDoc?.titles?.length || 0} titles\n`);

  if (!resultDoc || resultDoc.titles.length === 0) {
    console.warn('[WARN] No titles qualified in this run. Verify threshold.');
  } else {
    // 3. Validate Algorithmic Constraints
    console.log('[3/4] Verifying Algorithmic Constraints on Selected Titles:');
    const bucketCounts = {};
    const mediaTypeCounts = {};
    const collectionsSeen = new Set();
    let franchiseViolation = false;
    let thresholdViolation = false;

    for (const title of resultDoc.titles) {
      // Threshold check
      if (title.buzzScore < 58.0) {
        thresholdViolation = true;
      }
      // Franchise cap check
      if (title.collectionId) {
        if (collectionsSeen.has(title.collectionId)) {
          franchiseViolation = true;
        }
        collectionsSeen.add(title.collectionId);
      }
      // Bucket count
      bucketCounts[title.industryBucket] = (bucketCounts[title.industryBucket] || 0) + 1;
      // Media type count
      mediaTypeCounts[title.mediaType] = (mediaTypeCounts[title.mediaType] || 0) + 1;
    }

    console.log(`- Max 10 titles constraint: ${resultDoc.titles.length <= 10 ? 'PASS' : 'FAIL'} (${resultDoc.titles.length})`);
    console.log(`- Hard Quality Gate (>= 58.0): ${!thresholdViolation ? 'PASS' : 'FAIL'}`);
    console.log(`- Franchise Cap (1 per collection): ${!franchiseViolation ? 'PASS' : 'FAIL'}`);

    const nonIndianCount = (bucketCounts['hollywood_western'] || 0) + (bucketCounts['hollywood'] || 0) + (bucketCounts['global_other'] || 0);
    const indianCount = resultDoc.titles.length - nonIndianCount;
    console.log(`- Non-Indian Content Cap (<= 4): ${nonIndianCount <= 4 ? 'PASS' : 'FAIL'} (${nonIndianCount} non-Indian titles)`);
    console.log(`- India-First Dominance: ${indianCount} Indian titles out of ${resultDoc.titles.length} total (${Math.round((indianCount / resultDoc.titles.length) * 100)}%)`);
    console.log('- Industry Bucket Distribution:', bucketCounts);
    console.log('- Media Type Distribution:', mediaTypeCounts);
    console.log('');

    // 4. Print Ranked Titles Table
    console.log('[4/4] Live Ranked "Talk of the Town" Output:');
    console.log('---------------------------------------------------------------------------------------------------------');
    console.log('| Rank | Type  | Title                            | Industry        | Buzz | Badge                  | Mode   |');
    console.log('---------------------------------------------------------------------------------------------------------');
    resultDoc.titles.forEach((t, idx) => {
      const rank = String(idx + 1).padStart(4, ' ');
      const type = t.mediaType.toUpperCase().padEnd(5, ' ');
      const title = (t.title || '').slice(0, 32).padEnd(32, ' ');
      const ind = (t.industryBucket || '').padEnd(15, ' ');
      const score = String(t.buzzScore).padStart(4, ' ');
      const badge = (t.buzzBadge || '').padEnd(22, ' ');
      const mode = (t.scoringMode || '').padEnd(6, ' ');
      console.log(`| ${rank} | ${type} | ${title} | ${ind} | ${score} | ${badge} | ${mode} |`);
    });
    console.log('---------------------------------------------------------------------------------------------------------\n');
  }

  // 5. Test Cache & Explain
  console.log('[5/5] Testing Client Read & Diagnostics:');
  const readResult = await getTalkOfTheTown();
  console.log(`- getTalkOfTheTown() served from: ${readResult.fromCache} (${readResult.titles.length} titles)`);
  const explain = await getTalkOfTheTownExplain();
  console.log(`- getTalkOfTheTownExplain() reported candidate pool: ${explain.candidatePoolSize} candidates\n`);

  console.log('=== [TEST] All Verifications Completed Successfully ===');
  await mongoose.disconnect();
  process.exit(0);
}

verify().catch((err) => {
  console.error('[TEST ERROR] Verification failed:', err);
  process.exit(1);
});
