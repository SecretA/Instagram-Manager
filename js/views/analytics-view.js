import {account, main, esc} from '../core/state.js';
import {AnalyticsService} from '../services/analytics-service.js';
import {q, heading, panel} from './view-helpers.js';

export function analyticsView() {
  const series=account?AnalyticsService.series(account):[];
  main.innerHTML=heading('Analytics', 'Explore your audience across saved snapshots.')+panel('Date range','<div class="manage-fields"><label>From<input type="date" id="chartFrom" value="'+esc(series[0]?.date||'')+'"></label><label>To<input type="date" id="chartTo" value="'+esc(series.at(-1)?.date||'')+'"></label></div>')+'<div class="manage-charts" id="charts"></div>';
  const chartSpecs=[['Follower growth',['followers']],['Following growth',['following']],['New and lost followers',['gained','lost']],['Net follower growth',['net']],['Mutual and non-mutual followers',['mutual','nonMutual']],['Follower-to-following ratio',['ratio']]];
  const draw=()=>{
    const from=q('#chartFrom').value,to=q('#chartTo').value;
    const points=series.filter(s=>(!from||s.date>=from)&&(!to||s.date<=to));
    q('#charts').innerHTML=chartSpecs.map(([title,keys])=>{
      const vals=points.flatMap(p=>keys.map(k=>p[k])).filter(Number.isFinite);
      if(!vals.length)return panel(title,'<p>'+(!series.length?'Import a snapshot to start tracking.':points.length?'A comparison or ratio is unavailable for this range.':'No snapshots in this date range.')+'</p>');
      const lo=Math.min(0,...vals),hi=Math.max(1,...vals),width=360,height=130;
      const earliest=Date.parse(points[0].date),latest=Date.parse(points.at(-1).date);
      const x=p=>earliest===latest?width/2:40+(Date.parse(p.date)-earliest)/(latest-earliest)*(width-50);
      const y=v=>10+(hi-v)/(hi-lo)*(height-36);
      const colors=['#eb7658','#7358be'];
      const paths=keys.map((k,i)=>{
        const valid=points.filter(p=>Number.isFinite(p[k]));
        return '<polyline fill="none" stroke="'+colors[i]+'" stroke-width="2.5" points="'+valid.map(p=>x(p)+','+y(p[k])).join(' ')+'"/>'+valid.map(p=>'<circle cx="'+x(p)+'" cy="'+y(p[k])+'" r="3" fill="'+colors[i]+'"><title>'+esc(p.date)+' · '+k+' '+Number(p[k].toFixed(2))+'</title></circle>').join('');
      }).join('');
      const names={nonMutual:'non-mutual'};
      return panel(title,'<svg viewBox="0 0 360 130" role="img" aria-label="'+title+'"><path d="M40 10 V104 H350" fill="none" stroke="currentColor" opacity=".3"/><g fill="currentColor" font-size="9"><text x="0" y="15">'+Number(hi.toFixed(2))+'</text><text x="0" y="104">'+Number(lo.toFixed(2))+'</text><text x="40" y="124">'+esc(points[0].date)+'</text><text x="350" y="124" text-anchor="end">'+esc(points.at(-1).date)+'</text></g>'+paths+'</svg><p>'+keys.map((k,i)=>'<span style="color:'+colors[i]+'">●</span> '+(names[k]||k)+' '+(Number.isFinite(points.at(-1)[k])?Number(points.at(-1)[k].toFixed(2)):'—')).join(' &nbsp; ')+'</p>');
    }).join('');
  };
  q('#chartFrom').onchange=draw;q('#chartTo').onchange=draw;draw();
}
