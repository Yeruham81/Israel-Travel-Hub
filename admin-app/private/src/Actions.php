<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/Redirects.php';
require_once __DIR__.'/SeoAudit.php';
require_once __DIR__.'/SeoPublish.php';
require_once __DIR__.'/SeoSearchConsole.php';

function handle_action(array $user): never {
    assert_post_csrf();
    $action = text_input('action', 50);
    $id = (int) ($_POST['id'] ?? 0);
    $actor = (int) $user['id'];

    if (in_array($action,['backup_create','backup_download','backup_verify','backup_delete'],true)) {
        require_once __DIR__.'/BackupActions.php';
        backup_handle_action($user,$action);
    }
    if (in_array($action,['notification_settings','notification_test'],true)) {
        require_once __DIR__.'/NotificationSettings.php';
        notification_settings_action($user,$action);
    }
    if ($action === 'security_audit_request') {
        require_once __DIR__.'/SecurityAuditViews.php';
        security_manual_action($user);
    }
    if ($action === 'logout') {
        logout();
        header('Location: /admin/', true, 303);
        exit;
    }
    if ($action === 'save_message_recipients') {
        require_permission($user,'inbox');
        require_once __DIR__.'/MessageDelivery.php';
        if (!message_delivery_can_edit($user)) {
            audit_access_denied($user,'inbox');http_response_code(403);
            throw new RuntimeException('Only owners may change message delivery recipients.');
        }
        if (!message_delivery_bridge_ready()) throw new RuntimeException('Email delivery settings are not active yet.');
        $recipients=message_delivery_validate($_POST['recipients']??null);
        message_delivery_write_state($recipients);
        $recorded=audit_best_effort($actor,'message_recipients_saved','inbox',null,['count'=>count($recipients)]);
        notice('Email delivery settings saved.'.(!$recorded?' Audit recording is unavailable.':''),$recorded?'success':'warning');
        redirect('inbox');
    }
    if ($action === 'set_turnstile') {
        require_permission($user,'inbox');
        $enabled=allowed(text_input('enabled',5),['true','false'])==='true';
        turnstile_write_mode($user,$enabled);
        notice($enabled?'Turnstile spam protection enabled.':'Turnstile spam protection disabled.');
        redirect('inbox');
    }
    if ($action === 'export_enquiries') {
        export_enquiries_csv($user, $_POST);
    }
    if ($action === 'delete_enquiries') {
        require_permission($user, 'inbox');
        if (($_POST['confirmed'] ?? '') !== '1') throw new RuntimeException('Confirm permanent deletion first.');
        $count = delete_enquiries($user, $_POST['ids'] ?? []);
        notice($count . ' message(s) permanently deleted.');
        redirect('inbox');
    }
    if ($action === 'publish_fares') {
        require_permission($user,'pricing');
        require_once __DIR__.'/FareViews.php';
        if (!fare_publish_allowed($user)) {
            audit_access_denied($user,'pricing');
            http_response_code(403);
            throw new RuntimeException('Only administrators can update fares.');
        }
        try {$result=fare_publish($user,fare_form_input($_POST));}
        catch (RuntimeException $e) {
            audit_best_effort($actor,'fare_save_failed','pricing',null,['status'=>'failed']);
            throw $e;
        }
        $recorded=true;
        foreach($result['changes'] as $route=>$change) {
            if(!audit_best_effort($actor,'fare_saved','pricing',$route,['old_amount'=>$change['old'],'new_amount'=>$change['new'],'commit'=>$result['commit']])) $recorded=false;
        }
        notice('Fare changes saved to GitHub. Public prices update after successful validation and deployment.'.(!$recorded?' Last-update recording is unavailable.':''));
        redirect('pricing');
    }
    if (in_array($action,['save_fare','approve_fare'],true)) {
        require_permission($user,'pricing');
        throw new RuntimeException('The fare editor has changed. Reload Fares before saving.');
    }
    if ($action === 'check_live_redirect') {
        require_permission($user,'redirects');
        $id=text_input('rule_id',64);
        $row=null;
        foreach (redirect_inventory(redirect_read_root(redirect_webroot())) as $item) {
            if (hash_equals(redirect_row_id($item),$id)) { $row=$item; break; }
        }
        session_write_close();
        header('Content-Type: application/json; charset=utf-8');
        if ($row===null) {
            http_response_code(409);echo json_encode(['error'=>'Redirect list changed. Reload the page.'],JSON_THROW_ON_ERROR);exit;
        }
        echo json_encode(redirect_check_row($row),JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);exit;
    }
    if ($action === 'edit_live_redirect' || $action === 'delete_live_redirect') {
        require_permission($user,'redirects');
        $id=text_input('rule_id',64);
        $delete=$action==='delete_live_redirect';
        if ($delete && ($_POST['confirmed']??'')!=='1') throw new RuntimeException('Confirm deletion first.');
        $source=$delete?null:redirect_local_path(text_input('source_path',500),true);
        $target=$delete?null:redirect_local_path(text_input('target_path',500),false);
        if (!can_add_redirect($user)) audit_access_denied($user,'redirects');
        redirect_change_live($user,$id,$source,$target);
        try { audit($actor,$delete?'delete_live':'edit_live','redirects',$id,['source_path'=>$source,'target_path'=>$target]); }
        catch (\Throwable $error) { technical_event('audit_unavailable');error_log('ITH live redirect changed; audit recording unavailable.'); }
        notice($delete?'301 redirect removed from the server configuration.':'301 redirect updated in the server configuration.');
        redirect('redirects');
    }
    if ($action === 'add_live_redirect') {
        require_permission($user,'redirects');
        $source=redirect_local_path(text_input('source_path',500),true);
        $target=redirect_local_path(text_input('target_path',500),false);
        if (!can_add_redirect($user)) audit_access_denied($user,'redirects');
        redirect_add_live($user,$source,$target);
        try { audit($actor,'add_live','redirects',$source,['target_path'=>$target]); }
        catch (\Throwable $error) { technical_event('audit_unavailable');error_log('ITH live redirect saved; audit recording unavailable.'); }
        notice('301 redirect added to the server configuration.');
        redirect('redirects');
    }
    if ($action === 'check_seo_page') {
        require_permission($user,'seo');
        $path=text_input('page_path',500);
        $root=seo_webroot();$paths=seo_sitemap_paths($root);
        if (!seo_page_path($path) || !in_array($path,$paths,true)) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(409);echo json_encode(['error'=>'Sitemap changed or invalid page. Reload the SEO manager.'],JSON_THROW_ON_ERROR);exit;
        }
        session_write_close();
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(seo_audit_page($root,$path,$paths),JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);exit;
    }
    if ($action === 'refresh_seo_queries') {
        require_permission($user,'seo');
        require_permission($user,'analytics');
        require_once __DIR__.'/SeoSearchQueries.php';
        $path=text_input('page_path',500);$days=seo_gsc_days($_POST['gsc_days']??28);
        session_write_close();
        header('Content-Type: application/json; charset=utf-8');
        try {
            $report=seo_query_refresh(dirname(__DIR__),seo_webroot(),$days,$path);
            audit_best_effort($actor,'refresh_queries','seo',$path,['status'=>'completed','days'=>$days]);
            echo json_encode(seo_query_display($report),JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
        } catch (\Throwable $e) {
            http_response_code(409);
            technical_event('seo_queries');
            audit_best_effort($actor,'refresh_queries','seo',seo_page_path($path)?$path:null,['status'=>'failed','days'=>$days]);
            echo json_encode(['error'=>'Search queries unavailable. Previous saved report is unchanged. Retry shortly.'],JSON_THROW_ON_ERROR);
        }
        exit;
    }
    if ($action === 'refresh_seo_index') {
        require_permission($user,'seo');
        require_permission($user,'analytics');
        require_once __DIR__.'/SeoIndexInspection.php';
        $path=text_input('page_path',500);
        if (!seo_page_path($path)) throw new RuntimeException('Invalid inspection page.');
        try {
            $result=seo_index_refresh(dirname(__DIR__),seo_webroot(),$path);
            audit_best_effort($actor,'refresh_index','seo',$path,['status'=>$result['failed']?'failed':($result['updated']?'completed':'skipped'),'updated'=>(int)$result['updated'],'failed'=>(int)$result['failed']]);
            if ($result['failed']) { technical_event('seo_inspection');notice('Google inspection unavailable. Previous result retained.','error'); }
            elseif ($result['updated']) notice('Google index inspection refreshed.');
            elseif ($result['reason']==='recent') notice('Inspection already refreshed within the last five minutes.');
            else notice('Daily inspection budget reached. Previous result retained.');
        } catch (\Throwable $e) {
            technical_event('seo_inspection');
            audit_best_effort($actor,'refresh_index','seo',$path,['status'=>'failed']);
            notice('Index inspection unavailable. Check reporting configuration or retry later.','error');
        }
        redirect('seo',['inspect'=>$path,'gsc_days'=>seo_gsc_days($_POST['gsc_days']??28)]);
    }
    if ($action === 'refresh_seo_gsc') {
        require_permission($user,'seo');
        require_permission($user,'analytics');
        $days=seo_gsc_days($_POST['gsc_days']??28);
        try {
            $snapshot=seo_gsc_refresh(dirname(__DIR__),seo_webroot(),$days,new \DateTimeImmutable('now'));
            audit_best_effort($actor,'refresh_gsc','seo',null,['status'=>isset($snapshot['previous'])&&($snapshot['sitemap_refreshed']??false)?'completed':'partial','days'=>$days,'records'=>count($snapshot['rows']),'sitemap_refreshed'=>(bool)($snapshot['sitemap_refreshed']??false)]);
            if (!isset($snapshot['previous'])||!($snapshot['sitemap_refreshed']??false)) technical_event('seo_report_partial');
            notice('Search Console page report refreshed: '.count($snapshot['rows']).' reported pages.'.(isset($snapshot['previous'])?' Previous period loaded.':' Previous period unavailable.').(($snapshot['sitemap_refreshed']??false)?' Sitemap status updated.':' Sitemap status unavailable; prior result retained.'));
        } catch (\Throwable $e) {
            technical_event('seo_report');
            audit_best_effort($actor,'refresh_gsc','seo',null,['status'=>'failed','days'=>$days]);
            // Never disclose remote responses, credentials or private file locations.
            notice('Search Console refresh unavailable. Existing saved report is unchanged. Check reporting configuration or retry after five minutes.','error');
        }
        redirect('seo',['gsc_days'=>$days]);
    }
    if ($action === 'publish_seo') {
        require_permission($user,'seo');
        if (!seo_publish_allowed($user)) audit_access_denied($user,'seo');
        $commit=seo_publish($user,$_POST);
        try { audit($actor,'publish_requested','seo',text_input('page_path',500),['commit'=>$commit]); }
        catch (\Throwable $e) { technical_event('audit_unavailable');error_log('ITH SEO commit created; audit unavailable.'); }
        notice('SEO source committed to MAIN ('.substr($commit,0,12).'). Public changes require successful validation and deployment.');
        redirect('seo',['inspect'=>text_input('page_path',500)]);
    }
    if ($action === 'seo') {
        require_permission($user, 'seo');
        $path = assert_path(text_input('page_path', 500));
        if (str_starts_with($path, '/admin') || str_starts_with($path, '/api/')) {
            throw new RuntimeException('System paths cannot receive editorial SEO overrides.');
        }
        $title = text_input('meta_title', 140);
        $desc = text_input('meta_description', 330);
        if (safe_length($title) < 10 || safe_length($desc) < 30) throw new RuntimeException('Please enter a useful title and description.');
        $ogTitle = text_input('og_title', 140);
        $ogDesc = text_input('og_description', 330);
        $robots = allowed(text_input('robots', 30), ['index,follow','noindex,follow','noindex,nofollow']);
        $state = allowed(text_input('state', 16), ['draft','approved']);
        if ($state === 'approved' && !in_array($user['role'], ['owner','admin'], true)) {
            audit_access_denied($user,'seo');
            throw new RuntimeException('Only administrators can approve publication.');
        }
        db()->prepare(
            'INSERT INTO admin_seo_overrides (page_path,meta_title,meta_description,og_title,og_description,robots,state,updated_by) VALUES (?,?,?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE meta_title=VALUES(meta_title),meta_description=VALUES(meta_description),og_title=VALUES(og_title),og_description=VALUES(og_description),robots=VALUES(robots),state=VALUES(state),updated_by=VALUES(updated_by)'
        )->execute([$path,$title,$desc,$ogTitle ?: null,$ogDesc ?: null,$robots,$state,$actor]);
        audit($actor, 'upsert', 'seo', $path, ['state' => $state, 'robots' => $robots]);
        notice('SEO fields saved. Static HTML is updated only after the approved export is integrated into the build.');
        redirect('seo');
    }
    if ($action === 'delete_seo') {
        require_permission($user, 'seo');
        $path = assert_path(text_input('page_path', 500));
        db()->prepare('DELETE FROM admin_seo_overrides WHERE page_path = ?')->execute([$path]);
        audit($actor, 'delete', 'seo', $path);
        notice('SEO override removed from the registry. A build is still required.');
        redirect('seo');
    }
    if ($action === 'create_user') {
        require_permission($user,'users');
        $password=password_input('password');
        if ($password!==password_input('password_confirm')) throw new RuntimeException('Passwords do not match.');
        create_user($actor,text_input('username',64),$password,text_input('role',20),text_input('full_name',120),text_input('email',254));
        notice('New user created. A password change is required at first sign-in.');
        redirect('users');
    }
    if ($action === 'update_user') {
        require_permission($user,'users');
        update_user($actor,$id,text_input('role',20),isset($_POST['active'])&&$_POST['active']==='1',text_input('full_name',120),text_input('email',254));
        notice('User updated. Sessions revoked if access changed.');
        redirect('users');
    }
    if ($action === 'reset_password') {
        require_permission($user,'users');
        if ($id===$actor) throw new RuntimeException('Use Change password for your own account.');
        $password=password_input('password');
        if ($password!==password_input('password_confirm')) throw new RuntimeException('Passwords do not match.');
        change_user_password($actor,$id,$password);
        notice('Temporary password set. Previous sessions are invalidated.');
        redirect('users',['account'=>$id]);
    }
    if ($action === 'change_own_password') {
        $password=password_input('password');
        if ($password!==password_input('password_confirm')) throw new RuntimeException('Passwords do not match.');
        change_user_password($actor,$actor,$password);
        notice('Password changed. Other sessions are invalidated.');
        redirect('dashboard');
    }
    if ($action === 'revoke_user_sessions') {
        require_permission($user,'users');
        revoke_user_sessions($actor,$id);
        if ($id===$actor) redirect('dashboard');
        notice('All sessions revoked.');
        redirect('users',['account'=>$id]);
    }
    if ($action === 'archive_user') {
        require_permission($user,'users');
        if (($_POST['confirmed']??null)!=='1') throw new RuntimeException('Confirm account deletion.');
        archive_user($actor,$id);
        notice('Account deleted from active use. Audit history retained.');
        redirect('users');
    }
    throw new RuntimeException('Unknown administrative action.');
}

function export_registry(array $user, string $type): never {
    if ($type !== 'seo') throw new RuntimeException('Unknown export.');
    require_permission($user, $type);
    $rows = query_all('SELECT page_path, meta_title, meta_description, og_title, og_description, robots FROM admin_seo_overrides WHERE state = ? ORDER BY page_path', ['approved']);
    $export = [
        'format' => 'ith-admin-approved-v1',
        'module' => $type,
        'generated_at' => gmdate('c'),
        'records' => $rows,
        'warning' => 'Export is review input only. Publishing to the live static site requires a validated GitHub deployment.',
    ];
    audit_best_effort((int)$user['id'],'export_approved','seo',null,['records'=>count($rows)]);
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="ith-approved-' . $type . '.json"');
    header('Cache-Control: no-store');
    echo json_encode($export, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    exit;
}

/** Permanent deletion; audit counts only, never sender data or message content. */
function delete_enquiries(array $user, mixed $rawIds): int {
    if (!can_delete_enquiry($user)) throw new RuntimeException('Only the owner or an administrator may delete messages.');
    if (!is_array($rawIds) || count($rawIds) < 1 || count($rawIds) > 100) throw new RuntimeException('Select 1 to 100 messages.');
    $ids = [];
    foreach ($rawIds as $raw) {
        if (!is_string($raw) && !is_int($raw)) throw new RuntimeException('Invalid message selection.');
        $id = filter_var($raw, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]]);
        if ($id === false) throw new RuntimeException('Invalid message selection.');
        $ids[$id] = $id;
    }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $q = $pdo->prepare('DELETE FROM admin_enquiries WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
        $q->execute(array_values($ids));
        $count = $q->rowCount();
        audit((int)$user['id'], 'delete', 'inbox', null, ['count'=>$count]);
        $pdo->commit();
        return $count;
    } catch (\Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}

/** CSV text is spreadsheet-safe even when fields begin with formula prefixes. */
function inbox_csv_cell(mixed $value): string {
    $s=(string)($value??'');
    return preg_match('/^(?:[\p{Z}\p{C}\s]*[=+\-@]|[\t\r\n])/u',$s)===1 ? "'".$s : $s;
}
function write_enquiries_csv($stream,array $rows): void {
    fwrite($stream,"\xEF\xBB\xBF");
    fputcsv($stream,['Request reference','Received','Form','Name','Email','Subject','Source page','Page title','Technical delivery','Message','Original form fields (JSON)'],',','"','');
    foreach($rows as $row){
        $payload=json_decode((string)($row['payload_json']??''),true);
        $request=is_array($payload['request']??null)?$payload['request']:[];
        $fields=is_array($request['fields']??null)?$request['fields']:[];
        if(isset($request['portId'])) $fields['portId']=$request['portId'];
        $values=[$row['request_id'],israel_time($row['received_at']),$row['kind'],$row['name'],$row['email'],$row['subject'],$row['source_path'],$row['source_title'],$row['delivery_status'],$row['body'],json_encode($fields,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)];
        fputcsv($stream,array_map('ITH\Admin\inbox_csv_cell',$values),',','"','');
    }
}
function enquiry_export_rows(array $user,array $input): array {
    if(!can_delete_enquiry($user)) throw new RuntimeException('Only the owner or an administrator may export messages.');
    [$where,$params]=inbox_where(inbox_filters($input));
    $rows=query_all('SELECT request_id,received_at,kind,name,email,subject,source_path,source_title,delivery_status,body,payload_json FROM admin_enquiries'.$where.' ORDER BY '.inbox_orders()[inbox_filters($input)['sort']].' LIMIT 1001',$params);
    if(count($rows)>1000) throw new RuntimeException('More than 1,000 messages match. Select a narrower date range before exporting.');
    return $rows;
}
function export_enquiries_csv(array $user,array $input): never {
    $rows=enquiry_export_rows($user,$input);
    audit((int)$user['id'],'export','inbox',null,['count'=>count($rows)]);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="messages-'.gmdate('Y-m-d').'.csv"');
    header('Cache-Control: no-store, private, max-age=0');
    $stream=fopen('php://output','wb');
    write_enquiries_csv($stream,$rows);
    fclose($stream);
    exit;
}
