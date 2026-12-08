import { FollowerService } from './follower-service.js';

export const AnalyticsService = {
  series(account) {
    return (account?.snapshots || []).map((s,i,all) => {
      const previous = all[i-1];
      const followers = s.followers.length, following = s.following.length;
      const nonMutual = FollowerService.difference(s.followers,s.following).length;
      const gained = previous ? FollowerService.difference(s.followers,previous.followers).length : null;
      const lost = previous ? previous.followers.length + gained - followers : null;
      return {date:s.date,followers,following,mutual:followers-nonMutual,nonMutual,
        gained,lost,net:previous ? gained-lost : null,ratio:following ? followers/following : null};
    });
  }
};
