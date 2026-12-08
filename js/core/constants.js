import { normalizeUsername, profileUrl } from '../utils/instagram-utils.js';
import { isSnapshotDate } from '../utils/date-utils.js';

export const DATABASE_NAME = 'instagram-follower-manager';
export const DATABASE_VERSION = 1;
export const Instagram = { username: normalizeUsername, url: profileUrl, date: isSnapshotDate };
