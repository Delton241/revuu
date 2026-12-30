import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const a='10000000-0000-0000-0000-000000000001', b='10000000-0000-0000-0000-000000000002'
await db.exec(`create role anon;create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.user_id',true),'')::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users values ('${a}'),('${b}');`)
await db.exec(readFileSync(new URL('./001_revuu.sql',import.meta.url),'utf8'))
await db.exec(readFileSync(new URL('./002_revuu_plus.sql',import.meta.url),'utf8'))
await db.exec(`insert into channels(id,name,subscribers,themes,independent) values('UC2ruguOcwnVR2_4DtiGnmLg','TheGreatReview',650000,array['gaming','culture'],true);
insert into videos(id,channel_id,title,position) values('Ss6vLmLcCbU','UC2ruguOcwnVR2_4DtiGnmLg','Test',1);
set role authenticated;
set app.user_id='${a}';
insert into profiles(id,handle,is_plus) values ('${a}','alice',true);
insert into diary(video_id,watched_on,rating) values ('Ss6vLmLcCbU',current_date,9);
insert into reviews(video_id,body) values ('Ss6vLmLcCbU','Critique');
insert into proposals(handle) values ('nouvellechaine');
`)
assert.equal((await db.query(`select is_plus from profiles where id='${a}'`)).rows[0].is_plus,false)
await assert.rejects(db.exec(`update profiles set is_plus=true where id='${a}'`))
await assert.rejects(db.exec(`select * from proposals`))
const count=async table=>(await db.query('select * from '+table)).rows.length
assert.equal(await count('diary'),1)
await db.exec(`set app.user_id='${b}';insert into profiles(id,handle) values ('${b}','bob');`)
assert.equal(await count('diary'),0)
assert.equal(await count('reviews'),1)
await db.exec('delete from reviews')
assert.equal(await count('reviews'),1)
await assert.rejects(db.exec(`insert into reviews(owner,video_id,body) values ('${a}','Ss6vLmLcCbU','Imposture')`))
await assert.rejects(db.exec('delete from videos'))
await db.exec('reset role; set role anon')
assert.equal(await count('reviews'),1)
await assert.rejects(count('diary'))
await db.close()
console.log('OK: journal privé, critiques publiques, Revuu+ protégé, propositions isolées, catalogue protégé')
