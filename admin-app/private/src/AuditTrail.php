<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

function audit_modules(): array {
    return ['dashboard'=>'Dashboard','analytics'=>'Analytics','affiliate'=>'Affiliate','inbox'=>'Messages','consents'=>'Cookie consent','redirects'=>'301 redirects','seo'=>'SEO manager','content'=>'Content','pricing'=>'Fares','jobs'=>'Automation & logs','backups'=>'Backups','users'=>'Users & access','audit'=>'Audit trail'];
}
function audit_actions(): array {
    return ['login'=>'Signed in','logout'=>'Signed out','login_failed'=>'Failed sign-in','login_blocked'=>'Sign-in rate limited','csrf_rejected'=>'Security check rejected','access_denied'=>'Access denied','create'=>'Account created','update'=>'Account updated','reset_password'=>'Password reset','change_password'=>'Password changed','revoke_sessions'=>'Sessions revoked','archive'=>'Account deleted','add_live'=>'Redirect added','edit_live'=>'Redirect updated','delete_live'=>'Redirect removed','publish_requested'=>'SEO publication requested','upsert'=>'SEO override saved','delete'=>'Deleted','fare_saved'=>'Fare saved','fare_save_failed'=>'Fare save not confirmed','save_draft'=>'Fare draft saved','approve_for_export'=>'Fare approved for export','export_approved'=>'Approved changes exported','export'=>'Data exported','set_turnstile'=>'Spam protection changed','message_recipients_saved'=>'Message recipients changed','backup_create'=>'Manual backup requested','backup_result'=>'Manual backup result','backup_download'=>'Backup download','backup_verify'=>'Backup checksum verification','backup_delete'=>'Manual backup deletion','notification_settings'=>'Notification settings changed','notification_test'=>'Notification test requested','refresh_requested'=>'Data refresh requested','refresh_result'=>'Data refresh','refresh_gsc'=>'Search Console refresh','refresh_index'=>'Index inspection refresh','refresh_queries'=>'Search queries refresh'];
}
function audit_security_actions(): array { return ['login_failed','login_blocked','csrf_rejected','access_denied']; }
function audit_date($value): string {
    if (!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$value)) return '';
    $date=DateTimeImmutable::createFromFormat('!Y-m-d',$value,new DateTimeZone('Asia/Jerusalem'));
    return $date&&$date->format('Y-m-d')===$value&&$value>='2000-01-01'&&$value<='9998-12-31'?$value:'';
}
function audit_filters(array $input,?DateTimeImmutable $now=null): array {
    $today=($now??new DateTimeImmutable('now'))->setTimezone(new DateTimeZone('Asia/Jerusalem'));
    $from=array_key_exists('from',$input)?audit_date($input['from']):$today->modify('-29 days')->format('Y-m-d');
    $to=array_key_exists('to',$input)?audit_date($input['to']):$today->format('Y-m-d');
    $actor=is_string($input['actor']??null)?$input['actor']:'';
    if ($actor!==''&&$actor!=='none'&&!preg_match('/^[1-9]\d{0,17}$/D',$actor)) $actor='';
    $module=is_string($input['module']??null)&&isset(audit_modules()[$input['module']])?$input['module']:'';
    $action=is_string($input['action']??null)&&isset(audit_actions()[$input['action']])?$input['action']:'';
    $q=is_string($input['q']??null)?mb_substr(trim($input['q']),0,120,'UTF-8'):'';
    $size=filter_var($input['size']??50,FILTER_VALIDATE_INT);
    $page=filter_var($input['p']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>1000000]]);
    return ['from'=>$from,'to'=>$to,'actor'=>$actor,'module'=>$module,'action'=>$action,'q'=>$q,'size'=>in_array($size,[25,50,100],true)?$size:50,'p'=>$page?:1,'dir'=>($input['dir']??null)==='asc'?'asc':'desc'];
}
function audit_scope(array $user): array {
    return array_keys(array_filter(audit_modules(),static fn($label,$module)=>role_allows((string)$user['role'],$module),ARRAY_FILTER_USE_BOTH));
}
function audit_joins(): string {
    // Account references are canonical decimal ASCII, not natural-language text.
    // Compare exact bytes to avoid connection/table collation conflicts or numeric coercion.
    return " FROM admin_audit a LEFT JOIN admin_users u ON u.id=a.actor_id LEFT JOIN admin_users t ON a.module='users' AND CAST(a.item_id AS BINARY)=CAST(CAST(t.id AS CHAR CHARACTER SET ascii) AS BINARY)";
}
function audit_where(array $user,array $f,bool $filtered=true): array {
    $scope=audit_scope($user);
    if (!role_allows((string)$user['role'],'audit')||!$scope) return [' WHERE 1=0',[]];
    $conditions=['a.module IN ('.implode(',',array_fill(0,count($scope),'?')).')'];$params=$scope;
    if (!$filtered) return [' WHERE '.implode(' AND ',$conditions),$params];
    foreach (['from','to'] as $key) {
        if ($f[$key]==='') continue;
        $date=new DateTimeImmutable($f[$key],new DateTimeZone('Asia/Jerusalem'));
        if ($key==='to') $date=$date->modify('+1 day');
        $conditions[]='a.occurred_at '.($key==='from'?'>=':'<').' ?';
        $params[]=$date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }
    if ($f['from']!==''&&$f['to']!==''&&$f['from']>$f['to']) $conditions[]='1=0';
    if ($f['actor']==='none') $conditions[]='a.actor_id IS NULL';
    elseif ($f['actor']!=='') { $conditions[]='a.actor_id=?';$params[]=$f['actor']; }
    foreach (['module','action'] as $key) if ($f[$key]!=='') { $conditions[]='a.'.$key.'=?';$params[]=$f[$key]; }
    if ($f['q']!=='') {
        $like='%'.strtr($f['q'],['!'=>'!!','%'=>'!%','_'=>'!_']).'%';
        $fields=['u.username','t.username','a.module','a.action','a.item_id'];
        // Only known, non-secret detail fields participate in search, not raw JSON.
        foreach (['role','previous_role','status','commit','source_path','target_path','proposed_amount','approved_amount','old_amount','new_amount','records','count'] as $key)
            $fields[]="JSON_UNQUOTE(JSON_EXTRACT(a.details_json,'$.".$key."'))";
        $conditions[]='('.implode(' OR ',array_map(static fn($field)=>"CONVERT(".$field." USING utf8mb4) COLLATE utf8mb4_unicode_ci LIKE CONVERT(? USING utf8mb4) COLLATE utf8mb4_unicode_ci ESCAPE '!'", $fields)).')';
        foreach($fields as $unused) $params[]=$like;
    }
    return [' WHERE '.implode(' AND ',$conditions),$params];
}
function audit_rows(array $user,array $f,int $limit,int $offset=0,?int $event=null,?array $cursor=null,?int $highWater=null): array {
    [$where,$params]=audit_where($user,$f,$event===null);
    if ($event!==null) { $where.=' AND a.id=?';$params[]=$event; }
    if ($highWater!==null) { $where.=' AND a.id<=?';$params[]=$highWater; }
    $direction=$f['dir']==='asc'?'ASC':'DESC';$cmp=$direction==='ASC'?'>':'<';
    if ($cursor!==null) { $where.=" AND (a.occurred_at $cmp ? OR (a.occurred_at=? AND a.id $cmp ?))";array_push($params,$cursor[0],$cursor[0],$cursor[1]); }
    $limit=max(1,min(500,$limit));$offset=max(0,$offset);
    return query_all('SELECT a.id,a.actor_id,a.occurred_at,a.action,a.module,a.item_id,a.details_json,u.username,t.username AS target_username'.audit_joins().$where." ORDER BY a.occurred_at $direction,a.id $direction LIMIT $limit OFFSET $offset",$params);
}
function audit_total(array $user,array $f): int {
    [$where,$params]=audit_where($user,$f);
    return (int)(query_one('SELECT COUNT(*) AS n'.audit_joins().$where,$params)['n']??0);
}
function audit_summary(array $user): array {
    [$where,$params]=audit_where($user,[],false);
    return query_one("SELECT COUNT(*) AS total,COALESCE(SUM(a.occurred_at>NOW()-INTERVAL 1 DAY),0) AS recent,COALESCE(SUM(a.action='login' AND a.occurred_at>NOW()-INTERVAL 1 DAY),0) AS signins,COALESCE(SUM(a.action='login_failed' AND a.occurred_at>NOW()-INTERVAL 1 DAY),0) AS failed FROM admin_audit a".$where,$params)??[];
}
function audit_actor_options(array $user): array {
    [$where,$params]=audit_where($user,[],false);
    return query_all('SELECT DISTINCT u.id,u.username FROM admin_audit a JOIN admin_users u ON a.actor_id=u.id'.$where.' ORDER BY u.username',$params);
}
function audit_actor(array $row): string {
    if ($row['username']!==null) return (string)$row['username'];
    return in_array($row['action'],['login_failed','login_blocked','csrf_rejected'],true)?'Unauthenticated':'System';
}
function audit_item(array $row): string {
    if (!empty($row['target_username'])) return (string)$row['target_username'];
    $item=$row['item_id']??null;
    return is_string($item)&&preg_match('~^[a-zA-Z0-9_./-]{1,500}$~D',$item)?$item:'';
}
function audit_safe_details(array $row): array {
    try { $data=json_decode((string)($row['details_json']??''),true,16,JSON_THROW_ON_ERROR); }
    catch (\Throwable $e) { return []; }
    if (!is_array($data)) return [];
    $safe=[];
    foreach (['role','previous_role'] as $key) if (is_string($data[$key]??null)&&in_array($data[$key],['owner','admin','editor','viewer'],true)) $safe[$key]=$data[$key];
    foreach (['active','previous_active','sessions_revoked','enabled','sitemap_refreshed'] as $key) if (is_bool($data[$key]??null)) $safe[$key]=$data[$key]?'Yes':'No';
    foreach (['count','records','published_baseline','previous_proposal','proposed_amount','approved_amount','old_amount','new_amount','days','recent','eligible','data','empty','failed','deferred','skipped','updated'] as $key) if (is_int($data[$key]??null)&&$data[$key]>=0) $safe[$key]=(string)$data[$key];
    foreach (['source_path','target_path'] as $key) if (is_string($data[$key]??null)&&preg_match('~^/[A-Za-z0-9_/-]{0,499}$~D',$data[$key])) $safe[$key]=$data[$key];
    if (is_string($data['commit']??null)&&preg_match('/^[a-f0-9]{40}$/D',$data['commit'])) $safe['commit']=$data['commit'];
    if (is_string($data['state']??null)&&in_array($data['state'],['draft','approved'],true)) $safe['state']=$data['state'];
    if (is_string($data['robots']??null)&&in_array($data['robots'],['index,follow','noindex,follow','noindex,nofollow'],true)) $safe['robots']=$data['robots'];
    if (is_string($data['status']??null)&&in_array($data['status'],['completed','failed','partial','skipped','disabled','busy'],true)) $safe['status']=$data['status'];
    if (($row['module']??null)==='backups'&&is_string($data['status']??null)&&in_array($data['status'],['queued','started','requested','completed','success','partial','failed','interrupted','passed','not_completed'],true)) $safe['status']=$data['status'];
    if (($row['module']??null)==='backups'&&is_string($data['backup_id']??null)&&preg_match('/^db-\d{8}T\d{6}Z-[A-Za-z0-9]{12}$/D',$data['backup_id'])) $safe['backup_id']=$data['backup_id'];
    if (is_array($data['failures']??null)) {
        $failures=[];
        foreach(array_slice($data['failures'],0,6) as $failure) if (is_string($failure)&&preg_match('/^[a-z0-9]+ \d{4}-\d{2}-\d{2} \((?:http_[1-5][0-9]{2}|transport|invalid_response|configuration|internal)\)$/D',$failure)) $failures[]=$failure;
        if ($failures) $safe['failures']=implode('; ',$failures);
    }
    return $safe;
}
function audit_detail_label(string $key): string {
    return ['role'=>'New role','previous_role'=>'Previous role','active'=>'Account active','previous_active'=>'Previously active','sessions_revoked'=>'Sessions revoked','source_path'=>'Source path','target_path'=>'Destination path','published_baseline'=>'Published fare','previous_proposal'=>'Previous proposal','proposed_amount'=>'Proposed fare','approved_amount'=>'Approved fare','old_amount'=>'Previous fare','new_amount'=>'New fare','sitemap_refreshed'=>'Sitemap refreshed'][$key]??ucfirst(str_replace('_',' ',$key));
}
function audit_event_label(array $row): string {
    $action=$row['action'];$module=$row['module'];$label=audit_actions()[$action]??'Other recorded action';
    if ($action==='delete') $label=$module==='inbox'?'Messages deleted':($module==='seo'?'SEO override deleted':'Deleted');
    if ($action==='export') $label=$module==='inbox'?'Messages exported':($module==='audit'?'Audit CSV exported':($module==='seo'?'SEO CSV exported':'Data exported'));
    if (in_array($action,['refresh_result','refresh_gsc','refresh_index','refresh_queries','backup_create','backup_result','backup_download','backup_verify','backup_delete'],true)) {
        $d=audit_safe_details($row);$status=$d['status']??null;
        if ($status==='completed'&&((int)($d['failed']??0)>0||(int)($d['deferred']??0)>0||(int)($d['skipped']??0)>0)) $status='partial';
        $label.=' — '.($status!==null?ucfirst($status):'Result recorded');
    }
    return $label;
}
function audit_csv_cell(string $value): string {
    return preg_match('/^[\x00-\x20]*[=+\-@]/',$value)||preg_match('/^[\t\r\n]/',$value)?"'".$value:$value;
}
function write_audit_csv($stream,iterable $rows): int {
    fwrite($stream,"\xEF\xBB\xBF");fputcsv($stream,['Date & time','User','Module','Action','Item','Details'],',','"','');
    $count=0;
    foreach($rows as $row) {
        $details=[];foreach(audit_safe_details($row) as $key=>$value) $details[]=audit_detail_label($key).': '.$value;
        $values=[israel_time($row['occurred_at']),audit_actor($row),audit_modules()[$row['module']]??'Other module',audit_event_label($row),audit_item($row),implode('; ',$details)];
        fputcsv($stream,array_map('ITH\\Admin\\audit_csv_cell',$values),',','"','');$count++;
    }
    return $count;
}
function audit_export_rows(array $user,array $f,int $highWater): \Generator {
    $cursor=null;
    do {
        $batch=audit_rows($user,$f,500,0,null,$cursor,$highWater);
        foreach($batch as $row) { $cursor=[$row['occurred_at'],(int)$row['id']];yield $row; }
    } while(count($batch)===500);
}
function export_audit_csv(array $user,array $query): never {
    require_permission($user,'audit');
    $f=audit_filters($query);
    $high=(int)(query_one('SELECT MAX(id) AS n FROM admin_audit')['n']??0);
    session_write_close();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="audit-trail-'.gmdate('Y-m-d').'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    $stream=fopen('php://output','wb');
    if ($stream===false) throw new RuntimeException('CSV export unavailable.');
    $count=write_audit_csv($stream,audit_export_rows($user,$f,$high));fclose($stream);
    audit_best_effort((int)$user['id'],'export','audit',null,['records'=>$count]);exit;
}
