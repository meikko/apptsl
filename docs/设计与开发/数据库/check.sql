-- 仅在刚创建的隔离测试库运行，所有模拟行回滚。
BEGIN;
SET LOCAL search_path = apptsl, pg_catalog;
DO $$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
o uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid();
x uuid:=gen_random_uuid(); y uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
BEGIN
 INSERT INTO accounts(id,uid,owner_id) VALUES(a,'012345',o),(b,'123456',p);
 INSERT INTO wechat_identities(id,account_id,app_id,open_id,role) VALUES(o,a,'test','1','owner'),(p,b,'test','2','owner');
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
  UPDATE accounts SET owner_id=p WHERE id=a;
  RAISE EXCEPTION 'wrong owner';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 INSERT INTO vehicle_bindings(binding_id,account_id,vin,consented_at,consent_version) VALUES(x,a,'TEST00000000V1N01',now(),'v1'),(y,b,'TEST00000000V1N02',now(),'v1');
 BEGIN
  UPDATE vehicle_bindings SET vin='TEST00000000V1N01' WHERE binding_id=y;
  RAISE EXCEPTION 'duplicate VIN';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  UPDATE vehicle_bindings SET account_id=a WHERE binding_id=y;
  RAISE EXCEPTION 'duplicate account';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 INSERT INTO wechat_identities(id,account_id,app_id,open_id,role,binding_id,alias) VALUES(v,a,'test','3','member',x,'family');
 BEGIN
  UPDATE wechat_identities SET binding_id=y WHERE id=v;
  RAISE EXCEPTION 'cross account member';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 UPDATE vehicle_bindings SET status='active',bound_at=now() WHERE binding_id=x;
 INSERT INTO sessions(identity_id,client,token_digest,expires_at)
 SELECT who,terminal,convert_to(who::text||terminal,'UTF8'),now()+interval '1 day'
 FROM unnest(ARRAY[o,v]) AS who CROSS JOIN unnest(ARRAY['wx','h5']) AS terminal;
 IF (SELECT count(*) FROM sessions WHERE identity_id IN(o,v))<>4 THEN RAISE EXCEPTION 'missing shared sessions'; END IF;
 BEGIN
  INSERT INTO sessions(identity_id,client,token_digest,expires_at) VALUES(v,'invalid','test',now()+interval '1 day');
  RAISE EXCEPTION 'unknown client';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO drives(id,binding_id,start_at,quality,rule_version) VALUES(d,x,now(),'partial',1);
 BEGIN
  INSERT INTO drive_points(binding_id,drive_id,ts,event_refs) VALUES(y,d,now(),'{}');
  RAISE EXCEPTION 'cross binding point';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 INSERT INTO drive_points(binding_id,drive_id,ts,event_refs,speed_kmh) VALUES(x,d,now(),'{}',0);
 BEGIN
  UPDATE drive_points SET lat=30 WHERE drive_id=d;
  RAISE EXCEPTION 'partial location';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO telemetry_events(binding_id,event_time,source,dedup_key,signals,quality) VALUES(x,now(),'telemetry','sample','{}','{}');
 BEGIN
  INSERT INTO telemetry_events(binding_id,event_time,source,dedup_key,signals,quality,is_resend) VALUES(x,now(),'telemetry','sample','{}','{}',true);
  RAISE EXCEPTION 'duplicate event';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  UPDATE drives SET quality='invalid' WHERE id=d;
  RAISE EXCEPTION 'invalid quality';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  UPDATE drives SET soc_ms=ARRAY[1,2] WHERE id=d;
  RAISE EXCEPTION 'invalid histogram';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE drives SET soc_ms=array_fill(0::bigint,ARRAY[10]) WHERE id=d;
 INSERT INTO coverage_intervals(binding_id,signal_group,start_at,end_at,state)
 VALUES(x,'drive',now(),now()+interval '1 hour','covered'),(x,'drive',now()+interval '1 hour',NULL,'gap');
 BEGIN
  INSERT INTO coverage_intervals(binding_id,signal_group,start_at,end_at,state)
  VALUES(x,'drive',now()+interval '30 min',now()+interval '75 min','gap');
  RAISE EXCEPTION 'overlapping windows';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 DELETE FROM coverage_intervals WHERE binding_id=x;
 DELETE FROM drives WHERE id=d;
 IF EXISTS(SELECT FROM drive_points WHERE drive_id=d) THEN RAISE EXCEPTION 'cascade'; END IF;
 DELETE FROM wechat_identities WHERE id=v;
 IF EXISTS(SELECT FROM sessions WHERE identity_id=v) OR (SELECT count(*) FROM sessions WHERE identity_id=o)<>2 THEN RAISE EXCEPTION 'session isolation'; END IF;
 DELETE FROM telemetry_events WHERE binding_id=x;
 UPDATE vehicle_bindings SET status='ended',ended_at=now(),purged_at=now(),stopped_at=now(),vin=NULL,auth_state='removed' WHERE binding_id=x;
 BEGIN
  UPDATE vehicle_bindings SET cleanup_state='retry' WHERE binding_id=x;
  RAISE EXCEPTION 'retry without credentials';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE vehicle_bindings SET cleanup_state='retry',vin='TEST00000000V1N01',token_box='sample',key_id='test',
 auth_state='valid',cleanup_retry_at=now(),cleanup_deadline_at=now()+interval '1 hour' WHERE binding_id=x;
 BEGIN
  UPDATE vehicle_bindings SET auth_state='reauth' WHERE binding_id=x;
  RAISE EXCEPTION 'split cleanup transition';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  UPDATE vehicle_bindings SET cleanup_retry_at=cleanup_deadline_at+interval '1 second' WHERE binding_id=x;
  RAISE EXCEPTION 'late retry';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO vehicle_bindings(account_id,vin,consented_at,consent_version) VALUES(a,'TEST00000000V1N01',now(),'v1');
 IF NOT EXISTS(SELECT FROM vehicle_bindings WHERE account_id=a AND binding_id<>x AND ended_at IS NULL) THEN RAISE EXCEPTION 'rebind'; END IF;
 UPDATE vehicle_bindings SET cleanup_state='superseded',vin=NULL,token_box=NULL,key_id=NULL,auth_state='removed',cleanup_retry_at=NULL WHERE binding_id=x;
END $$;

-- 同时验证纯空账户和已彻底清理的解绑账户，保留延迟外键直至转入完成。
SET CONSTRAINTS ALL DEFERRED;
DO $$
DECLARE dest uuid; target uuid; old_account uuid; ident uuid; n int;
BEGIN
 SELECT account_id,binding_id INTO STRICT dest,target FROM vehicle_bindings WHERE vin='TEST00000000V1N02';
 UPDATE vehicle_bindings SET status='active',bound_at=now() WHERE binding_id=target;
 FOR n IN 1..3 LOOP
  old_account:=gen_random_uuid(); ident:=gen_random_uuid();
  INSERT INTO accounts(id,uid,owner_id) VALUES(old_account,'99999'||n,ident);
  INSERT INTO wechat_identities(id,account_id,app_id,open_id,role) VALUES(ident,old_account,'test','old'||n,'owner');
  INSERT INTO sessions(identity_id,client,token_digest,expires_at) VALUES(ident,'wx','old',now()+interval '1 day');
  IF n>=2 THEN
   INSERT INTO vehicle_bindings(account_id,consented_at,consent_version,status,auth_state,ended_at,stopped_at,purged_at,cleanup_state)
    VALUES(old_account,now(),'v1','ended','removed',now(),now(),now(),CASE WHEN n=2 THEN 'verified' ELSE 'unknown' END);
   DELETE FROM vehicle_bindings WHERE account_id=old_account AND status='ended' AND purged_at IS NOT NULL
    AND cleanup_state IN ('none','verified','superseded','unknown') AND vin IS NULL AND token_box IS NULL AND key_id IS NULL AND cleanup_retry_at IS NULL;
   IF NOT FOUND THEN RAISE EXCEPTION 'ended row not removed'; END IF;
  END IF;
  DELETE FROM wechat_identities WHERE id=ident;
  DELETE FROM accounts WHERE id=old_account;
  INSERT INTO wechat_identities(account_id,app_id,open_id,role,binding_id,alias)
    VALUES(dest,'test','old'||n,'member',target,'family');
  IF EXISTS(SELECT FROM sessions WHERE identity_id=ident) THEN RAISE EXCEPTION 'old session'; END IF;
 END LOOP;
END $$;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT count(distinct table_name) AS tables,count(*) AS columns FROM information_schema.columns WHERE table_schema='apptsl';
ROLLBACK;
