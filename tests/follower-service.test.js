import { Instagram } from '../js/core/constants.js';
import { createStore } from '../js/core/database.js';
import { AccountRepository } from '../js/repositories/account-repository.js';
import { SnapshotRepository } from '../js/repositories/snapshot-repository.js';
import { ImportService } from '../js/services/import-service.js';
import { FollowerService } from '../js/services/follower-service.js';
import { AnalyticsService } from '../js/services/analytics-service.js';
import { ExportService } from '../js/services/export-service.js';

const tests = [];
const test = (name, run) => tests.push({name, run});
function equal(actual, expected, message = 'Unexpected result') {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw Error(message + '\nExpected ' + JSON.stringify(expected) + '\nReceived ' + JSON.stringify(actual));
  }
}
async function rejects(action) {
  try { await action(); }
  catch (error) {
    if (!error?.message) throw Error('Failure lacked a diagnostic');
    return;
  }
  throw Error('Expected validation to fail');
}
function file(name, body) {
  return new File([typeof body === 'string' ? body : JSON.stringify(body)], name, {type:'application/json'});
}
function relationship(username) {
  return {username, timestamp:null, url:Instagram.url(username)};
}
function add(account, date, followers, following) {
  return SnapshotRepository.add(account, date, {
    followers:followers.map(relationship), following:following.map(relationship)
  });
}
const newAccount = () => AccountRepository.create('harbor.studio','Harbor Studio');
const names = rows => rows.map(row => row.username).sort();
const list = (account, category) => names(FollowerService.rows(account, category));
test('Imports multipart Instagram HTML exports and validates the selection', async () => {
  const one = file('followers_1.html', '<a href="https://www.instagram.com/Alice/">Alice</a>');
  const two = file('followers_2.html', '<a href="https://instagram.com/bob">bob</a>');
  const following = file('following.html',
    '<h2>alice</h2><a href="https://www.instagram.com/_u/alice">profile</a>');
  equal(await ImportService.parse([two,following,one]), {
    followers:[relationship('bob'),relationship('alice')],
    following:[relationship('alice')]
  });
  await rejects(() => ImportService.parse([two,following]));
  await rejects(() => ImportService.parse([one,following,file('following.json',[])]));
  await rejects(() => ImportService.parse([one,file('following.html','{}')]));
  const empty = file('following.html','<!doctype html><title>Following</title><h1>Following</h1>');
  equal((await ImportService.parse([one,empty])).following, []);
});

const fixtureNames = ['followers_1.json','followers_2.json','following.json'];
async function fixtures(folder = '', files = fixtureNames) {
  return Promise.all(files.map(async name => {
    const response = await fetch(new URL('./fixtures/'+folder+name, import.meta.url));
    if (!response.ok) throw Error('Could not load ' + name);
    return file(name, await response.text());
  }));
}
test('Alice, Bob, Charlie baseline and Emily update produce the expected categories and zero net growth', async () => {
  const owner = newAccount();
  const files = ['followers_1.json','following.json'];
  for (const [folder,date] of [['first/','2024-01-01'],['second/','2024-02-01']]) {
    const parsed = await ImportService.parse(await fixtures(folder,files));
    SnapshotRepository.add(owner,date,parsed);
    if (folder === 'first/') {
      equal(list(owner,'All Followers'),['alice','bob','charlie']);
      equal(list(owner,'All Following'),['alice','bob','david']);
      equal(list(owner,'Not Following Back'),['david']);
      equal(list(owner,'Mutual Followers'),['alice','bob']);
      equal(list(owner,"Followers I Don't Follow Back"),['charlie']);
      equal(list(owner,'Unfollowers'),[]);
      equal(list(owner,'New Followers'),[]);
    }
  }
  const expected = {
    'All Followers':['alice','charlie','emily'], 'All Following':['alice','bob','david'],
    'Not Following Back':['bob','david'], 'Mutual Followers':['alice'],
    "Followers I Don't Follow Back":['charlie','emily'], 'New Followers':['emily'],
    'Lost Followers':['bob'], 'Unfollowers':['bob'], 'New Following':[], 'Accounts I Stopped Following':[]
  };
  for (const [category,accounts] of Object.entries(expected)) equal(list(owner,category),accounts,category);
  const last = AnalyticsService.series(owner).at(-1);
  equal([last.gained,last.lost,last.net,last.ratio],[1,1,0,1]);
});
test('Official export shapes, multipart merging, username normalization, links, and timestamps', async () => {
  const parsed = await ImportService.parse((await fixtures()).reverse());
  equal(names(parsed.followers),['coast.walks','iris.photo','mira.studio']);
  equal(names(parsed.following),['luca.cooks','mira.studio']);
  const iris = parsed.followers.find(row => row.username === 'iris.photo');
  equal(iris.url, 'https://www.instagram.com/iris.photo/');
  equal(iris.timestamp,1704103200);
  equal(parsed.followers.find(row => row.username === 'coast.walks').timestamp,null);
});
test('Invalid, incomplete, or repeated files leave existing snapshots untouched', async () => {
  const [one,two,following] = await fixtures();
  const owner = newAccount();
  add(owner,'2024-01-01',['baseline'],[]);
  const before = JSON.stringify(owner);
  const badInputs = [[one],[following],[two,following],[one,two,file('followers_4.json',[]),following],
    [one,one,following],[one,following,following],[one,file('following.json','{bad json')],
    [one,file('following.json',{relationships_followers:[]})],
    [one,file('following.json',[{string_list_data:[{value:'bad/name'}]}])]];
  for (const files of badInputs) {
    await rejects(async () => SnapshotRepository.add(owner,'2024-02-01',await ImportService.parse(files)));
    equal(JSON.stringify(owner),before);
  }
});
test('Imports labeled connection records, singleton profiles, and photo URLs through backups', async () => {
  const imageUrl = 'https://scontent.cdninstagram.com/avatar.jpg';
  const record = {timestamp:1700000000,media:[],label_values:[
    {label:'Username',value:'Alice'},{label:'Name',value:'Alice Example'}
  ],profile_picture_url:imageUrl};
  const input = [
    file('followers_1.json',[]),file('following.json',[]),
    file('blocked_profiles.json',[record]),file('restricted_profiles.json',record),
    file("profiles_you've_favorited.json",[]),
    file('recent_follow_requests.json',{relationships_permanent_follow_requests:[
      {string_list_data:[{value:'bob',profile_picture_url:'https://example.com/avatar.jpg'}]}
    ]})
  ];
  const parsed = await ImportService.parse(input);
  const alice = {...relationship('alice'),timestamp:record.timestamp,imageUrl};
  equal(parsed.connections,{
    blocked_profiles:[alice],restricted_profiles:[alice],"profiles_you've_favorited":[],
    recent_follow_requests:[relationship('bob')]
  });
  await rejects(() => ImportService.parse([...input,file('blocked_profiles.html','')]));
  const owner = newAccount();
  SnapshotRepository.add(owner,'2024-01-01',parsed);
  const restored = ExportService.restore({version:1,data:{accounts:[owner]},preferences:{}});
  equal(restored.data.accounts[0].snapshots[0].connections,parsed.connections);
});
test('An empty complete export is a valid baseline', async () => {
  const parsed = await ImportService.parse([file('followers_1.json',[]),file('following.json',{relationships_following:[]})]);
  equal(parsed,{followers:[],following:[]});
  const owner=newAccount();
  SnapshotRepository.add(owner,'2024-01-01',parsed);
  equal(AnalyticsService.series(owner)[0].ratio,null);
});
test('First snapshot establishes a baseline with no inferred changes', () => {
  const owner = newAccount();
  const first = add(owner,'2024-01-01',['iris','mira'],['mira','luca']);
  equal(first.account,owner.username);
  equal(first.followerCount,2);
  equal(first.followingCount,2);
  equal(Boolean(first.id && Date.parse(first.imported)),true);
  for (const category of ['New Followers','Lost Followers','Unfollowers','New Following','Accounts I Stopped Following']) {
    equal(list(owner,category),[],category);
  }
  equal(AnalyticsService.series(owner)[0].net,null);
});
test('Current relationships and chronological set differences', () => {
  const owner = newAccount();
  add(owner,'2024-01-01',['iris','mira'],['mira','luca']);
  add(owner,'2024-02-01',['mira','sam','lee'],['mira','lee','zoe']);
  const expected = {
    'All Followers':['lee','mira','sam'], 'All Following':['lee','mira','zoe'],
    'Mutual Followers':['lee','mira'], 'Not Following Back':['zoe'],
    "Followers I Don't Follow Back":['sam'], 'New Followers':['lee','sam'],
    'Lost Followers':['iris'], 'New Following':['lee','zoe'], 'Accounts I Stopped Following':['luca']
  };
  for (const [category,users] of Object.entries(expected)) equal(list(owner,category),users,category);
  const last=AnalyticsService.series(owner).at(-1);
  equal([last.followers,last.following,last.mutual,last.nonMutual,last.gained,last.lost,last.net,last.ratio],[3,3,2,1,2,1,1,1]);
});
test('Out-of-order snapshots, loss windows, returns, repeated losses, and deletion', () => {
  const owner=newAccount();
  add(owner,'2024-01-01',['mira'],['mira']);
  add(owner,'2024-04-01',[],['mira']);
  add(owner,'2024-03-01',['mira'],[]);
  add(owner,'2024-02-01',[],[]);
  const events=() => FollowerService.rows(owner,'Unfollowers').map(e=>[
    e.username,e.lastSeen,e.lostDate,e.returned,e.stillFollowing
  ]).sort((a,b)=>a[2].localeCompare(b[2]));
  equal(events(),[
    ['mira','2024-01-01','2024-02-01','2024-03-01',true],
    ['mira','2024-03-01','2024-04-01',null,true]
  ]);
  owner.snapshots=owner.snapshots.filter(s=>s.date!=='2024-03-01');
  equal(events(),[['mira','2024-01-01','2024-02-01',null,true]]);
  owner.snapshots.shift();
  equal(events(),[]);
});
test('Duplicate dates and invalid calendar dates cannot overwrite a snapshot', async () => {
  const owner=newAccount();
  add(owner,'2024-02-29',['known'],[]);
  await rejects(()=>add(owner,'2024-02-29',['replacement'],[]));
  await rejects(()=>add(owner,'2024-02-30',[],[]));
  equal(owner.snapshots.length,1);
  equal(list(owner,'All Followers'),['known']);
});
test('Separate accounts retain independent annotations and histories', () => {
  const a=newAccount(), b=AccountRepository.create('quiet.co','Quiet');
  add(a,'2024-01-01',['shared'],[]);
  add(b,'2024-01-01',['shared'],['shared']);
  add(a,'2024-02-01',[],[]);
  a.marks.shared={favorite:true, reviewed:true, ignored:false};
  equal(list(a,'Unfollowers'),['shared']);
  equal(list(b,'Unfollowers'),[]);
  equal(list(b,'Mutual Followers'),['shared']);
  equal(Object.keys(b.marks),[]);
});
async function exportedFile(action) {
  // Capture this test page's download link while exercising the production writer.
  const click = HTMLAnchorElement.prototype.click;
  let download;
  HTMLAnchorElement.prototype.click = function () {
    download = {name:this.download, contents:fetch(this.href).then(response => response.text())};
  };
  try { action(); } finally { HTMLAnchorElement.prototype.click = click; }
  if (!download) throw Error('No download was created');
  return {name:download.name, contents:await download.contents};
}
test('CSV contains the chosen accounts and their review state', async () => {
  const rows = [{...relationship('mira'), reviewed:true}];
  const csv = await exportedFile(() => ExportService.csv(rows,'selected.csv'));
  equal(csv.name,'selected.csv');
  const [head, row] = csv.contents.split('\r\n');
  const columns = head.split(',');
  const cells = row.split(',').map(cell=>JSON.parse(cell));
  equal(cells[columns.indexOf('username')],'mira');
  equal(cells[columns.indexOf('url')],'https://www.instagram.com/mira/');
  equal(cells[columns.indexOf('reviewed')],'true');
});
test('Backup restoration preserves data and rejects malformed schemas', async () => {
  const owner=newAccount();
  add(owner,'2024-01-01',['mira'],['iris']);
  owner.marks.mira={favorite:true};
  const exported = await exportedFile(() => ExportService.backup({accounts:[owner]},{active:owner.username,theme:'dark'}));
  const backup=JSON.parse(exported.contents);
  const restored=ExportService.restore(backup);
  equal(restored.preferences,{active:owner.username,theme:'dark'});
  const a=restored.data.accounts[0];
  equal(list(a,'All Followers'),['mira']);
  equal(a.marks.mira.favorite,true);
  equal(a.snapshots[0].id,owner.snapshots[0].id);
  for(const mutate of [
    b => {b.version=999;}, b=>{b.data.accounts.push(b.data.accounts[0]);},
    b=>{b.data.accounts[0].snapshots[0].date='bad';},
    b=>{b.data.accounts[0].snapshots[0].followers[0].username='bad/name';},
    b=>{b.data.accounts[0].marks.mira.favorite='yes';}
  ]) {
    const invalid=structuredClone(backup);
    mutate(invalid);
    await rejects(()=>ExportService.restore(invalid));
  }
});

async function withDatabase(run) {
  const dbName='ifm-acceptance-'+crypto.randomUUID();
  const connections=[];
  function connect() {
    const store=createStore(dbName);
    connections.push(store);
    return store;
  }
  try { await run(connect,dbName); }
  finally {
    for(const store of connections) await store.close();
    await new Promise((resolve,reject)=>{
      const req=indexedDB.deleteDatabase(dbName);
      req.onsuccess=resolve;
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(Error('Temporary database remained open'));
    });
  }
}
test('IndexedDB preserves account data and review state after an actual page reload', () => withDatabase(async (connect,dbName) => {
  const store=connect();
  await store.load();
  const owner=newAccount();
  add(owner,'2024-01-01',['mira'],['lee']);
  owner.marks.mira={reviewed:true,favorite:true};
  await store.save({accounts:[owner]});
  await store.close();
  const frame=document.createElement('iframe');
  frame.hidden=true;
  const target=new URL('./fixtures/read-after-refresh.html',import.meta.url);
  target.searchParams.set('db',dbName);
  frame.src=target;
  async function read(navigate) {
    const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
    navigate();
    await loaded;
    return frame.contentWindow.readStoredAccounts();
  }
  try {
    const first=await read(()=>document.body.append(frame));
    equal(first.accounts[0].marks.mira,owner.marks.mira);
    const after=await read(()=>frame.contentWindow.location.reload());
    equal(after.accounts[0].snapshots[0].id,owner.snapshots[0].id);
    equal(after.accounts[0].marks.mira,owner.marks.mira);
    equal(names(after.accounts[0].snapshots[0].followers),['mira']);
  } finally {frame.remove();}
}));
test('Concurrent stale writes cannot overwrite a newer account history', () => withDatabase(async connect => {
  const first=connect(), second=connect();
  await Promise.all([first.load(), second.load()]);
  await first.save({accounts:[newAccount()]});
  await rejects(()=>second.save({accounts:[]}));
  equal((await second.load()).accounts.length,1);
}));
test('100,000 followers import, deduplicate, compare, and persist across fresh connections', () => withDatabase(async connect => {
  const count=100000;
  const followers=Array.from({length:count},(_,index)=>({string_list_data:[{value:'fixture_'+index,timestamp:1704103200}]}));
  const part1=file('followers_1.json',followers.slice(0,count/2));
  const part2=file('followers_2.json',followers.slice(count/2-1));
  const following=file('following.json',{relationships_following:[followers[0],followers.at(-1)]});
  followers.length=0;
  const parsed=await ImportService.parse([part2,following,part1]);
  equal(parsed.followers.length,count);
  const owner=newAccount();
  SnapshotRepository.add(owner,'2024-01-01',parsed);
  equal(list(owner,'Mutual Followers'),['fixture_0','fixture_99999']);
  const writer=connect();
  await writer.load();
  await writer.save({accounts:[owner]});
  await writer.close();
  const reader=connect();
  const reopened=(await reader.load()).accounts[0];
  equal(reopened.snapshots[0].followers.length,count);
  equal(FollowerService.rows(reopened,"Followers I Don't Follow Back").length,count-2);
  equal(list(reopened,'Mutual Followers'),['fixture_0','fixture_99999']);
}));

const results=document.querySelector('#results');
const summary=document.querySelector('#summary');
const button=document.querySelector('#run');
async function run() {
  button.disabled=true;
  results.replaceChildren();
  let passed=0;
  document.documentElement.dataset.testStatus='running';
  for (const {name,run:execute} of tests) {
    const row=document.createElement('li');
    row.textContent=name+' …';
    results.append(row);
    summary.textContent='Running '+name;
    await new Promise(resolve=>setTimeout(resolve,0));
    const start=performance.now();
    try {
      await execute();
      passed++;
      row.textContent='PASS · '+name+' ('+Math.round(performance.now()-start)+' ms)';
    } catch(error) {
      row.textContent='FAIL · '+name;
      const details=document.createElement('pre');
      details.textContent=error.stack || error.message;
      row.append(details);
    }
  }
  document.documentElement.dataset.testStatus=passed===tests.length?'passed':'failed';
  summary.textContent=passed+' of '+tests.length+' tests passed.';
  button.disabled=false;
}
button.onclick=run;
run();
